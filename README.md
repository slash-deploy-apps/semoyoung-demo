# S/ASH Webapp Starter

First-party boilerplate used by S/ASH Cloud to scaffold new user projects.

## Dev

```bash
pnpm install
pnpm run dev         # start dev server on http://localhost:3000
```

Other useful commands:

| Command | Description |
|---|---|
| `pnpm run build` | Production build |
| `pnpm run start` | Start production server |
| `pnpm run db:push` | Push schema directly to SQLite |
| `pnpm run db:migrate` | Run Drizzle migrations |
| `pnpm run db:generate` | Generate Drizzle migrations |
| `pnpm run db:studio` | Open Drizzle Studio |
| `pnpm run test` | Run tests (Vitest) |
| `pnpm run typecheck` | TypeScript `tsc --noEmit` |
| `pnpm run lint` | ESLint |

## Environment Variables

Required at minimum:

- `DATABASE_URL` — defaults to `file:./sqlite.db` (local), or set `libsql://...` for Turso/prod
- `DATABASE_AUTH_TOKEN` — optional locally, required for authenticated remote libsql/turso
- `BETTER_AUTH_SECRET` — Secret for auth tokens
- `BETTER_AUTH_URL` — Better Auth base URL (local: `http://localhost:3000`)

Template defaults are committed in `.env`; copy `.env.example` for customization.

## Database

This starter uses **dual database mode** with Drizzle ORM:
- Local default: SQLite (`better-sqlite3`)
- Remote/prod: libsql/Turso (`@libsql/client`)

```bash
pnpm run db:push     # push schema
pnpm run db:migrate  # run migrations
pnpm run db:studio   # open Drizzle Studio
```

The `drizzle/` folder contains generated migrations and must be committed and shipped to production.

## Production

Build with `pnpm run build`, then start with `pnpm run start`.
If you want startup migrations, run `node scripts/migrate-runtime.mjs` before start (or in your deploy pipeline).

Ensure the deployed working directory includes the committed `drizzle/` folder, not just `build/`.

## Deploy via S/ASH

Open the **Deploy** button in your S/ASH workspace. Pick a slug (e.g. `my-app`) and the platform builds, hosts, and gives you a live URL like `https://my-app.app.slash.ai.kr`.

For custom env vars in production, use the **Environment** tab in the deploy modal before you deploy.


## Scaffold Notes

S/ASH scaffold handles git identity bootstrapping for the initial commit when sandbox git config is missing, so no manual git config is required after scaffold.

## Stack

- [React Router v7](https://reactrouter.com)
- [shadcn/ui](https://ui.shadcn.com)
- [Better Auth](https://better-auth.com)
- [Drizzle ORM](https://orm.drizzle.team) + [better-sqlite3](https://github.com/WiseLibs/better-sqlite3)
- [Vitest](https://vitest.dev)
- [Vite](https://vite.dev)