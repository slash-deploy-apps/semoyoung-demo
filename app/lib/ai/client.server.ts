import OpenAI from 'openai';

let _client: OpenAI | null = null;

export function getAIMode(): 'live' | 'mock' {
  return process.env.OPENAI_API_KEY ? 'live' : 'mock';
}

export function getModelName(): string {
  return process.env.OPENAI_MODEL ?? 'gpt-4o-mini';
}

function isOpenRouter(): boolean {
  return (process.env.OPENAI_BASE_URL ?? '').includes('openrouter.ai');
}

export function getOpenAIClient(): OpenAI {
  if (!_client) {
    _client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY ?? 'mock',
      baseURL: process.env.OPENAI_BASE_URL,
      // OpenRouter는 식별용 헤더를 권장한다(누락 시 일부 라우팅/한도에 불이익).
      defaultHeaders: isOpenRouter()
        ? {
            'HTTP-Referer':
              process.env.BETTER_AUTH_URL ?? 'http://localhost:3000',
            // HTTP 헤더 값은 ByteString(Latin1)만 허용 → 한글 사용 불가.
            'X-Title': 'Semoyeong AI',
          }
        : undefined,
    });
  }
  return _client;
}

/**
 * 일부 OpenAI 호환 제공자(예: OpenRouter의 무료 Gemma 등)는
 * response_format: json_object를 지원하지 않는다. 지원 여부를 보수적으로 판정.
 */
export function supportsJsonObjectMode(): boolean {
  if (!isOpenRouter()) return true;
  // OpenRouter 경유 시 모델별 편차가 커서 강제하지 않고 프롬프트로 JSON을 유도한다.
  return false;
}
