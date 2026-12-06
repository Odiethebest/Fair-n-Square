import { createHash, randomBytes } from "node:crypto";

/**
 * Random bytes in each invite token: 256 bits, above the 128-bit minimum in
 * docs/claude/security.md.
 */
export const INVITE_TOKEN_BYTES = 32;

/** An unpadded base64url encoding of INVITE_TOKEN_BYTES bytes. */
export const INVITE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/**
 * A new invite token and the hash to store. The token goes into the link
 * shown once to the organizer and is never stored or logged.
 */
export function generateInviteToken(): { token: string; tokenHash: string } {
  const token = randomBytes(INVITE_TOKEN_BYTES).toString("base64url");
  return { token, tokenHash: hashInviteToken(token) };
}

/**
 * The stored form of a token: SHA-256, in hex. A fast unsalted hash is
 * enough because the token is 256 random bits, so it can't be guessed from
 * the hash; invites are looked up by this value.
 */
export function hashInviteToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
