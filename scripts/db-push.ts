import { execSync } from "node:child_process";
import { loadEnv } from "./lib/env";

/** .env.local을 로드한 뒤 drizzle-kit push 실행 (스키마 → DB 반영) */
loadEnv();

if (!process.env.DATABASE_URL) {
  console.error("[db-push] DATABASE_URL이 없습니다. vercel env pull .env.local 후 다시 실행하세요.");
  process.exit(1);
}

execSync("npx drizzle-kit push", { stdio: "inherit", env: process.env });
