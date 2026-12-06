import { describe, expect, it } from "vitest";
import { databaseAdapter } from "./db-adapter";

const URL = "postgresql://user@localhost:5432/db";

describe("databaseAdapter", () => {
  it("uses Neon's adapter when DATABASE_ADAPTER is unset, as production does", () => {
    const adapter = databaseAdapter({ DATABASE_URL: URL });
    expect(adapter.adapterName).toBe("@prisma/adapter-neon");
  });

  it("uses the pg adapter over TCP when DATABASE_ADAPTER is pg", () => {
    const adapter = databaseAdapter({
      DATABASE_URL: URL,
      DATABASE_ADAPTER: "pg",
    });
    expect(adapter.adapterName).toBe("@prisma/adapter-pg");
  });

  it.each(["", "neon", "PG", "postgres"])(
    "refuses DATABASE_ADAPTER=%j, naming the variable",
    (value) => {
      expect(() =>
        databaseAdapter({ DATABASE_URL: URL, DATABASE_ADAPTER: value }),
      ).toThrow(/DATABASE_ADAPTER/);
    },
  );

  it("refuses a missing DATABASE_URL with either adapter", () => {
    expect(() => databaseAdapter({})).toThrow(/DATABASE_URL is not set/);
    expect(() => databaseAdapter({ DATABASE_ADAPTER: "pg" })).toThrow(
      /DATABASE_URL is not set/,
    );
  });

  it("never puts the URL in an error message", () => {
    // A real URL would carry a password; the host stands in for it here.
    const url = "postgresql://user@private-host-marker:5432/db";
    expect(() =>
      databaseAdapter({ DATABASE_URL: url, DATABASE_ADAPTER: "mysql" }),
    ).toThrow(
      expect.objectContaining({
        message: expect.not.stringContaining("private-host-marker"),
      }),
    );
  });
});
