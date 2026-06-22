import { createClient } from '@libsql/client';
import Database from 'better-sqlite3';
import { drizzle as drizzleLibsql } from 'drizzle-orm/libsql';
import { drizzle as drizzleSqlite } from 'drizzle-orm/better-sqlite3';

import * as schema from '~/db/schema';

const databaseUrl = process.env.DATABASE_URL ?? 'file:./sqlite.db';
const isLibsql = databaseUrl.startsWith('libsql://') || databaseUrl.startsWith('wss://');

const db = isLibsql
  ? drizzleLibsql(
      createClient({
        url: databaseUrl,
        authToken: process.env.DATABASE_AUTH_TOKEN,
      }),
      { schema },
    )
  : (() => {
      const sqlitePath = databaseUrl.replace(/^file:/, '');
      const sqlite = new Database(sqlitePath);
      sqlite.pragma('journal_mode = WAL');
      sqlite.pragma('foreign_keys = ON');
      return drizzleSqlite(sqlite, { schema });
    })();

export { db };