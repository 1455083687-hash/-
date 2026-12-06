import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { DateKey, DiaryEntry, TodoItem } from '../types/models';
import { MAX_YEAR, MIN_YEAR, getMonthPrefix } from '../utils/date';
import { ModalDialog } from './ModalDialog';

interface YearOverviewModalProps {
  open: boolean;
  year: number;
  activeYear: number;
  activeMonth: number;
  diaries: Record<DateKey, DiaryEntry>;
  todos: TodoItem[];
  onChangeBrowseYear: (year: number) => void;
  onSelectMonth: (year: number, month: number) => void;
  onClose: () => void;
}

export function YearOverviewModal({
  open,
  year,
  activeYear,
  activeMonth,
  diaries,
  todos,
  onChangeBrowseYear,
  onSelectMonth,
  onClose,
}: YearOverviewModalProps) {
  const months = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const prefix = getMonthPrefix(year, m);
    const diaryDays = Object.values(diaries).filter(
      (d) => d.date.startsWith(prefix) && (d.content.trim() || d.stickerId)
    ).length;
    const monthTodos = todos.filter((t) => t.date.startsWith(prefix));
    const todoDone = monthTodos.filter((t) => t.completed).length;
    return { month: m, diaryDays, todoTotal: monthTodos.length, todoDone };
  });

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="年份手账总览"
      subtitle="选择任意月份快速翻页跳转（支持 1970 – 2099）"
      maxWidth={420}
    >
      <div className="year-switcher-bar">
        <button
          type="button"
          className="icon-btn"
          disabled={year <= MIN_YEAR}
          onClick={() => onChangeBrowseYear(Math.max(MIN_YEAR, year - 1))}
          aria-label="上一年"
        >
          <ChevronLeft size={18} />
        </button>
        <span className="year-switcher-label">{year} 年</span>
        <button
          type="button"
          className="icon-btn"
          disabled={year >= MAX_YEAR}
          onClick={() => onChangeBrowseYear(Math.min(MAX_YEAR, year + 1))}
          aria-label="下一年"
        >
          <ChevronRight size={18} />
        </button>
      </div>

      <div className="year-months-grid">
        {months.map((item) => {
          const isCurrent = year === activeYear && item.month === activeMonth;
          return (
            <button
              key={item.month}
              type="button"
              className={`year-month-card ${isCurrent ? 'is-active' : ''}`}
              onClick={() => {
                onSelectMonth(year, item.month);
                onClose();
              }}
            >
              <span className="year-month-num">{item.month}月</span>
              <span className="year-month-meta">
                {item.diaryDays > 0 || item.todoTotal > 0
                  ? `记${item.diaryDays} · 办${item.todoDone}/${item.todoTotal}`
                  : '空白手账'}
              </span>
            </button>
          );
        })}
      </div>
    </ModalDialog>
  );
}
