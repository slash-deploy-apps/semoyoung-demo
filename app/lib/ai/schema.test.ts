import { describe, it, expect } from 'vitest';
import { GeneratedSetSchema, GenerateInputSchema, QuestionSchema, StudyItemSchema } from './schema';

const SAMPLE_PASSAGE = `Technology plays an essential role in modern society. Research has demonstrated 
that individuals who develop effective strategies for using technology tend to achieve better outcomes. 
Various studies suggest that the approach we take to using technology can significantly enhance our 
ability to process information and contribute to overall community well-being.`;

describe('GenerateInputSchema', () => {
  it('accepts valid input', () => {
    const result = GenerateInputSchema.safeParse({
      passage: SAMPLE_PASSAGE,
      difficulty: 'standard',
      questionTypes: ['blank'],
      questionCount: 3,
      includeStudy: true,
    });
    expect(result.success).toBe(true);
  });

  it('rejects passage shorter than 20 words', () => {
    const result = GenerateInputSchema.safeParse({
      passage: 'Too short.',
      questionTypes: ['blank'],
    });
    expect(result.success).toBe(false);
    const errors = result.success ? [] : result.error.issues.map((i) => i.message);
    expect(errors.some((m) => m.includes('20단어'))).toBe(true);
  });

  it('rejects passage longer than 4000 chars', () => {
    const result = GenerateInputSchema.safeParse({
      passage: 'word '.repeat(900), // > 4000 chars
      questionTypes: ['blank'],
    });
    expect(result.success).toBe(false);
  });

  it('rejects empty questionTypes', () => {
    const result = GenerateInputSchema.safeParse({
      passage: SAMPLE_PASSAGE,
      questionTypes: [],
    });
    expect(result.success).toBe(false);
  });

  it('coerces questionCount from string', () => {
    const result = GenerateInputSchema.safeParse({
      passage: SAMPLE_PASSAGE,
      questionTypes: ['blank'],
      questionCount: '3',
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.questionCount).toBe(3);
  });

  it('caps questionCount at 5', () => {
    const result = GenerateInputSchema.safeParse({
      passage: SAMPLE_PASSAGE,
      questionTypes: ['blank'],
      questionCount: 10,
    });
    expect(result.success).toBe(false);
  });

  it('defaults difficulty to standard', () => {
    const result = GenerateInputSchema.safeParse({
      passage: SAMPLE_PASSAGE,
      questionTypes: ['blank'],
    });
    expect(result.success).toBe(true);
    if (result.success) expect(result.data.difficulty).toBe('standard');
  });
});

describe('QuestionSchema', () => {
  it('validates a valid MCQ', () => {
    const result = QuestionSchema.safeParse({
      type: 'blank',
      format: 'mcq',
      prompt: '빈칸에 들어갈 말로 가장 적절한 것은?',
      choices: ['A', 'B', 'C', 'D', 'E'],
      answer: '1',
      explanation: '정답 해설',
    });
    expect(result.success).toBe(true);
  });

  it('validates a valid short_answer question', () => {
    const result = QuestionSchema.safeParse({
      type: 'writing',
      format: 'short_answer',
      prompt: '조건에 맞게 서술하시오.',
      answer: '모범 답안',
      explanation: '채점 기준: 조건 충족 여부',
    });
    expect(result.success).toBe(true);
  });

  it('rejects MCQ with fewer than 2 choices', () => {
    const result = QuestionSchema.safeParse({
      type: 'blank',
      format: 'mcq',
      prompt: '빈칸에 들어갈 말은?',
      choices: ['only one'],
      answer: '1',
      explanation: '해설',
    });
    expect(result.success).toBe(false);
  });

  it('rejects unknown question type', () => {
    const result = QuestionSchema.safeParse({
      type: 'unknown_type',
      format: 'mcq',
      prompt: '발문',
      choices: ['A', 'B', 'C'],
      answer: '1',
      explanation: '해설',
    });
    expect(result.success).toBe(false);
  });
});

describe('StudyItemSchema', () => {
  it('validates vocab item', () => {
    const result = StudyItemSchema.safeParse({
      kind: 'vocab',
      payload: { word: 'essential', meaning: '필수적인', pos: '형용사' },
    });
    expect(result.success).toBe(true);
  });

  it('validates translation item', () => {
    const result = StudyItemSchema.safeParse({
      kind: 'translation',
      payload: { sentence: 'Technology is essential.', translation: '기술은 필수적이다.' },
    });
    expect(result.success).toBe(true);
  });

  it('rejects unknown kind', () => {
    const result = StudyItemSchema.safeParse({
      kind: 'flashcard',
      payload: {},
    });
    expect(result.success).toBe(false);
  });
});

describe('GeneratedSetSchema', () => {
  it('validates a complete generated set', () => {
    const result = GeneratedSetSchema.safeParse({
      studyItems: [
        { kind: 'vocab', payload: { word: 'essential', meaning: '필수적인' } },
      ],
      questions: [
        {
          type: 'blank',
          format: 'mcq',
          prompt: '빈칸에 들어갈 말은?',
          choices: ['A', 'B', 'C', 'D', 'E'],
          answer: '1',
          explanation: '해설',
        },
      ],
    });
    expect(result.success).toBe(true);
  });

  it('rejects set with invalid question', () => {
    const result = GeneratedSetSchema.safeParse({
      studyItems: [],
      questions: [{ type: 'blank', format: 'mcq', prompt: '' }], // missing required fields
    });
    expect(result.success).toBe(false);
  });
});
