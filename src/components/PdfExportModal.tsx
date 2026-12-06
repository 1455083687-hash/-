import { useState } from 'react';
import { CheckCircle2, FileDown, Printer } from 'lucide-react';
import type { DateKey, DiaryEntry, DiaryImage, TodoItem } from '../types/models';
import { formatDateKey, formatShortDateLabel, getDaysInMonth, getMonthNameEn, pad2 } from '../utils/date';
import { ModalDialog } from './ModalDialog';

interface PdfExportModalProps {
  open: boolean;
  year: number;
  month: number;
  diaries: Record<DateKey, DiaryEntry>;
  todosByDate: Record<DateKey, TodoItem[]>;
  imagesByDate: Record<DateKey, DiaryImage[]>;
  onClose: () => void;
}

export function PdfExportModal({
  open,
  year,
  month,
  diaries,
  todosByDate,
  imagesByDate,
  onClose,
}: PdfExportModalProps) {
  const [exported, setExported] = useState(false);

  const daysCount = getDaysInMonth(year, month);
  const activeDays = Array.from({ length: daysCount }, (_, i) => {
    const key = formatDateKey(year, month, i + 1);
    const diary = diaries[key];
    const todos = todosByDate[key] ?? [];
    const images = imagesByDate[key] ?? [];
    const hasAny = Boolean(diary?.content.trim() || todos.length > 0 || images.length > 0);
    return { key, diary, todos, images, hasAny };
  }).filter((d) => d.hasAny);

  const handleSimulateExport = () => {
    setExported(true);
    window.setTimeout(() => setExported(false), 2600);
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title={`${year}年${month}月 手账 PDF 预览`}
      subtitle="A4 竖版 · 16mm 页边距 · 2x 清晰度 · 自动跳过空白日期"
      maxWidth={440}
    >
      <div className="pdf-preview-sheet">
        <div className="pdf-file-badge">
          <div className="pdf-mini-cover">
            <span>{pad2(month)}</span>
          </div>
          <div>
            <div className="pdf-file-name">{year}年{month}月手账本.pdf</div>
            <div className="pdf-file-meta">
              PDF 文稿 · 第 1 页月历 + {activeDays.length} 天记录汇总（Demo 模拟预览）
            </div>
          </div>
        </div>

        <div className="pdf-a4-mockup">
          <div className="pdf-a4-header">
            <span>MY {getMonthNameEn(month)}</span>
            <span>{year} / {pad2(month)}</span>
          </div>
          {activeDays.length === 0 ? (
            <p className="pdf-empty-note">本月暂无记录，将仅导出第 1 页手账月历。</p>
          ) : (
            <div className="pdf-a4-entries">
              {activeDays.slice(0, 4).map((d) => (
                <div key={d.key} className="pdf-a4-entry">
                  <strong>{formatShortDateLabel(d.key)}</strong>
                  {d.diary?.content && <p>{d.diary.content.slice(0, 44)}{d.diary.content.length > 44 ? '…' : ''}</p>}
                  {d.todos.length > 0 && (
                    <span className="pdf-a4-todo-tag">
                      待办 {d.todos.filter((t) => t.completed).length}/{d.todos.length}
                    </span>
                  )}
                </div>
              ))}
              {activeDays.length > 4 && (
                <div className="pdf-a4-more">… 还有 {activeDays.length - 4} 天记录将自动分页排版</div>
              )}
            </div>
          )}
        </div>

        <div className="pdf-actions-row">
          <button type="button" className="primary-btn" onClick={handleSimulateExport}>
            {exported ? <CheckCircle2 size={16} /> : <FileDown size={16} />}
            <span>{exported ? '已模拟生成 PDF！' : '导出当月手账 PDF'}</span>
          </button>
          <button type="button" className="secondary-btn" onClick={() => window.print()}>
            <Printer size={16} />
            <span>打印预览</span>
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
