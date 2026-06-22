import { useState } from 'react';
import {
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from 'react-router';
import type {
  MetaFunction,
  LoaderFunctionArgs,
  ActionFunctionArgs,
} from 'react-router';

import { eq } from 'drizzle-orm';

import { requireUser } from '~/lib/auth-guard.server';
import { db } from '~/lib/db.server';
import { materialSet, studyItem, question } from '~/db/schema';
import { generateMaterialSet } from '~/lib/ai/generate.server';
import { GenerateInputSchema, QUESTION_TYPES } from '~/lib/ai/schema';
import { Button } from '~/components/ui/button';
import { Textarea } from '~/components/ui/textarea';
import { Input } from '~/components/ui/input';
import { Label } from '~/components/ui/label';
import { Badge } from '~/components/ui/badge';
import { Switch } from '~/components/ui/switch';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';
import { Checkbox } from '~/components/ui/checkbox';

export const meta: MetaFunction = () => [
  { title: '문제 만들기 — 세모영 AI' },
  {
    name: 'description',
    content: '영어 지문을 입력하고 내신 대비 풀세트를 생성하세요.',
  },
];

const QUESTION_TYPE_LABELS: Record<string, string> = {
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

const DIFFICULTY_OPTIONS = [
  { value: 'basic', label: '기본 (고1 수준)' },
  { value: 'standard', label: '표준 (고2 수준)' },
  { value: 'advanced', label: '심화 (고3·수능 수준)' },
];

export async function loader({ request }: LoaderFunctionArgs) {
  await requireUser(request);
  return { isMockMode: !process.env.OPENAI_API_KEY };
}

export async function action({ request }: ActionFunctionArgs) {
  const session = await requireUser(request);

  const formData = await request.formData();

  // Parse form data
  const rawQuestionTypes = formData.getAll('questionTypes') as string[];
  const rawInput = {
    passage: formData.get('passage') as string,
    difficulty: formData.get('difficulty') as string,
    questionTypes: rawQuestionTypes,
    questionCount: Number(formData.get('questionCount') ?? 3),
    includeStudy: formData.get('includeStudy') === 'true',
    sourceLabel: (formData.get('sourceLabel') as string) || undefined,
    title: (formData.get('title') as string) || undefined,
  };

  const parsed = GenerateInputSchema.safeParse(rawInput);
  if (!parsed.success) {
    const firstError =
      parsed.error.issues[0]?.message ?? '입력이 올바르지 않습니다.';
    return { error: firstError };
  }

  const input = parsed.data;

  let result;
  try {
    result = await generateMaterialSet(input);
  } catch (err) {
    const msg =
      err instanceof Error ? err.message : '자료 생성 중 오류가 발생했습니다.';
    return { error: msg };
  }

  // Auto-title from passage or sourceLabel
  const autoTitle =
    input.title ||
    (input.sourceLabel ? `[${input.sourceLabel}] ` : '') +
      input.passage.trim().split(/\s+/).slice(0, 8).join(' ') +
      '...';

  // Save to DB — all inserts in one transactional block
  const setId = crypto.randomUUID();

  const studyItemValues = result.studyItems.map((item, idx) => ({
    id: crypto.randomUUID(),
    setId,
    kind: item.kind,
    orderIndex: idx,
    payload: JSON.stringify(item.payload),
  }));

  const questionValues = result.questions.map((q, idx) => ({
    id: crypto.randomUUID(),
    setId,
    orderIndex: idx,
    type: q.type,
    format: q.format,
    prompt: q.prompt,
    choices: q.format === 'mcq' ? JSON.stringify(q.choices) : null,
    answer: q.answer,
    explanation: q.explanation,
    rationale:
      q.format === 'mcq' && q.rationale ? JSON.stringify(q.rationale) : null,
    reviewFlags:
      q.reviewFlags && q.reviewFlags.length > 0
        ? JSON.stringify(q.reviewFlags)
        : null,
  }));

  try {
    // Insert materialSet, then children. On any failure, we delete all rows
    // associated with this setId before surfacing the error so no orphaned data
    // is left behind (best-effort atomic rollback).
    await db.insert(materialSet).values({
      id: setId,
      userId: session.user.id,
      title: autoTitle.substring(0, 500),
      passage: input.passage,
      sourceLabel: input.sourceLabel ?? null,
      difficulty: input.difficulty,
      includeStudy: input.includeStudy,
      model: result.model,
    });

    if (studyItemValues.length > 0) {
      await db.insert(studyItem).values(studyItemValues);
    }

    if (questionValues.length > 0) {
      await db.insert(question).values(questionValues);
    }
  } catch (dbErr) {
    // Best-effort rollback: remove any rows that were partially committed.
    await Promise.allSettled([
      db.delete(question).where(eq(question.setId, setId)),
      db.delete(studyItem).where(eq(studyItem.setId, setId)),
      db.delete(materialSet).where(eq(materialSet.id, setId)),
    ]);
    const msg =
      dbErr instanceof Error
        ? dbErr.message
        : '자료 저장 중 오류가 발생했습니다.';
    return { error: msg };
  }

  return redirect(`/sets/${setId}`);
}

export default function GeneratePage() {
  const { isMockMode } = useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const isSubmitting = navigation.state === 'submitting';

  const [selectedTypes, setSelectedTypes] = useState<string[]>([
    'blank',
    'theme',
  ]);
  const [includeStudy, setIncludeStudy] = useState(true);
  const [questionCount, setQuestionCount] = useState(3);

  function toggleType(type: string) {
    setSelectedTypes((prev) =>
      prev.includes(type) ? prev.filter((t) => t !== type) : [...prev, type],
    );
  }

  return (
    <div className="min-h-screen bg-muted/20">
      {/* 상단 내비게이션 */}
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold text-primary">
            세모영 AI
          </Link>
          <nav className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/library">보관함</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="mb-6">
          <h1 className="text-2xl font-bold">문제 만들기</h1>
          <p className="mt-1 text-muted-foreground">
            영어 지문을 입력하고 생성 옵션을 설정하세요.
          </p>
          {isMockMode && (
            <Badge variant="secondary" className="mt-2">
              🔧 Mock 모드 — API 키 없이 시연 중
            </Badge>
          )}
        </div>

        <Form method="post" className="space-y-6">
          {/* 숨겨진 필드 */}
          {selectedTypes.map((t) => (
            <input key={t} type="hidden" name="questionTypes" value={t} />
          ))}
          <input
            type="hidden"
            name="includeStudy"
            value={String(includeStudy)}
          />
          <input
            type="hidden"
            name="questionCount"
            value={String(questionCount)}
          />

          {/* 지문 입력 */}
          <Card>
            <CardHeader>
              <CardTitle>영어 지문</CardTitle>
              <CardDescription>
                분석할 영어 지문을 입력하세요. (20단어 이상, 4000자 이하)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="passage">지문 *</Label>
                <Textarea
                  id="passage"
                  name="passage"
                  required
                  rows={10}
                  placeholder="영어 지문을 여기에 붙여넣거나 직접 입력하세요..."
                  className="resize-y font-mono text-sm"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="sourceLabel">출처 메모 (선택)</Label>
                  <Input
                    id="sourceLabel"
                    name="sourceLabel"
                    type="text"
                    placeholder="예: 교과서 3과, 수능 2023"
                    maxLength={100}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="title">자료 제목 (선택)</Label>
                  <Input
                    id="title"
                    name="title"
                    type="text"
                    placeholder="비워두면 지문에서 자동 생성"
                    maxLength={200}
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* 생성 옵션 */}
          <Card>
            <CardHeader>
              <CardTitle>생성 옵션</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* 난이도 */}
              <div className="space-y-2">
                <Label htmlFor="difficulty">난이도</Label>
                <select
                  id="difficulty"
                  name="difficulty"
                  defaultValue="standard"
                  className="w-full rounded-md border bg-background px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
                >
                  {DIFFICULTY_OPTIONS.map((d) => (
                    <option key={d.value} value={d.value}>
                      {d.label}
                    </option>
                  ))}
                </select>
              </div>

              {/* 문제 유형 */}
              <fieldset className="space-y-3">
                <legend className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
                  문제 유형{' '}
                  <span className="text-muted-foreground text-xs">
                    ({selectedTypes.length}개 선택됨)
                  </span>
                </legend>
                <div
                  className="grid gap-2 sm:grid-cols-2"
                  role="group"
                  aria-label="문제 유형 선택"
                >
                  {QUESTION_TYPES.map((type) => {
                    const checkboxId = `qtype-${type}`;
                    return (
                      <label
                        key={type}
                        htmlFor={checkboxId}
                        className="flex cursor-pointer items-center gap-2 rounded-md border p-3 transition hover:bg-muted/50"
                      >
                        <Checkbox
                          id={checkboxId}
                          checked={selectedTypes.includes(type)}
                          onCheckedChange={() => toggleType(type)}
                          aria-label={QUESTION_TYPE_LABELS[type]}
                        />
                        <span className="text-sm">
                          {QUESTION_TYPE_LABELS[type]}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {selectedTypes.length === 0 && (
                  <p role="alert" className="text-sm text-destructive">
                    문제 유형을 하나 이상 선택하세요.
                  </p>
                )}
              </fieldset>

              {/* 문항 수 */}
              <div className="space-y-2">
                <Label htmlFor="questionCountInput">
                  유형당 문항 수{' '}
                  <span className="text-muted-foreground text-xs">
                    (최대 5문항)
                  </span>
                </Label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min={1}
                    max={5}
                    value={questionCount}
                    onChange={(e) => setQuestionCount(Number(e.target.value))}
                    className="flex-1"
                  />
                  <Input
                    id="questionCountInput"
                    type="number"
                    min={1}
                    max={5}
                    value={questionCount}
                    onChange={(e) =>
                      setQuestionCount(
                        Math.min(5, Math.max(1, Number(e.target.value))),
                      )
                    }
                    className="w-16 text-center"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  총 최대 {questionCount * selectedTypes.length}문항 생성 예정
                </p>
              </div>

              {/* 학습자료 포함 */}
              <div className="flex items-center justify-between rounded-lg border p-4">
                <div>
                  <p className="font-medium">학습자료 포함</p>
                  <p className="text-sm text-muted-foreground">
                    핵심 어휘, 직독직해, 주제·요지, 한 문장 요약을 함께
                    생성합니다.
                  </p>
                </div>
                <Switch
                  checked={includeStudy}
                  onCheckedChange={setIncludeStudy}
                />
              </div>
            </CardContent>
          </Card>

          {/* 서버 오류 표시 */}
          {actionData && 'error' in actionData && actionData.error && (
            <div
              role="alert"
              className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm text-destructive"
            >
              <strong>오류:</strong> {actionData.error}
            </div>
          )}

          {/* 제출 */}
          <div className="flex justify-end">
            <Button
              type="submit"
              size="lg"
              disabled={isSubmitting || selectedTypes.length === 0}
              className="min-w-40"
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  AI가 생성 중...
                </span>
              ) : (
                '풀세트 생성하기 →'
              )}
            </Button>
          </div>
        </Form>
      </main>
    </div>
  );
}
