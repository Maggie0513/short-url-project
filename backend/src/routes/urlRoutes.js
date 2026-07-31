import express from "express";
import pool from "../config/db.js";
import generateShortCode from "../utils/generateShortCode.js";
import { isUrlReachable } from "../utils/urlReachability.js";
import {
    hashPassword,
    verifyPassword,
} from "../utils/password.js";

const MAX_INSERT_ATTEMPTS = 5;
const MAX_PASSWORD_LENGTH = 128;
const INVALID_URL_MESSAGE = "請輸入有效的 HTTP 或 HTTPS 網址";
const INVALID_PASSWORD_MESSAGE =
    "密碼格式錯誤，長度不可超過 128 個字元";
const UNREACHABLE_URL_MESSAGE =
    "網址無法連線，或回應狀態不是 200 到 399";
const INTERNAL_ERROR_MESSAGE = "伺服器發生錯誤，請稍後再試";
const NOT_FOUND_MESSAGE = "找不到這個短網址";
const DISABLED_MESSAGE = "這個短網址目前已停用";

function validateOriginalUrl(originalUrl) {
    if (typeof originalUrl !== "string") {
        return null;
    }

    const trimmedUrl = originalUrl.trim();

    if (!trimmedUrl) {
        return null;
    }

    try {
        const parsedUrl = new URL(trimmedUrl);

        if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
            return null;
        }

        return trimmedUrl;
    } catch {
        return null;
    }
}

function normalizePassword(password) {
    if (password === undefined || password === "") {
        return { valid: true, value: null };
    }

    if (
        typeof password !== "string"
        || password.length > MAX_PASSWORD_LENGTH
    ) {
        return { valid: false, value: null };
    }

    return {
        valid: true,
        value: password.trim() ? password : null,
    };
}

function renderPasswordForm(shortCode, { invalidPassword = false } = {}) {
    const action = `/${encodeURIComponent(shortCode)}/unlock`;
    const error = invalidPassword
        ? '<p role="alert" class="error">密碼錯誤</p>'
        : "";

    return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>短網址密碼保護</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; padding: 24px; background: #f7f7fb; color: #55566a; font-family: Inter, "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif; }
    main { width: min(100%, 420px); padding: 28px; border: 1px solid #dedee5; border-radius: 6px; background: white; }
    h1 { margin: 0 0 8px; font-size: 20px; color: #25202c; }
    p { margin: 0 0 18px; font-size: 14px; }
    label { display: block; margin-bottom: 6px; font-size: 14px; font-weight: 600; }
    input { width: 100%; height: 40px; padding: 0 12px; border: 1px solid #d3d3dc; border-radius: 2px; font: inherit; }
    button { width: 100%; height: 40px; margin-top: 14px; border: 0; border-radius: 2px; background: #25202c; color: white; font: inherit; cursor: pointer; }
    .error { margin: 10px 0 0; color: #dc2626; }
  </style>
</head>
<body>
  <main>
    <h1>此短網址受密碼保護</h1>
    <p>請輸入密碼後繼續前往連結。</p>
    <form method="post" action="${action}">
      <label for="password">密碼</label>
      <input id="password" name="password" type="password" maxlength="${MAX_PASSWORD_LENGTH}" autocomplete="current-password" required autofocus>
      ${error}
      <button type="submit">繼續</button>
    </form>
  </main>
</body>
</html>`;
}

export function createUrlRouter({
    database = pool,
    generateCode = generateShortCode,
    validateReachability = isUrlReachable,
    hashPasswordValue = hashPassword,
    verifyPasswordValue = verifyPassword,
} = {}) {
    const router = express.Router();

    router.post("/api/urls", async (req, res) => {
        const originalUrl = validateOriginalUrl(req.body.originalUrl);
        const password = normalizePassword(req.body.password);

        if (!originalUrl) {
            return res.status(400).json({ message: INVALID_URL_MESSAGE });
        }

        if (!password.valid) {
            return res.status(400).json({ message: INVALID_PASSWORD_MESSAGE });
        }

        if (!await validateReachability(originalUrl)) {
            return res.status(400).json({ message: UNREACHABLE_URL_MESSAGE });
        }

        let passwordHash = null;

        try {
            if (password.value !== null) {
                passwordHash = await hashPasswordValue(password.value);
            }
        } catch (error) {
            console.error("短網址密碼雜湊失敗：", error);
            return res.status(500).json({ message: INTERNAL_ERROR_MESSAGE });
        }

        for (let attempt = 0; attempt < MAX_INSERT_ATTEMPTS; attempt += 1) {
            const shortCode = generateCode();

            try {
                const { rows } = await database.query(
                    `
                        INSERT INTO urls (ori_url, short_code, password_hash, enabled)
                        VALUES ($1, $2, $3, TRUE)
                        RETURNING id, ori_url, short_code
                    `,
                    [originalUrl, shortCode, passwordHash],
                );
                const createdUrl = rows[0];

                return res.status(201).json({
                    id: createdUrl.id,
                    originalUrl: createdUrl.ori_url,
                    shortCode: createdUrl.short_code,
                    passwordProtected: passwordHash !== null,
                    isEnabled: true,
                });
            } catch (error) {
                const canRetry = error.code === "23505"
                    && attempt < MAX_INSERT_ATTEMPTS - 1;

                if (canRetry) {
                    continue;
                }

                console.error("建立短網址失敗：", error);
                return res.status(500).json({
                    message: INTERNAL_ERROR_MESSAGE,
                });
            }
        }
    });

    router.get("/:shortCode", async (req, res) => {
        try {
            const { rows } = await database.query(
                `
                    SELECT ori_url, password_hash, enabled
                    FROM urls
                    WHERE short_code = $1
                `,
                [req.params.shortCode],
            );

            if (rows.length === 0) {
                return res.status(404).json({ message: NOT_FOUND_MESSAGE });
            }

            if (rows[0].enabled === false) {
                return res.status(404).json({ message: DISABLED_MESSAGE });
            }

            if (rows[0].password_hash) {
                res.set("Cache-Control", "no-store");
                return res.status(200).type("html").send(
                    renderPasswordForm(req.params.shortCode),
                );
            }

            return res.redirect(302, rows[0].ori_url);
        } catch (error) {
            console.error("解析短網址失敗：", error);
            return res.status(500).json({ message: INTERNAL_ERROR_MESSAGE });
        }
    });

    router.patch("/api/urls/:shortCode", async (req, res) => {
        const { isEnabled } = req.body ?? {};

        if (typeof isEnabled !== "boolean") {
            return res.status(400).json({ message: "啟用狀態格式錯誤" });
        }

        try {
            const { rows } = await database.query(
                `
                    UPDATE urls
                    SET enabled = $1
                    WHERE short_code = $2
                    RETURNING short_code, enabled
                `,
                [isEnabled, req.params.shortCode],
            );

            if (rows.length === 0) {
                return res.status(404).json({ message: NOT_FOUND_MESSAGE });
            }

            return res.json({
                shortCode: rows[0].short_code,
                isEnabled: rows[0].enabled,
            });
        } catch (error) {
            console.error("更新短網址狀態失敗：", error);
            return res.status(500).json({ message: INTERNAL_ERROR_MESSAGE });
        }
    });

    router.post(
        "/:shortCode/unlock",
        express.urlencoded({ extended: false }),
        async (req, res) => {
            res.set("Cache-Control", "no-store");

            try {
                const { rows } = await database.query(
                    `
                        SELECT ori_url, password_hash, enabled
                        FROM urls
                        WHERE short_code = $1
                    `,
                    [req.params.shortCode],
                );

                if (rows.length === 0) {
                    return res.status(404).json({
                        message: NOT_FOUND_MESSAGE,
                    });
                }

                if (rows[0].enabled === false) {
                return res.status(404).json({ message: "此短網址已停用" });
                }

                if (!rows[0].password_hash) {
                    return res.redirect(302, rows[0].ori_url);
                }

                const submittedPassword = typeof req.body.password === "string"
                    && req.body.password.length <= MAX_PASSWORD_LENGTH
                    ? req.body.password
                    : "";
                const passwordMatches = await verifyPasswordValue(
                    submittedPassword,
                    rows[0].password_hash,
                );

                if (!passwordMatches) {
                    return res.status(401).type("html").send(
                        renderPasswordForm(req.params.shortCode, {
                            invalidPassword: true,
                        }),
                    );
                }

                return res.redirect(302, rows[0].ori_url);
            } catch (error) {
                console.error("驗證短網址密碼失敗：", error);
                return res.status(500).json({
                    message: INTERNAL_ERROR_MESSAGE,
                });
            }
        },
    );

    return router;
}

export default createUrlRouter();
