import { relations, sql } from 'drizzle-orm';
import { index, sqliteTable } from 'drizzle-orm/sqlite-core';

// ── 세모영 MVP ─────────────────────────────────────────────────────────────

export const materialSet = sqliteTable(
  'material_set',
  (d) => ({
    id: d
      .text({ length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: d
      .text({ length: 255 })
      .notNull()
      .references(() => user.id),
    title: d.text({ length: 500 }).notNull(),
    passage: d.text().notNull(),
    sourceLabel: d.text({ length: 255 }),
    difficulty: d.text({ length: 50 }).notNull().default('standard'),
    includeStudy: d.integer({ mode: 'boolean' }).notNull().default(true),
    model: d.text({ length: 100 }).notNull().default('mock'),
    createdAt: d
      .integer({ mode: 'timestamp' })
      .default(sql`(unixepoch())`)
      .notNull(),
  }),
  (t) => [index('material_set_user_id_idx').on(t.userId)],
);

export const materialSetRelations = relations(materialSet, ({ one, many }) => ({
  user: one(user, { fields: [materialSet.userId], references: [user.id] }),
  studyItems: many(studyItem),
  questions: many(question),
}));

export const studyItem = sqliteTable(
  'study_item',
  (d) => ({
    id: d
      .text({ length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    setId: d
      .text({ length: 255 })
      .notNull()
      .references(() => materialSet.id),
    kind: d.text({ length: 50 }).notNull(), // 'vocab' | 'translation' | 'theme' | 'summary'
    orderIndex: d.integer().notNull().default(0),
    payload: d.text().notNull(), // JSON
  }),
  (t) => [index('study_item_set_id_idx').on(t.setId)],
);

export const studyItemRelations = relations(studyItem, ({ one }) => ({
  set: one(materialSet, {
    fields: [studyItem.setId],
    references: [materialSet.id],
  }),
}));

export const question = sqliteTable(
  'question',
  (d) => ({
    id: d
      .text({ length: 255 })
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    setId: d
      .text({ length: 255 })
      .notNull()
      .references(() => materialSet.id),
    orderIndex: d.integer().notNull().default(0),
    type: d.text({ length: 50 }).notNull(), // 'blank'|'theme'|'title'|'gist'|'grammar'|'ordering'|'insertion'|'match'|'mismatch'|'writing'
    format: d.text({ length: 20 }).notNull(), // 'mcq' | 'short_answer'
    prompt: d.text().notNull(),
    choices: d.text(), // JSON string[] (mcq only)
    answer: d.text().notNull(),
    explanation: d.text().notNull(),
    rationale: d.text(), // JSON oops-by-choice object
    reviewFlags: d.text(), // JSON string[]
  }),
  (t) => [index('question_set_id_idx').on(t.setId)],
);

export const questionRelations = relations(question, ({ one }) => ({
  set: one(materialSet, {
    fields: [question.setId],
    references: [materialSet.id],
  }),
}));

export const todos = sqliteTable('todo', (d) => ({
  id: d.integer({ mode: 'number' }).primaryKey({ autoIncrement: true }),
  text: d.text({ length: 256 }).notNull(),
  completed: d.integer({ mode: 'number' }).default(0).notNull(),
  createdAt: d
    .integer({ mode: 'number' })
    .default(sql`(unixepoch())`)
    .notNull(),
}));

export const user = sqliteTable('user', (d) => ({
  id: d
    .text({ length: 255 })
    .notNull()
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID()),
  name: d.text({ length: 255 }),
  email: d.text({ length: 255 }).notNull().unique(),
  emailVerified: d.integer({ mode: 'boolean' }).default(false),
  image: d.text({ length: 255 }),
  createdAt: d
    .integer({ mode: 'timestamp' })
    .default(sql`(unixepoch())`)
    .notNull(),
  updatedAt: d.integer({ mode: 'timestamp' }).$onUpdate(() => new Date()),
}));

export const userRelations = relations(user, ({ many }) => ({
  account: many(account),
  session: many(session),
  materialSets: many(materialSet),
}));

export const account = sqliteTable(
  'account',
  (d) => ({
    id: d
      .text({ length: 255 })
      .notNull()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: d
      .text({ length: 255 })
      .notNull()
      .references(() => user.id),
    accountId: d.text({ length: 255 }).notNull(),
    providerId: d.text({ length: 255 }).notNull(),
    accessToken: d.text(),
    refreshToken: d.text(),
    accessTokenExpiresAt: d.integer({ mode: 'timestamp' }),
    refreshTokenExpiresAt: d.integer({ mode: 'timestamp' }),
    scope: d.text({ length: 255 }),
    idToken: d.text(),
    password: d.text(),
    createdAt: d
      .integer({ mode: 'timestamp' })
      .default(sql`(unixepoch())`)
      .notNull(),
    updatedAt: d.integer({ mode: 'timestamp' }).$onUpdate(() => new Date()),
  }),
  (t) => [index('account_user_id_idx').on(t.userId)],
);

export const accountRelations = relations(account, ({ one }) => ({
  user: one(user, { fields: [account.userId], references: [user.id] }),
}));

export const session = sqliteTable(
  'session',
  (d) => ({
    id: d
      .text({ length: 255 })
      .notNull()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: d
      .text({ length: 255 })
      .notNull()
      .references(() => user.id),
    token: d.text({ length: 255 }).notNull().unique(),
    expiresAt: d.integer({ mode: 'timestamp' }).notNull(),
    ipAddress: d.text({ length: 255 }),
    userAgent: d.text({ length: 255 }),
    createdAt: d
      .integer({ mode: 'timestamp' })
      .default(sql`(unixepoch())`)
      .notNull(),
    updatedAt: d.integer({ mode: 'timestamp' }).$onUpdate(() => new Date()),
  }),
  (t) => [index('session_user_id_idx').on(t.userId)],
);

export const sessionRelations = relations(session, ({ one }) => ({
  user: one(user, { fields: [session.userId], references: [user.id] }),
}));

export const verification = sqliteTable(
  'verification',
  (d) => ({
    id: d
      .text({ length: 255 })
      .notNull()
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    identifier: d.text({ length: 255 }).notNull(),
    value: d.text({ length: 255 }).notNull(),
    expiresAt: d.integer({ mode: 'timestamp' }).notNull(),
    createdAt: d
      .integer({ mode: 'timestamp' })
      .default(sql`(unixepoch())`)
      .notNull(),
    updatedAt: d.integer({ mode: 'timestamp' }).$onUpdate(() => new Date()),
  }),
  (t) => [index('verification_identifier_idx').on(t.identifier)],
);
