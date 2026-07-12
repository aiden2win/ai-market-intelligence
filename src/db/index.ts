import * as schema from "./schema";

/**
 * DB 클라이언트 (지연 초기화 — 빌드 타임 크래시 방지).
 * - DATABASE_URL 있음: Neon serverless (프로덕션/프리뷰)
 * - 없음 + 개발/테스트: PGlite 임베디드 Postgres (파일 또는 인메모리)
 *   → 계정 승인 전에도 전체 파이프라인을 로컬에서 실행·테스트할 수 있다.
 */

// 드라이버가 달라도 쿼리 표면은 동일하다 (drizzle pg dialect)
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Db = any;

// Next dev는 페이지/라우트를 별도 모듈 그래프로 컴파일하므로
// 모듈 스코프 싱글턴이 분리될 수 있다 → globalThis에 캐시 (특히 PGlite 단일 인스턴스 보장)
const registry = globalThis as unknown as {
  __amiDb?: Db | null;
  __amiPgliteReady?: Promise<void> | null;
};

export function isUsingPglite(): boolean {
  return !process.env.DATABASE_URL;
}

export async function getDb(): Promise<Db> {
  if (registry.__amiDb) {
    if (registry.__amiPgliteReady) await registry.__amiPgliteReady;
    return registry.__amiDb;
  }

  if (process.env.DATABASE_URL) {
    const { neon } = await import("@neondatabase/serverless");
    const { drizzle } = await import("drizzle-orm/neon-http");
    const sql = neon(process.env.DATABASE_URL);
    registry.__amiDb = drizzle(sql, { schema });
    return registry.__amiDb;
  }

  if (process.env.NODE_ENV === "production" && !process.env.ALLOW_PGLITE) {
    throw new Error("DATABASE_URL is not set");
  }

  // 로컬 개발/테스트용 임베디드 Postgres
  const { PGlite } = await import("@electric-sql/pglite");
  const { drizzle } = await import("drizzle-orm/pglite");
  const dataDir = process.env.PGLITE_DATA_DIR; // undefined → in-memory
  const client = new PGlite(dataDir);
  registry.__amiDb = drizzle(client, { schema });
  registry.__amiPgliteReady = applyLocalSchema(client);
  await registry.__amiPgliteReady;
  return registry.__amiDb;
}

/** 테스트에서 격리된 새 인스턴스가 필요할 때 사용 */
export function resetDbForTests(): void {
  registry.__amiDb = null;
  registry.__amiPgliteReady = null;
}

/** PGlite에는 마이그레이션 파일 대신 스키마 DDL을 직접 적용한다 */
async function applyLocalSchema(client: { exec(sql: string): Promise<unknown> }): Promise<void> {
  await client.exec(LOCAL_DDL);
}

export const LOCAL_DDL = `
CREATE TABLE IF NOT EXISTS editions (
  id SERIAL PRIMARY KEY,
  edition_date TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'processing',
  briefing JSONB,
  stats JSONB,
  generated_at TIMESTAMPTZ,
  scheduled_publish_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS editions_date_unique ON editions (edition_date);

CREATE TABLE IF NOT EXISTS news_items (
  id SERIAL PRIMARY KEY,
  external_id TEXT NOT NULL,
  edition_date TEXT NOT NULL,
  batch_id TEXT NOT NULL,
  title TEXT NOT NULL,
  title_ko TEXT,
  summary TEXT NOT NULL,
  key_points JSONB NOT NULL DEFAULT '[]',
  business_impact TEXT,
  affected_markets JSONB NOT NULL DEFAULT '[]',
  watch_points TEXT,
  source_url TEXT NOT NULL,
  canonical_url TEXT NOT NULL,
  source_name TEXT NOT NULL,
  source_feed_url TEXT,
  author TEXT,
  source_type TEXT NOT NULL,
  region TEXT NOT NULL DEFAULT 'global',
  category TEXT NOT NULL,
  signals JSONB NOT NULL DEFAULT '[]',
  companies JSONB NOT NULL DEFAULT '[]',
  people JSONB NOT NULL DEFAULT '[]',
  technologies JSONB NOT NULL DEFAULT '[]',
  keywords JSONB NOT NULL DEFAULT '[]',
  published_at TIMESTAMPTZ,
  collected_at TIMESTAMPTZ NOT NULL,
  importance_score INTEGER NOT NULL DEFAULT 0,
  source_reliability INTEGER NOT NULL DEFAULT 50,
  summary_confidence INTEGER NOT NULL DEFAULT 50,
  confidence_level TEXT NOT NULL DEFAULT 'reported',
  image_url TEXT,
  dup_group_id TEXT NOT NULL,
  is_representative BOOLEAN NOT NULL DEFAULT true,
  related_urls JSONB NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'ready',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS news_canonical_edition_unique ON news_items (canonical_url, edition_date);
CREATE INDEX IF NOT EXISTS news_edition_idx ON news_items (edition_date);
CREATE INDEX IF NOT EXISTS news_status_idx ON news_items (status);
CREATE INDEX IF NOT EXISTS news_category_idx ON news_items (category);
CREATE INDEX IF NOT EXISTS news_importance_idx ON news_items (importance_score);

CREATE TABLE IF NOT EXISTS ingest_runs (
  id SERIAL PRIMARY KEY,
  run_id TEXT NOT NULL,
  edition_date TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'ingest',
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ,
  items_received INTEGER NOT NULL DEFAULT 0,
  items_inserted INTEGER NOT NULL DEFAULT 0,
  items_duplicate INTEGER NOT NULL DEFAULT 0,
  items_rejected INTEGER NOT NULL DEFAULT 0,
  scheduled_publish_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  timings JSONB NOT NULL DEFAULT '{}',
  errors JSONB NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'running'
);
CREATE UNIQUE INDEX IF NOT EXISTS ingest_runs_run_id_unique ON ingest_runs (run_id);
CREATE INDEX IF NOT EXISTS ingest_runs_edition_idx ON ingest_runs (edition_date);
`;
