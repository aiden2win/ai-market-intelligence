import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // PGlite(로컬 개발용 임베디드 Postgres)는 WASM 자산을 파일시스템에서 직접 로드하므로
  // 서버 번들에 포함하지 않고 node_modules에서 그대로 require한다.
  serverExternalPackages: ["@electric-sql/pglite"],
};

export default nextConfig;
