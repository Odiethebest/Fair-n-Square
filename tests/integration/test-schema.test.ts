import { describe, expect, it } from "vitest";
import {
  assertTestSchemaName,
  newSchemaName,
  quoteIdent,
  requireTestDatabaseUrl,
  withSchema,
} from "./test-schema";

describe("requireTestDatabaseUrl", () => {
  it("fails without TEST_DATABASE_URL even when the app URLs are set", () => {
    const env = {
      DATABASE_URL: "postgresql://app@host/db",
      DATABASE_URL_UNPOOLED: "postgresql://app@host/db",
    };
    expect(() => requireTestDatabaseUrl(env)).toThrow(/TEST_DATABASE_URL/);
    expect(() =>
      requireTestDatabaseUrl({ ...env, TEST_DATABASE_URL: "" }),
    ).toThrow(/TEST_DATABASE_URL/);
  });

  it("returns TEST_DATABASE_URL", () => {
    expect(
      requireTestDatabaseUrl({ TEST_DATABASE_URL: "postgresql://t@h/db" }),
    ).toBe("postgresql://t@h/db");
  });
});

describe("schema names and identifiers", () => {
  it("builds it_<utc timestamp>_<hex>", () => {
    expect(
      newSchemaName(new Date("2026-12-03T04:05:06.789Z"), "0a1b2c3d"),
    ).toBe("it_20261203040506_0a1b2c3d");
  });

  it.each(["public", "it_x;drop", 'it_20261203040506_0a1b2c3"', "it_1_abc"])(
    "refuses %s as a test schema",
    (name) => {
      expect(() => assertTestSchemaName(name)).toThrow();
    },
  );

  it.each(['a"b', "a;b", "a b", "", "1a", "a".repeat(64)])(
    "refuses %j as an identifier",
    (name) => {
      expect(() => quoteIdent(name)).toThrow();
    },
  );

  it("quotes a plain identifier", () => {
    expect(quoteIdent("EventMember")).toBe('"EventMember"');
  });

  it("sets the schema parameter on the URL", () => {
    const url = withSchema(
      "postgresql://postgres@127.0.0.1:5432/test?sslmode=disable",
      "it_20261203040506_0a1b2c3d",
    );
    expect(new URL(url).searchParams.get("schema")).toBe(
      "it_20261203040506_0a1b2c3d",
    );
    expect(new URL(url).searchParams.get("sslmode")).toBe("disable");
  });
});
