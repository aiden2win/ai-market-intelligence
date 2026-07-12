# METHODOLOGY — 평가·분류 방법론

서비스 내 /methodology 페이지와 동일한 기준의 상세 버전입니다. 모든 로직은 코드로 관리됩니다 (`src/lib/scoring.ts`, `src/lib/dedupe.ts`, `src/lib/classify.ts`).

## 중요도 점수 (0~100) — 가중 합산

단일 AI 판단에 의존하지 않고 요소별 합산으로 계산합니다:

| 요소 | 최대 배점 | 계산 |
|---|---|---|
| 출처 신뢰도 | 20 | (신뢰도/100)×20 |
| 시그널 시장 영향력 | 30 | M&A·Funding·Policy Change·Technology Breakthrough=30 / Product Launch·Partnership·Infra·Enterprise=20 / 기타=8 |
| 관련 기업 영향력 | 20 | 주요 기업(OpenAI·Google·NVIDIA·삼성 등 목록) 포함=20 / 일반 기업=10 / 없음=4 |
| 최신성 | 15 | 48시간 이내 15점, 이후 시간당 0.3점 감쇠 |
| 복수 출처 교차 확인 | 10 | (출처 수−1)×5, 최대 10 |
| 수집 에이전트 판단 | 5 | OpenClaw importanceScore/100×5 (참고 요소로만) |

표시 등급: Critical ≥80, High ≥65, Medium ≥45, Low <45.

## 출처 신뢰도

유형 기본값(official/government 90, research 85, media 70, sns 45)에 개별 출처 보정(`SOURCE_RELIABILITY_OVERRIDES`)을 적용.

## 신뢰 구분 (사실/미확인 분리)

- `confirmed` 공식 발표 — official/government 출처
- `cross_checked` 복수 출처 확인 — 동일 사건 그룹에 출처 2곳 이상
- `reported` 단일 언론 보도 — media/research 단일 출처
- `observation` 업계 관측 — SNS·커뮤니티
- `unverified` 미확인 — 출처 불명

SNS발 루머는 공식 발표와 동일하게 취급하지 않으며, 중요도가 높아도 신뢰 구분 배지가 항상 함께 표시됩니다.

## 중복 제거·사건 그룹화

1. URL 정규화(utm 등 추적 파라미터·프래그먼트 제거, www/호스트 정규화) 후 동일 canonical URL 제거 — 정보가 더 충실한 쪽 유지.
2. 사건 그룹화(그리디 클러스터링): 제목 토큰 Jaccard 유사도(불용어 제외) ≥0.8이면 동일 사건. 0.55~0.8이면 기업 1곳 이상 겹침+72시간 이내일 때. 0.3 이상이면 기업 2곳 이상 겹침+48시간 이내일 때.
3. 대표 선정: 공식 발표 > 출처 신뢰도 > 원문 충실도(요약 길이) > 최초 보도. 나머지 기사는 삭제하지 않고 "동일 사건을 보도한 다른 출처"로 연결.

## 요약 충실도 (summaryConfidence)

내용의 사실성 점수가 아니라 **메타데이터 완결성** 지표입니다: 기본 50 + 요약 길이(80자 초과 +20) + 게시 시각 존재(+15) + 시사점 존재(+15).

## 요약·시사점의 한계

- 요약·비즈니스 시사점 초안은 OpenClaw 에이전트가 생성한 것을 사용하며, 웹서비스는 형식 검증만 수행합니다. 원문에 없는 수치·사실을 추가로 생성하지 않습니다.
- 한국어 제목(titleKo)은 에이전트가 제공할 때만 표시합니다 — 기계 번역으로 채우지 않습니다.
- 중요도·신뢰도는 참고 지표이며 투자 조언이 아닙니다.
