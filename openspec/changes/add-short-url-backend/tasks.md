## 1. 資料持久化

- [x] 1.1 實作 **URL records are stored in PostgreSQL** 與「以獨立 SQL 檔建立資料表」決策：建立 `backend/sql/create_urls_table.sql`，以 `CREATE TABLE IF NOT EXISTS` 定義 `id SERIAL PRIMARY KEY`、`ori_url TEXT NOT NULL`、`short_code VARCHAR(20) NOT NULL UNIQUE`；在測試 PostgreSQL 執行兩次 SQL，並以資料表描述查詢確認欄位、限制及重複執行均成功。

## 2. 短網址核心與 HTTP 契約

- [x] 2.1 建立 `backend/src/utils/generateShortCode.js`，以 `crypto.randomBytes(6).toString("base64url")` 每次回傳 8 字元 URL-safe 短碼；以 `node --check backend/src/utils/generateShortCode.js` 驗證語法，並以 Node 匯入函式後呼叫 100 次，斷言每個結果長度為 8 且符合正規表示式 `^[A-Za-z0-9_-]{8}$`。

- [x] 2.2 實作 **Create a short URL**、**Reject an invalid original URL**、**Prevent duplicate short codes** 與「使用資料庫唯一限制與有限碰撞重試」、「明確定義 HTTP 與資料欄位契約」決策的建立流程：在 `backend/src/routes/urlRoutes.js` 新增 `POST /api/urls`，trim 並以 `new URL()` 驗證 `http:`/`https:`，使用參數化 INSERT 與 `RETURNING` 映射 `201 { id, originalUrl, shortCode }`；只在 PostgreSQL error code 為 `23505` 時重新產生短碼，總 INSERT 次數固定不超過 5 次，其他錯誤回傳固定 500 message。以 API 請求驗證合法 HTTP(S) 得到 201、空白被移除、缺少/空白/錯誤/非 HTTP(S) 輸入得到指定 400 且資料列未增加；內容審查確認迴圈上限為 5、只攔截 `23505`，且重試耗盡落入固定 500 回應。

- [x] 2.3 實作 **Resolve a short URL** 與 **Hide unexpected backend errors**：在相同路由模組新增參數化 `GET /:shortCode` 查詢，找到時 `redirect(302, ori_url)`，找不到時回傳固定 404 message，查詢失敗時記錄後端錯誤並僅回傳固定 500 message；以既有與未知短碼請求分別確認 302 `Location` 與 404 body，暫停測試資料庫連線後請求端點，確認 500 body 僅包含 `Internal server error` 且不含 SQL、stack trace、credentials 或連線資訊。

## 3. 應用程式整合

- [x] 3.1 實作「以最小分層承載路由與短碼產生」決策：修改 `backend/src/app.js` 掛載 URL 路由，同時保留既有 CORS、JSON middleware、PORT 與 listen 行為，且不把 SQL 或短碼產生邏輯移入入口檔；以 `node --check backend/src/app.js` 與 `node --check backend/src/routes/urlRoutes.js` 驗證語法，啟動 `npm run dev` 後確認兩個端點可到達。

## 4. 端對端驗收與範圍檢查

- [x] 4.1 依 **Implementation Contract** 完成端對端驗收：先執行建表 SQL，再建立 `https://example.com/articles/1` 並確認 201 camelCase 欄位及 8 字元短碼，接著請求該短碼確認 302 `Location`，另驗證所有 400、404、500 契約；以 `git diff -- backend frontend` 檢查只變更 proposal 所列後端檔案，且前端、登入、統計、自訂短碼、到期時間及其他 Non-Goals 均未加入。
