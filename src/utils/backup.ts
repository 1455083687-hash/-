import { db, isQuotaExceededError, StorageQuotaError, type QNotebookDB } from '../db/database';
import { makeCheckinKey } from '../db/repository';
import type {
  BackupImportMode,
  BackupMergeDiffPreview,
  BackupPayloadV1,
  BackupPreview,
  DiaryEntry,
  DiaryImage,
  RoutineCategory,
  RoutineCheckin,
  RoutinePlanType,
  RoutineSlot,
  TodoItem,
} from '../types/models';
import { isValidDateKey } from './date';
import { hashString } from './image';

export const CURRENT_SCHEMA_VERSION = 1;

const VALID_PLANS = new Set<RoutinePlanType>(['weekday', 'weekend']);
const VALID_CATEGORIES = new Set<RoutineCategory>(['sleep', 'meal', 'focus', 'exercise', 'relax']);
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function createBackupPayload(database: QNotebookDB = db): Promise<BackupPayloadV1> {
  const [diaries, todos, images, routines, routineCheckins] = await Promise.all([
    database.diaries.toArray(),
    database.todos.toArray(),
    database.images.toArray(),
    database.routines.toArray(),
    database.routineCheckins.toArray(),
  ]);
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    diaries,
    todos,
    images,
    routines,
    routineCheckins,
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

  // Routines & checkins are optional in older v1 files, validated strictly when present
  const routines: RoutineSlot[] = [];
  if (obj.routines !== undefined) {
    if (!Array.isArray(obj.routines)) throw new Error('作息模板字段格式无效');
    for (const item of obj.routines) {
      if (!item || typeof item !== 'object') throw new Error('作息模板记录格式无效');
      const r = item as Record<string, unknown>;
      if (
        typeof r.id !== 'string' ||
        !r.id.trim() ||
        !VALID_PLANS.has(r.plan as RoutinePlanType) ||
        typeof r.startTime !== 'string' ||
        !TIME_RE.test(r.startTime) ||
        typeof r.endTime !== 'string' ||
        !TIME_RE.test(r.endTime) ||
        r.startTime === r.endTime ||
        typeof r.title !== 'string' ||
        !VALID_CATEGORIES.has(r.category as RoutineCategory)
      ) {
        throw new Error('作息模板记录包含无效字段');
      }
      routines.push({
        id: r.id,
        plan: r.plan as RoutinePlanType,
        startTime: r.startTime,
        endTime: r.endTime,
        title: r.title,
        category: r.category as RoutineCategory,
        updatedAt: typeof r.updatedAt === 'number' ? r.updatedAt : 0,
      });
    }
  }

  const routineCheckins: RoutineCheckin[] = [];
  if (obj.routineCheckins !== undefined) {
    if (!Array.isArray(obj.routineCheckins)) throw new Error('作息打卡字段格式无效');
    for (const item of obj.routineCheckins) {
      if (!item || typeof item !== 'object') throw new Error('作息打卡记录格式无效');
      const c = item as Record<string, unknown>;
      if (
        !isValidDateKey(c.date) ||
        typeof c.slotId !== 'string' ||
        !c.slotId.trim() ||
        typeof c.checked !== 'boolean'
      ) {
        throw new Error('作息打卡记录包含无效字段');
      }
      routineCheckins.push({
        key: makeCheckinKey(c.date, c.slotId),
        date: c.date,
        slotId: c.slotId,
        checked: c.checked,
        updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : 0,
      });
    }
  }

  const dateSet = new Set<string>();
  diaries.forEach((d) => dateSet.add(d.date));
  todos.forEach((t) => dateSet.add(t.date));
  images.forEach((img) => dateSet.add(img.date));
  routineCheckins.forEach((c) => dateSet.add(c.date));

  const payload: BackupPayloadV1 = {
    schemaVersion: 1,
    exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : '',
    diaries,
    todos,
    images,
    routines,
    routineCheckins,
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
      routineCount: routines.length,
      checkinCount: routineCheckins.length,
    },
  };
}

export async function computeBackupMergeDiff(
  payload: BackupPayloadV1,
  basePreview: BackupPreview,
  database: QNotebookDB = db
): Promise<BackupMergeDiffPreview> {
  const [localDiaries, localTodos, localImages, localRoutines, localCheckins] = await Promise.all([
    database.diaries.toArray(),
    database.todos.toArray(),
    database.images.toArray(),
    database.routines.toArray(),
    database.routineCheckins.toArray(),
  ]);

  const diaryMap = new Map(localDiaries.map((d) => [d.date, d]));
  const diaries = { add: 0, update: 0, keep: 0 };
  for (const incoming of payload.diaries) {
    const existing = diaryMap.get(incoming.date);
    if (!existing) diaries.add += 1;
    else if (incoming.updatedAt > existing.updatedAt) diaries.update += 1;
    else diaries.keep += 1;
  }

  const todoMap = new Map(localTodos.map((t) => [t.id, t]));
  const todos = { add: 0, update: 0, keep: 0 };
  for (const incoming of payload.todos) {
    const existing = todoMap.get(incoming.id);
    if (!existing) todos.add += 1;
    else if (incoming.updatedAt > existing.updatedAt) todos.update += 1;
    else todos.keep += 1;
  }

  const routineMap = new Map(localRoutines.map((r) => [r.id, r]));
  const routines = { add: 0, update: 0, keep: 0 };
  for (const incoming of payload.routines) {
    const existing = routineMap.get(incoming.id);
    if (!existing) routines.add += 1;
    else if (incoming.updatedAt > existing.updatedAt) routines.update += 1;
    else routines.keep += 1;
  }

  const checkinMap = new Map(localCheckins.map((c) => [c.key, c]));
  const routineCheckins = { add: 0, update: 0, keep: 0 };
  for (const incoming of payload.routineCheckins) {
    const existing = checkinMap.get(incoming.key);
    if (!existing) routineCheckins.add += 1;
    else if (incoming.updatedAt > existing.updatedAt) routineCheckins.update += 1;
    else routineCheckins.keep += 1;
  }

  const existingIds = new Set(localImages.map((img) => img.id));
  const existingDateHashes = new Set(localImages.map((img) => `${img.date}::${img.hash}`));
  const images = { add: 0, skip: 0 };
  for (const incoming of payload.images) {
    const key = `${incoming.date}::${incoming.hash}`;
    if (!existingIds.has(incoming.id) && !existingDateHashes.has(key)) {
      images.add += 1;
      existingIds.add(incoming.id);
      existingDateHashes.add(key);
    } else {
      images.skip += 1;
    }
  }

  return {
    ...basePreview,
    diaries,
    todos,
    routines,
    routineCheckins,
    images,
  };
}

/**
 * Atomically imports a validated backup payload across all 5 tables.
 * - merge: adds/updates only (never propagates deletions); newer updatedAt wins, ties keep local.
 * - overwrite: clears all 5 tables and restores backup verbatim.
 */
export async function importBackupPayload(
  payload: BackupPayloadV1,
  mode: BackupImportMode,
  database: QNotebookDB = db
): Promise<void> {
  try {
    await database.transaction(
      'rw',
      [
        database.diaries,
        database.todos,
        database.images,
        database.routines,
        database.routineCheckins,
      ],
      async () => {
        if (mode === 'overwrite') {
          await Promise.all([
            database.diaries.clear(),
            database.todos.clear(),
            database.images.clear(),
            database.routines.clear(),
            database.routineCheckins.clear(),
          ]);
          if (payload.diaries.length) await database.diaries.bulkPut(payload.diaries);
          if (payload.todos.length) await database.todos.bulkPut(payload.todos);
          if (payload.images.length) await database.images.bulkPut(payload.images);
          if (payload.routines.length) await database.routines.bulkPut(payload.routines);
          if (payload.routineCheckins.length) {
            await database.routineCheckins.bulkPut(payload.routineCheckins);
          }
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

        for (const incoming of payload.routines) {
          const existing = await database.routines.get(incoming.id);
          if (!existing || incoming.updatedAt > existing.updatedAt) {
            await database.routines.put(incoming);
          }
        }

        for (const incoming of payload.routineCheckins) {
          const existing = await database.routineCheckins.get(incoming.key);
          if (!existing || incoming.updatedAt > existing.updatedAt) {
            await database.routineCheckins.put(incoming);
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
      }
    );
  } catch (err) {
    if (isQuotaExceededError(err)) {
      throw new StorageQuotaError();
    }
    throw err;
  }
}
