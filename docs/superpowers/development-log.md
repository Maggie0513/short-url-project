# 縮網址專案開發紀錄

# 1. 專案需求分析

## 專案需求

- 建立短網址
    - 原始網址
    - 短網址(可自行填寫或自動產生)
    - 密碼
    - 是否啟用
- 按下建立
    - 驗證資料
    - 存進資料庫
    - 回傳成功訊息
- 查看所有短網址
    - 要有個頁面可以看到所有短網址
- 短網址跳轉
    - 查資料庫 → 跳轉
- 密碼保護
    - 有密碼保護 →使用者點網址 → 先輸入密碼 →正確跳轉
    - 無密碼保護直接跳轉

# 2. 技術選型

## Frontend

- Vue 3
- Vite
- Tailwind CSS

## Backend

- Node.js
- Express

## Database

- PostgreSQL（Supabase）

選擇原因：
- 比較熟悉
- 因為只有一個資料表，邏輯單純，就不用ORM了

## 套件

- express
- cors
- dotenv
- pg

# 3. 建立開發環境

## 建立 Repository

## Clone 專案

git clone ...

## 安裝套件

## 建立 .env

加入：

DATABASE_URL

PORT

# 4. Git 開發流程

每一個功能皆依照以下流程開發：

建立 Issue -> 建立 Branch -> 開始開發 -> 測試 -> add/commit/push -> 發PR -> Merge

目的：

- 容易 Review
- 追蹤修改紀錄

(因為是個人專案就直接在main上做開發)

# 5. Issue #1：建立前端介面

- 下prompt：(給畫面截圖) 請幫我依照這個版型，使用vue3 + tailwind 建立畫面，不要實作任何功能，不要串api

# 6. Issue #2：建立 Express 後端

- 建立 app.js

# 7. Issue #3：串接 PostgreSQL

- 在.env 設定DATABASE_URL ，順便建立了.env.example

- 遇到問題：
    - 忘記設定 dotenv.config() 導致資料庫一直連不上，後來使用 codex 找到問題點並補上

# 8. Issue #4：完成短網址核心功能

- 使用規劃模式，prompt：
```
我要做一個縮網址網站 請先閱讀我現有的程式碼與結構
需要完成：
建立資料表，欄位：
-id：自動遞增 主鍵
-ori_url：text 不可為空 (選擇使用 TEXT 是因為有些網址很長，應該不用設定他長度在多少以內)
-short_code：varchar(20) 不可為空 (這裡用 VARCHAR 是有設定長度20，畢竟短網址通常長度就是不會超過這個範圍)
建立新增短網址：
api：POST /api/urls
流程：
後端接收到originalUrl後驗證網址存在，產生shortCode，再將資料寫進資料庫，回傳新增成功的資料
建立短網址：
api：GET /:shortCode 
不要隨意新增上面範圍以外的功能 完成後列出新增與修改的檔案 並說明每個檔案的用途

```
- 利用 spectra 執行規劃

- 建立 POST /api/urls
預想流程：API 打到後端 -> 後端接收網址 -> 驗證是否有這個網址 (只接受 http: 或 https:) -> 產生 shortCode -> 寫入 PostgreSQL -> 回傳 JSON

- 建立 GET /:shortCode

流程：收到 shortCode -> 查詢資料庫 -> 找到的話 redirect 到短網址 -> 找不到則回傳 404

