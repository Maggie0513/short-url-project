# 短網址表單控制項修正計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 讓網址、短網址、密碼及備註欄位可輸入，並讓「是否啟用」可取消及重新勾選。

**Architecture:** 沿用現有 `App.vue`，只啟用瀏覽器原生表單行為。文字欄位不使用 Vue 綁定；啟用狀態使用預設勾選的原生 checkbox，不新增腳本或 API。

**Tech Stack:** Vue 3.5、Vite 8、Tailwind CSS 4、原生 HTML 表單控制項

## Global Constraints

- 不加入 Vue 狀態、事件處理、驗證、表單送出或 API 串接。
- 四個輸入欄位皆使用瀏覽器原生輸入行為。
- 保留現有視覺及響應式配置。

---

### Task 1: 啟用原生表單控制項

**Files:**
- Modify: `frontend/src/App.vue`

**Interfaces:**
- Consumes: 現有三個文字輸入框與「是否啟用」視覺控制項。
- Produces: 可輸入的文字與備註欄位，以及可切換的原生 checkbox。

- [x] **Step 1: 重現失敗行為**

使用真實瀏覽器確認四個欄位皆為 `readOnly=true`，且頁面中的原生 checkbox 數量為 0。

- [x] **Step 2: 啟用四個輸入欄位**

移除 `#destination-url`、`#short-url`、`#password` 與 `#note` 的 `readonly` 屬性，並為四個控制項提供一致的 `focus-visible` 邊框與 ring。

- [x] **Step 3: 建立可切換核取方塊**

將現有無事件處理的 button 改為 label 與原生 `<input type="checkbox" checked>`，保留 20px 尺寸與深色勾選視覺。

- [x] **Step 4: 驗證互動與正式建置**

使用真實瀏覽器分別輸入網址、短網址、密碼及備註，確認值可讀回；取消及重新勾選 checkbox，確認 `checked` 狀態正確切換。執行 `npm run build`，預期結束碼為 0。

- [x] **Step 5: 提交修正**

```bash
git add frontend/src/App.vue docs/superpowers/specs/2026-07-30-short-url-form-design.md docs/superpowers/plans/2026-07-30-short-url-form-controls.md
git commit -m "fix: enable short URL form controls"
```
