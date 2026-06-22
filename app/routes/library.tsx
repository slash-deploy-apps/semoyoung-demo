import { Link, useLoaderData, useFetcher } from 'react-router';
import type {
  MetaFunction,
  LoaderFunctionArgs,
  ActionFunctionArgs,
} from 'react-router';
import { format } from 'date-fns';

import { requireUser } from '~/lib/auth-guard.server';
import {
  listMaterialSets,
  getMaterialSet,
  deleteMaterialSet,
} from '~/lib/material.server';
import { Button } from '~/components/ui/button';
import { Badge } from '~/components/ui/badge';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
  CardTitle,
} from '~/components/ui/card';

export const meta: MetaFunction = () => [
  { title: '보관함 — 세모영 AI' },
  { name: 'description', content: '생성한 자료 세트를 보관합니다.' },
];

export async function loader({ request }: LoaderFunctionArgs) {
  const session = await requireUser(request);

  const sets = await listMaterialSets(session.user.id);

  return {
    sets,
    userName: session.user.name ?? session.user.email,
  };
}

export async function action({ request }: ActionFunctionArgs) {
  const session = await requireUser(request);

  const formData = await request.formData();
  const intent = formData.get('intent');
  const setId = formData.get('setId') as string;

  if (intent === 'delete' && setId) {
    // Verify ownership before delete
    const existing = await getMaterialSet(setId, session.user.id);

    if (!existing) {
      return { error: '자료를 찾을 수 없습니다.' };
    }

    await deleteMaterialSet(setId);
    return { ok: true };
  }

  return { error: '알 수 없는 요청입니다.' };
}

const DIFFICULTY_LABELS: Record<string, string> = {
  basic: '기본',
  standard: '표준',
  advanced: '심화',
};

export default function LibraryPage() {
  const { sets, userName } = useLoaderData<typeof loader>();
  const fetcher = useFetcher();

  return (
    <div className="min-h-screen bg-muted/20">
      {/* 내비게이션 */}
      <header className="border-b bg-background">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-lg font-bold text-primary">
            세모영 AI
          </Link>
          <nav className="flex items-center gap-3">
            <span className="hidden text-sm text-muted-foreground sm:block">
              {userName}
            </span>
            <Button size="sm" asChild>
              <Link to="/generate">문제 만들기</Link>
            </Button>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-8">
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">보관함</h1>
            <p className="mt-1 text-muted-foreground">
              생성한 자료 세트 {sets.length}개
            </p>
          </div>
          <Button asChild>
            <Link to="/generate">+ 새 자료 만들기</Link>
          </Button>
        </div>

        {sets.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-xl border bg-background py-20 text-center">
            <div className="text-4xl">🗂️</div>
            <h2 className="mt-4 text-lg font-semibold">
              보관함이 비어있습니다
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              영어 지문을 입력해서 첫 번째 자료를 만들어 보세요!
            </p>
            <Button className="mt-6" asChild>
              <Link to="/generate">문제 만들기</Link>
            </Button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sets.map((s) => (
              <Card
                key={s.id}
                className="flex flex-col transition hover:shadow-md"
              >
                <CardHeader className="pb-2">
                  <CardTitle className="line-clamp-2 text-base leading-snug">
                    {s.title}
                  </CardTitle>
                </CardHeader>
                <CardContent className="flex flex-1 flex-col gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    <Badge variant="outline">
                      {DIFFICULTY_LABELS[s.difficulty] ?? s.difficulty}
                    </Badge>
                    <Badge
                      variant={s.model === 'mock' ? 'secondary' : 'default'}
                    >
                      {s.model === 'mock' ? '🔧 Mock' : `🤖 ${s.model}`}
                    </Badge>
                    {s.includeStudy && (
                      <Badge variant="outline">📚 학습자료</Badge>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    문항 수: <strong>{s.questionCount}</strong>
                  </p>
                  {s.sourceLabel && (
                    <p className="text-xs text-muted-foreground">
                      출처: {s.sourceLabel}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    {s.createdAt
                      ? format(new Date(s.createdAt), 'yyyy.MM.dd HH:mm')
                      : '—'}
                  </p>
                </CardContent>
                <CardFooter className="flex gap-2 pt-2">
                  <Button size="sm" asChild className="flex-1">
                    <Link to={`/sets/${s.id}`}>열기</Link>
                  </Button>
                  <fetcher.Form method="post">
                    <input type="hidden" name="intent" value="delete" />
                    <input type="hidden" name="setId" value={s.id} />
                    <Button
                      size="sm"
                      variant="destructive"
                      type="submit"
                      onClick={(e) => {
                        if (
                          !confirm(
                            '이 자료를 삭제하시겠습니까? 복구할 수 없습니다.',
                          )
                        ) {
                          e.preventDefault();
                        }
                      }}
                    >
                      삭제
                    </Button>
                  </fetcher.Form>
                </CardFooter>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
