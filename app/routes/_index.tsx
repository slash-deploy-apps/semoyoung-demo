import { Link, useLoaderData } from 'react-router';
import type { MetaFunction, LoaderFunctionArgs } from 'react-router';

import { auth } from '~/lib/auth.server';
import { Button } from '~/components/ui/button';

export const meta: MetaFunction = () => [
  { title: '세모영 AI — 영어 내신 문제 자동 생성' },
  {
    name: 'description',
    content:
      '지문을 입력하면 내신 대비 학습자료·문제·해설지를 자동으로 생성합니다.',
  },
];

export async function loader({ request }: LoaderFunctionArgs) {
  const session = await auth.api.getSession({ headers: request.headers });
  return { isLoggedIn: !!session };
}

const FEATURES = [
  {
    icon: '📝',
    title: '지문 → 풀세트 자동 생성',
    desc: '영어 지문을 입력하면 학습자료, 객관식 문제, 서술형 문제, 해설까지 한 번에 생성합니다.',
  },
  {
    icon: '🔍',
    title: '내신형 품질 자동 검수',
    desc: '정답 유일성·지문 근거성·원문 보존·서술형 채점기준을 자동으로 점검합니다.',
  },
  {
    icon: '📄',
    title: '학생용/강사용 PDF 분리 출력',
    desc: '학생용 문제지와 강사용 해설지를 별도 PDF로 즉시 다운로드할 수 있습니다.',
  },
  {
    icon: '🗂️',
    title: '보관함 저장 & 재활용',
    desc: '생성한 자료 세트를 보관함에 저장하고 언제든지 다시 열람·출력합니다.',
  },
  {
    icon: '🤖',
    title: '다양한 문제 유형 지원',
    desc: '빈칸 추론, 주제·제목·요지, 어법, 순서 배열, 문장 삽입, 내용 일치·불일치, 서술형 조건 영작.',
  },
  {
    icon: '🔑',
    title: 'API 키 없이도 시연 가능',
    desc: 'OpenAI API 키 없이도 Mock 모드로 전체 흐름을 시연할 수 있습니다.',
  },
];

export default function IndexPage() {
  const { isLoggedIn } = useLoaderData<typeof loader>();

  return (
    <div className="flex min-h-screen flex-col">
      {/* 상단 내비게이션 */}
      <header className="border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <Link to="/" className="text-xl font-bold text-primary">
            세모영 AI
          </Link>
          <nav className="flex items-center gap-3">
            {isLoggedIn ? (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/library">보관함</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link to="/generate">문제 만들기</Link>
                </Button>
              </>
            ) : (
              <>
                <Button variant="ghost" size="sm" asChild>
                  <Link to="/login">로그인</Link>
                </Button>
                <Button size="sm" asChild>
                  <Link to="/signup">시작하기</Link>
                </Button>
              </>
            )}
          </nav>
        </div>
      </header>

      {/* 히어로 섹션 */}
      <section className="flex flex-col items-center justify-center gap-6 px-4 py-20 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border bg-muted px-4 py-1.5 text-sm font-medium">
          <span>🎯</span>
          <span>영어 내신 대비 AI 자동화 플랫폼</span>
        </div>
        <h1 className="max-w-3xl text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
          지문 하나로
          <br />
          <span className="text-primary">내신 풀세트</span>를 만드세요
        </h1>
        <p className="max-w-xl text-lg text-muted-foreground">
          학습자료·객관식·서술형·해설을 AI가 자동 생성합니다.
          <br />
          강사가 직접 만들던 시간을 <strong>세모영 AI</strong>가 줄여드립니다.
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          {isLoggedIn ? (
            <Button size="lg" asChild>
              <Link to="/generate">지금 문제 만들기 →</Link>
            </Button>
          ) : (
            <>
              <Button size="lg" asChild>
                <Link to="/signup">무료로 시작하기 →</Link>
              </Button>
              <Button size="lg" variant="outline" asChild>
                <Link to="/login">로그인</Link>
              </Button>
            </>
          )}
        </div>
      </section>

      {/* 기능 그리드 */}
      <section className="bg-muted/30 px-4 py-16">
        <div className="mx-auto max-w-5xl">
          <h2 className="mb-10 text-center text-2xl font-bold">주요 기능</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div
                key={f.title}
                className="rounded-xl border bg-background p-6 shadow-sm transition hover:shadow-md"
              >
                <div className="mb-3 text-3xl">{f.icon}</div>
                <h3 className="mb-1 font-semibold">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA 섹션 */}
      <section className="px-4 py-16 text-center">
        <h2 className="mb-4 text-2xl font-bold">지금 바로 시작하세요</h2>
        <p className="mb-6 text-muted-foreground">
          회원가입 후 영어 지문을 붙여넣기만 하면 됩니다.
        </p>
        {isLoggedIn ? (
          <Button size="lg" asChild>
            <Link to="/generate">문제 만들기 시작</Link>
          </Button>
        ) : (
          <Button size="lg" asChild>
            <Link to="/signup">무료 회원가입</Link>
          </Button>
        )}
      </section>

      {/* 푸터 */}
      <footer className="border-t py-6 text-center text-sm text-muted-foreground">
        © {new Date().getFullYear()} 세모영 AI. 영어 내신 대비 풀세트 자동 생성
        플랫폼.
      </footer>
    </div>
  );
}
