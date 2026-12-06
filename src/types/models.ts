export type DateKey = string; // Local natural day "YYYY-MM-DD"

export type ThemeId = 'sky' | 'bordeaux';

export interface DiaryEntry {
  date: DateKey; // Primary key
  content: string;
  stickerId: string | null;
  updatedAt: number;
}

export interface TodoItem {
  id: string; // UUID primary key
  date: DateKey; // Indexed local natural day "YYYY-MM-DD"
  title: string;
  completed: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface DiaryImage {
  id: string; // UUID primary key
  date: DateKey; // Indexed local natural day "YYYY-MM-DD"
  dataUrl: string;
  mimeType: string;
  size: number;
  hash: string;
  createdAt: number;
}

export type RoutinePlanType = 'weekday' | 'weekend';

export type RoutineCategory = 'sleep' | 'meal' | 'focus' | 'exercise' | 'relax';

export interface RoutineSlot {
  id: string; // UUID primary key
  plan: RoutinePlanType;
  startTime: string; // "HH:MM"
  endTime: string; // "HH:MM"
  title: string;
  category: RoutineCategory;
  updatedAt: number;
}

export interface RoutineCheckin {
  key: string; // Composite primary key `${date}::${slotId}`
  date: DateKey;
  slotId: string;
  checked: boolean;
  updatedAt: number;
}

export interface BackupPayloadV1 {
  schemaVersion: 1;
  exportedAt: string;
  diaries: DiaryEntry[];
  todos: TodoItem[];
  images: DiaryImage[];
  routines: RoutineSlot[];
  routineCheckins: RoutineCheckin[];
}

export type BackupImportMode = 'merge' | 'overwrite';

export interface EntityMergeCounts {
  add: number;
  update: number;
  keep: number;
}

export interface BackupPreview {
  schemaVersion: number;
  exportedAt: string;
  dateCount: number;
  diaryCount: number;
  todoCount: number;
  imageCount: number;
  routineCount: number;
  checkinCount: number;
}

export interface BackupMergeDiffPreview extends BackupPreview {
  diaries: EntityMergeCounts;
  todos: EntityMergeCounts;
  routines: EntityMergeCounts;
  routineCheckins: EntityMergeCounts;
  images: { add: number; skip: number };
}

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

export type DayTodoState =
  | { kind: 'none'; total: 0; completed: 0 }
  | {
      kind: 'partial';
      total: number;
      completed: number;
      pending: number;
      displayMode: 'dots' | 'ratio';
      ratioLabel: string;
    }
  | { kind: 'all_done'; total: number; completed: number };
