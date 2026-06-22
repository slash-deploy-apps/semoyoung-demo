import type { GenerateInput } from './schema';

const DIFFICULTY_MAP = {
  basic: '기본(고1 수준)',
  standard: '표준(고2 수준)',
  advanced: '심화(고3·수능 수준)',
} as const;

const TYPE_LABELS: Record<string, string> = {
  blank: '빈칸 추론',
  theme: '주제 찾기',
  title: '제목 찾기',
  gist: '요지 찾기',
  grammar: '어법 선택',
  ordering: '순서 배열',
  insertion: '문장 삽입',
  match: '내용 일치',
  mismatch: '내용 불일치',
  writing: '서술형 조건 영작',
};

export function buildSystemPrompt(): string {
  return `당신은 대한민국 고등학교 영어 내신 문제를 전문적으로 출제하는 AI입니다.
아래 규칙을 반드시 준수하십시오.

[핵심 규칙]
1. **원문 보존**: 지문을 인용할 때 단어·어순·철자를 임의로 변경하지 마십시오. 의도된 변형(빈칸·순서배열·삽입)만 허용합니다.
2. **정답 유일성**: 객관식 정답은 반드시 하나만 명확하게 성립해야 합니다.
3. **지문 근거성**: 모든 문항의 정답과 해설은 반드시 지문 내용에 근거해야 합니다.
4. **오답 타당성**: 오답 선지는 그럴듯하되, 지문을 읽으면 명확히 틀린 것임을 확인할 수 있어야 합니다.
5. **서술형 채점 기준**: 서술형 문항은 채점 기준(단어 수·조건·핵심 표현)을 명확히 명시하십시오.
6. **한국어**: 해설·선지 설명·학습자료의 한국어 부분은 자연스러운 한국어로 작성하십시오.
7. **JSON 형식 준수**: 출력은 반드시 아래 JSON 스키마를 정확히 따르십시오. 추가 텍스트 없이 JSON만 출력하십시오.

[출력 JSON 스키마]
{
  "studyItems": [
    { "kind": "vocab", "payload": { "word": "string", "meaning": "string", "pos": "string?" } },
    { "kind": "translation", "payload": { "sentence": "string", "translation": "string" } },
    { "kind": "theme", "payload": { "topic": "string", "gist": "string" } },
    { "kind": "summary", "payload": { "summary": "string" } }
  ],
  "questions": [
    {
      "type": "blank|theme|title|gist|grammar|ordering|insertion|match|mismatch",
      "format": "mcq",
      "prompt": "string",
      "choices": ["string"],
      "answer": "string (1~5 중 하나)",
      "explanation": "string",
      "rationale": { "1": "string", "2": "string" }
    },
    {
      "type": "writing",
      "format": "short_answer",
      "prompt": "string (조건 포함 발문)",
      "answer": "string (모범답안)",
      "explanation": "string (채점 기준)"
    }
  ]
}`;
}

export function buildUserPrompt(input: GenerateInput): string {
  const types = input.questionTypes.map((t) => TYPE_LABELS[t] ?? t).join(', ');
  const difficulty = DIFFICULTY_MAP[input.difficulty];
  const studySection = input.includeStudy
    ? `학습자료 포함: 핵심 어휘(최대 10개), 모든 문장 직독직해, 주제/요지 1개, 한 문장 요약 1개를 studyItems에 포함하십시오.`
    : `학습자료 포함 옵션이 꺼져 있습니다. studyItems는 빈 배열 []로 반환하십시오.`;

  return `아래 영어 지문을 분석하여 내신 대비 학습자료와 문제를 생성하십시오.

[설정]
- 난이도: ${difficulty}
- 문제 유형: ${types}
- 각 유형별 문항 수: ${Math.min(input.questionCount, 5)}문항 (총 최대 ${Math.min(input.questionCount, 5) * input.questionTypes.length}문항, 최대 상한 준수)
- ${studySection}

[지문]
${input.passage}

위 규칙을 준수하여 JSON을 출력하십시오.`;
}
