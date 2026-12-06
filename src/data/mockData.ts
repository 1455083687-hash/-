import type { DateKey, DiaryEntry, DiaryImage, RoutineSlot, TodoItem } from '../types/models';
import { formatDateKey, getTodayDateKey, parseDateKey, shiftMonth } from '../utils/date';

export interface DemoStoreState {
  diaries: Record<DateKey, DiaryEntry>;
  todos: TodoItem[];
  images: DiaryImage[];
  routines: RoutineSlot[];
}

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
    <text x="160" y="180" font-family="sans-serif" font-size="16" font-weight="600" fill="#5b4636" text-anchor="middle">${title}</text>
  </svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function createInitialMockData(todayKey: DateKey = getTodayDateKey()): DemoStoreState {
  const { year, month, day } = parseDateKey(todayKey);
  const prev = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);

  const d = (targetDay: number) => formatDateKey(year, month, Math.min(targetDay, 28));
  const now = Date.now();

  const day2 = d(2);
  const day5 = d(5);
  const dayToday = todayKey;
  const day9 = d(9);
  const day14 = d(14);
  const day18 = d(18);
  const day22 = d(22);
  const prevDay15 = formatDateKey(prev.year, prev.month, 15);
  const nextDay3 = formatDateKey(next.year, next.month, 3);

  const diaries: Record<DateKey, DiaryEntry> = {
    [day2]: {
      date: day2,
      content: '想吃麻酱土豆粉！下班路过巷口买了一份加双倍麻酱，幸福感爆棚。',
      stickerId: 'elephant',
      updatedAt: now - 86400_000 * 4,
    },
    [day5]: {
      date: day5,
      content: '日推推到一首李宗盛的老歌，好好听。晚上早早泡脚看书。',
      stickerId: 'coffee',
      updatedAt: now - 86400_000,
    },
    [dayToday]: {
      date: dayToday,
      content: '喝一杯奶茶！西瓜啵啵真好喝哇！\n今天把手账新版本的设计稿理顺了，心情超棒～',
      stickerId: 'cat',
      updatedAt: now,
    },
    [day9]: {
      date: day9,
      content: '好想吃小蛋糕，朋友正好过生日哈哈哈哈有理由吃甜品啦！',
      stickerId: 'bear',
      updatedAt: now - 1000,
    },
    [day14]: {
      date: day14,
      content: '今天下雨不用出门跑腿，窝在被窝里整理了一周的待办清单。',
      stickerId: 'dog',
      updatedAt: now - 2000,
    },
    [day18]: {
      date: day18,
      content: '去公园散步晒太阳，偶遇一只橘猫蹭裤脚。',
      stickerId: 'duck',
      updatedAt: now - 3000,
    },
    [prevDay15]: {
      date: prevDay15,
      content: '上个月的回忆：和朋友去吃了热气腾腾的寿喜锅，约好下个月一起看展。',
      stickerId: 'cat',
      updatedAt: now - 86400_000 * 20,
    },
    [nextDay3]: {
      date: nextDay3,
      content: '下个月的小目标：坚持早睡早起，每周写 3 篇手账！',
      stickerId: 'elephant',
      updatedAt: now - 500,
    },
  };

  // Ensure today always has its entry even if day matches one of the fixed days above
  diaries[dayToday] = {
    date: dayToday,
    content: '喝一杯奶茶！西瓜啵啵真好喝哇！\n今天把手账 Demo 的整体界面和翻书动效搭出来了，好有成就感～',
    stickerId: 'cat',
    updatedAt: now,
  };

  const todos: TodoItem[] = [
    // Day 2: All done -> lights up AllDoneStamp!
    {
      id: 'mock-t1',
      date: day2,
      title: '买麻酱土豆粉',
      completed: true,
      createdAt: now - 5000,
      updatedAt: now - 4000,
    },
    {
      id: 'mock-t2',
      date: day2,
      title: '给绿植浇水',
      completed: true,
      createdAt: now - 4500,
      updatedAt: now - 3500,
    },
    // Today: 2 of 3 done -> dots mode (2 warm dots + 1 hollow dot)
    {
      id: 'mock-t3',
      date: dayToday,
      title: '体验翻书切月和单日手账页',
      completed: true,
      createdAt: now - 3000,
      updatedAt: now - 2000,
    },
    {
      id: 'mock-t4',
      date: dayToday,
      title: '买一杯西瓜啵啵奶茶',
      completed: true,
      createdAt: now - 2800,
      updatedAt: now - 1800,
    },
    {
      id: 'mock-t5',
      date: dayToday,
      title: '确认手账 Demo 交互细节并反馈',
      completed: false,
      createdAt: now - 2600,
      updatedAt: now - 2600,
    },
    // Day 9: 4 todos, 2 done -> ratio mode "2/4"
    {
      id: 'mock-t6',
      date: day9,
      title: '订生日小蛋糕',
      completed: true,
      createdAt: now - 2400,
      updatedAt: now - 2400,
    },
    {
      id: 'mock-t7',
      date: day9,
      title: '准备生日贺卡',
      completed: true,
      createdAt: now - 2300,
      updatedAt: now - 2300,
    },
    {
      id: 'mock-t8',
      date: day9,
      title: '整理本月读书笔记',
      completed: false,
      createdAt: now - 2200,
      updatedAt: now - 2200,
    },
    {
      id: 'mock-t9',
      date: day9,
      title: '晚上 11 点前睡觉',
      completed: false,
      createdAt: now - 2100,
      updatedAt: now - 2100,
    },
    // Day 14: All done
    {
      id: 'mock-t10',
      date: day14,
      title: '整理房间书桌',
      completed: true,
      createdAt: now - 1500,
      updatedAt: now - 1500,
    },
    // Day 22: Todos only (no diary), 1 pending
    {
      id: 'mock-t11',
      date: day22,
      title: '月底导出手账 PDF 留念',
      completed: false,
      createdAt: now - 1000,
      updatedAt: now - 1000,
    },
    // Prev month
    {
      id: 'mock-t12',
      date: prevDay15,
      title: '预约寿喜锅餐厅',
      completed: true,
      createdAt: now - 86400_000 * 20,
      updatedAt: now - 86400_000 * 20,
    },
  ];

  // Ensure if dayToday happened to equal day2/day9/day14/day22, we don't duplicate confusingly
  const milkTeaUrl = makeDemoPhotoSvg('西瓜啵啵奶茶', '#fbd3dc', '#ffe9c7', '🧋');
  const cakeUrl = makeDemoPhotoSvg('草莓小蛋糕', '#ffe2d1', '#ffd3e2', '🍰');

  const images: DiaryImage[] = [
    {
      id: 'mock-img-1',
      date: dayToday,
      dataUrl: milkTeaUrl,
      mimeType: 'image/svg+xml',
      size: milkTeaUrl.length,
      hash: 'mock-milk-tea',
      createdAt: now - 1000,
    },
    {
      id: 'mock-img-2',
      date: day === 9 ? day5 : day9,
      dataUrl: cakeUrl,
      mimeType: 'image/svg+xml',
      size: cakeUrl.length,
      hash: 'mock-cake',
      createdAt: now - 2000,
    },
  ];

  const routines: RoutineSlot[] = [
    // Weekday routine
    {
      id: 'rt-w1',
      plan: 'weekday',
      startTime: '07:30',
      endTime: '08:15',
      title: '起床洗漱 + 吃元气早餐',
      category: 'meal',
      checkedToday: true,
    },
    {
      id: 'rt-w2',
      plan: 'weekday',
      startTime: '09:00',
      endTime: '12:00',
      title: '上午专注工作 / 学习',
      category: 'focus',
      checkedToday: true,
    },
    {
      id: 'rt-w3',
      plan: 'weekday',
      startTime: '12:00',
      endTime: '13:30',
      title: '午饭 + 小憩充电',
      category: 'meal',
      checkedToday: true,
    },
    {
      id: 'rt-w4',
      plan: 'weekday',
      startTime: '14:00',
      endTime: '18:00',
      title: '下午任务推进 + 收尾整理',
      category: 'focus',
      checkedToday: false,
    },
    {
      id: 'rt-w5',
      plan: 'weekday',
      startTime: '19:30',
      endTime: '20:30',
      title: '晚间散步 / 拉伸运动',
      category: 'exercise',
      checkedToday: false,
    },
    {
      id: 'rt-w6',
      plan: 'weekday',
      startTime: '21:30',
      endTime: '22:45',
      title: '写手账日记 + 看书放松',
      category: 'relax',
      checkedToday: false,
    },
    {
      id: 'rt-w7',
      plan: 'weekday',
      startTime: '23:00',
      endTime: '07:30',
      title: '放下手机，乖乖睡觉',
      category: 'sleep',
      checkedToday: false,
    },
    // Weekend routine
    {
      id: 'rt-e1',
      plan: 'weekend',
      startTime: '09:00',
      endTime: '10:00',
      title: '自然醒 + 慢悠悠吃早午餐',
      category: 'meal',
      checkedToday: true,
    },
    {
      id: 'rt-e2',
      plan: 'weekend',
      startTime: '10:30',
      endTime: '12:30',
      title: '整理房间 + 泡一杯手冲咖啡',
      category: 'relax',
      checkedToday: false,
    },
    {
      id: 'rt-e3',
      plan: 'weekend',
      startTime: '14:30',
      endTime: '17:30',
      title: '出门散步 / 喝奶茶 / 看展',
      category: 'exercise',
      checkedToday: false,
    },
    {
      id: 'rt-e4',
      plan: 'weekend',
      startTime: '20:00',
      endTime: '22:00',
      title: '复盘本周手账 + 计划下周',
      category: 'focus',
      checkedToday: false,
    },
    {
      id: 'rt-e5',
      plan: 'weekend',
      startTime: '23:30',
      endTime: '09:00',
      title: '睡前听歌 + 安心入眠',
      category: 'sleep',
      checkedToday: false,
    },
  ];

  return { diaries, todos, images, routines };
}
