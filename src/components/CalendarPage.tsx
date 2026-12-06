import React, { useRef } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import type { DateKey, DiaryEntry, TodoItem } from '../types/models';
import {
  MAX_YEAR,
  MIN_YEAR,
  WEEKDAY_HEADERS,
  getMonthGrid,
  getMonthNameEn,
  pad2,
} from '../utils/date';
import { computeDayTodoState } from '../utils/todoStatus';

interface CalendarPageProps {
  year: number;
  month: number;
  todayKey: DateKey;
  diaries: Record<DateKey, DiaryEntry>;
  todosByDate: Record<DateKey, TodoItem[]>;
  flipDirection: 'next' | 'prev' | null;
  flipKey: number;
  onSelectDate: (dateKey: DateKey, isCurrentMonth: boolean) => void;
  onShiftMonth: (delta: -1 | 1) => void;
  onGoToday: () => void;
}

const SWIPE_THRESHOLD_PX = 50;

export function CalendarPage({
  year,
  month,
  todayKey,
  diaries,
  todosByDate,
  flipDirection,
  flipKey,
  onSelectDate,
  onShiftMonth,
  onGoToday,
}: CalendarPageProps) {
  const cells = getMonthGrid(year, month, todayKey);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const canGoPrev = !(year <= MIN_YEAR && month <= 1);
  const canGoNext = !(year >= MAX_YEAR && month >= 12);

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const touch = e.touches[0];
    if (!touch) return;
    // Ignore very left edge (<= 20px) to avoid fighting mobile OS back-swipe gesture
    if (touch.clientX <= 20) {
      touchStartRef.current = null;
      return;
    }
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start) return;
    const touch = e.changedTouches[0];
    if (!touch) return;

    const dx = touch.clientX - start.x;
    const dy = touch.clientY - start.y;
    if (Math.abs(dx) > SWIPE_THRESHOLD_PX && Math.abs(dx) > Math.abs(dy)) {
      if (dx < 0 && canGoNext) onShiftMonth(1);
      if (dx > 0 && canGoPrev) onShiftMonth(-1);
    }
  };

  const monthStats = cells.reduce(
    (acc, cell) => {
      if (!cell.isCurrentMonth) return acc;
      const d = diaries[cell.dateKey];
      const dayTodos = todosByDate[cell.dateKey] ?? [];
      if (d && (d.content.trim() || d.stickerId)) acc.diaryDays += 1;
      acc.todoTotal += dayTodos.length;
      acc.todoDone += dayTodos.filter((t) => t.completed).length;
      return acc;
    },
    { diaryDays: 0, todoTotal: 0, todoDone: 0 }
  );

  const flipClass =
    flipDirection === 'next'
      ? 'page-flip-next'
      : flipDirection === 'prev'
        ? 'page-flip-prev'
        : '';

  return (
    <div
      key={flipKey}
      className={`notebook-sheet calendar-sheet ${flipClass}`}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Sheet header like reference image 3: MY MAY | month / 05 */}
      <div className="sheet-title-row">
        <div className="sheet-title-left">
          <h2 className="sheet-month-en">MY {getMonthNameEn(month)}</h2>
          <button
            type="button"
            className="today-pill-btn"
            onClick={onGoToday}
            title="一键回到今天"
          >
            回今天
          </button>
        </div>
        <div className="sheet-month-meta">
          <span className="sheet-month-label">month</span>
          <span className="sheet-month-slash">/</span>
          <span className="sheet-month-num">{pad2(month)}</span>
        </div>
      </div>

      {/* Calendar grid */}
      <div className="calendar-grid-wrapper">
        <div className="calendar-weekdays" role="row">
          {WEEKDAY_HEADERS.map((wd, idx) => (
            <div
              key={wd.en}
              className={`weekday-cell ${idx >= 5 ? 'is-weekend' : ''}`}
              role="columnheader"
            >
              <span>{wd.zh}</span>
              <span className="weekday-en">/{wd.en}</span>
            </div>
          ))}
        </div>

        <div className="calendar-days-grid" role="grid" aria-label={`${year}年${month}月日历`}>
          {cells.map((cell) => {
            const diary = diaries[cell.dateKey];
            const dayTodos = todosByDate[cell.dateKey] ?? [];
            const todoState = computeDayTodoState(dayTodos);
            const hasDiary = Boolean(diary?.content.trim());

            return (
              <button
                key={cell.dateKey}
                type="button"
                disabled={cell.isOutOfRange}
                className={[
                  'day-cell',
                  cell.isCurrentMonth ? 'is-current-month' : 'is-overflow-month',
                  cell.isToday ? 'is-today' : '',
                  cell.isOutOfRange ? 'is-out-of-range' : '',
                ]
                  .filter(Boolean)
                  .join(' ')}
                onClick={() => {
                  if (!cell.isOutOfRange) {
                    onSelectDate(cell.dateKey, cell.isCurrentMonth);
                  }
                }}
                aria-label={`${cell.year}年${cell.month}月${cell.day}日${cell.isToday ? '（今天）' : ''}${cell.isOutOfRange ? '（超出范围）' : ''}`}
              >
                <div className="day-cell-top">
                  <span className="day-num">
                    {pad2(cell.month)}/{pad2(cell.day)}
                  </span>
                  {cell.isToday && <span className="today-dot-badge">今</span>}
                </div>

                <div className="day-cell-center">
                  {hasDiary && (
                    <span className="day-diary-pill" title="有日记记录">
                      记
                    </span>
                  )}
                </div>

                <div className="day-cell-bottom">
                  {todoState.kind === 'all_done' && (
                    <span className="minimal-done-badge" aria-label="当日待办全部完成">
                      <Check size={11} strokeWidth={3} />
                    </span>
                  )}
                  {todoState.kind === 'partial' && todoState.displayMode === 'dots' && (
                    <span
                      className="todo-dots-row"
                      aria-label={`待办 ${todoState.completed}/${todoState.total}`}
                    >
                      {Array.from({ length: todoState.completed }).map((_, i) => (
                        <span key={`c-${i}`} className="todo-dot is-done" />
                      ))}
                      {Array.from({ length: todoState.pending }).map((_, i) => (
                        <span key={`p-${i}`} className="todo-dot is-pending" />
                      ))}
                    </span>
                  )}
                  {todoState.kind === 'partial' && todoState.displayMode === 'ratio' && (
                    <span
                      className="todo-ratio-badge"
                      aria-label={`待办 ${todoState.ratioLabel}`}
                    >
                      {todoState.ratioLabel}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom memories ribbon & page flip controls */}
      <div className="memories-ribbon">
        <span>MY MEMORIES</span>
        <span className="memories-stats">
          日记 {monthStats.diaryDays} 天 · 待办 {monthStats.todoDone}/{monthStats.todoTotal}
        </span>
      </div>

      <div className="page-flip-footer">
        <button
          type="button"
          className="flip-nav-btn"
          disabled={!canGoPrev}
          onClick={() => onShiftMonth(-1)}
          aria-label="翻到上个月"
        >
          <ChevronLeft size={16} />
          <span>上个月</span>
        </button>

        <div className="notebook-brand-mark" aria-hidden="true">
          <span>q-note</span>
        </div>

        <button
          type="button"
          className="flip-nav-btn"
          disabled={!canGoNext}
          onClick={() => onShiftMonth(1)}
          aria-label="翻到下个月"
        >
          <span>下个月</span>
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}
