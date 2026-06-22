/**
 * 생성 action 입력 검증 단위 테스트 (task 4.3)
 *
 * React Router action을 직접 호출하는 대신,
 * action 내부에서 사용되는 GenerateInputSchema 검증 로직을
 * 동일한 방식으로 유닛 테스트한다.
 * (better-auth 세션 의존성을 피하기 위해)
 */

import { describe, it, expect } from 'vitest';
import { GenerateInputSchema } from '~/lib/ai/schema';

// 20단어 이상의 유효한 영어 지문
const VALID_PASSAGE =
  'Technology plays an essential role in modern society. Research has demonstrated that individuals who develop effective strategies for using technology tend to achieve better outcomes.';

describe('generate action — 지문 입력 검증 (GenerateInputSchema)', () => {
  it('유효한 지문과 옵션이 제출되면 파싱 성공', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      difficulty: 'standard',
      questionTypes: ['blank', 'theme'],
      questionCount: 3,
      includeStudy: true,
    });
    expect(result.success).toBe(true);
  });

  it('빈 지문은 거부된다', () => {
    const result = GenerateInputSchema.safeParse({
      passage: '',
      questionTypes: ['blank'],
    });
    expect(result.success).toBe(false);
  });

  it('20단어 미만의 짧은 지문은 "지문이 너무 짧습니다" 오류 반환', () => {
    const result = GenerateInputSchema.safeParse({
      passage: 'This is too short.',
      questionTypes: ['blank'],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      const msgs = result.error.issues.map((i) => i.message);
      expect(msgs.some((m) => m.includes('짧'))).toBe(true);
    }
  });

  it('4000자 초과 지문은 거부된다', () => {
    const result = GenerateInputSchema.safeParse({
      passage: 'word '.repeat(900), // ~4500 chars
      questionTypes: ['blank'],
    });
    expect(result.success).toBe(false);
  });

  it('문제 유형이 하나도 선택되지 않으면 거부된다', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: [],
    });
    expect(result.success).toBe(false);
  });

  it('questionCount가 5 초과이면 거부된다', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
      questionCount: 6,
    });
    expect(result.success).toBe(false);
  });

  it('questionCount가 1이면 허용된다 (하한)', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
      questionCount: 1,
    });
    expect(result.success).toBe(true);
  });

  it('모든 지원 문제 유형이 허용된다', () => {
    const allTypes = [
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
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: allTypes,
      questionCount: 1,
    });
    expect(result.success).toBe(true);
  });

  it('includeStudy=false도 허용된다', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
      includeStudy: false,
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.includeStudy).toBe(false);
    }
  });

  it('sourceLabel은 선택 사항이며 100자 이하여야 한다', () => {
    const tooLong = 'a'.repeat(101);
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
      sourceLabel: tooLong,
    });
    expect(result.success).toBe(false);
  });

  it('title은 선택 사항이며 200자 이하여야 한다', () => {
    const tooLong = 'a'.repeat(201);
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
      title: tooLong,
    });
    expect(result.success).toBe(false);
  });

  it('questionCount 문자열 "3"은 숫자 3으로 coerce된다', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
      questionCount: '3',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.questionCount).toBe(3);
    }
  });

  it('difficulty 기본값은 standard', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.difficulty).toBe('standard');
    }
  });

  it('잘못된 difficulty 값은 거부된다', () => {
    const result = GenerateInputSchema.safeParse({
      passage: VALID_PASSAGE,
      questionTypes: ['blank'],
      difficulty: 'extreme',
    });
    expect(result.success).toBe(false);
  });
});
