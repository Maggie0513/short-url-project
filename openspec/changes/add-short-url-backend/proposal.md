## Why

目前後端僅具備 Express 啟動與 PostgreSQL 連線，尚無法保存原始網址、建立短網址或依短碼導向。需要補齊最小可用的縮網址後端能力，供現有網站後續串接。

## What Changes

- 建立 `urls` PostgreSQL 資料表，保存自動遞增識別碼、原始網址與唯一短碼。
- 新增 `POST /api/urls`，驗證 `originalUrl`、產生短碼、寫入資料庫並回傳新增資料。
- 新增 `GET /:shortCode`，依短碼查詢並以 HTTP 302 導向原始網址。
- 對無效輸入、未知短碼及資料庫錯誤提供明確且不洩漏內部資訊的 HTTP 回應。

## Capabilities

### New Capabilities

- `url-shortening`: 建立並解析持久化短網址的資料與 HTTP API 行為。

### Modified Capabilities

（無）

## Impact

- Affected specs: `url-shortening`
- Affected APIs: `POST /api/urls`、`GET /:shortCode`
- Affected dependencies: 沿用 Node.js 內建 `crypto`、現有 Express 與 `pg`，不新增套件
- Affected code:
  - New: `backend/sql/create_urls_table.sql`、`backend/src/routes/urlRoutes.js`、`backend/src/utils/generateShortCode.js`
  - Modified: `backend/src/app.js`
  - Removed: none
