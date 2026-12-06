import { useState } from 'react';
import { Check } from 'lucide-react';
import type { DateKey, DiaryEntry, DiaryImage, TodoItem } from '../types/models';
import { formatShortDateLabel, getDaysInMonth, formatDateKey, pad2 } from '../utils/date';
import { sortTodos } from '../utils/todoStatus';
import { TinyCatMark, getStickerById } from './Stickers';

interface MonthlyNotesPageProps {
  year: number;
  month: number;
  diaries: Record<DateKey, DiaryEntry>;
  todosByDate: Record<DateKey, TodoItem[]>;
  imagesByDate: Record<DateKey, DiaryImage[]>;
  onSelectDate: (dateKey: DateKey) => void;
}

export function MonthlyNotesPage({
  year,
  month,
  diaries,
  todosByDate,
  imagesByDate,
  onSelectDate,
}: MonthlyNotesPageProps) {
  const [showTodos, setShowTodos] = useState(false);

  const daysCount = getDaysInMonth(year, month);
  const entries = Array.from({ length: daysCount }, (_, idx) => {
    const dateKey = formatDateKey(year, month, idx + 1);
    const diary = diaries[dateKey];
    const images = imagesByDate[dateKey] ?? [];
    const todos = sortTodos(todosByDate[dateKey] ?? []);
    const hasDiaryOrImg = Boolean(diary?.content.trim() || images.length > 0);
    const hasTodos = todos.length > 0;
    return { dateKey, diary, images, todos, hasDiaryOrImg, hasTodos };
  }).filter((item) => (showTodos ? item.hasDiaryOrImg || item.hasTodos : item.hasDiaryOrImg));

  return (
    <div className="notebook-sheet notes-sheet">
      <div className="sheet-title-row">
        <h2 className="sheet-notes-heading">Notes</h2>
        <div className="sheet-month-meta">
          <span className="sheet-month-label">month</span>
          <span className="sheet-month-slash">/</span>
          <span className="sheet-month-num">{pad2(month)}</span>
        </div>
      </div>

      <div className="notes-filter-bar">
        <span className="notes-count-text">本月共 {entries.length} 天记录</span>
        <label className="notes-toggle-label">
          <input
            type="checkbox"
            checked={showTodos}
            onChange={(e) => setShowTodos(e.target.checked)}
          />
          <span>显示待办回顾</span>
        </label>
      </div>

      {entries.length === 0 ? (
        <div className="empty-notes-state">
          <TinyCatMark size={40} />
          <p>这个月还没有写日记呢，点回月历选一天记点什么吧 ✎</p>
        </div>
      ) : (
        <div className="notes-timeline">
          {entries.map((item) => {
            const sticker = getStickerById(item.diary?.stickerId);
            return (
              <article
                key={item.dateKey}
                className="note-card"
                onClick={() => onSelectDate(item.dateKey)}
              >
                <div className="note-card-header">
                  <span className="note-date-label">{formatShortDateLabel(item.dateKey)}</span>
                  {sticker && <span className="note-mini-sticker">{sticker.render(22)}</span>}
                </div>

                {item.diary?.content.trim() && (
                  <p className="note-content-text">{item.diary.content}</p>
                )}

                {item.images.length > 0 && (
                  <div className="note-images-row">
                    {item.images.map((img) => (
                      <img key={img.id} src={img.dataUrl} alt="日记插图" className="note-inline-img" />
                    ))}
                  </div>
                )}

                {showTodos && item.todos.length > 0 && (
                  <ul className="note-todo-mini-list">
                    {item.todos.map((t) => (
                      <li key={t.id} className={t.completed ? 'is-completed' : ''}>
                        <span className="mini-check">{t.completed ? <Check size={11} /> : '○'}</span>
                        <span>{t.title}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            );
          })}
        </div>
      )}

      <div className="notes-footer-mark">
        <span className="notes-brand-text">q-note</span>
        <TinyCatMark size={28} />
      </div>
    </div>
  );
}
