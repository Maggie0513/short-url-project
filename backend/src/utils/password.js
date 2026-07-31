import {
    randomBytes,
    scrypt as scryptCallback,
    timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

const scrypt = promisify(scryptCallback);
const SALT_BYTES = 16;
const KEY_BYTES = 64;
const HASH_PREFIX = "scrypt";

export async function hashPassword(password) {
    const salt = randomBytes(SALT_BYTES);
    const derivedKey = await scrypt(password, salt, KEY_BYTES);

    return [
        HASH_PREFIX,
        salt.toString("hex"),
        derivedKey.toString("hex"),
    ].join("$");
}

export async function verifyPassword(password, storedHash) {
    if (typeof password !== "string" || typeof storedHash !== "string") {
        return false;
    }

    const [prefix, saltHex, hashHex, extra] = storedHash.split("$");

    if (
        prefix !== HASH_PREFIX
        || extra !== undefined
        || !/^[0-9a-f]{32}$/i.test(saltHex ?? "")
        || !/^[0-9a-f]{128}$/i.test(hashHex ?? "")
    ) {
        return false;
    }

    const expectedHash = Buffer.from(hashHex, "hex");
    const actualHash = await scrypt(
        password,
        Buffer.from(saltHex, "hex"),
        expectedHash.length,
    );

    return actualHash.length === expectedHash.length
        && timingSafeEqual(actualHash, expectedHash);
}
