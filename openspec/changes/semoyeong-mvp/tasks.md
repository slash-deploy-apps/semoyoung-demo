## 1. 기반: 의존성 · 환경변수 · 인증 활성화

- [x] 1.1 `openai`, `@react-pdf/renderer` 의존성 추가 (`pnpm add`). `package.json`
- [x] 1.2 환경변수 파일 정비: `.env.example`에 `OPENAI_API_KEY`(빈값=mock), `OPENAI_BASE_URL`(선택), `OPENAI_MODEL`(기본 gpt-4o-mini), `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DATABASE_URL` 정리. (env 파일들)
- [x] 1.3 better-auth 이메일/비밀번호 로그인·회원가입 라우트 추가: `/login`, `/signup`. `app/routes/login.tsx`, `app/routes/signup.tsx`, `app/routes.ts`
- [x] 1.4 로그인 가드 유틸: 세션 없으면 `/login`으로 redirect하는 `requireUser(request)`. `app/lib/auth-guard.server.ts`

## 2. 데이터 모델 (Drizzle)

- [x] 2.1 `material_set`, `study_item`, `question` 테이블 + 관계 + 인덱스 정의. `app/db/schema.ts`
- [x] 2.2 `db:push`로 스키마 반영, 생성 확인. (마이그레이션/DB)
- [x] 2.3 자료 세트 저장/조회/삭제 데이터 접근 함수(userId 스코프, 트랜잭션 저장). `app/lib/material.server.ts`

## 3. AI 생성 계층 (TDD)

- [x] 3.1 [TEST] 생성 결과 zod 스키마 검증 테스트. `app/lib/ai/schema.test.ts`
- [x] 3.2 생성 결과 zod 스키마 + 타입 정의(study/questions/choices/answer/explanation/reviewFlags). `app/lib/ai/schema.ts`
- [x] 3.3 [TEST] mock 생성기 테스트: 동일 입력→결정적 출력, 선택 유형만 생성, 문항수 상한. `app/lib/ai/mock.server.test.ts`
- [x] 3.4 결정적 mock 생성기(지문 문장 기반 빈칸/순서배열/어휘). `app/lib/ai/mock.server.ts`
- [x] 3.5 [TEST] 자동 검수 테스트: 정답 중복→`answer_not_unique`, 원문 변형→`passage_mutated`, 근거 없음→`no_passage_evidence`. `app/lib/ai/review.server.test.ts`
- [x] 3.6 자동 검수기(reviewFlags 부여, 차단 아님). `app/lib/ai/review.server.ts`
- [x] 3.7 프롬프트 빌더(원문 보존·정답 유일·지문 근거·서술형 채점기준 지시). `app/lib/ai/prompt.ts`
- [x] 3.8 OpenAI 호환 클라이언트 + live/mock 모드 판정. `app/lib/ai/client.server.ts`
- [x] 3.9 [TEST] generate 오케스트레이션 테스트(mock 모드 end-to-end: 파싱→검수→형태). `app/lib/ai/generate.server.test.ts`
- [x] 3.10 `generateMaterialSet(input)` 오케스트레이션(live/mock 분기, zod 파싱, 검수, 에러 처리). `app/lib/ai/generate.server.ts`

## 4. 생성 화면 · 흐름

- [x] 4.1 `/generate` 라우트 등록 + 로그인 가드 loader. `app/routes.ts`, `app/routes/generate.tsx`
- [x] 4.2 지문 입력 폼 UI(Textarea/Select 난이도/Checkbox 유형/문항수/Switch 학습자료/제출 버튼·로딩). `app/routes/generate.tsx`
- [x] 4.3 [TEST] 생성 action 입력 검증 테스트(짧은 지문 거부, 비로그인 redirect). `app/routes/generate.test.ts`
- [x] 4.4 생성 action: 검증→`generateMaterialSet`→트랜잭션 저장→`/sets/:id` redirect, 에러 시 폼에 한국어 메시지. `app/routes/generate.tsx`

## 5. 결과 보기 (문제지/해설지)

- [x] 5.1 `/sets/:id` 라우트 등록 + loader(userId 스코프, 없으면 404). `app/routes.ts`, `app/routes/sets.$id.tsx`
- [x] 5.2 결과 화면: 메타 카드 + Tabs(문제지: 발문·보기만 / 해설지: 정답·해설·오답근거·학습자료·검수 Badge) + mock 배지. `app/routes/sets.$id.tsx`
- [x] 5.3 문항 렌더 컴포넌트(유형별 표시, choices/answer/explanation). `app/components/question-view.tsx`

## 6. PDF 분리 출력

- [x] 6.1 한글 폰트 ttf를 `public/`에 배치하고 `Font.register`. `public/NanumGothic-Regular.ttf`, `app/lib/pdf/fonts.ts`
- [x] 6.2 PDF 문서 컴포넌트(@react-pdf/renderer): student/teacher variant(정답·해설·오답근거·학습자료 분리). `app/routes/sets.$id.pdf.tsx`
- [x] 6.3 `/sets/:id/pdf` 리소스 라우트(`?variant=student|teacher`, userId 스코프, 404 가드, 스트림 응답). `app/routes.ts`, `app/routes/sets.$id.pdf.tsx`
- [x] 6.4 결과 화면에 학생용/강사용 PDF 다운로드 버튼 2개 연결. `app/routes/sets.$id.tsx`

## 7. 보관함

- [x] 7.1 `/library` 라우트 등록 + loader(본인 set 최신순). `app/routes.ts`, `app/routes/library.tsx`
- [x] 7.2 보관함 UI(Card 그리드: 제목·생성일·문항수·모델배지, 열기/삭제). `app/routes/library.tsx`
- [x] 7.3 [TEST] 삭제 action 테스트(본인 삭제 성공, 타인 set 404). `app/routes/library.test.ts`
- [x] 7.4 삭제 action(cascade 삭제, userId 스코프). `app/routes/library.tsx`

## 8. 랜딩 · 마무리

- [x] 8.1 `/` 랜딩: 세모영 AI 소개 + "지문으로 문제 만들기" CTA + 로그인 상태/보관함 진입, 헤더 네비. `app/routes/_index.tsx`
- [x] 8.2 전체 타입체크/린트/테스트 통과(`pnpm check`, `pnpm lint`, `pnpm test:run`). (검증)
- [x] 8.3 `.slash/project.json` devServers(port 3000) 설정 + 미리보기 확인. `.slash/project.json`
- [x] 8.4 git commit.
