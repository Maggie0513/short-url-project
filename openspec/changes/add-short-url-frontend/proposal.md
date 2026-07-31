## Why

目前首頁只有靜態表單，尚未呼叫既有的短網址後端 API，使用者無法從前端建立、查看或複製短網址。需要完成最小幅度的前後端串接，讓既有介面具備可驗證的建立流程與清楚的錯誤回饋。首頁既有的密碼保護欄位目前也只是靜態 UI，造成使用者誤以為短網址已受保護，因此必須補上完整的建立、儲存與導向驗證流程。

## What Changes

- 新增集中管理短網址建立請求的前端 API 模組，呼叫 POST /api/urls。
- 將首頁原始網址欄位接上建立流程，支援按鈕與 Enter 送出、載入狀態及防止重複送出。
- 在送出前處理未輸入、無法解析及非 HTTP(S) 網址，API 失敗時顯示可理解的錯誤。
- 建立成功後顯示後端回傳的原始網址與同源完整短網址，並讓既有複製圖示可將短網址寫入剪貼簿。
- 設定 Vite 開發代理，使 /api 與 8 字元短碼路徑轉送至本機後端。
- 新增前端 API 與首頁互動的自動化測試，並保留既有版面配置與視覺風格。
- 若 Codex Windows 執行環境無法在 Vitest 內建的 60 秒期限啟動 jsdom worker，最終驗收允許記錄此工具限制，改以已完成的 focused test 證據、production build 與實際 201/302 E2E 作為完成依據。
- 將既有密碼保護欄位串接至建立 API；空白密碼維持直接導向，非空白密碼則以 scrypt 雜湊後儲存。
- 受密碼保護的短網址先顯示後端密碼表單，只有密碼正確時才重新導向原始網址；錯誤密碼顯示明確提示。
- 新增資料庫欄位 migration、後端密碼流程測試，以及受保護路徑的 Vite 開發代理。

## Capabilities

### New Capabilities

- `frontend-url-creation`: 首頁建立、呈現及複製短網址的前端行為，以及輸入與 API 錯誤處理。
- `password-protected-redirection`: 可選密碼的安全儲存，以及受保護短網址的密碼驗證與重新導向行為。

### Modified Capabilities

(none)

## Impact

- Affected specs: frontend-url-creation
- Affected code:
  - New: frontend/src/api/urlApi.js, frontend/src/api/urlApi.test.js, frontend/src/App.test.js, frontend/vitest.config.js, frontend/vite.config.test.js, backend/src/utils/password.js, backend/test/passwordProtection.test.js, backend/sql/add_password_hash.sql
  - Modified: frontend/src/App.vue, frontend/vite.config.js, frontend/package.json, frontend/package-lock.json, backend/src/routes/urlRoutes.js, backend/sql/create_urls_table.sql
  - Removed: none
- Affected API: POST /api/urls accepts optional password and returns passwordProtected; GET /:shortCode displays a password form for protected records; POST /:shortCode/unlock verifies the password before redirecting
- Dependencies: adds Vitest, Vue Test Utils, and jsdom as frontend development dependencies
