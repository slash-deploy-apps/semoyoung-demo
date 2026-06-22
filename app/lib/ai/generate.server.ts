import {
  getAIMode,
  getModelName,
  getOpenAIClient,
  supportsJsonObjectMode,
} from './client.server';
import { generateMock } from './mock.server';
import { reviewQuestions } from './review.server';
import { buildSystemPrompt, buildUserPrompt } from './prompt';
import { GeneratedSetSchema } from './schema';
import type { GenerateInput, GeneratedSet } from './schema';
import type { ReviewedQuestion } from './review.server';

export type MaterialSetResult = {
  studyItems: GeneratedSet['studyItems'];
  questions: ReviewedQuestion[];
  model: string;
};

/** 코드펜스/잡설로 감싸인 응답에서 첫 JSON 객체만 추출한다(무료 모델 대비). */
function extractJson(text: string): string {
  const trimmed = text.trim();
  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fence?.[1] ? fence[1].trim() : trimmed;
  const start = body.indexOf('{');
  const end = body.lastIndexOf('}');
  if (start >= 0 && end > start) return body.slice(start, end + 1);
  return body;
}

/** 429(rate limit)/일시 오류에 지수 백오프로 재시도. 무료 모델 한도 대응. */
async function callWithRetry<T>(
  fn: () => Promise<T>,
  attempts = 3,
): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      const status = (err as { status?: number })?.status;
      if (status !== 429 && status !== 503) break;
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, 1500 * 2 ** i));
      }
    }
  }
  const status = (lastErr as { status?: number })?.status;
  if (status === 429) {
    throw new Error(
      'AI 사용량 한도에 도달했습니다(무료 모델). 잠시 후 다시 시도하거나 유료 모델/키를 사용해 주세요.',
    );
  }
  throw lastErr instanceof Error
    ? lastErr
    : new Error('AI 호출에 실패했습니다.');
}

export async function generateMaterialSet(
  input: GenerateInput,
): Promise<MaterialSetResult> {
  const mode = getAIMode();

  let raw: GeneratedSet;
  let model: string;

  if (mode === 'live') {
    const client = getOpenAIClient();
    const modelName = getModelName();
    console.log(`[AI] Live 모드 — 모델: ${modelName}`);

    const content = await callWithRetry(async () => {
      const response = await client.chat.completions.create({
        model: modelName,
        messages: [
          { role: 'system', content: buildSystemPrompt() },
          { role: 'user', content: buildUserPrompt(input) },
        ],
        // 일부 무료/호환 모델은 json_object 모드를 거부하므로 지원 시에만 전달.
        ...(supportsJsonObjectMode()
          ? { response_format: { type: 'json_object' as const } }
          : {}),
        temperature: 0.7,
        max_tokens: 4096,
      });

      const text = response.choices[0]?.message?.content;
      if (!text) throw new Error('AI가 응답을 반환하지 않았습니다.');
      return text;
    });

    let parsed: unknown;
    try {
      parsed = JSON.parse(extractJson(content));
    } catch {
      throw new Error(
        'AI 응답을 JSON으로 파싱하지 못했습니다. 다시 시도해 주세요.',
      );
    }

    const result = GeneratedSetSchema.safeParse(parsed);
    if (!result.success) {
      throw new Error(
        `AI 응답 형식이 올바르지 않습니다: ${result.error.issues.map((i) => i.message).join(', ')}`,
      );
    }

    raw = result.data;
    model = modelName;
  } else {
    console.log(
      '[AI] Mock 모드 — OPENAI_API_KEY 미설정, 샘플 데이터를 반환합니다.',
    );
    raw = generateMock(input);
    model = 'mock';
  }

  const questions = reviewQuestions(raw.questions, input.passage);

  return {
    studyItems: raw.studyItems,
    questions,
    model,
  };
}
