# DATA_SOURCES — 수집 출처 목록

수집은 OpenClaw 뉴스 에이전트(ai-news-stand)가 수행하며, 모두 **공개 RSS/Atom 피드**입니다.
robots.txt 우회·로그인 우회·약관 위반 크롤링·유료 기사 전문 저장은 하지 않습니다. 기사에 대해 저장하는 것은 제목·메타데이터·짧은 요약·원문 링크뿐입니다.

## 현재 소스 (v1 — 에이전트 설정 기준)

| 출처 | 유형 | 표준 sourceType | 기본 신뢰도 |
|---|---|---|---|
| OpenAI News | 공식 블로그 | official | 92 |
| Google AI Blog | 공식 블로그 | official | 92 |
| TechCrunch AI | 기술 매체 | media | 75 |
| The Verge AI | 기술 매체 | media | 75 |
| Hacker News AI | 커뮤니티 | sns | 50 |
| DEV Community AI | 커뮤니티 | sns | 40 |

신뢰도 산정 기준은 [METHODOLOGY.md](METHODOLOGY.md)와 서비스의 /methodology 페이지에 공개되어 있습니다.

## 소스 추가 방법

1. **수집 측**: `~/Projects/ai-news-stand/scripts/fetch-sources.mjs`의 소스 목록에 RSS/Atom 피드 추가 (OpenClaw 에이전트 저장소).
2. **평가 측**: 이 저장소 `src/lib/taxonomy.ts`의 `SOURCE_RELIABILITY_OVERRIDES`에 신뢰도 보정값 추가 (없으면 유형 기본값 사용).
3. 새 sourceType이 필요하면 `SOURCE_TYPES`와 매핑(`src/lib/classify.ts` `mapSourceType`)을 확장.

## 확장 후보 (미구현)

- 국내 매체·네이버 뉴스 검색 RSS (국내 AI 산업 커버리지 확보)
- Anthropic News, Meta AI Blog, Microsoft AI Blog 등 공식 채널 추가
- arXiv cs.AI RSS (research 유형)
- 정부·규제기관 (과기정통부 보도자료 RSS 등 → government 유형)
- X/LinkedIn 공식 API — **provider adapter 방식으로만**: 자격 증명이 있을 때만 활성화하고, 없으면 비활성. 약관 위반 스크래핑은 하지 않는다.
