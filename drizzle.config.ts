import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    // drizzle-kit은 .env.local을 자동 로드하지 않는다.
    // 사용: npx tsx scripts/db-push.ts (env 로드 후 drizzle-kit 실행)
    url: process.env.DATABASE_URL ?? "",
  },
});
