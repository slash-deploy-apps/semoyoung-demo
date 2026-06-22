import { Link, useLoaderData } from 'react-router';
import type { MetaFunction, LoaderFunctionArgs } from 'react-router';
import { format } from 'date-fns';

import { requireUser } from '~/lib/auth-guard.server';
import {
  getMaterialSet,
  getStudyItems,
  getQuestions,
} from '~/lib/material.server';
import { Badge } from '~/components/ui/badge';
import { Button } from '~/components/ui/button';
import { Card, CardContent, CardHeader } from '~/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '~/components/ui/tabs';
import { QuestionView } from '~/components/question-view';

export const meta: MetaFunction<typeof loader> = ({ data }) => [
  { title: `${data?.set?.title ?? '자료 보기'} — 세모영 AI` },
];

export async function loader({ request, params }: LoaderFunctionArgs) {
  const session = await requireUser(request);

  const setId = params.id;
  if (!setId) {
    throw new Response('Not Found', { status: 404 });
  }

  const set = await getMaterialSet(setId, session.user.id);

  if (!set) {
    throw new Response('Not Found', { status: 404 });
  }

  const [studyItems, questions] = await Promise.all([
    getStudyItems(setId),
    getQuestions(setId),
  ]);

  return { set, studyItems, questions };
}

const DIFFICULTY_LABELS: Record<string, string> = {
  basic: '기본',
  standard: '표준',
  advanced: '심화',
};

// ── 학습자료 렌더러 ────────────────────────────────────────────────────────

function StudySection({
  items,
}: {
  items: ReturnType<typeof useLoaderData<typeof loader>>['studyItems'];
}) {
  const vocabItems = items.filter((i) => i.kind === 'vocab');
  const translationItems = items.filter((i) => i.kind === 'translation');
  const themeItem = items.find((i) => i.kind === 'theme');
  const summaryItem = items.find((i) => i.kind === 'summary');

  if (items.length === 0) return null;

  return (
    <div className="space-y-6">
      {themeItem && (
        <Card>
          <CardHeader className="pb-2">
            <h3 className="font-semibold">주제 · 요지</h3>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p>
              <strong>주제:</strong>{' '}
              {(themeItem.payload as { topic?: string }).topic}
            </p>
            <p>
              <strong>요지:</strong>{' '}
              {(themeItem.payload as { gist?: string }).gist}
            </p>
          </CardContent>
        </Card>
      )}

      {summaryItem && (
        <Card>
          <CardHeader className="pb-2">
            <h3 className="font-semibold">한 문장 요약</h3>
          </CardHeader>
          <CardContent className="text-sm">
            <p>{(summaryItem.payload as { summary?: string }).summary}</p>
          </CardContent>
        </Card>
      )}

      {vocabItems.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <h3 className="font-semibold">핵심 어휘</h3>
          </CardHeader>
          <CardContent>
            <div className="grid gap-2 sm:grid-cols-2">
              {vocabItems.map((item, i) => {
                const p = item.payload as {
                  word?: string;
                  meaning?: string;
                  pos?: string;
                };
                return (
                  <div
                    key={i}
                    className="flex items-start gap-2 rounded-md border p-2 text-sm"
                  >
                    <span className="font-mono font-semibold text-primary">
                      {p.word}
                    </span>
                    <span className="text-muted-foreground">
                      {p.pos && <span className="mr-1 text-xs">({p.pos})</span>}
                      {p.meaning}
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {translationItems.length > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <h3 className="font-semibold">문장별 직독직해</h3>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {translationItems.map((item, i) => {
                const p = item.payload as {
                  sentence?: string;
                  translation?: string;
                };
                return (
                  <div
                    key={i}
                    className="space-y-1 border-b pb-2 last:border-0"
                  >
                    <p className="text-sm font-medium">{p.sentence}</p>
                    <p className="text-sm text-muted-foreground">
                      {p.translation}
                    </p>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────

export default function SetDetailPage() {
  const { set, studyItems, questions } = useLoaderData<typeof loader>();

  const createdAt = set.createdAt
    ? format(new Date(set.createdAt), 'yyyy.MM.dd HH:mm')
    : '—';

  return (
    <div className="min-h-screen bg-muted/20">
      {/* 내비게이션 */}
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold text-primary">
            세모영 AI
          </Link>
          <nav className="flex items-center gap-3">
            <Button variant="ghost" size="sm" asChild>
              <Link to="/library">보관함</Link>
            </Button>
            <Button size="sm" asChild>
              <Link to="/generate">새 문제</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        {/* 메타 카드 */}
        <Card className="mb-6">
          <CardContent className="pt-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h1 className="text-xl font-bold leading-snug">{set.title}</h1>
                <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                  <span>{createdAt}</span>
                  <span>•</span>
                  <span>문항 {questions.length}개</span>
                  {set.sourceLabel && (
                    <>
                      <span>•</span>
                      <span>출처: {set.sourceLabel}</span>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <Badge variant="outline">
                    {DIFFICULTY_LABELS[set.difficulty] ?? set.difficulty}
                  </Badge>
                  <Badge
                    variant={set.model === 'mock' ? 'secondary' : 'default'}
                  >
                    {set.model === 'mock' ? '🔧 Mock 모드' : `🤖 ${set.model}`}
                  </Badge>
                  {set.includeStudy && studyItems.length > 0 && (
                    <Badge variant="outline">📚 학습자료 포함</Badge>
                  )}
                </div>
              </div>
              {/* PDF 다운로드 버튼 */}
              <div
                className="flex gap-2"
                role="group"
                aria-label="PDF 다운로드"
              >
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={`/sets/${set.id}/pdf?variant=student`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`학생용 문제지 PDF 다운로드 — ${set.title}`}
                  >
                    📄 학생용 PDF
                  </a>
                </Button>
                <Button variant="outline" size="sm" asChild>
                  <a
                    href={`/sets/${set.id}/pdf?variant=teacher`}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`강사용 해설지 PDF 다운로드 — ${set.title}`}
                  >
                    📋 강사용 PDF
                  </a>
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* 지문 */}
        <Card className="mb-6">
          <CardHeader className="pb-2">
            <h2 className="font-semibold">원문 지문</h2>
          </CardHeader>
          <CardContent>
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted-foreground">
              {set.passage}
            </p>
          </CardContent>
        </Card>

        {/* 탭: 문제지 / 해설지 */}
        <Tabs defaultValue="student">
          <TabsList className="mb-4 w-full sm:w-auto">
            <TabsTrigger value="student" className="flex-1 sm:flex-initial">
              📝 문제지 (학생용)
            </TabsTrigger>
            <TabsTrigger value="teacher" className="flex-1 sm:flex-initial">
              📋 해설지 (강사용)
            </TabsTrigger>
          </TabsList>

          {/* 학생용 탭: 발문 + 선지만 */}
          <TabsContent value="student">
            <div className="space-y-4">
              {questions.length === 0 ? (
                <p className="text-muted-foreground">생성된 문항이 없습니다.</p>
              ) : (
                questions.map((q, i) => (
                  <QuestionView key={q.id} q={q} index={i} showAnswer={false} />
                ))
              )}
            </div>
          </TabsContent>

          {/* 강사용 탭: 정답 + 해설 + 검수 플래그 + 학습자료 */}
          <TabsContent value="teacher">
            <div className="space-y-6">
              {studyItems.length > 0 && (
                <div>
                  <h2 className="mb-3 text-base font-semibold">학습자료</h2>
                  <StudySection items={studyItems} />
                </div>
              )}
              <div>
                <h2 className="mb-3 text-base font-semibold">
                  문항 해설{' '}
                  {questions.some((q) => (q.reviewFlags?.length ?? 0) > 0) && (
                    <Badge
                      variant="outline"
                      className="ml-2 border-yellow-400 text-yellow-700 text-xs"
                    >
                      ⚠️ 검수 플래그 있음
                    </Badge>
                  )}
                </h2>
                <div className="space-y-4">
                  {questions.map((q, i) => (
                    <QuestionView
                      key={q.id}
                      q={q}
                      index={i}
                      showAnswer={true}
                    />
                  ))}
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
