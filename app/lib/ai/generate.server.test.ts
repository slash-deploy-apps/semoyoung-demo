import { describe, it, expect, vi } from 'vitest';

// Mock the client module to force mock mode (no API key)
vi.mock('./client.server', () => ({
  getAIMode: () => 'mock',
  getModelName: () => 'mock',
  getOpenAIClient: () => {
    throw new Error('Should not be called in mock mode');
  },
}));

import { generateMaterialSet } from './generate.server';
import type { GenerateInput } from './schema';

const PASSAGE = `Technology plays an essential role in modern society. Research has demonstrated 
that individuals who develop effective strategies for using technology tend to achieve better outcomes. 
Various studies suggest that the approach we take to using technology can significantly enhance our ability 
to process information and contribute to overall community well-being. The evidence shows that 
knowledge and experience are fundamental to success in any environment or culture.`;

const BASE_INPUT: GenerateInput = {
  passage: PASSAGE,
  difficulty: 'standard',
  questionTypes: ['blank', 'theme'],
  questionCount: 3,
  includeStudy: true,
};

describe('generateMaterialSet — mock mode end-to-end', () => {
  it('returns model="mock"', async () => {
    const result = await generateMaterialSet(BASE_INPUT);
    expect(result.model).toBe('mock');
  });

  it('returns questionCount × types.length questions (per-type generation)', async () => {
    // BASE_INPUT has questionTypes: ['blank', 'theme'], questionCount: 3 → 3×2 = 6
    const result = await generateMaterialSet({
      ...BASE_INPUT,
      questionCount: 3,
    });
    expect(result.questions).toHaveLength(6);
  });

  it('returns study items when includeStudy=true', async () => {
    const result = await generateMaterialSet({
      ...BASE_INPUT,
      includeStudy: true,
    });
    expect(result.studyItems.length).toBeGreaterThan(0);
  });

  it('returns no study items when includeStudy=false', async () => {
    const result = await generateMaterialSet({
      ...BASE_INPUT,
      includeStudy: false,
    });
    expect(result.studyItems).toHaveLength(0);
  });

  it('all questions have reviewFlags array', async () => {
    const result = await generateMaterialSet(BASE_INPUT);
    for (const q of result.questions) {
      expect(Array.isArray(q.reviewFlags)).toBe(true);
    }
  });

  it('all questions have correct format field', async () => {
    // types=['blank','writing'], questionCount=2 → [blank,blank,writing,writing]
    const result = await generateMaterialSet({
      ...BASE_INPUT,
      questionTypes: ['blank', 'writing'],
      questionCount: 2,
    });
    expect(result.questions[0]?.format).toBe('mcq');
    expect(result.questions[1]?.format).toBe('mcq'); // second blank
    expect(result.questions[2]?.format).toBe('short_answer'); // first writing
    expect(result.questions[3]?.format).toBe('short_answer'); // second writing
  });

  it('is deterministic for same input', async () => {
    const r1 = await generateMaterialSet(BASE_INPUT);
    const r2 = await generateMaterialSet(BASE_INPUT);
    expect(JSON.stringify(r1)).toBe(JSON.stringify(r2));
  });

  it('questions have non-empty prompt and explanation', async () => {
    const result = await generateMaterialSet(BASE_INPUT);
    for (const q of result.questions) {
      expect(q.prompt.length).toBeGreaterThan(0);
      expect(q.explanation.length).toBeGreaterThan(0);
    }
  });
});
