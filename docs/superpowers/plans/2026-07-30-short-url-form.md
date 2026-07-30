# 短網址表單實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 使用 Vue 3 與 Tailwind CSS 重製參考截圖中的靜態短網址表單。

**Architecture:** 以 `App.vue` 作為單一展示元件，直接描述三欄表單、備註區與啟用狀態。全域樣式只負責 Tailwind 載入、頁面底色與字型基準，所有元件尺寸與響應式配置使用 Tailwind 工具類別完成。

**Tech Stack:** Vue 3.5、Vite 8、Tailwind CSS 4、內嵌 SVG

## Global Constraints

- 不加入互動功能、欄位驗證、Vue 狀態、事件處理、表單送出或 API 串接。
- 不新增執行階段套件。
- 桌面版使用約 2:1:1 的三欄比例，窄螢幕改為單欄。
- 使用內嵌 SVG 呈現複製、眼睛及雲端取得圖示。

---

### Task 1: 建立靜態短網址表單

**Files:**
- Modify: `frontend/src/App.vue`
- Modify: `frontend/src/style.css`

**Interfaces:**
- Consumes: Vue 3 單一檔案元件與 Tailwind CSS 工具類別。
- Produces: 可由 Vite 直接渲染的靜態短網址表單頁面。

- [x] **Step 1: 驗證現有畫面不符合需求**

啟動 Vite，使用真實瀏覽器開啟頁面。預期只看到「tailwind」標題，缺少「連結」、「短網址」、「密碼保護」、「備註說明」與「是否啟用」等必要畫面。

- [x] **Step 2: 實作最小靜態介面**

將 `App.vue` 改為語意化的靜態表單標記；使用 `md:grid-cols-[2fr_1fr_1fr]` 建立桌面三欄，並以預設單欄支援窄螢幕。輸入框不綁定資料或事件，圖示以內嵌 SVG 呈現。

將 `style.css` 保留 Tailwind 匯入，並加入 `html`、`body`、`#app` 的全頁尺寸、背景與字型基準。

- [x] **Step 3: 驗證正式建置**

Run: `npm run build`

Expected: Vite 結束碼為 0，且 `dist` 內產生 HTML、CSS 與 JavaScript 資產。

- [x] **Step 4: 驗證桌面與手機輸出**

以真實瀏覽器在約 `806 × 276` 與 `390 × 844` 視窗檢查頁面。

Expected:

- 桌面版第一列為約 2:1:1 三欄。
- 手機版欄位改為垂直排列，沒有水平溢出。
- 所有指定文字、控制項、圖示、備註框、已勾選核取方塊與底部分隔線都可見。

- [x] **Step 5: 提交實作**

```bash
git add frontend/src/App.vue frontend/src/style.css docs/superpowers/plans/2026-07-30-short-url-form.md
git commit -m "feat: recreate short URL form UI"
```
