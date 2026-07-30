import { randomBytes } from "node:crypto";

export default function generateShortCode() {
    return randomBytes(6).toString("base64url");
}
