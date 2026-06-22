import { z } from 'zod';

// ── 학습자료 항목 스키마 ────────────────────────────────────────────────────

export const VocabPayloadSchema = z.object({
  word: z.string(),
  meaning: z.string(), // 한국어 뜻
  pos: z.string().optional(), // 품사
});

export const TranslationPayloadSchema = z.object({
  sentence: z.string(), // 원문 영어 문장
  translation: z.string(), // 한국어 직역
});

export const ThemePayloadSchema = z.object({
  topic: z.string(), // 주제
  gist: z.string(), // 요지
});

export const SummaryPayloadSchema = z.object({
  summary: z.string(), // 한 문장 요약 (한국어)
});

export const StudyItemSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('vocab'), payload: VocabPayloadSchema }),
  z.object({
    kind: z.literal('translation'),
    payload: TranslationPayloadSchema,
  }),
  z.object({ kind: z.literal('theme'), payload: ThemePayloadSchema }),
  z.object({ kind: z.literal('summary'), payload: SummaryPayloadSchema }),
]);

export type StudyItemData = z.infer<typeof StudyItemSchema>;

// ── 문항 스키마 ─────────────────────────────────────────────────────────────

export const MCQQuestionSchema = z.object({
  type: z.enum([
    'blank',
    'theme',
    'title',
    'gist',
    'grammar',
    'ordering',
    'insertion',
    'match',
    'mismatch',
  ]),
  format: z.literal('mcq'),
  prompt: z.string(),
  choices: z.array(z.string()).min(2).max(6),
  answer: z.string(), // 선택지 번호(1-based 문자열) 또는 기호
  explanation: z.string(), // 정답 해설
  rationale: z.record(z.string(), z.string()).optional(), // { "1": "...", "3": "..." } 오답 근거
});

export const WritingQuestionSchema = z.object({
  type: z.literal('writing'),
  format: z.literal('short_answer'),
  prompt: z.string(), // 발문 (조건 포함)
  choices: z.undefined().optional(),
  answer: z.string(), // 모범답안
  explanation: z.string(), // 채점 기준
  rationale: z.undefined().optional(),
});

export const QuestionSchema = z.discriminatedUnion('format', [
  MCQQuestionSchema,
  WritingQuestionSchema,
]);

export type QuestionData = z.infer<typeof QuestionSchema>;

// ── 전체 생성 결과 스키마 ───────────────────────────────────────────────────

export const GeneratedSetSchema = z.object({
  studyItems: z.array(StudyItemSchema),
  questions: z.array(QuestionSchema),
});

export type GeneratedSet = z.infer<typeof GeneratedSetSchema>;

// ── 생성 입력 스키마 ────────────────────────────────────────────────────────

export const QUESTION_TYPES = [
  'blank',
  'theme',
  'title',
  'gist',
  'grammar',
  'ordering',
  'insertion',
  'match',
  'mismatch',
  'writing',
] as const;

export type QuestionType = (typeof QUESTION_TYPES)[number];

export const GenerateInputSchema = z.object({
  passage: z
    .string()
    .min(1, '지문을 입력해 주세요.')
    .refine((v) => v.trim().split(/\s+/).filter(Boolean).length >= 20, {
      message: '지문이 너무 짧습니다. 최소 20단어 이상 입력해 주세요.',
    })
    .refine((v) => v.length <= 4000, {
      message: '지문이 너무 깁니다. 4000자 이하로 입력해 주세요.',
    }),
  difficulty: z.enum(['basic', 'standard', 'advanced']).default('standard'),
  questionTypes: z
    .array(z.enum(QUESTION_TYPES))
    .min(1, '문제 유형을 하나 이상 선택해 주세요.'),
  questionCount: z.coerce.number().int().min(1).max(5).default(3),
  includeStudy: z.boolean().default(true),
  sourceLabel: z.string().max(100).optional(),
  title: z.string().max(200).optional(),
});

export type GenerateInput = z.infer<typeof GenerateInputSchema>;
