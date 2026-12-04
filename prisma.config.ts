import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    // `npm run db:seed`: rebuilds only the demo event (#40).
    seed: "node prisma/seed.mts",
  },
  datasource: {
    url: env("DATABASE_URL_UNPOOLED"),
  },
});
