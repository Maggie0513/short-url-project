## Context

後端目前以 Express 5 啟動伺服器，透過 `backend/src/config/db.js` 匯出的 `pg.Pool` 連接 PostgreSQL，尚未建立業務路由、資料表 migration 或測試框架。本變更需沿用既有技術與命名慣例，以最少檔案完成持久化縮網址與重新導向，同時不得延伸至前端或其他產品功能。

## Goals / Non-Goals

**Goals:**

- 建立欄位與限制明確的 `urls` 資料表。
- 提供建立短網址與依短碼重新導向的兩個 HTTP 端點。
- 驗證輸入、避免短碼重複，並提供可預期且不洩漏內部資訊的錯誤回應。
- 維持 `app.js`、路由與短碼產生器之間清楚且最小的責任邊界。

**Non-Goals:**

- 不修改前端。
- 不新增登入、權限、網址統計、自訂短碼、到期時間、列表、更新或刪除功能。
- 不對原始網址發送網路請求以確認可連線性。
- 不新增第三方套件或自動在伺服器啟動時執行建表 SQL。

## Decisions

### 以最小分層承載路由與短碼產生

`backend/src/app.js` 僅保留 middleware、路由掛載與伺服器啟動；`backend/src/routes/urlRoutes.js` 負責 HTTP 契約、驗證與參數化 SQL；`backend/src/utils/generateShortCode.js` 僅負責短碼產生。相較把所有邏輯放入 `app.js`，此方式可維持責任清楚；相較 controller/service/repository 完整分層，則避免為兩個端點加入過多樣板。

### 使用資料庫唯一限制與有限碰撞重試

短碼由 Node.js 內建 `crypto.randomBytes(6).toString("base64url")` 產生，固定為 8 個 URL-safe 字元。`short_code` 使用 UNIQUE 限制作為競態條件下的最終一致性保護；INSERT 若收到 PostgreSQL `23505`，最多重新產生並重試 5 次，耗盡後回傳一般 500 錯誤。相較先查詢再寫入，依靠唯一限制可避免兩個請求同時通過查詢後寫入相同短碼。

### 明確定義 HTTP 與資料欄位契約

`POST /api/urls` 接受 JSON `{ "originalUrl": string }`。路由會移除首尾空白，以 `new URL()` 解析，且 protocol 必須是 `http:` 或 `https:`。成功 INSERT 使用 `RETURNING id, ori_url, short_code`，再映射為 `201 { "id": number, "originalUrl": string, "shortCode": string }`。無效輸入回傳 `400 { "message": "originalUrl must be a valid HTTP or HTTPS URL" }`。

`GET /:shortCode` 使用參數化 SELECT 查詢；找到時以 Express `redirect(302, ori_url)` 回應，未找到時回傳 `404 { "message": "Short URL not found" }`。未預期錯誤一律記錄於後端並回傳 `500 { "message": "Internal server error" }`，不得將 SQL、stack trace 或連線資訊送至呼叫端。

### 以獨立 SQL 檔建立資料表

`backend/sql/create_urls_table.sql` 使用 `CREATE TABLE IF NOT EXISTS urls`，定義 `id SERIAL PRIMARY KEY`、`ori_url TEXT NOT NULL`、`short_code VARCHAR(20) NOT NULL UNIQUE`。部署者以既有 PostgreSQL 連線獨立執行此檔，避免應用程式帳號必須擁有 DDL 權限。

## Implementation Contract

- **Behavior:** 呼叫端可建立持久化短網址，並以建立結果中的 `shortCode` 存取 `GET /:shortCode` 後收到 302 與原始網址的 `Location`。
- **Interfaces / data shape:** 僅新增 `POST /api/urls` 與 `GET /:shortCode`；建立成功回應固定包含 camelCase 的 `id`、`originalUrl`、`shortCode`，資料庫欄位固定使用 `id`、`ori_url`、`short_code`。
- **Failure modes:** 無效 `originalUrl` 為 400、未知短碼為 404、資料庫錯誤及碰撞重試耗盡為 500；錯誤 body 固定為單一 `message` 欄位。
- **Acceptance criteria:** 建表 SQL 可成功執行；合法 URL 可取得 201；缺少、空白、語法錯誤及非 HTTP(S) URL 皆取得 400；建立後的短碼取得 302；未知短碼取得 404；模擬資料庫失敗時取得不含內部細節的 500。
- **Scope boundaries:** 僅涵蓋資料表、建立 API、重新導向 API 與必要錯誤處理；所有 Goals / Non-Goals 所列排除項目不得在 apply 階段加入。

## Risks / Trade-offs

- [隨機短碼仍存在極低碰撞機率] → 以 UNIQUE 限制和最多 5 次 INSERT 重試處理。
- [未探測目標網址可連線性] → 僅接受格式正確的 HTTP(S) URL，避免建立 API 受外部網站延遲與 SSRF 風險影響。
- [獨立 SQL 不會自動套用] → 在實作交付與驗證步驟中明確要求先執行建表 SQL。
- [目前沒有自動測試框架] → 不為本功能加入額外套件；以 Node 語法檢查與針對測試資料庫的 API 情境驗證契約。
