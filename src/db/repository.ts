import type {
  DateKey,
  DiaryEntry,
  DiaryImage,
  RoutineCheckin,
  RoutineSlot,
  TodoItem,
} from '../types/models';
import { getMonthPrefix, getTodayDateKey } from '../utils/date';
import { db, isQuotaExceededError, StorageQuotaError, type QNotebookDB } from './database';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function makeCheckinKey(date: DateKey, slotId: string): string {
  return `${date}::${slotId}`;
}

async function runWrite<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw new StorageQuotaError();
    }
    throw err;
  }
}

// --- Diaries ---

export async function getDiary(
  date: DateKey,
  database: QNotebookDB = db
): Promise<DiaryEntry | undefined> {
  return database.diaries.get(date);
}

export async function saveDiary(
  entry: Omit<DiaryEntry, 'updatedAt'> & { updatedAt?: number },
  database: QNotebookDB = db
): Promise<DiaryEntry> {
  const next: DiaryEntry = {
    date: entry.date,
    content: entry.content,
    stickerId: entry.stickerId ?? null,
    updatedAt: entry.updatedAt ?? Date.now(),
  };
  return runWrite(async () => {
    if (!next.content.trim() && !next.stickerId) {
      await database.diaries.delete(next.date);
    } else {
      await database.diaries.put(next);
    }
    return next;
  });
}

// --- Todos ---

export async function getTodosByDate(
  date: DateKey,
  database: QNotebookDB = db
): Promise<TodoItem[]> {
  return database.todos.where('date').equals(date).sortBy('createdAt');
}

export async function addTodo(
  date: DateKey,
  title: string,
  database: QNotebookDB = db
): Promise<TodoItem> {
  const cleanTitle = title.trim();
  if (!cleanTitle) {
    throw new Error('待办内容不能为空');
  }
  const now = Date.now();
  const item: TodoItem = {
    id: generateId(),
    date,
    title: cleanTitle,
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
  return runWrite(async () => {
    await database.todos.add(item);
    return item;
  });
}

export async function updateTodo(
  id: string,
  patch: Partial<Pick<TodoItem, 'title' | 'completed'>>,
  database: QNotebookDB = db
): Promise<TodoItem | undefined> {
  return runWrite(async () => {
    const existing = await database.todos.get(id);
    if (!existing) return undefined;
    const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
    if (!nextTitle) {
      throw new Error('待办内容不能为空');
    }
    const updated: TodoItem = {
      ...existing,
      title: nextTitle,
      completed: patch.completed !== undefined ? patch.completed : existing.completed,
      updatedAt: Date.now(),
    };
    await database.todos.put(updated);
    return updated;
  });
}

export async function deleteTodo(id: string, database: QNotebookDB = db): Promise<void> {
  return runWrite(async () => {
    await database.todos.delete(id);
  });
}

/**
 * Moves a single incomplete todo to targetDate (in-place update preserving id & createdAt).
 */
export async function moveTodoToDate(
  id: string,
  targetDate: DateKey,
  database: QNotebookDB = db
): Promise<TodoItem | undefined> {
  return runWrite(async () => {
    const existing = await database.todos.get(id);
    if (!existing || existing.completed) return undefined;
    if (existing.date === targetDate) return existing;
    const updated: TodoItem = {
      ...existing,
      date: targetDate,
      updatedAt: Date.now(),
    };
    await database.todos.put(updated);
    return updated;
  });
}

/**
 * Moves all incomplete todos from a specific date to targetDate in a single atomic transaction.
 * Returns the number of todos moved.
 */
export async function moveIncompleteTodosToDate(
  fromDate: DateKey,
  targetDate: DateKey,
  database: QNotebookDB = db
): Promise<number> {
  if (fromDate === targetDate) return 0;
  return runWrite(async () => {
    return database.transaction('rw', database.todos, async () => {
      const candidates = await database.todos.where('date').equals(fromDate).toArray();
      const incomplete = candidates.filter((t) => !t.completed);
      if (incomplete.length === 0) return 0;
      const now = Date.now();
      await database.todos.bulkPut(
        incomplete.map((t) => ({
          ...t,
          date: targetDate,
          updatedAt: now,
        }))
      );
      return incomplete.length;
    });
  });
}

/**
 * Automatically rolls over all incomplete todos from past dates (< todayKey) to todayKey.
 * Preserves id & createdAt and updates date & updatedAt so backup merge stays compatible.
 * Returns the number of todos rolled over.
 */
export async function rolloverOverdueTodos(
  todayKey: DateKey = getTodayDateKey(),
  database: QNotebookDB = db
): Promise<number> {
  return runWrite(async () => {
    return database.transaction('rw', database.todos, async () => {
      const pastTodos = await database.todos.where('date').below(todayKey).toArray();
      const incomplete = pastTodos.filter((t) => !t.completed);
      if (incomplete.length === 0) return 0;
      const now = Date.now();
      await database.todos.bulkPut(
        incomplete.map((t) => ({
          ...t,
          date: todayKey,
          updatedAt: now,
        }))
      );
      return incomplete.length;
    });
  });
}

// --- Images ---

export async function getImagesByDate(
  date: DateKey,
  database: QNotebookDB = db
): Promise<DiaryImage[]> {
  return database.images.where('date').equals(date).sortBy('createdAt');
}

export async function getAllImagesDesc(database: QNotebookDB = db): Promise<DiaryImage[]> {
  const all = await database.images.toArray();
  return all.sort((a, b) => b.createdAt - a.createdAt);
}

export async function addDiaryImage(
  image: Omit<DiaryImage, 'id' | 'createdAt'> & { id?: string; createdAt?: number },
  database: QNotebookDB = db
): Promise<DiaryImage> {
  const record: DiaryImage = {
    ...image,
    id: image.id ?? generateId(),
    createdAt: image.createdAt ?? Date.now(),
  };
  return runWrite(async () => {
    await database.images.add(record);
    return record;
  });
}

export async function deleteDiaryImage(id: string, database: QNotebookDB = db): Promise<void> {
  return runWrite(async () => {
    await database.images.delete(id);
  });
}

export async function deleteDiaryImagesBatch(
  ids: string[],
  database: QNotebookDB = db
): Promise<void> {
  if (ids.length === 0) return;
  return runWrite(async () => {
    await database.images.bulkDelete(ids);
  });
}

// --- Routines & Daily Checkins ---

export async function getAllRoutineSlots(database: QNotebookDB = db): Promise<RoutineSlot[]> {
  return database.routines.toArray();
}

export async function addRoutineSlot(
  slot: Omit<RoutineSlot, 'id' | 'updatedAt'> & { id?: string; updatedAt?: number },
  database: QNotebookDB = db
): Promise<RoutineSlot> {
  const cleanTitle = slot.title.trim();
  if (!cleanTitle) throw new Error('作息事项内容不能为空');
  if (slot.startTime === slot.endTime) {
    throw new Error('开始时间与结束时间不能相同');
  }
  const record: RoutineSlot = {
    ...slot,
    id: slot.id ?? generateId(),
    title: cleanTitle,
    updatedAt: slot.updatedAt ?? Date.now(),
  };
  return runWrite(async () => {
    await database.routines.add(record);
    return record;
  });
}

export async function updateRoutineSlot(
  id: string,
  patch: Partial<Omit<RoutineSlot, 'id'>>,
  database: QNotebookDB = db
): Promise<RoutineSlot | undefined> {
  return runWrite(async () => {
    const existing = await database.routines.get(id);
    if (!existing) return undefined;
    const nextTitle = patch.title !== undefined ? patch.title.trim() : existing.title;
    if (!nextTitle) throw new Error('作息事项内容不能为空');
    const nextStart = patch.startTime ?? existing.startTime;
    const nextEnd = patch.endTime ?? existing.endTime;
    if (nextStart === nextEnd) {
      throw new Error('开始时间与结束时间不能相同');
    }
    const updated: RoutineSlot = {
      ...existing,
      ...patch,
      title: nextTitle,
      startTime: nextStart,
      endTime: nextEnd,
      updatedAt: Date.now(),
    };
    await database.routines.put(updated);
    return updated;
  });
}

/**
 * Deletes a routine template slot and removes ONLY today's checkin for that slot,
 * preserving historical (< today) checkin records per PRD 3.5.
 */
export async function deleteRoutineSlot(
  id: string,
  todayKey: DateKey = getTodayDateKey(),
  database: QNotebookDB = db
): Promise<void> {
  return runWrite(async () => {
    await database.transaction('rw', database.routines, database.routineCheckins, async () => {
      await database.routines.delete(id);
      await database.routineCheckins.delete(makeCheckinKey(todayKey, id));
    });
  });
}

export async function getRoutineCheckinsByDate(
  date: DateKey,
  database: QNotebookDB = db
): Promise<RoutineCheckin[]> {
  return database.routineCheckins.where('date').equals(date).toArray();
}

export async function toggleRoutineCheckin(
  date: DateKey,
  slotId: string,
  database: QNotebookDB = db
): Promise<RoutineCheckin> {
  const key = makeCheckinKey(date, slotId);
  return runWrite(async () => {
    const existing = await database.routineCheckins.get(key);
    const next: RoutineCheckin = {
      key,
      date,
      slotId,
      checked: existing ? !existing.checked : true,
      updatedAt: Date.now(),
    };
    await database.routineCheckins.put(next);
    return next;
  });
}

// --- Aggregations ---

export interface MonthDataSnapshot {
  diariesByDate: Record<DateKey, DiaryEntry>;
  todosByDate: Record<DateKey, TodoItem[]>;
  imagesByDate: Record<DateKey, DiaryImage[]>;
}

export async function getMonthData(
  year: number,
  month: number,
  database: QNotebookDB = db
): Promise<MonthDataSnapshot> {
  const prefix = getMonthPrefix(year, month);
  const start = `${prefix}-01`;
  const end = `${prefix}-31`;

  const [diaries, todos, images] = await Promise.all([
    database.diaries.where('date').between(start, end, true, true).toArray(),
    database.todos.where('date').between(start, end, true, true).toArray(),
    database.images.where('date').between(start, end, true, true).toArray(),
  ]);

  const diariesByDate: Record<DateKey, DiaryEntry> = {};
  for (const d of diaries) {
    diariesByDate[d.date] = d;
  }

  const todosByDate: Record<DateKey, TodoItem[]> = {};
  for (const t of todos) {
    (todosByDate[t.date] ??= []).push(t);
  }

  const imagesByDate: Record<DateKey, DiaryImage[]> = {};
  for (const img of images) {
    (imagesByDate[img.date] ??= []).push(img);
  }

  return { diariesByDate, todosByDate, imagesByDate };
}

export interface YearMonthSummary {
  month: number; // 1-12
  diaryDays: number;
  todoTotal: number;
  todoCompleted: number;
}

export async function getYearSummary(
  year: number,
  database: QNotebookDB = db
): Promise<YearMonthSummary[]> {
  const start = `${String(year).padStart(4, '0')}-01-01`;
  const end = `${String(year).padStart(4, '0')}-12-31`;

  const [diaries, todos, images] = await Promise.all([
    database.diaries.where('date').between(start, end, true, true).toArray(),
    database.todos.where('date').between(start, end, true, true).toArray(),
    database.images.where('date').between(start, end, true, true).toArray(),
  ]);

  const summaries: YearMonthSummary[] = Array.from({ length: 12 }, (_, idx) => ({
    month: idx + 1,
    diaryDays: 0,
    todoTotal: 0,
    todoCompleted: 0,
  }));

  const diaryDaySets = Array.from({ length: 12 }, () => new Set<string>());
  for (const d of diaries) {
    const m = Number(d.date.slice(5, 7));
    if (m >= 1 && m <= 12 && (d.content.trim() || d.stickerId)) {
      diaryDaySets[m - 1].add(d.date);
    }
  }
  for (const img of images) {
    const m = Number(img.date.slice(5, 7));
    if (m >= 1 && m <= 12) {
      diaryDaySets[m - 1].add(img.date);
    }
  }
  for (let i = 0; i < 12; i++) {
    summaries[i].diaryDays = diaryDaySets[i].size;
  }

  for (const t of todos) {
    const m = Number(t.date.slice(5, 7));
    if (m >= 1 && m <= 12) {
      summaries[m - 1].todoTotal += 1;
      if (t.completed) {
        summaries[m - 1].todoCompleted += 1;
      }
    }
  }

  return summaries;
}

export async function getDatabaseCounts(database: QNotebookDB = db): Promise<{
  diaryCount: number;
  todoCount: number;
  imageCount: number;
  routineCount: number;
}> {
  const [diaryCount, todoCount, imageCount, routineCount] = await Promise.all([
    database.diaries.count(),
    database.todos.count(),
    database.images.count(),
    database.routines.count(),
  ]);
  return { diaryCount, todoCount, imageCount, routineCount };
}
