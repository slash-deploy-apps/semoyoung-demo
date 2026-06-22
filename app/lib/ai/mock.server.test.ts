import { describe, it, expect } from 'vitest';
import { generateMock } from './mock.server';
import type { GenerateInput } from './schema';

const SAMPLE_PASSAGE = `Technology plays an essential role in modern society. Research has demonstrated 
that individuals who develop effective strategies for using technology tend to achieve better outcomes. 
Various studies suggest that the approach we take to using technology can significantly enhance our 
ability to process information and contribute to overall community well-being. The evidence shows that 
knowledge and experience are fundamental to success in any environment or culture.`;

const BASE_INPUT: GenerateInput = {
  passage: SAMPLE_PASSAGE,
  difficulty: 'standard',
  questionTypes: ['blank'],
  questionCount: 3,
  includeStudy: true,
};

describe('generateMock — determinism', () => {
  it('returns identical output for the same input', () => {
    const r1 = generateMock(BASE_INPUT);
    const r2 = generateMock(BASE_INPUT);
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
  });

  it('differs when passage changes', () => {
    const alt: GenerateInput = {
      ...BASE_INPUT,
      passage: SAMPLE_PASSAGE + ' Extra unique sentence here.',
    };
    const r1 = generateMock(BASE_INPUT);
    const r2 = generateMock(alt);
    // At minimum the study items or questions differ
    expect(JSON.stringify(r1)).not.toBe(JSON.stringify(r2));
  });
});

describe('generateMock — question count', () => {
  it('generates exactly questionCount questions', () => {
    const result = generateMock({
      ...BASE_INPUT,
      questionCount: 3,
      questionTypes: ['blank'],
    });
    expect(result.questions).toHaveLength(3);
  });

  it('generates questionCount per type (total = questionCount * types.length), capped at 5 per type', () => {
    // 3 types × 5 per type = 15 total when questionCount=5
    const result = generateMock({
      ...BASE_INPUT,
      questionCount: 5,
      questionTypes: ['blank', 'theme', 'title'],
    });
    expect(result.questions.length).toBe(15);
    // No single type should exceed 5 occurrences
    const typeCounts: Record<string, number> = {};
    for (const q of result.questions) {
      typeCounts[q.type] = (typeCounts[q.type] ?? 0) + 1;
    }
    for (const count of Object.values(typeCounts)) {
      expect(count).toBeLessThanOrEqual(5);
    }
  });

  it('respects questionCount=1', () => {
    const result = generateMock({ ...BASE_INPUT, questionCount: 1 });
    expect(result.questions).toHaveLength(1);
  });
});

describe('generateMock — question types', () => {
  it('generates only MCQ questions when MCQ types requested', () => {
    const result = generateMock({
      ...BASE_INPUT,
      questionTypes: ['blank', 'theme'],
      questionCount: 4,
    });
    for (const q of result.questions) {
      expect(q.format).toBe('mcq');
    }
  });

  it('generates short_answer for writing type', () => {
    const result = generateMock({
      ...BASE_INPUT,
      questionTypes: ['writing'],
      questionCount: 2,
    });
    for (const q of result.questions) {
      expect(q.format).toBe('short_answer');
      expect(q.type).toBe('writing');
    }
  });

  it('generates questions grouped by type (all blanks then all themes), not interleaved', () => {
    // Per spec: "유형당 N문항" — questionCount questions per type, grouped by type
    const result = generateMock({
      ...BASE_INPUT,
      questionTypes: ['blank', 'theme'],
      questionCount: 2,
    });
    // First 2 questions should be blank, next 2 should be theme
    expect(result.questions[0]?.type).toBe('blank');
    expect(result.questions[1]?.type).toBe('blank');
    expect(result.questions[2]?.type).toBe('theme');
    expect(result.questions[3]?.type).toBe('theme');
  });
});

describe('generateMock — study items', () => {
  it('returns study items when includeStudy=true', () => {
    const result = generateMock({ ...BASE_INPUT, includeStudy: true });
    expect(result.studyItems.length).toBeGreaterThan(0);
  });

  it('returns empty studyItems when includeStudy=false', () => {
    const result = generateMock({ ...BASE_INPUT, includeStudy: false });
    expect(result.studyItems).toHaveLength(0);
  });

  it('includes vocab, translation, theme, summary kinds', () => {
    const result = generateMock({ ...BASE_INPUT, includeStudy: true });
    const kinds = new Set(result.studyItems.map((s) => s.kind));
    expect(kinds.has('vocab')).toBe(true);
    expect(kinds.has('translation')).toBe(true);
    expect(kinds.has('theme')).toBe(true);
    expect(kinds.has('summary')).toBe(true);
  });
});

describe('generateMock — schema validity', () => {
  it('all questions have required MCQ fields', () => {
    const result = generateMock({
      ...BASE_INPUT,
      questionTypes: ['blank', 'theme', 'gist'],
      questionCount: 3,
    });
    for (const q of result.questions) {
      if (q.format === 'mcq') {
        expect(q.choices).toBeDefined();
        expect(Array.isArray(q.choices)).toBe(true);
        expect(q.choices.length).toBeGreaterThanOrEqual(2);
        expect(typeof q.answer).toBe('string');
        expect(typeof q.explanation).toBe('string');
      }
    }
  });

  it('writing questions have explanation with scoring criteria', () => {
    const result = generateMock({
      ...BASE_INPUT,
      questionTypes: ['writing'],
      questionCount: 1,
    });
    const q = result.questions[0]!;
    expect(q.format).toBe('short_answer');
    expect(q.explanation).toMatch(/채점/);
  });
});
