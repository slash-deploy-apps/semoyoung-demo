import { describe, it, expect } from 'vitest';
import { reviewQuestion, reviewQuestions } from './review.server';
import type { QuestionData } from './schema';

const PASSAGE = `Technology plays an essential role in modern society. Research has demonstrated 
that individuals who develop effective strategies for using technology tend to achieve better outcomes. 
Various studies suggest that the approach we take to using technology can significantly enhance our ability.`;

describe('reviewQuestion — answer_not_unique', () => {
  it('flags when answer is out of range', () => {
    const q: QuestionData = {
      type: 'blank',
      format: 'mcq',
      prompt: '빈칸에 들어갈 말은?',
      choices: ['A', 'B', 'C'],
      answer: '5', // out of range (only 3 choices)
      explanation: '해설',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).toContain('answer_not_unique');
  });

  it('flags when answer is not a number', () => {
    const q: QuestionData = {
      type: 'blank',
      format: 'mcq',
      prompt: '빈칸에 들어갈 말은?',
      choices: ['A', 'B', 'C'],
      answer: 'X',
      explanation: '해설',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).toContain('answer_not_unique');
  });

  it('does NOT flag when answer is in range', () => {
    const q: QuestionData = {
      type: 'blank',
      format: 'mcq',
      prompt: '빈칸에 들어갈 말은?',
      choices: ['A', 'B', 'C', 'D', 'E'],
      answer: '3',
      explanation: '해설',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).not.toContain('answer_not_unique');
  });

  it('flags when answer is 0 (1-based)', () => {
    const q: QuestionData = {
      type: 'blank',
      format: 'mcq',
      prompt: '빈칸에 들어갈 말은?',
      choices: ['A', 'B', 'C'],
      answer: '0',
      explanation: '해설',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).toContain('answer_not_unique');
  });
});

describe('reviewQuestion — missing_rubric', () => {
  it('flags short_answer with no scoring criteria keywords', () => {
    const q: QuestionData = {
      type: 'writing',
      format: 'short_answer',
      prompt: '조건에 맞게 서술하시오.',
      answer: '모범 답안입니다.',
      explanation: '이렇게 작성하면 됩니다.', // no 점/채점/기준/조건
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).toContain('missing_rubric');
  });

  it('does NOT flag short_answer with 점 in explanation', () => {
    const q: QuestionData = {
      type: 'writing',
      format: 'short_answer',
      prompt: '조건에 맞게 서술하시오.',
      answer: '모범 답안',
      explanation: '내용 충족 시 3점, 형식 충족 시 2점',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).not.toContain('missing_rubric');
  });

  it('does NOT flag short_answer with 채점 in explanation', () => {
    const q: QuestionData = {
      type: 'writing',
      format: 'short_answer',
      prompt: '조건에 맞게 서술하시오.',
      answer: '모범 답안',
      explanation: '채점 기준: 조건 충족 여부 확인',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).not.toContain('missing_rubric');
  });
});

describe('reviewQuestion — ordering/insertion types skip passage_mutated', () => {
  it('does not flag ordering type for passage_mutated', () => {
    const q: QuestionData = {
      type: 'ordering',
      format: 'mcq',
      prompt: '글의 순서로 적절한 것은?',
      choices: ['(A)-(B)-(C)', '(A)-(C)-(B)', '(B)-(A)-(C)', '(B)-(C)-(A)', '(C)-(A)-(B)'],
      answer: '3',
      explanation: '해설',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).not.toContain('passage_mutated');
  });

  it('does not flag insertion type for passage_mutated', () => {
    const q: QuestionData = {
      type: 'insertion',
      format: 'mcq',
      prompt: '문장이 들어갈 위치는?',
      choices: ['① 위치 A', '② 위치 B', '③ 위치 C', '④ 위치 D', '⑤ 위치 E'],
      answer: '3',
      explanation: '해설',
    };
    const flags = reviewQuestion(q, PASSAGE);
    expect(flags).not.toContain('passage_mutated');
  });
});

describe('reviewQuestions — bulk review', () => {
  it('adds reviewFlags array to every question', () => {
    const questions: QuestionData[] = [
      {
        type: 'blank',
        format: 'mcq',
        prompt: '빈칸',
        choices: ['A', 'B', 'C', 'D', 'E'],
        answer: '1',
        explanation: '해설',
      },
      {
        type: 'writing',
        format: 'short_answer',
        prompt: '서술하시오.',
        answer: '모범 답안',
        explanation: '채점 기준: 3점',
      },
    ];
    const reviewed = reviewQuestions(questions, PASSAGE);
    expect(reviewed).toHaveLength(2);
    for (const r of reviewed) {
      expect(Array.isArray(r.reviewFlags)).toBe(true);
    }
  });

  it('preserves original question data', () => {
    const q: QuestionData = {
      type: 'theme',
      format: 'mcq',
      prompt: '주제로 적절한 것은?',
      choices: ['A', 'B', 'C', 'D', 'E'],
      answer: '2',
      explanation: '해설',
    };
    const [reviewed] = reviewQuestions([q], PASSAGE);
    expect(reviewed!.type).toBe('theme');
    expect(reviewed!.prompt).toBe(q.prompt);
    expect(reviewed!.choices).toEqual(q.choices);
  });
});
