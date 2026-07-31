import test from "node:test";
import assert from "node:assert/strict";
import express from "express";
import { createUrlRouter } from "../src/routes/urlRoutes.js";
import { hashPassword } from "../src/utils/password.js";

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

function createDatabase(onQuery) {
    return {
        async query(sql, parameters) {
            onQuery?.(sql, parameters);
            return {
                rows: [{
                    id: 11,
                    ori_url: parameters[0],
                    short_code: parameters[1],
                }],
            };
        },
    };
}

test("POST /api/urls stores a protected password only as a salted scrypt hash", async () => {
    let insertedParameters;
    const router = createUrlRouter({
        database: createDatabase((_sql, parameters) => {
            insertedParameters = parameters;
        }),
        generateCode: () => "protect1",
        validateReachability: async () => true,
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/urls`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                originalUrl: "https://example.com/private",
                password: "secret-123",
            }),
        });
        const body = await response.json();

        assert.equal(response.status, 201);
        assert.equal(insertedParameters.length, 3);
        assert.notEqual(insertedParameters[2], "secret-123");
        assert.match(insertedParameters[2], /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
        assert.deepEqual(body, {
            id: 11,
            originalUrl: "https://example.com/private",
            shortCode: "protect1",
            passwordProtected: true,
            isEnabled: true,
        });
        assert.equal(JSON.stringify(body).includes("secret-123"), false);
        assert.equal(JSON.stringify(body).includes(insertedParameters[2]), false);
    });
});

test("POST /api/urls stores null when password protection is omitted or blank", async () => {
    for (const requestBody of [
        { originalUrl: "https://example.com/public" },
        { originalUrl: "https://example.com/public", password: "   " },
    ]) {
        let insertedParameters;
        const router = createUrlRouter({
            database: createDatabase((_sql, parameters) => {
                insertedParameters = parameters;
            }),
            generateCode: () => "public01",
            validateReachability: async () => true,
        });

        await withServer(router, async (baseUrl) => {
            const response = await fetch(`${baseUrl}/api/urls`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify(requestBody),
            });

            assert.equal(response.status, 201);
            assert.equal(insertedParameters[2], null);
            assert.equal((await response.json()).passwordProtected, false);
        });
    }
});

test("POST /api/urls defaults to an enabled state", async () => {
    let insertedParameters;
    const router = createUrlRouter({
        database: createDatabase((_sql, parameters) => {
            insertedParameters = parameters;
        }),
        generateCode: () => "disable1",
        validateReachability: async () => true,
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/urls`, {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                originalUrl: "https://example.com/disabled",
            }),
        });

        assert.equal(response.status, 201);
        assert.equal(insertedParameters.length, 3);
        assert.equal((await response.json()).isEnabled, true);
    });
});

test("POST /api/urls rejects invalid password values before external work", async () => {
    for (const password of [1234, "x".repeat(129)]) {
        let reachabilityCalled = false;
        let databaseCalled = false;
        const router = createUrlRouter({
            database: createDatabase(() => {
                databaseCalled = true;
            }),
            validateReachability: async () => {
                reachabilityCalled = true;
                return true;
            },
        });

        await withServer(router, async (baseUrl) => {
            const response = await fetch(`${baseUrl}/api/urls`, {
                method: "POST",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({
                    originalUrl: "https://example.com",
                    password,
                }),
            });

            assert.equal(response.status, 400);
            assert.deepEqual(await response.json(), {
                message: "密碼格式錯誤，長度不可超過 128 個字元",
            });
            assert.equal(reachabilityCalled, false);
            assert.equal(databaseCalled, false);
        });
    }
});

test("PATCH /api/urls/:shortCode updates the enabled state", async () => {
    let queryParameters;
    const router = createUrlRouter({
        database: {
            async query(_sql, parameters) {
                queryParameters = parameters;
                return { rows: [{ short_code: "public01", enabled: false }] };
            },
        },
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/api/urls/public01`, {
            method: "PATCH",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ isEnabled: false }),
        });

        assert.equal(response.status, 200);
        assert.deepEqual(queryParameters, [false, "public01"]);
        assert.deepEqual(await response.json(), {
            shortCode: "public01",
            isEnabled: false,
        });
    });
});

test("GET /:shortCode keeps direct redirects for unprotected records", async () => {
    const router = createUrlRouter({
        database: {
            async query() {
                return {
                    rows: [{
                        ori_url: "https://example.com/public",
                        password_hash: null,
                    }],
                };
            },
        },
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/public01`, {
            redirect: "manual",
        });
        await response.arrayBuffer();

        assert.equal(response.status, 302);
        assert.equal(
            response.headers.get("location"),
            "https://example.com/public",
        );
    });
});

test("GET /:shortCode refuses disabled records", async () => {
    const router = createUrlRouter({
        database: {
            async query() {
                return {
                    rows: [{
                        ori_url: "https://example.com/disabled",
                        password_hash: null,
                        enabled: false,
                    }],
                };
            },
        },
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/public01`);
        const body = await response.json();

        assert.equal(response.status, 404);
        assert.deepEqual(body, { message: "這個短網址目前已停用" });
    });
});

test("GET /:shortCode hides protected destinations behind a no-store password form", async () => {
    const storedHash = await hashPassword("secret-123");
    const originalUrl = "https://example.com/private-destination";
    const router = createUrlRouter({
        database: {
            async query() {
                return {
                    rows: [{
                        ori_url: originalUrl,
                        password_hash: storedHash,
                    }],
                };
            },
        },
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/protect1`, {
            redirect: "manual",
        });
        const html = await response.text();

        assert.equal(response.status, 200);
        assert.equal(response.headers.get("cache-control"), "no-store");
        assert.match(html, /type="password"/);
        assert.match(html, /action="\/protect1\/unlock"/);
        assert.equal(html.includes(originalUrl), false);
        assert.equal(html.includes(storedHash), false);
    });
});

test("POST /:shortCode/unlock redirects only when the password is correct", async () => {
    const storedHash = await hashPassword("secret-123");
    const originalUrl = "https://example.com/private-destination";
    const router = createUrlRouter({
        database: {
            async query() {
                return {
                    rows: [{
                        ori_url: originalUrl,
                        password_hash: storedHash,
                    }],
                };
            },
        },
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/protect1/unlock`, {
            method: "POST",
            headers: {
                "content-type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({ password: "secret-123" }),
            redirect: "manual",
        });
        await response.arrayBuffer();

        assert.equal(response.status, 302);
        assert.equal(response.headers.get("location"), originalUrl);
        assert.equal(response.headers.get("cache-control"), "no-store");
    });
});

test("POST /:shortCode/unlock returns a safe error form for a wrong password", async () => {
    const storedHash = await hashPassword("secret-123");
    const originalUrl = "https://example.com/private-destination";
    const router = createUrlRouter({
        database: {
            async query() {
                return {
                    rows: [{
                        ori_url: originalUrl,
                        password_hash: storedHash,
                    }],
                };
            },
        },
    });

    await withServer(router, async (baseUrl) => {
        const response = await fetch(`${baseUrl}/protect1/unlock`, {
            method: "POST",
            headers: {
                "content-type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({ password: "wrong-password" }),
            redirect: "manual",
        });
        const html = await response.text();

        assert.equal(response.status, 401);
        assert.equal(response.headers.get("cache-control"), "no-store");
        assert.match(html, /密碼錯誤/);
        assert.equal(html.includes(originalUrl), false);
        assert.equal(html.includes(storedHash), false);
    });
});
