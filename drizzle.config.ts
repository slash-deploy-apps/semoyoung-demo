import { defineConfig } from 'drizzle-kit';

const url = process.env.DATABASE_URL ?? 'file:./sqlite.db';
const isTurso = url.startsWith('libsql://') || url.startsWith('wss://');

export default defineConfig({
  schema: './app/db/schema.ts',
  out: './drizzle',
  dialect: isTurso ? 'turso' : 'sqlite',
  dbCredentials: isTurso
    ? {
        url,
        authToken: process.env.DATABASE_AUTH_TOKEN,
      }
    : {
        url: url.replace(/^file:/, ''),
      },
});
