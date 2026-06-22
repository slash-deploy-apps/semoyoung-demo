/**
 * 자동 검수 모듈 — 생성된 문항에 reviewFlags를 부여한다.
 * 검수는 차단이 아닌 경고: 플래그가 있어도 저장·출력은 정상 진행.
 */

import type { QuestionData } from './schema';

export type ReviewedQuestion = QuestionData & { reviewFlags: string[] };

/**
 * 단일 문항에 대해 검수 플래그를 계산한다.
 */
export function reviewQuestion(q: QuestionData, passage: string): string[] {
  const flags: string[] = [];

  if (q.format === 'mcq') {
    // 1) 정답 유일성: 정답 인덱스가 선택지 범위 내인지
    const answerNum = parseInt(q.answer, 10);
    if (
      isNaN(answerNum) ||
      answerNum < 1 ||
      answerNum > (q.choices?.length ?? 0)
    ) {
      flags.push('answer_not_unique');
    }

    // 2) 원문 변형 감지: prompt에서 지문 문장을 인용할 때 변형 여부 확인 (순서·삽입 제외)
    if (q.type !== 'ordering' && q.type !== 'insertion') {
      const promptLower = q.prompt.toLowerCase();
      const passageSentences = passage
        .replace(/\n+/g, ' ')
        .split(/(?<=[.!?])\s+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 20);

      let mutated = false;
      for (const sent of passageSentences) {
        // Look for a 15-char prefix of the passage sentence in the prompt
        const key = sent.slice(0, 15);
        const idx = promptLower.indexOf(key);
        if (idx !== -1) {
          // Found a citation: compare the cited snippet to the original sentence
          const promptSnippet = promptLower.slice(idx, idx + sent.length);
          let diff = 0;
          const compareLen = Math.min(sent.length, promptSnippet.length);
          for (let i = 0; i < compareLen; i++) {
            if (sent[i] !== promptSnippet[i]) diff++;
          }
          // If >15% characters differ, the passage was mutated
          if (diff > compareLen * 0.15) {
            mutated = true;
            break;
          }
        }
      }
      if (mutated) flags.push('passage_mutated');
    }

    // 3) 지문 근거성 확인: explanation이 지문 단어를 전혀 참조하지 않으면 의심
    {
      const passageWords = new Set(
        passage
          .toLowerCase()
          .replace(/[^a-z\s]/g, ' ')
          .split(/\s+/)
          .filter((w) => w.length > 4),
      );
      const explWords = q.explanation
        .toLowerCase()
        .replace(/[^a-z\s]/g, ' ')
        .split(/\s+/)
        .filter((w) => w.length > 4);
      const overlap = explWords.filter((w) => passageWords.has(w));
      // If explanation has zero lexical overlap with passage, flag as no evidence
      if (explWords.length > 0 && overlap.length === 0) {
        flags.push('no_passage_evidence');
      }
    }
  }

  if (q.format === 'short_answer') {
    // 서술형: 채점 기준 포함 확인
    const expLower = q.explanation.toLowerCase();
    const hasCriteria =
      expLower.includes('점') ||
      expLower.includes('채점') ||
      expLower.includes('기준') ||
      expLower.includes('조건');
    if (!hasCriteria) {
      flags.push('missing_rubric');
    }
  }

  return flags;
}

/**
 * 전체 문항 세트에 대해 검수를 수행하고 reviewFlags를 추가한다.
 */
export function reviewQuestions(
  questions: QuestionData[],
  passage: string,
): ReviewedQuestion[] {
  return questions.map((q) => ({
    ...q,
    reviewFlags: reviewQuestion(q, passage),
  }));
}
