## Context

프로젝트는 React Router v7(framework mode) + better-auth + Drizzle/SQLite 보일러플레이트 상태이며, 기획서 내용은 아직 구현되지 않았다. 본 MVP는 강사가 "지문 입력 → 학습자료·문제·해설 생성 → 화면 확인 → PDF 분리 출력 → 보관함 저장"을 끝까지 경험하도록 만든다.

기존 코드 자산:

- `app/db/schema.ts`: better-auth용 `user/session/account/verification`, 미사용 `todos`.
- `app/lib/db.server.ts`: Drizzle DB 핸들. `app/lib/auth.server.ts`: better-auth 서버. `app/lib/auth-client.ts`: 클라이언트.
- `app/routes.ts`: 라우트 등록. `app/lib/env.server.ts`: `.env.local` 로더.
- shadcn/ui 컴포넌트 전체가 `app/components/ui/`에 존재.

## Goals / Non-Goals

**Goals:**

- 지문 텍스트 입력 → 풀세트(학습자료 + 객관식 + 서술형 + 해설) 자동 생성.
- 내신형 품질 자동 검수(정답 유일성·지문 근거성·원문 보존·서술형 채점기준).
- 학생용 문제지 / 강사용 해설지 화면 분리 + PDF 분리 출력.
- 로그인 사용자별 보관함 저장·재열람.
- API 키 없이도 mock으로 전체 흐름 시연 가능(키 있으면 실제 AI).

**Non-Goals:**

- 기출 사진 OCR/학교별 출제 프로필/동형 모의고사(2단계).
- 학원 SaaS(계정관리·반별·학생별 오답)·결제/구독/크레딧·출판 연계.
- 영어 외 과목/시험 확장, 모바일 앱.

## Decisions

### D1. AI 생성 계층 — 단일 서버 모듈 + 구조화 출력 + mock 폴백

`app/lib/ai/` 아래에 생성 로직을 둔다. 핵심은 **하나의 AI 호출로 풀세트를 구조화 JSON으로 받는다**(분석·문제·해설을 한 번에). 이유: 지문당 호출 수를 줄여 비용·지연을 통제(기획서 §17 비용 리스크).

- `app/lib/ai/client.server.ts`: OpenAI 호환 클라이언트. `OPENAI_API_KEY` 존재 여부로 `live`/`mock` 모드 결정. `OPENAI_BASE_URL`, `OPENAI_MODEL`(기본 `gpt-4o-mini`) 지원.
- `app/lib/ai/schema.ts`: zod 스키마로 생성 결과 형태를 정의(런타임 검증). 타입은 여기서 export.
- `app/lib/ai/prompt.ts`: 시스템/유저 프롬프트 빌더. "원문 보존, 정답 유일, 지문 근거, 오답 타당, 서술형 채점기준 명시"를 강하게 지시.
- `app/lib/ai/generate.server.ts`: `generateMaterialSet(input)` — 프롬프트 구성 → live면 API 호출(JSON 응답 강제) → mock이면 `mock.ts` 사용 → zod 파싱 → 검수(`review.ts`) → 결과 반환.
- `app/lib/ai/mock.server.ts`: 입력 지문에서 결정적으로 어휘/문장/문항을 만들어내는 mock. 실제 영어 문장 토큰 기반으로 그럴듯하게 구성(빈칸·순서배열 등은 지문 문장을 실제로 변형).
- `app/lib/ai/review.server.ts`: 생성물 자동 검수. 각 문항에 `reviewFlags[]` 부여(예: `answer_not_unique`, `no_passage_evidence`, `passage_mutated`). 검수는 차단이 아니라 **경고 플래그** — 강사가 판단하도록 노출(기획서 §17 "전문가 검수 병행").

### D2. 데이터 모델 (Drizzle, SQLite)

`app/db/schema.ts`에 추가:

```
material_set
  id            text pk (uuid)
  userId        text -> user.id (index)
  title         text            // 사용자 입력 또는 지문 첫 줄에서 자동
  passage       text            // 원문 지문
  sourceLabel   text nullable   // "교과서 3과" 등 출처 메모
  difficulty    text            // 'basic' | 'standard' | 'advanced'
  includeStudy  integer(bool)   // 학습자료 포함 여부
  model         text            // 'mock' | 실제 모델명
  createdAt     integer(ts)

study_item   // 학습자료 항목 (어휘/직독직해/요지/요약)
  id          text pk
  setId       text -> material_set.id (index, cascade)
  kind        text   // 'vocab' | 'translation' | 'theme' | 'summary'
  orderIndex  integer
  payload     text   // JSON (kind별 구조)

question
  id          text pk
  setId       text -> material_set.id (index, cascade)
  orderIndex  integer
  type        text   // 'blank'|'theme'|'title'|'gist'|'grammar'|'ordering'|'insertion'|'match'|'mismatch'|'writing'
  format      text   // 'mcq' | 'short_answer'
  prompt      text
  choices     text nullable  // JSON string[] (mcq만)
  answer      text           // mcq: 정답 인덱스/기호, writing: 모범답안
  explanation text
  rationale   text nullable  // 오답 근거 JSON
  reviewFlags text nullable  // JSON string[]
```

저장은 자료 세트 생성 완료 시 트랜잭션으로 한 번에 insert.

### D3. 라우트 구조 (React Router v7 framework mode)

`app/routes.ts`에 등록:

| path                | 파일                                    | 역할                                                           |
| ------------------- | --------------------------------------- | -------------------------------------------------------------- | --------- |
| `/`                 | `routes/_index.tsx`                     | 랜딩 + "지문으로 문제 만들기" CTA, 로그인 상태 반영            |
| `/login`, `/signup` | `routes/login.tsx`, `routes/signup.tsx` | better-auth 이메일/비번                                        |
| `/generate`         | `routes/generate.tsx`                   | 지문 입력 폼(loader: 로그인 가드 / action: 생성→저장→redirect) |
| `/library`          | `routes/library.tsx`                    | 보관함 목록(loader: userId로 set 목록)                         |
| `/sets/:id`         | `routes/sets.$id.tsx`                   | 결과 보기, 문제지/해설지 탭, PDF 버튼                          |
| `/sets/:id/pdf`     | `routes/sets.$id.pdf.tsx`               | PDF 리소스 라우트(`?variant=student                            | teacher`) |

- 생성은 `/generate`의 **action**에서 서버사이드로 수행(클라이언트에 API 키 노출 금지).
- 모든 데이터 접근은 `userId` 스코프로 제한(타 사용자 set 접근 차단 → 404).

### D4. 생성 흐름

```mermaid
sequenceDiagram
    participant U as 강사(브라우저)
    participant G as /generate action (서버)
    participant AI as ai/generate.server
    participant DB as SQLite

    U->>G: 지문 + 옵션 제출
    G->>G: zod로 입력 검증(길이/옵션)
    G->>AI: generateMaterialSet(input)
    AI->>AI: live? OpenAI 호출 : mock 생성
    AI->>AI: zod 파싱 + 자동 검수(reviewFlags)
    AI-->>G: { study[], questions[] }
    G->>DB: material_set + study_item + question 트랜잭션 저장
    G-->>U: redirect /sets/:id
```

### D5. PDF 출력

서버 리소스 라우트에서 생성. `@react-pdf/renderer`로 React 컴포넌트를 PDF 스트림으로 렌더(허용 스택 내 순수 JS, 외부 브라우저 불필요).

- `variant=student`: 문제만(정답·해설 제외). `variant=teacher`: 정답·해설·오답근거·검수 플래그 포함.
- 한글 폰트 임베드 필요(NanumGothic 등 `public/fonts/`에 ttf 배치 후 `Font.register`).
- 파일명: `세모영_{title}_{student|teacher}.pdf`.

### D6. UI 구성 (shadcn/ui, 기존 디자인 토큰 사용)

- `/generate`: `Textarea`(지문), `Select`(난이도), 문제 유형 `Checkbox` 그룹, 문항 수 `Slider`/`Input`, 학습자료 `Switch`, 제출 `Button`(로딩 상태). 생성 중 스켈레톤/스피너.
- `/sets/:id`: 상단 메타 카드 + `Tabs`(문제지/해설지) + 우상단 PDF 분리 다운로드 버튼 2개. 검수 플래그는 `Badge`(teacher 탭에서만)로 노출.
- `/library`: `Card` 그리드(제목·생성일·문항수·모델배지), 열기/삭제.
- `designDocs=false`(project.json)이며 기존 shadcn 토큰을 그대로 쓰는 표준 폼/탭 UI라 별도 Interface-Designer 라운드 없이 진행 가능. 한국어 카피.

## Risks / Trade-offs

- **AI 품질 한계**(기획서 §17): 단일 호출 구조화 출력은 빠르지만 문항 품질 편차 가능 → 자동 검수 플래그 + teacher 탭 노출로 강사가 최종 판단. 차단하지 않음.
- **mock 모드 현실성**: mock은 "흐름 시연"용이며 교육적 정답 보장 안 함 → UI에 `mock` 배지 명시.
- **PDF 한글 폰트**: 폰트 미임베드 시 한글 깨짐 → 폰트 ttf를 `public/fonts/`에 포함하는 것을 task에 명시.
- **비용**(기획서 §17): live 모드 토큰 비용은 기본 모델(`gpt-4o-mini`)과 문항 수 상한(예: 유형당 최대 5문항)으로 통제.
- **저작권**(기획서 §10·§17): 사용자가 업로드한 지문을 개인 수업 목적 분석으로만 처리. 본 MVP는 지문을 외부 배포하지 않으며 보관함은 본인만 접근.
