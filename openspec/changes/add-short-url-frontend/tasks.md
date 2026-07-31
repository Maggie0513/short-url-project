## 1. API 模組與測試基礎

- [x] 1.1 實作「以 Vitest 覆蓋 API 與首頁互動」與「以 urlApi 模組封裝 POST /api/urls」決策：在 frontend/package.json 與 lockfile 加入 Vitest、Vue Test Utils、jsdom 和 test script，以 frontend/vitest.config.js 隔離 Vue 元件測試設定，先於 frontend/src/api/urlApi.test.js 撰寫失敗測試，斷言 createShortUrl(originalUrl) 以 Axios 傳送 POST /api/urls、body 為 `{ originalUrl }`、成功回傳 response.data 且錯誤原樣 reject，再建立 frontend/src/api/urlApi.js 的最小實作；依序執行 `npm test -- src/api/urlApi.test.js` 確認測試先因缺少模組失敗、實作後全部通過。

## 2. 首頁建立流程

- [x] 2.1 實作「以表單送出與前端 URL 驗證控制建立流程」決策及 **Frontend submits a valid original URL**、**Frontend rejects missing or invalid input**：先在 frontend/src/App.test.js 撰寫失敗元件測試，確認空白輸入顯示「請輸入網址」、無法解析或非 HTTP(S) 輸入顯示「請輸入有效的 HTTP 或 HTTPS 網址」且均不呼叫 createShortUrl；合法含空白網址經按鈕或 Enter 只送出 trim 後值，pending 期間送出控制停用且再次送出不增加呼叫次數。再於 frontend/src/App.vue 以 form submit、v-model、new URL() 驗證及 loading guard 完成最小行為；執行 `npm test -- src/App.test.js` 確認各案例先因靜態首頁失敗、實作後通過。

- [x] 2.2 實作「以同源 origin 組合完整短網址並沿用既有結果欄位」決策及 **Homepage displays a created short URL**：先擴充 frontend/src/App.test.js 的失敗測試，mock API 回傳 `{ id: 1, originalUrl: "https://example.com/articles/1", shortCode: "Ab12_cd3" }`，斷言頁面顯示回傳原始網址、readonly 短網址使用 window.location.origin 且結尾為 /Ab12_cd3；再最小修改 frontend/src/App.vue，沿用既有欄位與版面並只新增必要結果呈現。執行 `npm test -- src/App.test.js` 確認新增案例先缺少結果而失敗、實作後通過，且測試不依賴 Tailwind class。

## 3. 失敗與剪貼簿回饋

- [x] 3.1 實作 **Homepage reports API failures**：先在 frontend/src/App.test.js 加入失敗測試，分別讓 createShortUrl reject 含非空 error.response.data.message 與不含安全訊息的錯誤，斷言前者顯示後端 message、後者顯示「建立短網址失敗，請稍後再試」，且新一次提交清除舊錯誤與複製狀態；再於 frontend/src/App.vue 加入錯誤分類與狀態重設。執行 `npm test -- src/App.test.js` 確認測試先因無錯誤回饋失敗、實作後通過。

- [x] 3.2 實作「以 Clipboard API 實作可回饋的複製操作」決策及 **User can copy the created short URL**：先在 frontend/src/App.test.js 撰寫失敗測試，斷言建立前既有複製圖示按鈕停用、建立後 writeText 收到完整同源短網址、resolve 顯示「已複製短網址」、reject 顯示「無法複製短網址，請手動複製」且結果保留；再於 frontend/src/App.vue 將圖示容器改為具 accessible name 的 button 並捕捉剪貼簿錯誤。執行 `npm test -- src/App.test.js` 確認新增案例先因圖示不可操作而失敗、實作後通過。

## 4. 開發代理與整體驗收

- [x] 4.1 實作「以 Vite 代理維持本機同源路由」決策及 **Development server proxies backend routes**：修改 frontend/vite.config.js，讓 `/api` 與 `^/[A-Za-z0-9_-]{8}$` 代理到 http://localhost:3000；以 `npm run build` 確認設定可載入與 production build 成功，並同時啟動後端及 Vite，手動確認 POST /api/urls 由開發 origin 得到 201，開啟 /Ab12_cd3 類型的實際已建立短碼會收到後端 302 redirect，而一般資產與首頁仍由 Vite 提供。

- [x] 4.2 依 Implementation Contract 完成範圍與回歸驗收：保留 API 2/2、首頁 14/14、proxy 1/1 的 focused test 成功紀錄；若 Codex Windows 環境因 Vitest jsdom worker handshake 在硬編碼 60 秒後逾時，記錄為工具環境豁免而不再重跑。以 fresh `npm run build` 成功及實際 Vite origin 建立短網址得到 201、8 字元短碼路徑得到 302 Location 作為 release gate；再以 `git diff -- frontend backend` 確認沒有修改 backend、沒有串接密碼/備註/啟用狀態、沒有加入登入/分析/歷史功能，且既有三欄與下方內容的主要版面未被重做。

## 5. 密碼保護

- [x] 5.1 實作「以 scrypt 雜湊儲存可選密碼」決策及 **Backend stores password safely**：先在 backend/test/passwordProtection.test.js 撰寫失敗測試，確認有效非空密碼只以隨機 salted scrypt hash 傳入 nullable password_hash、建立回應只有 passwordProtected boolean，不含明文或 hash；確認缺少或空白密碼寫入 null，非字串與超過 128 字元在 reachability 與 database 前回傳 400。再建立 backend/src/utils/password.js 並修改 POST /api/urls；執行 `npm test -- test/passwordProtection.test.js` 確認 RED 後 GREEN。

- [x] 5.2 實作「以後端密碼表單保護重新導向」決策及 **Protected redirect requires the correct password**：先擴充 backend/test/passwordProtection.test.js 的失敗測試，確認未保護 GET 維持 302、受保護 GET 回傳不含 ori_url/hash 的 no-store 密碼表單、POST /:shortCode/unlock 正確密碼回傳 302、錯誤密碼回傳 401 與「密碼錯誤」。再修改 resolver 與 unlock route 並以 timing-safe scrypt 驗證；執行 `npm test -- test/passwordProtection.test.js` 確認 RED 後 GREEN。

- [x] 5.3 實作 **Existing database supports password protection**：在 backend/sql/create_urls_table.sql 定義 nullable password_hash，並新增可重複執行的 backend/sql/add_password_hash.sql；以 `spectra analyze add-short-url-frontend --json` 確認 migration 契約與規格、任務一致，並人工檢查 SQL 使用 `ADD COLUMN IF NOT EXISTS`。

- [x] 5.4 串接既有首頁密碼欄位與開發代理：先修改 frontend/src/api/urlApi.test.js、frontend/src/App.test.js 與 frontend/vite.config.test.js 形成失敗測試，確認非空密碼由 `createShortUrl(originalUrl, password)` 傳送、空白密碼省略、首頁 password 使用 v-model，且 `/<8字元短碼>/unlock` 代理後端；再最小修改 urlApi.js、App.vue 與 vite.config.js。依序執行 `npm run test:api`、`npm run test:app`、`npm run test:vite` 與 `npm run build`，確認新舊案例全部通過且三欄版面不變。

- [ ] 5.5 依更新後 Implementation Contract 執行完整回歸：在 backend 執行 `npm test`、在 frontend 執行 `npm test` 與 `npm run build`；確認未設密碼短網址直接 302、設密碼短網址先顯示表單、錯誤密碼 401、正確密碼 302，並執行 `spectra validate add-short-url-frontend`。若本機資料庫尚未 migration，明確列出先執行 backend/sql/add_password_hash.sql 的測試前置條件。
