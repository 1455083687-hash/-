import { makeCheckinKey } from '../db/repository';
import type {
  BackupPayloadV1,
  DateKey,
  DiaryEntry,
  DiaryImage,
  RoutineCheckin,
  RoutineSlot,
  TodoItem,
} from '../types/models';
import { formatDateKey, getTodayDateKey, parseDateKey, shiftMonth } from '../utils/date';

function makeDemoPhotoSvg(title: string, bg1: string, bg2: string, emoji: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240" viewBox="0 0 320 240">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg1}"/>
        <stop offset="100%" stop-color="${bg2}"/>
      </linearGradient>
    </defs>
    <rect width="320" height="240" rx="20" fill="url(#g)"/>
    <circle cx="265" cy="52" r="38" fill="rgba(255,255,255,0.28)"/>
    <circle cx="52" cy="192" r="46" fill="rgba(255,255,255,0.22)"/>
    <text x="160" y="118" font-size="64" text-anchor="middle">${emoji}</text>
    <rect x="64" y="156" width="192" height="36" rx="18" fill="rgba(255,255,255,0.82)"/>
    <text x="160" y="180" font-family="sans-serif" font-size="16" font-weight="600" fill="#46525e" text-anchor="middle">${title}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createSampleBackupPayload(todayKey: DateKey = getTodayDateKey()): BackupPayloadV1 {
  const { year, month, day } = parseDateKey(todayKey);
  const prev = shiftMonth(year, month, -1);
  const d = (targetDay: number) => formatDateKey(year, month, Math.min(targetDay, 28));
  const now = Date.now();

  const day2 = d(2);
  const day9 = d(9);
  const day14 = d(14);
  const prevDay15 = formatDateKey(prev.year, prev.month, 15);

  const diaries: DiaryEntry[] = [
    {
      date: day2,
      content: '想吃麻酱土豆粉！下班路过巷口买了一份加双倍麻酱，幸福感爆棚。',
      stickerId: null,
      updatedAt: now - 86400_000 * 4,
    },
    {
      date: todayKey,
      content: '喝一杯奶茶！西瓜啵啵真好喝哇！\n今天开始使用新版本手账，数据全部离线保存在本地，清爽又安心。',
      stickerId: null,
      updatedAt: now,
    },
    {
      date: day9 === todayKey ? d(11) : day9,
      content: '好想吃小蛋糕，朋友正好过生日，有理由吃甜品啦！',
      stickerId: null,
      updatedAt: now - 1000,
    },
    {
      date: prevDay15,
      content: '上个月的回忆：和朋友去吃了热气腾腾的寿喜锅，约好下个月一起看展。',
      stickerId: null,
      updatedAt: now - 86400_000 * 20,
    },
  ];

  const todos: TodoItem[] = [
    {
      id: 'sample-t1',
      date: day2,
      title: '买麻酱土豆粉',
      completed: true,
      createdAt: now - 5000,
      updatedAt: now - 4000,
    },
    {
      id: 'sample-t2',
      date: day2,
      title: '给绿植浇水',
      completed: true,
      createdAt: now - 4500,
      updatedAt: now - 3500,
    },
    {
      id: 'sample-t3',
      date: todayKey,
      title: '体验翻书切月和单日自动保存',
      completed: true,
      createdAt: now - 3000,
      updatedAt: now - 2000,
    },
    {
      id: 'sample-t4',
      date: todayKey,
      title: '试试导出当月 A4 手账 PDF',
      completed: false,
      createdAt: now - 2600,
      updatedAt: now - 2600,
    },
    {
      id: 'sample-t5',
      date: day14,
      title: '整理房间书桌',
      completed: true,
      createdAt: now - 1500,
      updatedAt: now - 1500,
    },
  ];

  const milkTeaUrl = makeDemoPhotoSvg('西瓜啵啵奶茶', '#d8eaf8', '#f5e1e6', '🧋');
  const images: DiaryImage[] = [
    {
      id: 'sample-img-1',
      date: todayKey,
      dataUrl: milkTeaUrl,
      mimeType: 'image/svg+xml',
      size: milkTeaUrl.length,
      hash: 'sample-milk-tea',
      createdAt: now - 1000,
    },
  ];

  const routines: RoutineSlot[] = [
    {
      id: 'rt-w1',
      plan: 'weekday',
      startTime: '07:30',
      endTime: '08:15',
      title: '起床洗漱 + 吃元气早餐',
      category: 'meal',
      updatedAt: now,
    },
    {
      id: 'rt-w2',
      plan: 'weekday',
      startTime: '09:00',
      endTime: '12:00',
      title: '上午专注工作 / 学习',
      category: 'focus',
      updatedAt: now,
    },
    {
      id: 'rt-w3',
      plan: 'weekday',
      startTime: '19:30',
      endTime: '20:30',
      title: '晚间散步 / 拉伸运动',
      category: 'exercise',
      updatedAt: now,
    },
    {
      id: 'rt-w4',
      plan: 'weekday',
      startTime: '23:00',
      endTime: '07:30',
      title: '放下手机，乖乖睡觉',
      category: 'sleep',
      updatedAt: now,
    },
    {
      id: 'rt-e1',
      plan: 'weekend',
      startTime: '09:00',
      endTime: '10:00',
      title: '自然醒 + 慢悠悠吃早午餐',
      category: 'meal',
      updatedAt: now,
    },
    {
      id: 'rt-e2',
      plan: 'weekend',
      startTime: '14:30',
      endTime: '17:30',
      title: '出门散步 / 喝奶茶 / 看展',
      category: 'relax',
      updatedAt: now,
    },
    {
      id: 'rt-e3',
      plan: 'weekend',
      startTime: '23:30',
      endTime: '09:00',
      title: '睡前听歌 + 安心入眠',
      category: 'sleep',
      updatedAt: now,
    },
  ];

  const routineCheckins: RoutineCheckin[] = [
    {
      key: makeCheckinKey(todayKey, day === 0 ? 'rt-e1' : 'rt-w1'),
      date: todayKey,
      slotId: day === 0 ? 'rt-e1' : 'rt-w1',
      checked: true,
      updatedAt: now,
    },
  ];

  return {
    schemaVersion: 1,
    exportedAt: new Date(now).toISOString(),
    diaries,
    todos,
    images,
    routines,
    routineCheckins,
  };
}
