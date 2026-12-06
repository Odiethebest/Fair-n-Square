import { describe, expect, it } from "vitest";
import {
  generateInviteToken,
  hashInviteToken,
  INVITE_TOKEN_BYTES,
  INVITE_TOKEN_PATTERN,
} from "@/server/invite-token";

const SAMPLES = 200;

describe("generateInviteToken", () => {
  it("encodes INVITE_TOKEN_BYTES random bytes (at least 128 bits) as base64url", () => {
    expect(INVITE_TOKEN_BYTES * 8).toBeGreaterThanOrEqual(128);
    for (let i = 0; i < SAMPLES; i += 1) {
      const { token } = generateInviteToken();
      expect(token).toMatch(INVITE_TOKEN_PATTERN);
      expect(Buffer.from(token, "base64url")).toHaveLength(INVITE_TOKEN_BYTES);
    }
  });

  it("gives a different token each time", () => {
    const tokens = new Set(
      Array.from({ length: SAMPLES }, () => generateInviteToken().token),
    );
    expect(tokens.size).toBe(SAMPLES);
  });

  it("returns the hash of the token it returns", () => {
    const { token, tokenHash } = generateInviteToken();
    expect(tokenHash).toBe(hashInviteToken(token));
    expect(tokenHash).not.toContain(token);
  });
});

describe("hashInviteToken", () => {
  it("is SHA-256 in hex", () => {
    // The FIPS 180-2 test vector for "abc".
    expect(hashInviteToken("abc")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });
});

describe("INVITE_TOKEN_PATTERN", () => {
  it.each([
    ["one character short", "a".repeat(42)],
    ["one character long", "a".repeat(44)],
    ["padded", `${"a".repeat(42)}=`],
    ["standard base64", `${"a".repeat(42)}+`],
    ["a path", `${"a".repeat(42)}/`],
  ])("rejects a token %s", (_label, token) => {
    expect(token).not.toMatch(INVITE_TOKEN_PATTERN);
  });
});
