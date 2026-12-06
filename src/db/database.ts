import Dexie, { type EntityTable } from 'dexie';
import type { DiaryEntry, DiaryImage, TodoItem } from '../types/models';

export class QNotebookDB extends Dexie {
  diaries!: EntityTable<DiaryEntry, 'date'>;
  todos!: EntityTable<TodoItem, 'id'>;
  images!: EntityTable<DiaryImage, 'id'>;

  constructor(name = 'q-calendar-todo-notebook') {
    super(name);
    this.version(1).stores({
      diaries: '&date, updatedAt',
      todos: '&id, date, [date+createdAt], updatedAt',
      images: '&id, date, hash, createdAt',
    });
  }
}

export const db = new QNotebookDB();

export class StorageQuotaError extends Error {
  constructor(message = '本地存储空间不足，请先导出备份或清理历史图片') {
    super(message);
    this.name = 'StorageQuotaError';
  }
}

export function isQuotaExceededError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { name?: string; inner?: { name?: string }; code?: number };
  const name = e.name ?? '';
  const innerName = e.inner?.name ?? '';
  return (
    name === 'QuotaExceededError' ||
    innerName === 'QuotaExceededError' ||
    name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    e.code === 22 ||
    e.code === 1014
  );
}

export async function estimateStorageUsage(): Promise<{
  usageBytes: number;
  quotaBytes: number | null;
}> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.usage === 'number') {
        return {
          usageBytes: est.usage,
          quotaBytes: typeof est.quota === 'number' ? est.quota : null,
        };
      }
    } catch {
      // Fallback below
    }
  }
  const [diaries, todos, images] = await Promise.all([
    db.diaries.toArray(),
    db.todos.toArray(),
    db.images.toArray(),
  ]);
  const approx =
    JSON.stringify(diaries).length +
    JSON.stringify(todos).length +
    images.reduce((sum, img) => sum + img.dataUrl.length, 0);
  return { usageBytes: approx, quotaBytes: null };
}
