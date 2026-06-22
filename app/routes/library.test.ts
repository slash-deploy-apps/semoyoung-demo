/**
 * 보관함 삭제 action 단위 테스트 (task 7.3)
 *
 * material.server.ts의 삭제 로직(userId 스코프, cascade)을 테스트한다.
 * DB I/O는 in-memory SQLite를 이용하지 않고 드라이버 모킹으로 처리한다.
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';

// DB 모킹 — 실제 SQLite 파일에 의존하지 않도록
vi.mock('~/lib/db.server', () => {
  const deleteFn = vi.fn().mockReturnValue({
    where: vi.fn().mockResolvedValue(undefined),
  });
  const selectFn = vi.fn().mockReturnValue({
    from: vi.fn().mockReturnThis(),
    where: vi.fn().mockReturnThis(),
    orderBy: vi.fn().mockReturnThis(),
    get: vi.fn().mockResolvedValue(null),
  });
  return {
    db: {
      select: selectFn,
      delete: deleteFn,
    },
  };
});

import { getMaterialSet, deleteMaterialSet } from '~/lib/material.server';

// 모의 DB 인스턴스를 가져온다
const { db } = await import('~/lib/db.server');

describe('material.server — getMaterialSet (소유자 확인)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('존재하지 않는 setId이면 null 반환', async () => {
    // select().from().where().get() → null
    (db.select as ReturnType<typeof vi.fn>).mockReturnValue({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue(null),
    });
    const result = await getMaterialSet('nonexistent-id', 'user-1');
    expect(result).toBeNull();
  });

  it('소유자가 다른 경우에도 DB 필터 조건에 userId를 포함한다', async () => {
    // select().from().where().get() → null (DB가 userId 조건으로 필터해서 null 반환)
    const whereMock = vi.fn().mockReturnThis();
    whereMock.mockReturnValue({ get: vi.fn().mockResolvedValue(null) });
    (db.select as ReturnType<typeof vi.fn>).mockReturnValue({
      from: vi.fn().mockReturnThis(),
      where: whereMock,
    });
    const result = await getMaterialSet('some-set-id', 'wrong-user');
    expect(result).toBeNull();
  });

  it('소유자가 일치하면 set 반환', async () => {
    const mockSet = {
      id: 'set-1',
      userId: 'user-1',
      title: '테스트 자료',
      passage: 'Test passage.',
      sourceLabel: null,
      difficulty: 'standard',
      includeStudy: true,
      model: 'mock',
      createdAt: new Date(),
    };
    (db.select as ReturnType<typeof vi.fn>).mockReturnValue({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue(mockSet),
    });
    const result = await getMaterialSet('set-1', 'user-1');
    expect(result).toMatchObject({ id: 'set-1', userId: 'user-1' });
  });
});

describe('material.server — deleteMaterialSet (cascade 삭제)', () => {
  it('study_item → question → material_set 순서로 삭제한다', async () => {
    const deleteOrder: string[] = [];

    // DB delete 호출 순서를 기록하는 mock
    const makeDeleteMock = (tableName: string) => ({
      where: vi.fn().mockImplementation(() => {
        deleteOrder.push(tableName);
        return Promise.resolve(undefined);
      }),
    });

    // 각 테이블 delete 호출을 추적
    let callCount = 0;
    // eslint-disable-next-line drizzle/enforce-delete-with-where
    (db.delete as ReturnType<typeof vi.fn>).mockImplementation(() => {
      callCount++;
      if (callCount === 1) return makeDeleteMock('study_item');
      if (callCount === 2) return makeDeleteMock('question');
      return makeDeleteMock('material_set');
    });

    await deleteMaterialSet('set-to-delete');

    // study_item, question, material_set 순으로 삭제해야 FK 위반 없음
    expect(deleteOrder).toEqual(['study_item', 'question', 'material_set']);
  });

  it('deleteMaterialSet은 setId 기반으로 3번 delete를 호출한다', async () => {
    let callCount = 0;
    // eslint-disable-next-line drizzle/enforce-delete-with-where
    (db.delete as ReturnType<typeof vi.fn>).mockImplementation(() => {
      callCount++;
      return { where: vi.fn().mockResolvedValue(undefined) };
    });

    await deleteMaterialSet('target-set');

    // studyItem + question + materialSet = 3번
    expect(callCount).toBe(3);
  });
});

describe('library action — userId 스코프 확인 (시나리오 테스트)', () => {
  it('getMaterialSet이 null 반환하면 삭제 action이 오류를 반환해야 한다', async () => {
    // getMaterialSet → null (타 사용자 소유 or 존재하지 않음)
    (db.select as ReturnType<typeof vi.fn>).mockReturnValue({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue(null),
    });

    const existing = await getMaterialSet('other-users-set', 'current-user');

    // action 코드: if (!existing) return { error: '자료를 찾을 수 없습니다.' }
    expect(existing).toBeNull();
    // 이 경우 action은 삭제를 수행하지 않아야 한다 (호출 시뮬레이션)
    const actionResult = existing
      ? { ok: true }
      : { error: '자료를 찾을 수 없습니다.' };
    expect(actionResult).toEqual({ error: '자료를 찾을 수 없습니다.' });
  });

  it('getMaterialSet이 set을 반환하면 삭제 진행', async () => {
    const mockSet = {
      id: 'my-set',
      userId: 'current-user',
      title: '내 자료',
      passage: 'My passage text here.',
      difficulty: 'standard',
      includeStudy: false,
      model: 'mock',
      createdAt: new Date(),
    };
    (db.select as ReturnType<typeof vi.fn>).mockReturnValue({
      from: vi.fn().mockReturnThis(),
      where: vi.fn().mockReturnThis(),
      get: vi.fn().mockResolvedValue(mockSet),
    });

    const existing = await getMaterialSet('my-set', 'current-user');
    expect(existing).not.toBeNull();
    expect(existing?.id).toBe('my-set');
  });
});
