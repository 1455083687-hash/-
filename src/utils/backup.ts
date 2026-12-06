import { db, isQuotaExceededError, StorageQuotaError, type QNotebookDB } from '../db/database';
import type {
  BackupImportMode,
  BackupPayloadV1,
  BackupPreview,
  DiaryEntry,
  DiaryImage,
  TodoItem,
} from '../types/models';
import { isValidDateKey } from './date';
import { hashString } from './image';

export const CURRENT_SCHEMA_VERSION = 1;

export async function createBackupPayload(database: QNotebookDB = db): Promise<BackupPayloadV1> {
  const [diaries, todos, images] = await Promise.all([
    database.diaries.toArray(),
    database.todos.toArray(),
    database.images.toArray(),
  ]);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    diaries,
    todos,
    images,
  };
}

export function parseAndValidateBackup(rawText: string): {
  payload: BackupPayloadV1;
  preview: BackupPreview;
} {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('备份文件损坏或不是有效的 JSON 格式');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('备份文件结构无效');
  }

  const obj = parsed as Record<string, unknown>;
  if (typeof obj.schemaVersion !== 'number' || !Number.isInteger(obj.schemaVersion)) {
    throw new Error('备份文件缺少有效的 schemaVersion 字段');
  }
  if (obj.schemaVersion > CURRENT_SCHEMA_VERSION || obj.schemaVersion < 1) {
    throw new Error(`不支持的备份版本（v${obj.schemaVersion}），请更新应用后重试`);
  }
  if (!Array.isArray(obj.diaries) || !Array.isArray(obj.todos) || !Array.isArray(obj.images)) {
    throw new Error('备份文件缺少 diaries / todos / images 数据字段');
  }

  const diaries: DiaryEntry[] = [];
  for (const item of obj.diaries) {
    if (!item || typeof item !== 'object') throw new Error('日记记录格式无效');
    const d = item as Record<string, unknown>;
    if (!isValidDateKey(d.date) || typeof d.content !== 'string') {
      throw new Error('日记记录包含无效的日期或内容');
    }
    diaries.push({
      date: d.date,
      content: d.content,
      stickerId: typeof d.stickerId === 'string' ? d.stickerId : null,
      updatedAt: typeof d.updatedAt === 'number' ? d.updatedAt : 0,
    });
  }

  const todos: TodoItem[] = [];
  for (const item of obj.todos) {
    if (!item || typeof item !== 'object') throw new Error('待办记录格式无效');
    const t = item as Record<string, unknown>;
    if (
      typeof t.id !== 'string' ||
      !t.id.trim() ||
      !isValidDateKey(t.date) ||
      typeof t.title !== 'string' ||
      typeof t.completed !== 'boolean'
    ) {
      throw new Error('待办记录包含无效的字段');
    }
    const createdAt = typeof t.createdAt === 'number' ? t.createdAt : 0;
    todos.push({
      id: t.id,
      date: t.date,
      title: t.title,
      completed: t.completed,
      createdAt,
      updatedAt: typeof t.updatedAt === 'number' ? t.updatedAt : createdAt,
    });
  }

  const images: DiaryImage[] = [];
  for (const item of obj.images) {
    if (!item || typeof item !== 'object') throw new Error('图片记录格式无效');
    const img = item as Record<string, unknown>;
    if (
      typeof img.id !== 'string' ||
      !img.id.trim() ||
      !isValidDateKey(img.date) ||
      typeof img.dataUrl !== 'string' ||
      !img.dataUrl.startsWith('data:image/')
    ) {
      throw new Error('图片记录包含无效的数据');
    }
    images.push({
      id: img.id,
      date: img.date,
      dataUrl: img.dataUrl,
      mimeType: typeof img.mimeType === 'string' ? img.mimeType : 'image/jpeg',
      size: typeof img.size === 'number' ? img.size : img.dataUrl.length,
      hash: typeof img.hash === 'string' && img.hash ? img.hash : hashString(img.dataUrl),
      createdAt: typeof img.createdAt === 'number' ? img.createdAt : 0,
    });
  }

  const dateSet = new Set<string>();
  diaries.forEach((d) => dateSet.add(d.date));
  todos.forEach((t) => dateSet.add(t.date));
  images.forEach((img) => dateSet.add(img.date));

  const payload: BackupPayloadV1 = {
    schemaVersion: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : '',
    diaries,
    todos,
    images,
  };

  return {
    payload,
    preview: {
      schemaVersion: payload.schemaVersion,
      exportedAt: payload.exportedAt,
      dateCount: dateSet.size,
      diaryCount: diaries.length,
      todoCount: todos.length,
      imageCount: images.length,
    },
  };
}

/**
 * Atomically imports a validated backup payload.
 * - merge: keeps existing local records (does NOT propagate deletions); same-date diary and same-ID todo keep the newer updatedAt; images dedupe by id or (date + hash).
 * - overwrite: clears all tables and restores backup verbatim.
 */
export async function importBackupPayload(
  payload: BackupPayloadV1,
  mode: BackupImportMode,
  database: QNotebookDB = db
): Promise<void> {
  try {
    await database.transaction('rw', database.diaries, database.todos, database.images, async () => {
      if (mode === 'overwrite') {
        await Promise.all([
          database.diaries.clear(),
          database.todos.clear(),
          database.images.clear(),
        ]);
        if (payload.diaries.length) await database.diaries.bulkPut(payload.diaries);
        if (payload.todos.length) await database.todos.bulkPut(payload.todos);
        if (payload.images.length) await database.images.bulkPut(payload.images);
        return;
      }

      // Merge mode
      for (const incoming of payload.diaries) {
        const existing = await database.diaries.get(incoming.date);
        if (!existing || incoming.updatedAt > existing.updatedAt) {
          await database.diaries.put(incoming);
        }
      }

      for (const incoming of payload.todos) {
        const existing = await database.todos.get(incoming.id);
        if (!existing || incoming.updatedAt > existing.updatedAt) {
          await database.todos.put(incoming);
        }
      }

      const existingImages = await database.images.toArray();
      const existingIds = new Set(existingImages.map((img) => img.id));
      const existingDateHashes = new Set(existingImages.map((img) => `${img.date}::${img.hash}`));

      const imagesToAdd: DiaryImage[] = [];
      for (const incoming of payload.images) {
        const key = `${incoming.date}::${incoming.hash}`;
        if (!existingIds.has(incoming.id) && !existingDateHashes.has(key)) {
          imagesToAdd.push(incoming);
          existingIds.add(incoming.id);
          existingDateHashes.add(key);
        }
      }
      if (imagesToAdd.length) {
        await database.images.bulkAdd(imagesToAdd);
      }
    });
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw new StorageQuotaError();
    }
    throw err;
  }
}
