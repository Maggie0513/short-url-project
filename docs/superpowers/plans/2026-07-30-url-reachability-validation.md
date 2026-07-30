# 網址連線驗證實作計畫

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 只有實際連線取得 HTTP 200–399 的公開網址才能建立短網址。

**Architecture:** 新增獨立連線驗證工具，以 DNS 解析及 IP 分類阻擋內網目標，再使用 Node 內建 HTTP/HTTPS 對已驗證的公開 IP 發送限時 GET。URL route 在寫入資料庫前呼叫此工具。

**Tech Stack:** Node.js ES modules、`node:test`、內建 `dns`/`net`/`http`/`https`、Express 5、PostgreSQL

## Global Constraints

- 連線逾時固定為 5 秒。
- 僅接受 HTTP 狀態碼 200–399；400–599、DNS/連線/TLS 錯誤與逾時一律拒絕。
- 不跟隨 3xx、不讀取完整 response body、不新增第三方套件、不修改前端。
- localhost、私有、link-local、multicast、文件範例及其他保留 IP 必須在 HTTP 請求前拒絕。
- 不修改、暫存或提交 `docs/superpowers/development-log.md`。
- 本計畫產生的 commit 訊息一律使用中文。

---

### Task 1: 建立連線驗證測試契約

**Files:**
- Create: `backend/test/urlReachability.test.js`
- Modify: `backend/package.json`
- Test: `backend/test/urlReachability.test.js`

**Interfaces:**
- Consumes: 尚未存在的 `isUrlReachable(originalUrl, dependencies)`。
- Produces: 對狀態碼、DNS 錯誤及私有 IP 行為的可執行測試契約。

- [ ] **Step 1: 加入 Node 內建測試指令**

將 `backend/package.json` scripts 改為：

```json
"scripts": {
  "dev": "nodemon src/app.js",
  "test": "node --test"
}
```

- [ ] **Step 2: 撰寫失敗測試**

建立 `backend/test/urlReachability.test.js`：

```js
import test from "node:test";
import assert from "node:assert/strict";
import { isUrlReachable } from "../src/utils/urlReachability.js";

const publicAddresses = [{ address: "93.184.216.34", family: 4 }];

test("只接受 HTTP 200–399", async () => {
    for (const [status, expected] of [
        [200, true],
        [301, true],
        [399, true],
        [400, false],
        [404, false],
        [599, false],
    ]) {
        const result = await isUrlReachable("https://example.com/path", {
            resolveAddresses: async () => publicAddresses,
            requestStatus: async () => status,
        });
        assert.equal(result, expected);
    }
});

test("DNS、連線或逾時失敗時拒絕", async () => {
    const dnsFailure = await isUrlReachable("https://missing.example", {
        resolveAddresses: async () => {
            throw new Error("ENOTFOUND");
        },
    });
    const connectionFailure = await isUrlReachable("https://example.com", {
        resolveAddresses: async () => publicAddresses,
        requestStatus: async () => null,
    });
    assert.equal(dnsFailure, false);
    assert.equal(connectionFailure, false);
});

test("私有或保留位址不會送出 HTTP 請求", async () => {
    for (const address of [
        "127.0.0.1",
        "10.0.0.1",
        "172.16.0.1",
        "192.168.1.1",
        "169.254.1.1",
        "::1",
        "fc00::1",
        "fe80::1",
        "2001:db8::1",
    ]) {
        let requestCalled = false;
        const result = await isUrlReachable("https://example.com", {
            resolveAddresses: async () => [{
                address,
                family: address.includes(":") ? 6 : 4,
            }],
            requestStatus: async () => {
                requestCalled = true;
                return 200;
            },
        });
        assert.equal(result, false);
        assert.equal(requestCalled, false);
    }
});
```

- [ ] **Step 3: 執行測試並確認先失敗**

Run: `cd backend && npm test`

Expected: FAIL，原因為找不到 `src/utils/urlReachability.js`。

### Task 2: 實作安全的連線驗證工具

**Files:**
- Create: `backend/src/utils/urlReachability.js`
- Test: `backend/test/urlReachability.test.js`

**Interfaces:**
- Consumes: 字串 `originalUrl`；測試可注入 `resolveAddresses` 與 `requestStatus`。
- Produces: `isUrlReachable(originalUrl, dependencies = {}) => Promise<boolean>`。

- [ ] **Step 1: 實作 IP 分類、DNS 解析及限時 GET**

建立 `backend/src/utils/urlReachability.js`：

```js
import dns from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import net from "node:net";

const REQUEST_TIMEOUT_MS = 5000;
const blockedAddresses = new net.BlockList();

for (const [address, prefix] of [
    ["0.0.0.0", 8],
    ["10.0.0.0", 8],
    ["100.64.0.0", 10],
    ["127.0.0.0", 8],
    ["169.254.0.0", 16],
    ["172.16.0.0", 12],
    ["192.0.0.0", 24],
    ["192.0.2.0", 24],
    ["192.88.99.0", 24],
    ["192.168.0.0", 16],
    ["198.18.0.0", 15],
    ["198.51.100.0", 24],
    ["203.0.113.0", 24],
    ["224.0.0.0", 3],
]) {
    blockedAddresses.addSubnet(address, prefix, "ipv4");
}

for (const [address, prefix] of [
    ["::", 128],
    ["::1", 128],
    ["::ffff:0:0", 96],
    ["100::", 64],
    ["2001:db8::", 32],
    ["fc00::", 7],
    ["fe80::", 10],
    ["ff00::", 8],
]) {
    blockedAddresses.addSubnet(address, prefix, "ipv6");
}

function isPublicAddress(address) {
    const family = net.isIP(address);

    if (family === 4) {
        return !blockedAddresses.check(address, "ipv4");
    }
    if (family === 6) {
        return !blockedAddresses.check(address, "ipv6");
    }
    return false;
}

async function defaultResolveAddresses(hostname) {
    const normalized = hostname.startsWith("[")
        ? hostname.slice(1, -1)
        : hostname;
    return dns.lookup(normalized, { all: true, verbatim: true });
}

function defaultRequestStatus(url, target) {
    const transport = url.protocol === "https:" ? https : http;

    return new Promise((resolve) => {
        let settled = false;
        const finish = (status) => {
            if (!settled) {
                settled = true;
                resolve(status);
            }
        };
        const request = transport.get(url, {
            lookup(_hostname, _options, callback) {
                callback(null, target.address, target.family);
            },
        }, (response) => {
            const { statusCode } = response;
            response.destroy();
            finish(statusCode ?? null);
        });

        request.setTimeout(REQUEST_TIMEOUT_MS, () => {
            request.destroy();
            finish(null);
        });
        request.on("error", () => finish(null));
    });
}

export async function isUrlReachable(originalUrl, dependencies = {}) {
    const resolveAddresses = dependencies.resolveAddresses
        ?? defaultResolveAddresses;
    const requestStatus = dependencies.requestStatus
        ?? defaultRequestStatus;

    try {
        const url = new URL(originalUrl);
        const addresses = await resolveAddresses(url.hostname);

        if (
            addresses.length === 0
            || addresses.some(({ address }) => !isPublicAddress(address))
        ) {
            return false;
        }

        const status = await requestStatus(url, addresses[0]);
        return status !== null && status >= 200 && status <= 399;
    } catch {
        return false;
    }
}
```

- [ ] **Step 2: 執行測試並確認通過**

Run: `cd backend && npm test`

Expected: 3 tests PASS，0 failures。

- [ ] **Step 3: 執行語法檢查**

Run: `node --check backend/src/utils/urlReachability.js`

Expected: exit code 0。

- [ ] **Step 4: 提交 utility 與測試**

```bash
git add backend/package.json backend/test/urlReachability.test.js backend/src/utils/urlReachability.js
git commit -m "測試與實作：新增網址連線驗證"
```

### Task 3: 將連線驗證接入建立短網址流程

**Files:**
- Modify: `backend/src/routes/urlRoutes.js`
- Test: `backend/test/urlReachability.test.js`

**Interfaces:**
- Consumes: `isUrlReachable(originalUrl) => Promise<boolean>`。
- Produces: 只有連線取得 200–399 的網址才會進入短碼產生與 INSERT。

- [ ] **Step 1: 匯入工具並新增錯誤訊息**

在 `backend/src/routes/urlRoutes.js` 加入：

```js
import { isUrlReachable } from "../utils/urlReachability.js";

const UNREACHABLE_URL_MESSAGE =
    "URL is not reachable or did not return HTTP 200-399";
```

- [ ] **Step 2: 在資料庫寫入前執行連線驗證**

緊接在原有格式驗證後加入：

```js
if (!await isUrlReachable(originalUrl)) {
    return res.status(400).json({ message: UNREACHABLE_URL_MESSAGE });
}
```

- [ ] **Step 3: 執行測試及語法檢查**

Run:

```bash
cd backend
npm test
node --check src/routes/urlRoutes.js
node --check src/app.js
```

Expected: 3 tests PASS，兩個語法檢查皆為 exit code 0。

- [ ] **Step 4: 以實際 API 驗證**

啟動 `npm run dev`，使用 Postman 驗證：

- `https://example.com` 回傳 201，且可用回傳的 `shortCode` 取得 302。
- 不存在的網域回傳 400 與新 message。
- `https://example.com/not-found` 回傳 400 與新 message。
- `http://127.0.0.1:3000` 回傳 400 與新 message。

- [ ] **Step 5: 提交 route 整合**

```bash
git add backend/src/routes/urlRoutes.js
git commit -m "功能：建立短網址前驗證網址可連線"
```

### Task 4: 最終驗證與範圍檢查

**Files:**
- Verify: `backend/src/utils/urlReachability.js`
- Verify: `backend/src/routes/urlRoutes.js`
- Verify: `backend/test/urlReachability.test.js`

**Interfaces:**
- Consumes: 完成的 utility 與 POST route。
- Produces: 可交付且不超出核准設計的後端變更。

- [ ] **Step 1: 執行完整驗證**

Run:

```bash
cd backend
npm test
node --check src/app.js
node --check src/routes/urlRoutes.js
node --check src/utils/urlReachability.js
cd ..
git diff --check
```

Expected: 全部 exit code 0，測試 3/3 通過。

- [ ] **Step 2: 檢查修改範圍**

Run: `git status --short`

Expected: 此功能只涉及 `backend/package.json`、`backend/test/urlReachability.test.js`、`backend/src/utils/urlReachability.js`、`backend/src/routes/urlRoutes.js`；`docs/superpowers/development-log.md` 維持使用者原有修改且未被暫存或提交。
