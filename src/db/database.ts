import Dexie, { type EntityTable } from 'dexie';
import type {
  DiaryEntry,
  DiaryImage,
  RoutineCheckin,
  RoutineSlot,
  TodoItem,
} from '../types/models';

export class QNotebookDB extends Dexie {
  diaries!: EntityTable<DiaryEntry, 'date'>;
  todos!: EntityTable<TodoItem, 'id'>;
  images!: EntityTable<DiaryImage, 'id'>;
  routines!: EntityTable<RoutineSlot, 'id'>;
  routineCheckins!: EntityTable<RoutineCheckin, 'key'>;

  constructor(name = 'q-calendar-todo-notebook') {
    super(name);
    this.version(1).stores({
      diaries: '&date, updatedAt',
      todos: '&id, date, [date+createdAt], updatedAt',
      images: '&id, date, hash, createdAt',
    });
    this.version(2).stores({
      diaries: '&date, updatedAt',
      todos: '&id, date, [date+createdAt], updatedAt',
      images: '&id, date, hash, createdAt',
      routines: '&id, plan, updatedAt',
      routineCheckins: '&key, date, slotId, updatedAt',
    });
  }
}

export const db = new QNotebookDB();

export class StorageQuotaError extends Error {
  constructor(message = '本地存储空间不足，请先导出备份或前往历史图片管理清理') {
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

export async function estimateStorageUsage(database: QNotebookDB = db): Promise<{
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
  const [diaries, todos, images, routines, checkins] = await Promise.all([
    database.diaries.toArray(),
    database.todos.toArray(),
    database.images.toArray(),
    database.routines.toArray(),
    database.routineCheckins.toArray(),
  ]);
  const approx =
    JSON.stringify(diaries).length +
    JSON.stringify(todos).length +
    JSON.stringify(routines).length +
    JSON.stringify(checkins).length +
    images.reduce((sum, img) => sum + img.dataUrl.length, 0);
  return { usageBytes: approx, quotaBytes: null };
}
