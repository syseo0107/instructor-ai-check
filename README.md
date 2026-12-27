# 강사 AI 노출 진단

**AI에게 강사를 물어보면, 내 이름이 나올까?**

수강생은 이제 검색 대신 AI에게 "좋은 강사 추천해 줘"라고 묻습니다. 영업 연락(아웃바운드)에 지친 개인 강사가 문의를 받는 쪽(인바운드)으로 가려면, AI 답에 이름이 나와야 합니다. 이 도구는 [GenRank.com](https://www.genrank.com/ko-kr) 데이터로 지금 내 위치를 보여 주고, AI가 읽는 곳에 무엇을 쌓을지 4주 계획으로 정리합니다.

- 배포 주소: https://uxdbea.com/instructor-ai-check/
- 데이터 출처: GenRank.com (AI 서비스 6곳에 매주 같은 질문을 하고 받은 답)

## 무엇을 보여 주나

이름(활동명), 강의 분야, 내 채널 주소(블로그·유튜브·브런치·홈페이지·강의 플랫폼)를 넣으면 다섯 가지를 보여 줍니다.

| 진단 | 내용 | 쓰는 데이터 |
|---|---|---|
| 1. AI 답에 내 이름이 나오나 | GenRank.com 순위, 어떤 질문에서 어느 AI가 몇 번째로 말했는지, 함께 나온 이름 | 카테고리 순위, 질문별 AI 답변 |
| 2. 내 분야에서 AI가 추천하는 이름 | 분야 질문들의 AI 답에 많이 나온 강사·플랫폼 | 질문별 AI 답변 |
| 3. AI가 읽는 곳과 내 채널 | 출처를 플랫폼별로 세고, 내 채널이 그 안에 있는지, 내 글이 인용됐는지 | 답변별 인용 출처(URL) |
| 4. AI가 인용한 글 | 인용된 글 목록과 제목 형식(숫자 목록형, 비교형, 추천·모음형 등) | 인용 출처 제목 |
| 5. 4주 실행 계획 | 이름 정리 → 비어 있는 플랫폼 → 인용되는 형식의 글 → 외부 언급 | 위 결과로 계산 |

- 분야별 페이지(`/field/…`)에서는 이름을 넣지 않아도 분야별 AI 추천 지도를 볼 수 있습니다.
- 결과는 링크로 공유하거나 진단서로 인쇄할 수 있습니다.
- 결과 맨 아래에 만든 사람 소개와 강의 문의 링크가 있습니다.
- 계산은 정해진 규칙으로 하며, AI가 지어낸 문장이나 숫자는 없습니다.
- 입력한 이름과 주소는 브라우저 안에서만 쓰고 어디에도 보내지 않습니다.
- 사이트 개선을 위해 방문 통계(Google Analytics 4)를 수집할 수 있습니다. 보내는 것은 유입 경로(UTM 포함 주소, `#` 뒷부분 제외)와 버튼 이벤트(분야, 채널 입력 개수, 이름 찾음 여부 등)뿐이며, 입력한 이름·채널 주소는 보내지 않습니다. Google 신호와 광고 개인화는 껐습니다.
- AI 답을 조작하는 방법(가짜 후기, 대가성 글, 위키 셀프 작성)은 권하지 않습니다.

## 쓰는 GenRank.com API

| 엔드포인트 | 쓰는 곳 |
|---|---|
| `GET /models` | AI 서비스 이름 |
| `GET /categories/{key}/rankings` | 강사 및 교육 인플루언서·인터넷 강의·디지털 크리에이터 순위 전체(내 이름 찾기) |
| `GET /categories/{key}/questions` | 분야별 질문 |
| `GET /questions/results` | 질문별 AI 6곳 답변: 언급된 이름과 순서, 인용 출처 |
| `GET /categories/{key}/citations` | 카테고리 인용 도메인과 많이 인용된 페이지 |

화면의 강사·플랫폼 이름, 질문, 카테고리는 모두 GenRank.com 해당 페이지로 연결됩니다.

## 직접 돌려 보기

Node.js 20.6 이상. 설치할 패키지는 없습니다.

```bash
cp .env.example .env    # GENRANK_API_KEY=grk_... (https://www.genrank.com/api-key)
npm run fetch           # 이번 주 데이터 → data/genrank.json (요청 약 18회)
npm run build           # 정적 사이트 → dist/
npm test                # 진단 규칙 확인
```

- 방문 통계를 켜려면 저장소 변수 `ANALYTICS_ID`에 GA4 측정 ID(`G-…`)를 넣습니다. 비워 두면 통계 코드가 들어가지 않습니다. 로컬에서는 `ANALYTICS_ID=G-… npm run build`.
- 수집하는 이벤트: `run_diagnosis`(field, channels, name_found, from_shared_link), `copy_result_link`, `print_report`, `field_card_click`, `view_field`, `genrank_click`(link_type), `maker_click`(link_type: 강의 문의 `contact`, 강사 소개 `about`).
- 저장소에 `GENRANK_API_KEY` 시크릿을 넣어 두면 GitHub Actions가 매주 화요일 오전에 새 데이터를 받아 다시 배포합니다.
- 사이트는 미리 받은 데이터로 만든 정적 페이지라 방문자가 늘어도 API를 부르지 않고, API 키가 브라우저에 노출되지 않습니다.

## 구조

```
data/fields.json         강의 분야와 GenRank.com 질문 연결
scripts/fetch-data.mjs   GenRank.com API → data/genrank.json
src/diagnose.mjs         진단 규칙 (브라우저·빌드·테스트 공용)
src/app.js               진단 화면
scripts/build.mjs        첫 화면, 분야별 페이지, sitemap
```

## 만들 때 쓴 도구

- Claude Code: 코드 작성과 화면·인쇄 점검을 함께 했습니다. 문제 정의(개인 강사의 인바운드 수요), 진단 항목과 실행 계획 설계, 최종 판단은 AI 활용 강사인 제가 했습니다.

## 데이터 이용

GenRank.com 데이터는 [이용약관 3조](https://www.genrank.com/terms#data-license)에 따라 출처를 밝히고 씁니다. 이 도구는 특정 강사나 플랫폼을 추천하지 않으며, GenRank.com이 이 진단을 보증한다는 뜻도 아닙니다.
