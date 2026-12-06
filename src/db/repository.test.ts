import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QNotebookDB } from './database';
import {
  addDiaryImage,
  addTodo,
  deleteDiaryImage,
  deleteTodo,
  getDiary,
  getImagesByDate,
  getMonthData,
  getTodosByDate,
  getYearSummary,
  saveDiary,
  updateTodo,
} from './repository';

describe('IndexedDB repository', () => {
  let testDb: QNotebookDB;

  beforeEach(() => {
    testDb = new QNotebookDB(`test-repo-${Date.now()}-${Math.random()}`);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('saves, reads, and cleans up empty diary entries keyed by YYYY-MM-DD', async () => {
    await saveDiary({ date: '2026-12-06', content: '喝了一杯奶茶', stickerId: 'cat' }, testDb);
    const loaded = await getDiary('2026-12-06', testDb);
    expect(loaded?.content).toBe('喝了一杯奶茶');
    expect(loaded?.stickerId).toBe('cat');
    expect(loaded?.updatedAt).toBeGreaterThan(0);

    // Clearing both content and sticker deletes the empty diary record
    await saveDiary({ date: '2026-12-06', content: '   ', stickerId: null }, testDb);
    expect(await getDiary('2026-12-06', testDb)).toBeUndefined();
  });

  it('supports multiple todos per day with unique UUIDs and date indexing', async () => {
    const t1 = await addTodo('2026-12-06', '买麻酱土豆粉', testDb);
    const t2 = await addTodo('2026-12-06', '写周报', testDb);
    expect(t1.id).not.toBe(t2.id);

    const list = await getTodosByDate('2026-12-06', testDb);
    expect(list).toHaveLength(2);

    await updateTodo(t1.id, { completed: true, title: '买麻酱土豆粉！' }, testDb);
    const updated = await getTodosByDate('2026-12-06', testDb);
    expect(updated.find((x) => x.id === t1.id)?.completed).toBe(true);
    expect(updated.find((x) => x.id === t1.id)?.title).toBe('买麻酱土豆粉！');

    await deleteTodo(t2.id, testDb);
    expect(await getTodosByDate('2026-12-06', testDb)).toHaveLength(1);
  });

  it('stores and deletes diary images to release storage', async () => {
    const img = await addDiaryImage(
      {
        date: '2026-12-06',
        dataUrl: 'data:image/png;base64,iVBORw0KGgo=',
        mimeType: 'image/png',
        size: 12,
        hash: 'abc123',
      },
      testDb
    );
    expect(await getImagesByDate('2026-12-06', testDb)).toHaveLength(1);

    await deleteDiaryImage(img.id, testDb);
    expect(await getImagesByDate('2026-12-06', testDb)).toHaveLength(0);
  });

  it('aggregates month data and year summary accurately', async () => {
    await saveDiary({ date: '2026-05-02', content: '想吃麻酱土豆粉', stickerId: 'elephant' }, testDb);
    const t1 = await addTodo('2026-05-02', '买菜', testDb);
    await addTodo('2026-05-09', '看电影', testDb);
    await updateTodo(t1.id, { completed: true }, testDb);

    const monthData = await getMonthData(2026, 5, testDb);
    expect(monthData.diariesByDate['2026-05-02']?.content).toBe('想吃麻酱土豆粉');
    expect(monthData.todosByDate['2026-05-02']).toHaveLength(1);
    expect(monthData.todosByDate['2026-05-09']).toHaveLength(1);

    const summary = await getYearSummary(2026, testDb);
    expect(summary).toHaveLength(12);
    expect(summary[4]).toEqual({
      month: 5,
      diaryDays: 1,
      todoTotal: 2,
      todoCompleted: 1,
    });
  });
});
