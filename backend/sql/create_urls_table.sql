CREATE TABLE IF NOT EXISTS urls (
    id SERIAL PRIMARY KEY,
    ori_url TEXT NOT NULL,
    short_code VARCHAR(20) NOT NULL UNIQUE,
    password_hash TEXT,
    enabled BOOLEAN NOT NULL DEFAULT TRUE
);
