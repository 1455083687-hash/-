import React, { useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import type { RoutineCategory, RoutinePlanType, RoutineSlot } from '../types/models';
import { getDefaultRoutinePlan } from '../utils/date';

interface RoutinePageProps {
  routines: RoutineSlot[];
  todayCheckins: Record<string, boolean>;
  defaultPlan?: RoutinePlanType;
  onAddSlot: (slot: Omit<RoutineSlot, 'id' | 'updatedAt'>) => Promise<void>;
  onUpdateSlot: (id: string, patch: Partial<Omit<RoutineSlot, 'id'>>) => Promise<void>;
  onToggleSlot: (slotId: string) => Promise<void>;
  onDeleteSlot: (id: string) => Promise<void>;
}

const CATEGORY_META: Record<
  RoutineCategory,
  { label: string; emoji: string; color: string; bg: string }
> = {
  sleep: { label: '睡眠', emoji: '🌙', color: '#6b63a8', bg: '#efeefe' },
  meal: { label: '用餐', emoji: '🍙', color: '#c47234', bg: '#fef2e4' },
  focus: { label: '专注', emoji: '📖', color: '#47866b', bg: '#e9f6ef' },
  exercise: { label: '运动', emoji: '🏃', color: '#c75c7a', bg: '#fcecf1' },
  relax: { label: '休闲', emoji: '☕', color: '#a88424', bg: '#fcf6dc' },
};

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

export function getDurationMinutes(startTime: string, endTime: string): number {
  const s = parseMinutes(startTime);
  const e = parseMinutes(endTime);
  if (e === s) return 0;
  return e > s ? e - s : 24 * 60 - s + e;
}

function formatHours(totalMinutes: number): string {
  const hours = Math.round((totalMinutes / 60) * 10) / 10;
  return `${hours}h`;
}

export function RoutinePage({
  routines = [],
  todayCheckins = {},
  defaultPlan,
  onAddSlot,
  onUpdateSlot,
  onToggleSlot,
  onDeleteSlot,
}: RoutinePageProps) {
  const [plan, setPlan] = useState<RoutinePlanType>(() => defaultPlan ?? getDefaultRoutinePlan());
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:30');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<RoutineCategory>('focus');
  const [formError, setFormError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editStart, setEditStart] = useState('');
  const [editEnd, setEditEnd] = useState('');

  const planSlots = useMemo(() => {
    return routines
      .filter((r) => r.plan === plan)
      .sort((a, b) => parseMinutes(a.startTime) - parseMinutes(b.startTime));
  }, [routines, plan]);

  const checkedCount = planSlots.filter((s) => Boolean(todayCheckins[s.id])).length;
  const allChecked = planSlots.length > 0 && checkedCount === planSlots.length;

  const categoryTotals = useMemo(() => {
    const totals: Record<RoutineCategory, number> = {
      sleep: 0,
      meal: 0,
      focus: 0,
      exercise: 0,
      relax: 0,
    };
    for (const slot of planSlots) {
      totals[slot.category] += getDurationMinutes(slot.startTime, slot.endTime);
    }
    return totals;
  }, [planSlots]);

  const totalAllocated = Object.values(categoryTotals).reduce((a, b) => a + b, 0) || 1;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    if (startTime === endTime) {
      setFormError('开始时间与结束时间不能相同');
      return;
    }
    setFormError(null);
    try {
      await onAddSlot({
        plan,
        startTime,
        endTime,
        title: clean,
        category,
      });
      setTitle('');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '添加作息失败');
    }
  };

  const handleStartEdit = (slot: RoutineSlot) => {
    setFormError(null);
    setEditingId(slot.id);
    setEditTitle(slot.title);
    setEditStart(slot.startTime);
    setEditEnd(slot.endTime);
  };

  const handleCommitEdit = async (id: string) => {
    const clean = editTitle.trim();
    if (!clean) {
      setEditingId(null);
      return;
    }
    if (editStart === editEnd) {
      setFormError('开始时间与结束时间不能相同');
      return;
    }
    setFormError(null);
    try {
      await onUpdateSlot(id, {
        title: clean,
        startTime: editStart || '08:00',
        endTime: editEnd || '09:00',
      });
      setEditingId(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : '更新作息失败');
    }
  };

  return (
    <div className="notebook-sheet routine-sheet">
      <div className="sheet-title-row">
        <div className="sheet-title-left">
          <h2 className="sheet-notes-heading">MY ROUTINE</h2>
          {allChecked && (
            <span className="all-done-banner">
              <Check size={13} strokeWidth={3} />
              <span>作息全达标</span>
            </span>
          )}
        </div>
        <div className="routine-plan-switch" role="tablist" aria-label="切换作息模板">
          <button
            type="button"
            role="tab"
            aria-selected={plan === 'weekday'}
            className={`plan-pill ${plan === 'weekday' ? 'is-active' : ''}`}
            onClick={() => setPlan('weekday')}
          >
            工作日
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={plan === 'weekend'}
            className={`plan-pill ${plan === 'weekend' ? 'is-active' : ''}`}
            onClick={() => setPlan('weekend')}
          >
            周末
          </button>
        </div>
      </div>

      {/* Visual pastel bar & summary */}
      <div className="routine-summary-card">
        <div className="routine-summary-top">
          <span>今日作息打卡：{checkedCount}/{planSlots.length}</span>
          <span className="routine-summary-sub">支持跨午夜时段 · 按开始时间排序</span>
        </div>
        <div className="routine-color-bar" aria-hidden="true">
          {(Object.keys(CATEGORY_META) as RoutineCategory[]).map((cat) => {
            const mins = categoryTotals[cat];
            if (mins <= 0) return null;
            return (
              <div
                key={cat}
                className="routine-color-segment"
                style={{
                  width: `${(mins / totalAllocated) * 100}%`,
                  backgroundColor: CATEGORY_META[cat].color,
                }}
                title={`${CATEGORY_META[cat].label} ${formatHours(mins)}`}
              />
            );
          })}
        </div>
        <div className="routine-legend-row">
          {(Object.keys(CATEGORY_META) as RoutineCategory[]).map((cat) => {
            const mins = categoryTotals[cat];
            if (mins <= 0) return null;
            return (
              <span key={cat} className="routine-legend-chip">
                <i style={{ backgroundColor: CATEGORY_META[cat].color }} />
                {CATEGORY_META[cat].label} {formatHours(mins)}
              </span>
            );
          })}
        </div>
      </div>

      {/* Quick-add routine form */}
      <form className="routine-add-form" onSubmit={(e) => void handleSubmit(e)}>
        <div className="routine-form-row">
          <div className="routine-time-inputs">
            <input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              aria-label="开始时间"
              className="routine-time-input"
            />
            <span className="routine-time-sep">–</span>
            <input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              aria-label="结束时间"
              className="routine-time-input"
            />
          </div>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as RoutineCategory)}
            aria-label="作息分类"
            className="routine-cat-select"
          >
            {(Object.keys(CATEGORY_META) as RoutineCategory[]).map((cat) => (
              <option key={cat} value={cat}>
                {CATEGORY_META[cat].emoji} {CATEGORY_META[cat].label}
              </option>
            ))}
          </select>
        </div>

        <div className="routine-form-row">
          <input
            type="text"
            className="todo-add-input"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="填写这个时间段的作息安排……"
            aria-label="作息事项内容"
          />
          <button type="submit" className="todo-add-btn" aria-label="添加作息">
            <Plus size={16} />
            <span>添加</span>
          </button>
        </div>
        {formError && <p className="inline-error-text">{formError}</p>}
      </form>

      {/* Timetable list */}
      {planSlots.length === 0 ? (
        <div className="empty-notes-state">
          <p>还没有填写作息表，在上面添加你的第一条时间安排吧</p>
        </div>
      ) : (
        <ul className="routine-list">
          {planSlots.map((slot) => {
            const meta = CATEGORY_META[slot.category];
            const isChecked = Boolean(todayCheckins[slot.id]);
            const isEditing = editingId === slot.id;
            return (
              <li
                key={slot.id}
                className={`routine-item ${isChecked ? 'is-checked' : ''}`}
              >
                <button
                  type="button"
                  className={`todo-checkbox ${isChecked ? 'is-checked' : ''}`}
                  onClick={() => void onToggleSlot(slot.id)}
                  aria-label={isChecked ? `取消作息打卡：${slot.title}` : `作息打卡：${slot.title}`}
                  aria-pressed={isChecked}
                >
                  {isChecked && <Check size={13} strokeWidth={3} />}
                </button>

                <div className="routine-slot-body">
                  {isEditing ? (
                    <div className="routine-edit-box">
                      <div className="routine-time-inputs">
                        <input
                          type="time"
                          value={editStart}
                          onChange={(e) => setEditStart(e.target.value)}
                          className="routine-time-input"
                          aria-label="编辑开始时间"
                        />
                        <span className="routine-time-sep">–</span>
                        <input
                          type="time"
                          value={editEnd}
                          onChange={(e) => setEditEnd(e.target.value)}
                          className="routine-time-input"
                          aria-label="编辑结束时间"
                        />
                      </div>
                      <div className="routine-edit-row">
                        <input
                          type="text"
                          value={editTitle}
                          autoFocus
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') void handleCommitEdit(slot.id);
                            if (e.key === 'Escape') setEditingId(null);
                          }}
                          className="todo-edit-input"
                        />
                        <button
                          type="button"
                          className="today-pill-btn"
                          onClick={() => void handleCommitEdit(slot.id)}
                        >
                          保存
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="routine-slot-meta">
                        <span className="routine-time-range">
                          {slot.startTime} – {slot.endTime}
                        </span>
                        <span
                          className="routine-cat-badge"
                          style={{ color: meta.color, backgroundColor: meta.bg }}
                        >
                          {meta.emoji} {meta.label}
                        </span>
                      </div>
                      <span
                        className="routine-slot-title"
                        onClick={() => void onToggleSlot(slot.id)}
                      >
                        {slot.title}
                      </span>
                    </>
                  )}
                </div>

                {!isEditing && (
                  <div className="todo-actions">
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label={`编辑作息：${slot.title}`}
                      onClick={() => handleStartEdit(slot)}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs is-danger"
                      aria-label={`删除作息：${slot.title}`}
                      onClick={() => void onDeleteSlot(slot.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <div className="notes-footer-mark">
        <span className="notes-brand-text">daily rhythm</span>
      </div>
    </div>
  );
}
