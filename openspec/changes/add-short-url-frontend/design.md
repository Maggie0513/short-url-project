## Context

後端已提供 POST /api/urls，接受 `{ "originalUrl": string }`，成功時回傳 HTTP 201 與 `{ id, originalUrl, shortCode }`；GET /:shortCode 會執行重新導向。前端目前為 Vue 3、Vite、Tailwind CSS 的單一 App.vue 靜態頁面，Axios 已是正式依賴，但沒有 API 模組、表單行為或測試框架。開發時 Vite 與後端分別使用不同連接埠，因此相對路徑需要開發代理。首頁雖然已有「密碼保護」輸入框，但沒有 v-model、API 欄位、資料庫欄位或導向驗證，因此目前輸入任何密碼都不會產生效果。

## Goals / Non-Goals

**Goals:**

- 以獨立 API 模組封裝建立短網址的 HTTP 契約。
- 在既有首頁版面內提供送出、成功結果、複製、載入及錯誤狀態。
- 在發出網路請求前拒絕空白、無法解析或非 HTTP(S) 輸入。
- 讓開發環境中的 API 與產生的同源短網址都能經 Vite 到達後端。
- 以自動化測試覆蓋 API 契約和使用者可觀察的首頁互動。
- 讓既有密碼欄位能建立真正受密碼保護的短網址。
- 密碼只以帶隨機 salt 的 scrypt 雜湊儲存，且 API 與 HTML 不回傳密碼或雜湊。
- 未設密碼的既有短網址維持直接重新導向。

**Non-Goals:**

- 不修改短碼產生邏輯。
- 不串接現有的自訂短網址、備註或啟用狀態欄位。
- 不新增登入、分析、歷史紀錄、刪除或編輯功能。
- 不重做首頁版面或建立全域狀態管理、路由器與通用設計系統。
- 不為分離網域部署新增環境變數；正式部署預期由同源伺服器路由 API 與短碼。
- 不處理 Codex Windows 環境的 Vitest worker 啟動問題；該問題不影響 production bundle 或瀏覽器 runtime。

## Decisions

### 以 urlApi 模組封裝 POST /api/urls

建立 `createShortUrl(originalUrl)`，以 Axios POST 相對路徑 `/api/urls` 並回傳 `response.data`。首頁只依賴此函式，不直接操作 Axios，讓 HTTP 細節與畫面狀態可獨立測試。相較把請求寫在 App.vue，這個最小分層可避免元件綁定傳輸實作；本次不建立通用 Axios instance，因為只有一個 API 且沒有認證或共用攔截器需求。

### 以表單送出與前端 URL 驗證控制建立流程

原始網址欄位使用 `v-model`，由 form submit 同時支援建立按鈕與 Enter。送出時 trim 輸入；空字串顯示必填錯誤，其餘以 `new URL()` 驗證且只接受 `http:`、`https:`。驗證失敗不呼叫 API。請求期間停用送出控制，避免使用者建立重複資料；新一次送出會清除舊錯誤及複製狀態。

不採用 blur 自動送出，因為容易意外建立多筆；不只依賴 input type=url，因為瀏覽器驗證行為不利於一致的錯誤訊息與單元測試。

### 以同源 origin 組合完整短網址並沿用既有結果欄位

成功資料保留 API 回傳的 `originalUrl`，短網址以 `new URL('/' + shortCode, window.location.origin).href` 組合。既有短網址輸入欄改為唯讀結果欄，原始網址則在結果區以可點擊連結呈現；只在成功後顯示結果，且不改動原有三欄與下方內容的主要配置。

相較顯示寫死的 localhost 後端位址，同源網址可對應正式部署；相較新增公開 base URL 環境變數，本次範圍保持最小。

### 以 Clipboard API 實作可回饋的複製操作

既有複製圖示改為 button，在存在成功短網址時呼叫 `navigator.clipboard.writeText(shortUrl)`。成功顯示「已複製短網址」，失敗顯示「無法複製短網址，請手動複製」，且複製失敗不清除已建立結果。沒有短網址時複製按鈕維持停用。

### 以 Vite 代理維持本機同源路由

Vite server proxy 將 `/api` 與符合 `^/[A-Za-z0-9_-]{8}$` 的短碼路徑轉送到 `http://localhost:3000`。如此 Axios 可使用相對 API 路徑，顯示的 `http://localhost:5173/<shortCode>` 在開發時也能到達後端 GET /:shortCode。正式環境仍須由部署層提供等價同源路由，此 change 不建立部署設定。

### 以 Vitest 覆蓋 API 與首頁互動

新增 Vitest、Vue Test Utils 及 jsdom，測試 API endpoint/body/response/error 傳遞，以及首頁必填、格式、成功、API 錯誤、載入防重複與剪貼簿結果。測試以使用者可見文字、欄位及按鈕狀態為斷言，不依賴 Tailwind class 或元件內部 ref。

### 以 scrypt 雜湊儲存可選密碼

POST /api/urls 接受可選的 `password` 字串。空字串代表不保護；非空字串最長 128 字元，後端以 Node.js 內建 `crypto.scrypt`、每筆隨機 16-byte salt 與 64-byte derived key 產生 `scrypt$<salt hex>$<hash hex>`，只將結果寫入 nullable `password_hash`。相較新增 bcrypt 套件，內建 scrypt 不增加原生套件安裝風險且具備記憶體成本；相較明文或可逆加密，雜湊不會讓資料庫洩漏直接暴露使用者密碼。

建立成功回應增加 boolean `passwordProtected`，但不回傳明文或 `password_hash`。既有資料透過 nullable 欄位維持相容；migration 使用 `ADD COLUMN IF NOT EXISTS`，可安全重複執行。

### 以後端密碼表單保護重新導向

GET /:shortCode 查詢 `ori_url` 與 `password_hash`。未保護資料維持 HTTP 302；受保護資料回傳不含原始網址的簡潔 HTML 密碼表單。表單 POST /:shortCode/unlock，後端以 `crypto.timingSafeEqual` 比對 scrypt 結果；正確時 302，錯誤時回傳 HTTP 401 與「密碼錯誤」但保留表單。頁面與驗證回應設定 `Cache-Control: no-store`。

不建立登入 session 或永久解鎖 cookie，因為此次只需讓既有密碼欄位真正限制每次短網址存取，且可避免額外的 session 金鑰、cookie 與過期策略。Vite 開發代理同步涵蓋精確的 `/<8字元短碼>/unlock` 路徑。

## Implementation Contract

- `frontend/src/api/urlApi.js` SHALL export `createShortUrl(originalUrl, password)`；空白 password SHALL omit it，非空白 password SHALL POST `/api/urls` with `{ originalUrl, password }`，成功 SHALL resolve to `{ id, originalUrl, shortCode, passwordProtected }`，失敗 SHALL reject with the Axios error for the UI to classify.
- 首頁 SHALL trim the destination URL before validation and submission. Empty input SHALL display `請輸入網址`; malformed or non-HTTP(S) input SHALL display `請輸入有效的 HTTP 或 HTTPS 網址`; both SHALL make zero API calls.
- 合法輸入送出期間 SHALL prevent another submission. A successful response SHALL display the response `originalUrl` and a complete same-origin URL ending in `/<shortCode>`.
- API rejection SHALL retain no newly fabricated result and SHALL display `error.response.data.message` when it is a non-empty string; otherwise it SHALL display `建立短網址失敗，請稍後再試`.
- Copy SHALL write the complete displayed short URL to the Clipboard API. Clipboard resolution SHALL surface `已複製短網址`; rejection SHALL surface `無法複製短網址，請手動複製` without removing the result.
- Vite development requests for `/api/*` and exactly one 8-character URL-safe root segment SHALL target `http://localhost:3000`.
- POST /api/urls SHALL reject non-string or over-128-character passwords with HTTP 400. A non-empty valid password SHALL be stored only as a salted scrypt hash; neither the create response nor protected HTML SHALL expose the password, hash, or original URL.
- GET /:shortCode SHALL keep HTTP 302 behavior when `password_hash` is null. When it is present, GET SHALL return an HTML password form with HTTP 200 and `Cache-Control: no-store`; POST /:shortCode/unlock SHALL return HTTP 302 only for a correct password and HTTP 401 with `密碼錯誤` for an incorrect password.
- Existing databases SHALL be migrated with an idempotent nullable `password_hash` column, and Vite SHALL proxy both `/<8-character code>` and `/<8-character code>/unlock` during development.
- Acceptance requires recorded successful focused Vitest results, a fresh successful frontend production build, and a manual flow to create a URL and open the generated short URL through the running Vite and backend services. The final aggregate test rerun is waived when Vitest cannot start its jsdom worker before the hard-coded 60-second handshake timeout, provided no test assertion failure is reported and the limitation is disclosed.
- In scope: frontend API adapter, existing homepage behavior, backend optional-password API and redirect verification, password hashing, database migration, development proxy, and focused automated tests. Out of scope: deployment proxy configuration, custom short codes, notes, enabled state, analytics, account authentication, persistent unlock sessions, and broad layout redesign.

## Risks / Trade-offs

- [Same-origin assumption does not cover separately hosted frontend and backend] → Record the deployment expectation explicitly; introduce API/public base URL environment variables in a separate change if split hosting is required.
- [Root 8-character frontend routes could overlap a future SPA route] → Limit the proxy regex to the backend's exact URL-safe short-code shape; revisit routing when a Vue router is introduced.
- [Clipboard API can be unavailable outside secure contexts] → Catch rejection, preserve the readonly short URL, and instruct the user to copy manually.
- [Backend message is currently English] → Prefer its concrete message for diagnosability and use a Traditional Chinese fallback only when no safe message exists.
- [Vitest worker startup is unreliable in the Codex Windows environment] → Keep the focused test scripts for normal developer machines, disclose the runner timeout, and use production build plus actual API/redirect E2E as the release gate for this change.
- [scrypt is intentionally resource-intensive] → Reject non-string and over-128-character inputs before hashing and use one verification per unlock request.
- [Existing databases lack password_hash] → Provide an idempotent migration and retain nullable semantics so existing records remain unprotected.
- [Backend-generated HTML is a separate visual surface] → Keep it minimal, responsive, escaped, and free of the original URL; defer shared Vue routing to a later change.
