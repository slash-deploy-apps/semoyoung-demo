/**
 * 자료 세트 데이터 접근 모듈 — DB 쿼리를 중앙화한다.
 * 각 라우트 로더에서 직접 DB를 조회하는 대신 이 모듈의 함수를 사용한다.
 */

import { eq, and, asc, inArray } from 'drizzle-orm';
import { db } from '~/lib/db.server';
import { materialSet, studyItem, question } from '~/db/schema';

// ── 공통 타입 ──────────────────────────────────────────────────────────────────

export type SetRow = typeof materialSet.$inferSelect;

export interface StudyItemParsed {
  id: string;
  setId: string;
  kind: string;
  orderIndex: number;
  payload: Record<string, unknown>;
}

export interface QuestionParsed {
  id: string;
  setId: string;
  orderIndex: number;
  type: string;
  format: string;
  prompt: string;
  choices: string[] | null;
  answer: string;
  explanation: string;
  rationale: Record<string, string> | null;
  reviewFlags: string[];
}

// ── 쿼리 함수 ─────────────────────────────────────────────────────────────────

/**
 * 특정 자료 세트를 소유자 확인 후 조회한다.
 * 세트가 존재하지 않거나 소유자가 다르면 null을 반환한다.
 */
export async function getMaterialSet(
  setId: string,
  userId: string,
): Promise<SetRow | null> {
  const row = await db
    .select()
    .from(materialSet)
    .where(and(eq(materialSet.id, setId), eq(materialSet.userId, userId)))
    .get();
  return row ?? null;
}

/**
 * 세트에 속한 학습자료 항목을 파싱하여 반환한다.
 */
export async function getStudyItems(setId: string): Promise<StudyItemParsed[]> {
  const rows = await db
    .select()
    .from(studyItem)
    .where(eq(studyItem.setId, setId))
    .orderBy(asc(studyItem.orderIndex));

  return rows.map((item) => ({
    ...item,
    payload: JSON.parse(item.payload) as Record<string, unknown>,
  }));
}

/**
 * 세트에 속한 문항을 파싱하여 반환한다.
 */
export async function getQuestions(setId: string): Promise<QuestionParsed[]> {
  const rows = await db
    .select()
    .from(question)
    .where(eq(question.setId, setId))
    .orderBy(asc(question.orderIndex));

  return rows.map((q) => ({
    ...q,
    choices: q.choices ? (JSON.parse(q.choices) as string[]) : null,
    rationale: q.rationale
      ? (JSON.parse(q.rationale) as Record<string, string>)
      : null,
    reviewFlags: q.reviewFlags ? (JSON.parse(q.reviewFlags) as string[]) : [],
  }));
}

/**
 * 특정 사용자의 모든 자료 세트를 생성일 내림차순으로 반환한다.
 * questionCount를 포함한다.
 */
export async function listMaterialSets(
  userId: string,
): Promise<(SetRow & { questionCount: number })[]> {
  const { desc } = await import('drizzle-orm');
  const sets = await db
    .select()
    .from(materialSet)
    .where(eq(materialSet.userId, userId))
    .orderBy(desc(materialSet.createdAt));

  if (sets.length === 0) return [];

  const setIds = sets.map((s) => s.id);
  const questionRows = await db
    .select()
    .from(question)
    .where(inArray(question.setId, setIds));

  const countMap: Record<string, number> = {};
  for (const q of questionRows) {
    countMap[q.setId] = (countMap[q.setId] ?? 0) + 1;
  }

  return sets.map((s) => ({ ...s, questionCount: countMap[s.id] ?? 0 }));
}

/**
 * 자료 세트 및 모든 자식 데이터를 삭제한다.
 * FK 제약이 있으므로 자식 먼저 삭제한다.
 */
export async function deleteMaterialSet(setId: string): Promise<void> {
  await db.delete(studyItem).where(eq(studyItem.setId, setId));
  await db.delete(question).where(eq(question.setId, setId));
  await db.delete(materialSet).where(eq(materialSet.id, setId));
}
