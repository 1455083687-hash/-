import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  CornerDownRight,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import type { DateKey, DiaryEntry, DiaryImage, SaveStatus, TodoItem } from '../types/models';
import {
  MAX_YEAR,
  MIN_YEAR,
  formatDateKey,
  formatFullDateZh,
  getTodayDateKey,
  parseDateKey,
  shiftDateKey,
} from '../utils/date';
import {
  MAX_IMAGES_PER_DAY,
  compressImageFile,
  validateImageFile,
  type CompressedImageResult,
} from '../utils/image';
import { computeDayTodoState, sortTodos } from '../utils/todoStatus';
import { ModalDialog } from './ModalDialog';

const MIN_DATE_KEY = formatDateKey(MIN_YEAR, 1, 1);
const MAX_DATE_KEY = formatDateKey(MAX_YEAR, 12, 31);

interface DayDetailPageProps {
  dateKey: DateKey;
  todayKey?: DateKey;
  diary: DiaryEntry | undefined;
  todos: TodoItem[];
  images: DiaryImage[];
  onBack: () => void;
  onShiftDay: (delta: -1 | 1) => void;
  onSaveDiary: (dateKey: DateKey, content: string) => Promise<void>;
  onAddTodo: (dateKey: DateKey, title: string) => Promise<void>;
  onToggleTodo: (id: string) => Promise<void>;
  onEditTodo: (id: string, title: string) => Promise<void>;
  onDeleteTodo: (id: string) => Promise<void>;
  onPostponeTodo?: (id: string, fromDate: DateKey) => Promise<void>;
  onPostponeAllTodos?: (fromDate: DateKey) => Promise<number>;
  onAddImage: (dateKey: DateKey, image: CompressedImageResult) => Promise<void>;
  onDeleteImage: (id: string) => Promise<void>;
}

export function DayDetailPage({
  dateKey,
  todayKey,
  diary,
  todos,
  images,
  onBack,
  onShiftDay,
  onSaveDiary,
  onAddTodo,
  onToggleTodo,
  onEditTodo,
  onDeleteTodo,
  onPostponeTodo,
  onPostponeAllTodos,
  onAddImage,
  onDeleteImage,
}: DayDetailPageProps) {
  const [content, setContent] = useState(diary?.content ?? '');
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pendingNav, setPendingNav] = useState<(() => void) | null>(null);

  const [newTodoText, setNewTodoText] = useState('');
  const [todoError, setTodoError] = useState<string | null>(null);
  const [postponeFeedback, setPostponeFeedback] = useState<{
    count: number;
    targetDate: DateKey;
  } | null>(null);
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editingTodoText, setEditingTodoText] = useState('');

  const [imageError, setImageError] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  const debounceRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const latestDraftRef = useRef({ dateKey, content, dirty: false });

  useEffect(() => {
    setContent(diary?.content ?? '');
    setSaveStatus('saved');
    setSaveError(null);
    setPendingNav(null);
    setImageError(null);
    setTodoError(null);
    setPostponeFeedback(null);
    setEditingTodoId(null);
    latestDraftRef.current = {
      dateKey,
      content: diary?.content ?? '',
      dirty: false,
    };
  }, [dateKey, diary?.date]);

  const persistDraft = async (): Promise<boolean> => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (!latestDraftRef.current.dirty) {
      return true;
    }
    const { dateKey: targetDate, content: targetContent } = latestDraftRef.current;
    setSaveStatus('saving');
    setSaveError(null);
    try {
      await onSaveDiary(targetDate, targetContent);
      // Only clear dirty if user hasn't typed more while saving
      if (
        latestDraftRef.current.dateKey === targetDate &&
        latestDraftRef.current.content === targetContent
      ) {
        latestDraftRef.current.dirty = false;
        setSaveStatus('saved');
      }
      return true;
    } catch (err) {
      setSaveStatus('error');
      setSaveError(err instanceof Error ? err.message : '保存失败，请重试');
      return false;
    }
  };

  // Best-effort flush on visibilitychange / pagehide and standard beforeunload when supported
  useEffect(() => {
    const handleBestEffortFlush = () => {
      if (latestDraftRef.current.dirty) {
        void persistDraft();
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBestEffortFlush();
      }
    };
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (latestDraftRef.current.dirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('pagehide', handleBestEffortFlush);
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('pagehide', handleBestEffortFlush);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleContentChange = (nextText: string) => {
    setContent(nextText);
    setSaveStatus('saving');
    setSaveError(null);
    setPendingNav(null);
    latestDraftRef.current = { dateKey, content: nextText, dirty: true };
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      void persistDraft();
    }, 300);
  };

  const runInAppNavigation = async (navigate: () => void) => {
    const ok = await persistDraft();
    if (ok) {
      setPendingNav(null);
      navigate();
    } else {
      setPendingNav(() => navigate);
    }
  };

  const handleRetrySave = async () => {
    const ok = await persistDraft();
    if (ok && pendingNav) {
      const fn = pendingNav;
      setPendingNav(null);
      fn();
    }
  };

  const handleDiscardAndContinue = () => {
    latestDraftRef.current.dirty = false;
    setSaveStatus('saved');
    setSaveError(null);
    const fn = pendingNav;
    setPendingNav(null);
    fn?.();
  };

  const handleSubmitTodo = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTodoText.trim();
    if (!clean) return;
    setTodoError(null);
    try {
      await onAddTodo(dateKey, clean);
      setNewTodoText('');
    } catch (err) {
      setTodoError(err instanceof Error ? err.message : '添加待办失败');
    }
  };

  const handleCommitEditTodo = async (id: string) => {
    const clean = editingTodoText.trim();
    setEditingTodoId(null);
    setEditingTodoText('');
    if (!clean) return;
    setTodoError(null);
    try {
      await onEditTodo(id, clean);
    } catch (err) {
      setTodoError(err instanceof Error ? err.message : '更新待办失败');
    }
  };

  const handleImageSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const err = validateImageFile(file, images.length);
    if (err) {
      setImageError(err);
      return;
    }
    setImageError(null);
    setUploadingImage(true);
    try {
      const compressed = await compressImageFile(file);
      await onAddImage(dateKey, compressed);
    } catch (uploadErr) {
      setImageError(uploadErr instanceof Error ? uploadErr.message : '上传图片失败');
    } finally {
      setUploadingImage(false);
    }
  };

  const sortedTodos = sortTodos(todos);
  const todoState = computeDayTodoState(todos);
  const incompleteCount = todos.filter((t) => !t.completed).length;
  const canPrevDay = dateKey > MIN_DATE_KEY;
  const canNextDay = dateKey < MAX_DATE_KEY;

  const resolvedTodayKey = todayKey ?? getTodayDateKey();
  const isSelectedToday = dateKey === resolvedTodayKey;
  const { month: selectedMonth, day: selectedDay } = parseDateKey(dateKey);
  const shortDateZh = `${selectedMonth}月${selectedDay}日`;
  const postponeLabel = isSelectedToday ? '顺延到明天' : '顺延至次日';

  const handlePostponeSingle = async (id: string) => {
    if (!onPostponeTodo || !canNextDay) return;
    setTodoError(null);
    try {
      const targetDate = shiftDateKey(dateKey, 1);
      await onPostponeTodo(id, dateKey);
      setPostponeFeedback({ count: 1, targetDate });
    } catch (err) {
      setTodoError(err instanceof Error ? err.message : '顺延待办失败');
    }
  };

  const handlePostponeAll = async () => {
    if (!onPostponeAllTodos || !canNextDay || incompleteCount === 0) return;
    setTodoError(null);
    try {
      const targetDate = shiftDateKey(dateKey, 1);
      const moved = await onPostponeAllTodos(dateKey);
      if (moved > 0) {
        setPostponeFeedback({ count: moved, targetDate });
      }
    } catch (err) {
      setTodoError(err instanceof Error ? err.message : '批量顺延待办失败');
    }
  };

  const formatTargetDateZh = (target: DateKey) => {
    const p = parseDateKey(target);
    return `${p.month}月${p.day}日`;
  };

  const diarySectionTitle = isSelectedToday ? '今日日记' : '当日日记';
  const diaryPlaceholder = isSelectedToday
    ? '写下今天的碎碎念、小确幸或奇思妙想吧……'
    : `写下${shortDateZh}的碎碎念、小确幸或奇思妙想吧……`;
  const todoSectionTitle = isSelectedToday ? '今日待办' : '当日待办';
  const todoPlaceholder = isSelectedToday
    ? '记一条今天要做的事……'
    : `记一条${shortDateZh}要做的事……`;
  const todoEmptyHint = isSelectedToday
    ? '今天还没有安排待办，轻松一下吧 ☕'
    : `${shortDateZh}还没有安排待办`;

  return (
    <div className="notebook-sheet day-detail-sheet">
      {/* Top day navigation bar */}
      <div className="day-nav-bar">
        <button
          type="button"
          className="back-pill-btn"
          onClick={() => void runInAppNavigation(onBack)}
          aria-label="返回月历"
        >
          <ArrowLeft size={16} />
          <span>月历</span>
        </button>

        <div className="day-nav-center">
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            disabled={!canPrevDay}
            onClick={() => void runInAppNavigation(() => onShiftDay(-1))}
            aria-label="前一天"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="day-nav-title">{formatFullDateZh(dateKey)}</span>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            disabled={!canNextDay}
            onClick={() => void runInAppNavigation(() => onShiftDay(1))}
            aria-label="后一天"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        <span
          className={`save-status-pill is-${saveStatus}`}
          role="status"
          aria-live="polite"
        >
          {saveStatus === 'saving'
            ? '保存中…'
            : saveStatus === 'error'
              ? '保存失败'
              : '已保存'}
        </span>
      </div>

      {saveStatus === 'error' && (
        <div className="save-error-banner" role="alert">
          <span>{saveError ?? '保存失败，请重试'}</span>
          <div className="save-error-actions">
            <button type="button" className="today-pill-btn" onClick={() => void handleRetrySave()}>
              <RefreshCw size={12} /> 重试
            </button>
            {pendingNav && (
              <button type="button" className="ghost-btn-xs" onClick={handleDiscardAndContinue}>
                放弃修改
              </button>
            )}
          </div>
        </div>
      )}

      {/* Upper Section: Diary */}
      <section className="detail-section diary-section" aria-labelledby="diary-section-title">
        <div className="section-header-row">
          <h3 id="diary-section-title" className="section-title">
            {diarySectionTitle}
          </h3>
          <span className="section-hint">本地自动保存</span>
        </div>

        <textarea
          className="diary-textarea"
          value={content}
          onChange={(e) => handleContentChange(e.target.value)}
          placeholder={diaryPlaceholder}
          rows={5}
          aria-label="日记内容"
        />

        {/* Diary images */}
        <div className="diary-images-area">
          <div className="diary-images-grid">
            {images.map((img) => (
              <div key={img.id} className="diary-image-thumb">
                <button
                  type="button"
                  className="diary-image-preview-btn"
                  onClick={() => setPreviewImgUrl(img.dataUrl)}
                  aria-label="查看大图"
                >
                  <img src={img.dataUrl} alt="日记插图" />
                </button>
                <button
                  type="button"
                  className="diary-image-remove-btn"
                  onClick={() => void onDeleteImage(img.id)}
                  aria-label="删除插图"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
            {images.length < MAX_IMAGES_PER_DAY && (
              <button
                type="button"
                className="diary-image-add-btn"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={18} />
                <span>
                  {uploadingImage ? '压缩中…' : `插图 (${images.length}/${MAX_IMAGES_PER_DAY})`}
                </span>
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={(e) => void handleImageSelect(e)}
          />
          {imageError && <p className="inline-error-text">{imageError}</p>}
        </div>
      </section>

      <div className="paper-divider" />

      {/* Lower Section: Todo List */}
      <section className="detail-section todo-section" aria-labelledby="todo-section-title">
        <div className="section-header-row">
          <h3 id="todo-section-title" className="section-title">
            {todoSectionTitle}
          </h3>
          <div className="todo-header-right">
            {incompleteCount > 0 && canNextDay && onPostponeAllTodos && (
              <button
                type="button"
                className="postpone-all-btn"
                onClick={() => void handlePostponeAll()}
                title={`将当前 ${incompleteCount} 条未完成待办${postponeLabel}`}
              >
                <CornerDownRight size={13} aria-hidden="true" />
                <span>{postponeLabel}</span>
              </button>
            )}
            {todoState.kind === 'all_done' ? (
              <span className="all-done-banner">
                <Check size={13} strokeWidth={3} />
                <span>全部完成</span>
              </span>
            ) : (
              <span className="section-hint">
                {todoState.total > 0
                  ? `已完成 ${todoState.completed}/${todoState.total}`
                  : '添加待办事项'}
              </span>
            )}
          </div>
        </div>

        <form className="todo-add-form" onSubmit={(e) => void handleSubmitTodo(e)}>
          <input
            type="text"
            className="todo-add-input"
            value={newTodoText}
            onChange={(e) => setNewTodoText(e.target.value)}
            placeholder={todoPlaceholder}
            aria-label="新增待办内容"
          />
          <button type="submit" className="todo-add-btn" aria-label="添加待办">
            <Plus size={16} />
            <span>添加</span>
          </button>
        </form>

        {postponeFeedback && (
          <div className="postpone-feedback-bar" role="status" aria-live="polite">
            <span>
              已将 {postponeFeedback.count} 条待办顺延至 {formatTargetDateZh(postponeFeedback.targetDate)}
            </span>
            <div className="postpone-feedback-actions">
              <button
                type="button"
                className="today-pill-btn"
                onClick={() => void runInAppNavigation(() => onShiftDay(1))}
              >
                去查看
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-xs"
                aria-label="关闭顺延提示"
                onClick={() => setPostponeFeedback(null)}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}

        {todoError && <p className="inline-error-text">{todoError}</p>}

        {sortedTodos.length === 0 ? (
          <p className="empty-hint-box">{todoEmptyHint}</p>
        ) : (
          <ul className="todo-list">
            {sortedTodos.map((item) => {
              const isEditing = editingTodoId === item.id;
              return (
                <li
                  key={item.id}
                  className={`todo-item ${item.completed ? 'is-completed' : ''}`}
                >
                  <button
                    type="button"
                    className={`todo-checkbox ${item.completed ? 'is-checked' : ''}`}
                    onClick={() => void onToggleTodo(item.id)}
                    aria-label={item.completed ? `取消完成：${item.title}` : `完成待办：${item.title}`}
                    aria-pressed={item.completed}
                  >
                    {item.completed && <Check size={13} strokeWidth={3} />}
                  </button>

                  {isEditing ? (
                    <input
                      type="text"
                      className="todo-edit-input"
                      value={editingTodoText}
                      autoFocus
                      onChange={(e) => setEditingTodoText(e.target.value)}
                      onBlur={() => void handleCommitEditTodo(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') void handleCommitEditTodo(item.id);
                        if (e.key === 'Escape') setEditingTodoId(null);
                      }}
                    />
                  ) : (
                    <span
                      className="todo-title"
                      onClick={() => void onToggleTodo(item.id)}
                    >
                      {item.title}
                    </span>
                  )}

                  <div className="todo-actions">
                    {!item.completed && canNextDay && onPostponeTodo && (
                      <button
                        type="button"
                        className="icon-btn icon-btn-xs"
                        aria-label={`${postponeLabel}：${item.title}`}
                        title={postponeLabel}
                        onClick={() => void handlePostponeSingle(item.id)}
                      >
                        <CornerDownRight size={13} aria-hidden="true" />
                      </button>
                    )}
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs"
                      aria-label={`编辑待办：${item.title}`}
                      onClick={() => {
                        setEditingTodoId(item.id);
                        setEditingTodoText(item.title);
                      }}
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-xs is-danger"
                      aria-label={`删除待办：${item.title}`}
                      onClick={() => void onDeleteTodo(item.id)}
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <ModalDialog
        open={Boolean(previewImgUrl)}
        onClose={() => setPreviewImgUrl(null)}
        title="插图预览"
        maxWidth={520}
      >
        {previewImgUrl && (
          <img src={previewImgUrl} alt="插图大图预览" className="lightbox-image" />
        )}
      </ModalDialog>
    </div>
  );
}
