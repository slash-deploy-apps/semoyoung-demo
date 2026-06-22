/**
 * 결정적 Mock 생성기 — API 키 없이 전체 흐름을 시연하기 위한 목적.
 * 지문 내용을 실제로 파싱하여 그럴듯한 학습자료와 문항을 만든다.
 */

import type {
  GenerateInput,
  GeneratedSet,
  StudyItemData,
  QuestionData,
} from './schema';

// ── 유틸리티 ─────────────────────────────────────────────────────────────────

function tokenize(text: string): string[] {
  return text
    .replace(/[^a-zA-Z\s'-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 0);
}

function sentences(text: string): string[] {
  return text
    .replace(/\n+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
}

const COMMON_WORDS = new Set([
  'the',
  'a',
  'an',
  'and',
  'or',
  'but',
  'in',
  'on',
  'at',
  'to',
  'for',
  'of',
  'with',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'have',
  'has',
  'had',
  'do',
  'does',
  'did',
  'will',
  'would',
  'could',
  'should',
  'may',
  'might',
  'shall',
  'can',
  'that',
  'this',
  'these',
  'those',
  'it',
  'its',
  'he',
  'she',
  'they',
  'we',
  'you',
  'i',
  'my',
  'his',
  'her',
  'their',
  'our',
  'your',
  'as',
  'by',
  'from',
  'not',
  'so',
  'if',
  'then',
  'than',
  'more',
  'most',
  'also',
  'just',
  'about',
  'into',
  'up',
  'out',
  'all',
  'any',
  'each',
  'very',
  'when',
  'which',
  'who',
  'what',
  'how',
  'where',
  'there',
  'here',
  'some',
  'one',
  'two',
]);

const MOCK_MEANINGS: Record<string, { meaning: string; pos: string }> = {
  essential: { meaning: '필수적인', pos: '형용사' },
  significant: { meaning: '중요한', pos: '형용사' },
  contribute: { meaning: '기여하다', pos: '동사' },
  enhance: { meaning: '향상시키다', pos: '동사' },
  demonstrate: { meaning: '보여주다, 입증하다', pos: '동사' },
  achieve: { meaning: '달성하다', pos: '동사' },
  require: { meaning: '요구하다', pos: '동사' },
  develop: { meaning: '발전시키다', pos: '동사' },
  provide: { meaning: '제공하다', pos: '동사' },
  establish: { meaning: '확립하다', pos: '동사' },
  maintain: { meaning: '유지하다', pos: '동사' },
  consider: { meaning: '고려하다', pos: '동사' },
  suggest: { meaning: '제안하다, 암시하다', pos: '동사' },
  indicate: { meaning: '나타내다', pos: '동사' },
  various: { meaning: '다양한', pos: '형용사' },
  important: { meaning: '중요한', pos: '형용사' },
  particular: { meaning: '특정한, 특별한', pos: '형용사' },
  effective: { meaning: '효과적인', pos: '형용사' },
  specific: { meaning: '특정한', pos: '형용사' },
  obvious: { meaning: '명백한', pos: '형용사' },
  fundamental: { meaning: '근본적인', pos: '형용사' },
  complex: { meaning: '복잡한', pos: '형용사' },
  challenge: { meaning: '도전, 과제', pos: '명사/동사' },
  opportunity: { meaning: '기회', pos: '명사' },
  process: { meaning: '과정, 처리하다', pos: '명사/동사' },
  environment: { meaning: '환경', pos: '명사' },
  community: { meaning: '공동체, 지역사회', pos: '명사' },
  individual: { meaning: '개인', pos: '명사/형용사' },
  behavior: { meaning: '행동', pos: '명사' },
  approach: { meaning: '접근법, 접근하다', pos: '명사/동사' },
  research: { meaning: '연구', pos: '명사/동사' },
  evidence: { meaning: '증거', pos: '명사' },
  experience: { meaning: '경험', pos: '명사/동사' },
  knowledge: { meaning: '지식', pos: '명사' },
  society: { meaning: '사회', pos: '명사' },
  technology: { meaning: '기술', pos: '명사' },
  culture: { meaning: '문화', pos: '명사' },
  perspective: { meaning: '관점', pos: '명사' },
  strategy: { meaning: '전략', pos: '명사' },
  purpose: { meaning: '목적', pos: '명사' },
};

const FALLBACK_MEANINGS = [
  { meaning: '관련된', pos: '형용사' },
  { meaning: '나타내다', pos: '동사' },
  { meaning: '중요한', pos: '형용사' },
  { meaning: '상황', pos: '명사' },
  { meaning: '방법', pos: '명사' },
];

function pickVocabWords(tokens: string[], count: number) {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const tok of tokens) {
    const lower = tok.toLowerCase();
    if (lower.length >= 5 && !COMMON_WORDS.has(lower) && !seen.has(lower)) {
      seen.add(lower);
      result.push(lower);
      if (result.length >= count) break;
    }
  }
  return result;
}

function safeSent(sents: string[], idx: number): string {
  return sents[idx % Math.max(sents.length, 1)] ?? '';
}

function safeTok(tokens: string[], idx: number): string {
  return tokens[idx % Math.max(tokens.length, 1)] ?? 'significant';
}

// ── 학습자료 생성 ─────────────────────────────────────────────────────────────

function buildStudyItems(input: GenerateInput): StudyItemData[] {
  if (!input.includeStudy) return [];

  const items: StudyItemData[] = [];
  const toks = tokenize(input.passage);
  const sents = sentences(input.passage);

  // 어휘 (최대 8개)
  const words = pickVocabWords(toks, 8);
  words.forEach((word, i) => {
    const info = MOCK_MEANINGS[word] ??
      FALLBACK_MEANINGS[i % FALLBACK_MEANINGS.length] ?? {
        meaning: '(뜻)',
        pos: '명사',
      };
    items.push({
      kind: 'vocab',
      payload: { word, meaning: info.meaning, pos: info.pos },
    });
  });

  // 직독직해 (최대 8개 문장)
  const transCount = Math.min(sents.length, 8);
  for (let i = 0; i < transCount; i++) {
    const s = sents[i] ?? '';
    items.push({
      kind: 'translation',
      payload: {
        sentence: s,
        translation: `[직역] ${s.substring(0, 40)}...에 관한 내용`,
      },
    });
  }

  // 주제/요지
  const firstSent = sents[0] ?? input.passage.substring(0, 80);
  items.push({
    kind: 'theme',
    payload: {
      topic: `지문의 핵심 주제: ${firstSent.substring(0, 50)}...`,
      gist: '필자는 지문을 통해 핵심 개념의 중요성과 그 실제적 적용에 대해 설명하고 있다.',
    },
  });

  // 한 문장 요약
  items.push({
    kind: 'summary',
    payload: {
      summary: `이 지문은 ${firstSent.substring(0, 60).trim()}...에 관한 내용으로, 핵심 개념의 이해와 적용이 중요함을 강조한다.`,
    },
  });

  return items;
}

// ── 문항 생성 ─────────────────────────────────────────────────────────────────

function buildMCQ(
  type: string,
  sents: string[],
  tokens: string[],
  index: number,
): QuestionData {
  const sent = safeSent(sents, index);

  if (type === 'blank') {
    const wordToks = tokenize(sent).filter((w) => w.length >= 4);
    const blankWord =
      wordToks[index % Math.max(wordToks.length, 1)] ?? 'significant';
    const promptText = sent.replace(blankWord, '______');

    return {
      type: 'blank',
      format: 'mcq',
      prompt: `다음 빈칸에 들어갈 말로 가장 적절한 것은?\n"${promptText}"`,
      choices: [
        blankWord,
        safeTok(tokens, index),
        safeTok(tokens, index + 2),
        safeTok(tokens, index + 4),
        safeTok(tokens, index + 6),
      ],
      answer: '1',
      explanation: `정답은 ①입니다. "${blankWord}"은(는) 문맥상 앞뒤 내용과 자연스럽게 연결되며 지문의 핵심 의미를 완성합니다.`,
      rationale: {
        '2': '문맥상 의미가 부자연스럽습니다.',
        '3': '지문의 흐름과 맞지 않습니다.',
        '4': '주제와 관련이 없습니다.',
        '5': '앞뒤 문장과 연결되지 않습니다.',
      },
    };
  }

  if (type === 'theme') {
    return {
      type: 'theme',
      format: 'mcq',
      prompt: '다음 글의 주제로 가장 적절한 것은?',
      choices: [
        '지문의 핵심 내용과 그 의미',
        '무관한 주제 선지 A',
        '무관한 주제 선지 B',
        '부분적으로 관련된 선지',
        '반대 의미의 선지',
      ],
      answer: '1',
      explanation:
        '정답은 ①입니다. 지문 전체의 핵심 내용을 가장 잘 포괄하는 표현입니다.',
      rationale: {
        '2': '지문에서 다루지 않는 내용입니다.',
        '3': '지나치게 포괄적입니다.',
        '4': '지문의 일부만 반영합니다.',
        '5': '지문의 내용과 반대됩니다.',
      },
    };
  }

  if (type === 'title') {
    return {
      type: 'title',
      format: 'mcq',
      prompt: '다음 글의 제목으로 가장 적절한 것은?',
      choices: [
        '핵심 내용을 담은 제목',
        '지나치게 광범위한 제목',
        '지나치게 좁은 제목',
        '무관한 제목 A',
        '무관한 제목 B',
      ],
      answer: '1',
      explanation: '정답은 ①입니다. 지문 전체의 내용을 대표하는 제목입니다.',
      rationale: {
        '2': '지문의 범위보다 넓습니다.',
        '3': '지문 일부분만 다룹니다.',
        '4': '지문 내용과 관련이 없습니다.',
        '5': '지문과 전혀 무관합니다.',
      },
    };
  }

  if (type === 'gist') {
    return {
      type: 'gist',
      format: 'mcq',
      prompt: '다음 글의 요지로 가장 적절한 것은?',
      choices: [
        '필자의 핵심 주장을 정확히 담은 선지',
        '지문과 반대되는 내용의 선지',
        '지문에 없는 내용의 선지',
        '지나치게 세부적인 선지',
        '지나치게 포괄적인 선지',
      ],
      answer: '1',
      explanation:
        '정답은 ①입니다. 지문에서 필자가 전달하고자 하는 핵심 주장과 일치합니다.',
      rationale: {
        '2': '지문의 내용과 상반됩니다.',
        '3': '지문에 근거가 없습니다.',
        '4': '지문의 세부 예시에 해당합니다.',
        '5': '지문보다 범위가 넓습니다.',
      },
    };
  }

  if (type === 'grammar') {
    return {
      type: 'grammar',
      format: 'mcq',
      prompt: `다음 밑줄 친 부분 중 어법상 틀린 것은?\n${sent.substring(0, 150)}`,
      choices: ['① (A)', '② (B)', '③ (C)', '④ (D)', '⑤ (E)'],
      answer: '3',
      explanation:
        '정답은 ③입니다. 해당 위치에서 어법에 맞지 않는 표현이 사용되었습니다.',
      rationale: {
        '1': '올바른 어법입니다.',
        '2': '문법적으로 적절합니다.',
        '4': '어법에 맞습니다.',
        '5': '정확한 표현입니다.',
      },
    };
  }

  if (type === 'ordering') {
    const s0 = safeSent(sents, 0);
    const s1 = safeSent(sents, 1);
    const s2 = safeSent(sents, 2);
    return {
      type: 'ordering',
      format: 'mcq',
      prompt: `주어진 글 다음에 이어질 글의 순서로 가장 적절한 것은?\n\n[주어진 글]\n${s0}\n\n(A) ${s1}\n(B) ${s2}\n(C) ${safeSent(sents, 3)}`,
      choices: [
        '① (A)-(B)-(C)',
        '② (A)-(C)-(B)',
        '③ (B)-(A)-(C)',
        '④ (B)-(C)-(A)',
        '⑤ (C)-(A)-(B)',
      ],
      answer: '3',
      explanation:
        '정답은 ③입니다. 논리적 흐름상 (B)가 먼저 오고, 이어서 (A), (C) 순서가 자연스럽습니다.',
      rationale: {
        '1': '(A) 다음에 (B)가 오면 내용이 단절됩니다.',
        '2': '(C)가 (B) 앞에 오면 문맥이 어색합니다.',
        '4': '(B) 다음 (C)는 인과관계가 맞지 않습니다.',
        '5': '(C)로 시작하면 전제가 없어 이해하기 어렵습니다.',
      },
    };
  }

  if (type === 'insertion') {
    const insertSent = safeSent(sents, 2);
    return {
      type: 'insertion',
      format: 'mcq',
      prompt: `글의 흐름으로 보아, 주어진 문장이 들어가기에 가장 적절한 곳은?\n\n[삽입 문장] ${insertSent}\n\n지문의 ①~⑤ 위치 중에서 선택하십시오.`,
      choices: ['① 위치 A', '② 위치 B', '③ 위치 C', '④ 위치 D', '⑤ 위치 E'],
      answer: '3',
      explanation:
        '정답은 ③입니다. 해당 위치에 삽입 문장을 넣으면 앞뒤 문장과 논리적으로 자연스럽게 연결됩니다.',
      rationale: {
        '1': '앞 문장과 내용이 단절됩니다.',
        '2': '뒤 문장과 어색하게 연결됩니다.',
        '4': '문맥상 어울리지 않습니다.',
        '5': '마지막 위치는 결론과 맞지 않습니다.',
      },
    };
  }

  if (type === 'match') {
    const items = sents
      .slice(0, 5)
      .map((s, i) => `${i + 1}. ${s.substring(0, 60)}`);
    return {
      type: 'match',
      format: 'mcq',
      prompt: `다음 글의 내용과 일치하는 것은?\n${items.join('\n')}`,
      choices: [
        '① 지문 내용과 정확히 일치하는 선지',
        '② 지문에서 언급되지 않은 내용',
        '③ 지문 내용과 반대되는 선지',
        '④ 일부만 맞는 선지',
        '⑤ 전혀 관련 없는 선지',
      ],
      answer: '1',
      explanation:
        '정답은 ①입니다. 지문의 해당 부분에서 이 내용이 직접 언급되어 있습니다.',
      rationale: {
        '2': '지문에서 다루지 않는 내용입니다.',
        '3': '지문의 내용과 반대입니다.',
        '4': '지문의 일부 내용만 정확히 반영합니다.',
        '5': '지문과 전혀 무관한 내용입니다.',
      },
    };
  }

  if (type === 'mismatch') {
    const items = sents
      .slice(0, 5)
      .map((s, i) => `${i + 1}. ${s.substring(0, 60)}`);
    return {
      type: 'mismatch',
      format: 'mcq',
      prompt: `다음 글의 내용과 일치하지 않는 것은?\n${items.join('\n')}`,
      choices: [
        '① 지문 내용과 일치하는 선지 A',
        '② 지문 내용과 일치하는 선지 B',
        '③ 지문 내용과 불일치하는 선지 (정답)',
        '④ 지문 내용과 일치하는 선지 C',
        '⑤ 지문 내용과 일치하는 선지 D',
      ],
      answer: '3',
      explanation:
        '정답은 ③입니다. 지문에서는 이와 다른 내용이 언급되어 있습니다.',
      rationale: {
        '1': '지문 내용과 일치합니다.',
        '2': '지문에서 확인되는 내용입니다.',
        '4': '지문의 내용과 동일합니다.',
        '5': '지문에서 언급된 내용입니다.',
      },
    };
  }

  // fallback
  return {
    type: 'theme',
    format: 'mcq',
    prompt: '다음 글의 주제로 가장 적절한 것은?',
    choices: [
      '① 핵심 주제',
      '② 관련 없는 선지A',
      '③ 관련 없는 선지B',
      '④ 부분적 선지',
      '⑤ 반대 선지',
    ],
    answer: '1',
    explanation: '정답은 ①입니다.',
    rationale: { '2': '무관', '3': '무관', '4': '부분적', '5': '반대' },
  };
}

function buildWriting(sents: string[], index: number): QuestionData {
  const sent = safeSent(sents, index);
  return {
    type: 'writing',
    format: 'short_answer',
    prompt: `다음 지문의 내용을 바탕으로 아래 조건에 맞게 영어로 서술하시오.\n\n[조건]\n1. 지문에서 언급된 핵심 내용을 포함할 것\n2. 완전한 영어 문장으로 쓸 것 (15단어 내외)\n3. 지문의 표현을 그대로 사용하지 말 것\n\n[지문 관련 내용]\n"${sent.substring(0, 100)}..."`,
    answer: `The passage emphasizes that the key concept plays an important role in the given context and situation.`,
    explanation: `[채점 기준]\n① 핵심 내용 포함 여부 (3점)\n② 영어 문장 형태 완성도 (2점)\n③ 단어 수 조건 충족 (1점)\n④ 지문 직접 인용 없음 확인 (1점)\n총 7점 만점 기준`,
  };
}

// ── 메인 ──────────────────────────────────────────────────────────────────────

export function generateMock(input: GenerateInput): GeneratedSet {
  const sents = sentences(input.passage);
  const tokens = tokenize(input.passage).filter(
    (w) => !COMMON_WORDS.has(w.toLowerCase()) && w.length >= 4,
  );
  const studyItems = buildStudyItems(input);

  const questions: QuestionData[] = [];
  // Generate `questionCount` questions per selected type (capped at 5 per type),
  // matching the live AI prompt behaviour ("각 유형별 N문항").
  const countPerType = Math.min(input.questionCount, 5);
  const types = input.questionTypes;

  let globalIdx = 0;
  for (const qType of types) {
    for (let j = 0; j < countPerType; j++) {
      if (qType === 'writing') {
        questions.push(buildWriting(sents, globalIdx));
      } else {
        questions.push(buildMCQ(qType, sents, tokens, globalIdx));
      }
      globalIdx++;
    }
  }

  return { studyItems, questions };
}
