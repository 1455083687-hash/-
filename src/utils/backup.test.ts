import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QNotebookDB } from '../db/database';
import {
  addDiaryImage,
  addRoutineSlot,
  addTodo,
  getAllRoutineSlots,
  getDiary,
  getImagesByDate,
  getRoutineCheckinsByDate,
  getTodosByDate,
  saveDiary,
  toggleRoutineCheckin,
} from '../db/repository';
import {
  computeBackupMergeDiff,
  createBackupPayload,
  importBackupPayload,
  parseAndValidateBackup,
} from './backup';

describe('backup export & import', () => {
  let testDb: QNotebookDB;

  beforeEach(() => {
    testDb = new QNotebookDB(`test-backup-${Date.now()}-${Math.random()}`);
  });

  afterEach(async () => {
    await testDb.delete();
  });

  it('rejects malformed JSON and unsupported schemaVersion without touching existing data', async () => {
    await saveDiary({ date: '2026-12-06', content: '本地原有日记', stickerId: 'cat' }, testDb);

    expect(() => parseAndValidateBackup('{not-json')).toThrow(/损坏|JSON/);
    expect(() =>
      parseAndValidateBackup(
        JSON.stringify({ schemaVersion: 99, exportedAt: '', diaries: [], todos: [], images: [] })
      )
    ).toThrow(/不支持的备份版本/);

    expect((await getDiary('2026-12-06', testDb))?.content).toBe('本地原有日记');
  });

  it('merges by newer updatedAt for diaries and todos, dedupes images, and preserves local-only records', async () => {
    await saveDiary(
      { date: '2026-12-06', content: '较旧本地日记', stickerId: 'cat', updatedAt: 1000 },
      testDb
    );
    await saveDiary(
      { date: '2026-12-05', content: '仅本地存在的日记', stickerId: 'dog', updatedAt: 1000 },
      testDb
    );
    await testDb.todos.add({
      id: 'todo-same',
      date: '2026-12-06',
      title: '较新本地待办',
      completed: true,
      createdAt: 500,
      updatedAt: 3000,
    });
    await addDiaryImage(
      {
        id: 'img-local',
        date: '2026-12-06',
        dataUrl: 'data:image/png;base64,AAAA',
        mimeType: 'image/png',
        size: 4,
        hash: 'same-hash',
      },
      testDb
    );

    const incomingRaw = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-06T00:00:00.000Z',
      diaries: [
        { date: '2026-12-06', content: '较新备份日记', stickerId: 'bear', updatedAt: 2000 },
      ],
      todos: [
        {
          id: 'todo-same',
          date: '2026-12-06',
          title: '较旧备份待办',
          completed: false,
          createdAt: 500,
          updatedAt: 1500,
        },
        {
          id: 'todo-new',
          date: '2026-12-06',
          title: '备份新增待办',
          completed: false,
          createdAt: 800,
          updatedAt: 800,
        },
      ],
      images: [
        {
          id: 'img-dup-hash',
          date: '2026-12-06',
          dataUrl: 'data:image/png;base64,AAAA',
          mimeType: 'image/png',
          size: 4,
          hash: 'same-hash',
          createdAt: 100,
        },
      ],
    });

    const { payload, preview } = parseAndValidateBackup(incomingRaw);
    expect(preview.dateCount).toBe(1);
    expect(preview.todoCount).toBe(2);
    expect(preview.imageCount).toBe(1);

    await importBackupPayload(payload, 'merge', testDb);

    // Newer incoming diary wins
    expect((await getDiary('2026-12-06', testDb))?.content).toBe('较新备份日记');
    // Local-only diary is preserved (merge does not propagate deletions)
    expect((await getDiary('2026-12-05', testDb))?.content).toBe('仅本地存在的日记');
    // Same-ID todo keeps newer local updatedAt, plus new todo added
    const todos = await getTodosByDate('2026-12-06', testDb);
    expect(todos).toHaveLength(2);
    expect(todos.find((t) => t.id === 'todo-same')?.title).toBe('较新本地待办');
    expect(todos.find((t) => t.id === 'todo-new')?.title).toBe('备份新增待办');
    // Duplicate image by hash is skipped
    expect(await getImagesByDate('2026-12-06', testDb)).toHaveLength(1);
  });

  it('overwrites local data cleanly in overwrite mode and round-trips export', async () => {
    await saveDiary({ date: '2026-12-01', content: '会被覆盖的旧数据', stickerId: null }, testDb);
    await addTodo('2026-12-01', '旧待办', testDb);

    const exported = await createBackupPayload(testDb);
    expect(exported.schemaVersion).toBe(1);
    expect(exported.diaries).toHaveLength(1);

    const { payload } = parseAndValidateBackup(
      JSON.stringify({
        schemaVersion: 1,
        exportedAt: '2026-12-06T00:00:00.000Z',
        diaries: [{ date: '2026-12-06', content: '全新数据', stickerId: 'cat', updatedAt: 5000 }],
        todos: [],
        images: [],
      })
    );

    await importBackupPayload(payload, 'overwrite', testDb);
    expect(await getDiary('2026-12-01', testDb)).toBeUndefined();
    expect(await getTodosByDate('2026-12-01', testDb)).toHaveLength(0);
    expect((await getDiary('2026-12-06', testDb))?.content).toBe('全新数据');
  });

  it('computes add/update/keep merge diff and merges routines & checkins by updatedAt with local tie-breaker', async () => {
    const slot = await addRoutineSlot(
      {
        id: 'rt-1',
        plan: 'weekday',
        startTime: '08:00',
        endTime: '09:00',
        title: '本地作息',
        category: 'focus',
        updatedAt: 2000,
      },
      testDb
    );
    await toggleRoutineCheckin('2026-12-06', slot.id, testDb);
    await testDb.routineCheckins.put({
      key: '2026-12-06::rt-1',
      date: '2026-12-06',
      slotId: 'rt-1',
      checked: true,
      updatedAt: 2000,
    });

    const raw = JSON.stringify({
      schemaVersion: 1,
      exportedAt: '2026-12-06T00:00:00.000Z',
      diaries: [],
      todos: [],
      images: [],
      routines: [
        {
          id: 'rt-1',
          plan: 'weekday',
          startTime: '08:00',
          endTime: '09:00',
          title: '同时间戳备份作息',
          category: 'focus',
          updatedAt: 2000, // tie -> keep local
        },
        {
          id: 'rt-2',
          plan: 'weekend',
          startTime: '10:00',
          endTime: '11:00',
          title: '新增周末作息',
          category: 'relax',
          updatedAt: 1000,
        },
      ],
      routineCheckins: [
        {
          date: '2026-12-06',
          slotId: 'rt-1',
          checked: false,
          updatedAt: 3000, // newer -> update
        },
      ],
    });

    const { payload, preview } = parseAndValidateBackup(raw);
    const diff = await computeBackupMergeDiff(payload, preview, testDb);
    expect(diff.routines).toEqual({ add: 1, update: 0, keep: 1 });
    expect(diff.routineCheckins).toEqual({ add: 0, update: 1, keep: 0 });

    await importBackupPayload(payload, 'merge', testDb);
    const allSlots = await getAllRoutineSlots(testDb);
    expect(allSlots).toHaveLength(2);
    expect(allSlots.find((s) => s.id === 'rt-1')?.title).toBe('本地作息');
    const checkins = await getRoutineCheckinsByDate('2026-12-06', testDb);
    expect(checkins[0].checked).toBe(false);
  });
});
