import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { sessionSecret } from "./session-token";

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export function createTotpSecret(): string {
  const bytes = randomBytes(20);
  let bits = 0;
  let value = 0;
  let out = "";
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      out += ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}

function decodeBase32(secret: string): Buffer {
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const char of secret.toUpperCase().replace(/=+$/g, "")) {
    const index = ALPHABET.indexOf(char);
    if (index < 0) throw new Error("Invalid authenticator secret.");
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function totpAt(secret: string, counter: number): string {
  const msg = Buffer.alloc(8);
  msg.writeBigUInt64BE(BigInt(counter));
  const hash = createHmac("sha1", decodeBase32(secret)).update(msg).digest();
  const last = hash[hash.length - 1];
  if (last === undefined) throw new Error("Could not generate an authenticator code.");
  const offset = last & 15;
  const b0 = hash[offset];
  const b1 = hash[offset + 1];
  const b2 = hash[offset + 2];
  const b3 = hash[offset + 3];
  if (b0 === undefined || b1 === undefined || b2 === undefined || b3 === undefined) throw new Error("Could not generate an authenticator code.");
  const binary = ((b0 & 127) << 24) | ((b1 & 255) << 16) | ((b2 & 255) << 8) | (b3 & 255);
  return String(binary % 1_000_000).padStart(6, "0");
}

export function matchedTotpStep(secret: string, code: string, now = Date.now()): number | null {
  if (!/^\d{6}$/.test(code)) return null;
  const supplied = Buffer.from(code);
  const counter = Math.floor(now / 30_000);
  for (const drift of [-1, 0, 1]) {
    if (timingSafeEqual(supplied, Buffer.from(totpAt(secret, counter + drift)))) return counter + drift;
  }
  return null;
}

export const verifyTotp = (secret: string, code: string, now = Date.now()) => matchedTotpStep(secret, code, now) !== null;

function encryptionKey(): Buffer {
  return createHash("sha256").update(sessionSecret()).digest();
}

export function encryptTotpSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv, cipher.getAuthTag(), ciphertext].map((part) => part.toString("base64url")).join(".");
}

export function decryptTotpSecret(encrypted: string): string {
  const [ivText, tagText, ciphertextText, extra] = encrypted.split(".");
  if (!ivText || !tagText || !ciphertextText || extra !== undefined) throw new Error("Invalid encrypted authenticator secret.");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivText, "base64url"));
  decipher.setAuthTag(Buffer.from(tagText, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertextText, "base64url")), decipher.final()]).toString("utf8");
}

export function createRecoveryCodes(): string[] {
  return Array.from({ length: 8 }, () => randomBytes(10).toString("hex").toUpperCase().match(/.{1,5}/g)!.join("-"));
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code.replace(/-/g, "").toUpperCase()).digest("hex");
}
