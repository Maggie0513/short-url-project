import express from "express";
import pool from "../config/db.js";
import generateShortCode from "../utils/generateShortCode.js";

const router = express.Router();
const MAX_INSERT_ATTEMPTS = 5;
const INVALID_URL_MESSAGE = "originalUrl must be a valid HTTP or HTTPS URL";
const INTERNAL_ERROR_MESSAGE = "Internal server error";
const NOT_FOUND_MESSAGE = "Short URL not found";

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

router.post("/api/urls", async (req, res) => {
    const originalUrl = validateOriginalUrl(req.body.originalUrl);

    if (!originalUrl) {
        return res.status(400).json({ message: INVALID_URL_MESSAGE });
    }

    for (let attempt = 0; attempt < MAX_INSERT_ATTEMPTS; attempt += 1) {
        const shortCode = generateShortCode();

        try {
            const { rows } = await pool.query(
                `
                    INSERT INTO urls (ori_url, short_code)
                    VALUES ($1, $2)
                    RETURNING id, ori_url, short_code
                `,
                [originalUrl, shortCode],
            );
            const createdUrl = rows[0];

            return res.status(201).json({
                id: createdUrl.id,
                originalUrl: createdUrl.ori_url,
                shortCode: createdUrl.short_code,
            });
        } catch (error) {
            const canRetry = error.code === "23505"
                && attempt < MAX_INSERT_ATTEMPTS - 1;

            if (canRetry) {
                continue;
            }

            console.error("Failed to create short URL:", error);
            return res.status(500).json({ message: INTERNAL_ERROR_MESSAGE });
        }
    }
});

router.get("/:shortCode", async (req, res) => {
    try {
        const { rows } = await pool.query(
            `
                SELECT ori_url
                FROM urls
                WHERE short_code = $1
            `,
            [req.params.shortCode],
        );

        if (rows.length === 0) {
            return res.status(404).json({ message: NOT_FOUND_MESSAGE });
        }

        return res.redirect(302, rows[0].ori_url);
    } catch (error) {
        console.error("Failed to resolve short URL:", error);
        return res.status(500).json({ message: INTERNAL_ERROR_MESSAGE });
    }
});

export default router;
