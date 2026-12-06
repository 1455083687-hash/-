import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { YearMonthSummary } from '../db/repository';
import { MAX_YEAR, MIN_YEAR } from '../utils/date';
import { ModalDialog } from './ModalDialog';

interface YearOverviewModalProps {
  open: boolean;
  year: number;
  activeYear: number;
  activeMonth: number;
  summaries: YearMonthSummary[];
  onChangeBrowseYear: (year: number) => void;
  onSelectMonth: (year: number, month: number) => void;
  onClose: () => void;
}

export function YearOverviewModal({
  open,
  year,
  activeYear,
  activeMonth,
  summaries,
  onChangeBrowseYear,
  onSelectMonth,
  onClose,
}: YearOverviewModalProps) {
  const months: YearMonthSummary[] =
    summaries.length === 12
      ? summaries
      : Array.from({ length: 12 }, (_, idx) => ({
          month: idx + 1,
          diaryDays: 0,
          todoTotal: 0,
          todoCompleted: 0,
        }));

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
                  ? `记${item.diaryDays} · 办${item.todoCompleted}/${item.todoTotal}`
                  : '空白手账'}
              </span>
            </button>
          );
        })}
      </div>
    </ModalDialog>
  );
}
