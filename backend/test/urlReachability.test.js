import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import https from "node:https";
import express from "express";
import pool from "../src/config/db.js";
import { isUrlReachable } from "../src/utils/urlReachability.js";

const {
    default: urlRoutes,
    createUrlRouter,
} = await import("../src/routes/urlRoutes.js");
const publicAddresses = [{ address: "93.184.216.34", family: 4 }];

test("Node 24 all-address lookup can reach a public HTTPS hostname", async () => {
    const originalGet = https.get;

    https.get = (_url, options, onResponse) => {
        const request = new EventEmitter();
        request.destroy = () => {};

        queueMicrotask(() => {
            options.lookup(
                "example.com",
                { all: true },
                (error, addresses) => {
                    if (error || !Array.isArray(addresses)) {
                        request.emit("error", new Error(
                            "lookup must return an address array",
                        ));
                        return;
                    }

                    onResponse({
                        statusCode: 200,
                        destroy() {},
                    });
                },
            );
        });

        return request;
    };

    try {
        const result = await isUrlReachable("https://example.com", {
            resolveAddresses: async () => publicAddresses,
        });

        assert.equal(result, true);
    } finally {
        https.get = originalGet;
    }
});

async function withServer(router, callback) {
    const app = express();
    app.use(express.json());
    app.use(router);
    const server = app.listen(0);
    await new Promise((resolve) => server.once("listening", resolve));

    try {
        const { port } = server.address();
        await callback(`http://127.0.0.1:${port}`);
    } finally {
        await new Promise((resolve) => server.close(resolve));
    }
}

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
        "::ffff:7f00:1",
        "64:ff9b::a9fe:a9fe",
        "64:ff9b:1::1",
        "2001:2::1",
        "fc00::1",
        "fe80::1",
        "fec0::1",
        "2001:db8::1",
        "2002::1",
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

test("DNS 超過總期限時拒絕且不送出 HTTP 請求", async () => {
    let requestCalled = false;
    const result = await Promise.race([
        isUrlReachable("https://example.com", {
            resolveAddresses: async () => new Promise(() => {}),
            requestStatus: async () => {
                requestCalled = true;
                return 200;
            },
            timeoutMs: 20,
        }),
        new Promise((resolve) => setTimeout(() => resolve("still pending"), 100)),
    ]);

    assert.equal(result, false);
    assert.equal(requestCalled, false);
});

test("DNS 超過總期限時取消底層解析", async () => {
    let cancelled = false;
    const result = await isUrlReachable("https://example.com", {
        resolveAddresses: () => ({
            promise: new Promise(() => {}),
            cancel() {
                cancelled = true;
            },
        }),
        timeoutMs: 20,
    });

    assert.equal(result, false);
    assert.equal(cancelled, true);
});

test("POST /api/urls 在連線驗證失敗時回傳 400 且不寫入資料庫", async (t) => {
    const originalQuery = pool.query;
    let queryCalled = false;
    pool.query = async () => {
        queryCalled = true;
        return { rows: [] };
    };

    const app = express();
    app.use(express.json());
    app.use(urlRoutes);
    const server = app.listen(0);
    t.after(() => {
        pool.query = originalQuery;
        server.close();
    });

    await new Promise((resolve) => server.once("listening", resolve));
    const { port } = server.address();
    const response = await fetch(`http://127.0.0.1:${port}/api/urls`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ originalUrl: "http://127.0.0.1:3000" }),
    });

    assert.equal(response.status, 400);
    assert.deepEqual(await response.json(), {
        message: "網址無法連線，或回應狀態不是 200 到 399",
    });
    assert.equal(queryCalled, false);
});

test("POST /api/urls 通過連線驗證後維持建立回應格式", async () => {
    const database = {
        async query(_sql, parameters) {
            return {
                rows: [{
                    id: 7,
                    ori_url: parameters[0],
                    short_code: parameters[1],
                }],
            };
        },
    };
    const router = createUrlRouter({
        database,
        generateCode: () => "public200",
        validateReachability: async () => true,
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/urls`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ originalUrl: "https://example.com/page" }),
        });

        assert.equal(response.status, 201);
        assert.deepEqual(await response.json(), {
            id: 7,
            originalUrl: "https://example.com/page",
            shortCode: "public200",
            passwordProtected: false,
            isEnabled: true,
        });
    });
});

test("POST /api/urls 通過驗證後仍會處理短碼碰撞", async () => {
    const attemptedCodes = [];
    const database = {
        async query(_sql, parameters) {
            attemptedCodes.push(parameters[1]);
            if (attemptedCodes.length === 1) {
                const error = new Error("duplicate");
                error.code = "23505";
                throw error;
            }
            return {
                rows: [{
                    id: 8,
                    ori_url: parameters[0],
                    short_code: parameters[1],
                }],
            };
        },
    };
    const codes = ["collision", "replacement"];
    const router = createUrlRouter({
        database,
        generateCode: () => codes.shift(),
        validateReachability: async () => true,
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/urls`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ originalUrl: "https://example.com" }),
        });

        assert.equal(response.status, 201);
        assert.deepEqual(attemptedCodes, ["collision", "replacement"]);
    });
});

test("GET /:shortCode 維持 302 redirect 行為", async () => {
    const router = createUrlRouter({
        database: {
            async query() {
                return {
                    rows: [{ ori_url: "https://example.com/destination" }],
                };
            },
        },
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/abc123`, {
            redirect: "manual",
        });

        assert.equal(response.status, 302);
        assert.equal(
            response.headers.get("location"),
            "https://example.com/destination",
        );
    });
});
