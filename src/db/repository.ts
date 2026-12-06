import type { DateKey, DiaryEntry, DiaryImage, TodoItem } from '../types/models';
import { getMonthPrefix } from '../utils/date';
import { db, isQuotaExceededError, StorageQuotaError, type QNotebookDB } from './database';

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `id-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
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
  const trimmed = entry.content;
  const next: DiaryEntry = {
    date: entry.date,
    content: trimmed,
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

export async function getImagesByDate(
  date: DateKey,
  database: QNotebookDB = db
): Promise<DiaryImage[]> {
  return database.images.where('date').equals(date).sortBy('createdAt');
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
