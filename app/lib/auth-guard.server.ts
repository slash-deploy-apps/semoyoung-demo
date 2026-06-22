/**
 * 인증 가드 유틸리티 — 세션이 없으면 /login으로 redirect한다.
 *
 * 사용법:
 *   const session = await requireUser(request);
 *   // session.user가 보장됨
 */

import { auth } from '~/lib/auth.server';

export interface RequiredSession {
  user: {
    id: string;
    name?: string | null;
    email: string;
    emailVerified: boolean;
    image?: string | null;
    createdAt: Date;
    updatedAt: Date;
  };
  session: {
    id: string;
    token: string;
    expiresAt: Date;
    ipAddress?: string | null;
    userAgent?: string | null;
    userId: string;
    createdAt: Date;
    updatedAt: Date;
  };
}

/**
 * 현재 요청에서 세션을 가져온다.
 * 세션이 없으면 /login으로 redirect하는 Response를 throw한다.
 */
export async function requireUser(request: Request): Promise<RequiredSession> {
  const session = await auth.api.getSession({ headers: request.headers });

  if (!session?.user) {
    const url = new URL(request.url);
    throw new Response(null, {
      status: 302,
      headers: { Location: `/login?next=${encodeURIComponent(url.pathname)}` },
    });
  }

  return session as RequiredSession;
}
