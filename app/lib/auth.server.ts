import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';

import { db } from '~/lib/db.server';
import { getBetterAuthTrustedOrigins } from '~/lib/trusted-origins.server';

const publicAppUrl = process.env.PUBLIC_APP_URL;
const useSecureCrossSiteCookies =
  process.env.NODE_ENV === 'production' || publicAppUrl?.startsWith('https://') === true;

export const auth = betterAuth({
  baseURL: publicAppUrl,
  trustedOrigins: getBetterAuthTrustedOrigins(),
  database: drizzleAdapter(db, {
    provider: 'sqlite',
  }),
  emailAndPassword: {
    enabled: true,
  },
  ...(useSecureCrossSiteCookies
    ? {
        advanced: {
          defaultCookieAttributes: {
            // iframe 안 cross-site 컨텍스트(예: slash.ai.kr/workspace 에서 e2b.app iframe)에서도
            // 쿠키가 동작하도록 SameSite=None; Secure; Partitioned (CHIPS) 적용.
            // Partitioned는 top-level site 단위로 쿠키를 격리해 third-party 쿠키 차단을 우회한다.
            sameSite: 'none',
            secure: true,
            partitioned: true,
          },
        },
      }
    : {}),
  ...(process.env.BETTER_AUTH_GITHUB_CLIENT_ID &&
  process.env.BETTER_AUTH_GITHUB_CLIENT_SECRET
    ? {
        socialProviders: {
          github: {
            clientId: process.env.BETTER_AUTH_GITHUB_CLIENT_ID,
            clientSecret: process.env.BETTER_AUTH_GITHUB_CLIENT_SECRET,
          },
        },
      }
    : {}),
});

export type Session = typeof auth.$Infer.Session;
