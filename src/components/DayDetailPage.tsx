import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { DateKey, DiaryEntry, DiaryImage, SaveStatus, TodoItem } from '../types/models';
import { formatFullDateZh } from '../utils/date';
import { MAX_IMAGES_PER_DAY, validateImageFile } from '../utils/image';
import { computeDayTodoState, sortTodos } from '../utils/todoStatus';
import { ModalDialog } from './ModalDialog';
import { AllDoneStamp, STICKERS } from './Stickers';

interface DayDetailPageProps {
  dateKey: DateKey;
  diary: DiaryEntry | undefined;
  todos: TodoItem[];
  images: DiaryImage[];
  onBack: () => void;
  onShiftDay: (delta: -1 | 1) => void;
  onSaveDiary: (dateKey: DateKey, content: string, stickerId: string | null) => void;
  onAddTodo: (dateKey: DateKey, title: string) => void;
  onToggleTodo: (id: string) => void;
  onEditTodo: (id: string, title: string) => void;
  onDeleteTodo: (id: string) => void;
  onAddImage: (dateKey: DateKey, dataUrl: string, mimeType: string, size: number) => void;
  onDeleteImage: (id: string) => void;
}

export function DayDetailPage({
  dateKey,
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
  onAddImage,
  onDeleteImage,
}: DayDetailPageProps) {
  const [content, setContent] = useState(diary?.content ?? '');
  const [stickerId, setStickerId] = useState<string | null>(diary?.stickerId ?? null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [newTodoText, setNewTodoText] = useState('');
  const [editingTodoId, setEditingTodoId] = useState<string | null>(null);
  const [editingTodoText, setEditingTodoText] = useState('');
  const [imageError, setImageError] = useState<string | null>(null);
  const [previewImgUrl, setPreviewImgUrl] = useState<string | null>(null);

  const debounceRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const latestDraftRef = useRef({ dateKey, content, stickerId, dirty: false });

  // Sync local state when switching dateKey
  useEffect(() => {
    setContent(diary?.content ?? '');
    setStickerId(diary?.stickerId ?? null);
    setSaveStatus('saved');
    setImageError(null);
    setEditingTodoId(null);
    latestDraftRef.current = {
      dateKey,
      content: diary?.content ?? '',
      stickerId: diary?.stickerId ?? null,
      dirty: false,
    };
  }, [dateKey]);

  const flushDraft = () => {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    if (latestDraftRef.current.dirty) {
      onSaveDiary(
        latestDraftRef.current.dateKey,
        latestDraftRef.current.content,
        latestDraftRef.current.stickerId
      );
      latestDraftRef.current.dirty = false;
      setSaveStatus('saved');
    }
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) {
        window.clearTimeout(debounceRef.current);
      }
    };
  }, []);

  const handleContentChange = (nextText: string) => {
    setContent(nextText);
    setSaveStatus('saving');
    latestDraftRef.current = { dateKey, content: nextText, stickerId, dirty: true };
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
    }
    debounceRef.current = window.setTimeout(() => {
      onSaveDiary(dateKey, nextText, stickerId);
      latestDraftRef.current.dirty = false;
      setSaveStatus('saved');
      debounceRef.current = null;
    }, 300);
  };

  const handleSelectSticker = (nextSticker: string | null) => {
    const resolved = stickerId === nextSticker ? null : nextSticker;
    setStickerId(resolved);
    latestDraftRef.current = { dateKey, content, stickerId: resolved, dirty: false };
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    onSaveDiary(dateKey, content, resolved);
    setSaveStatus('saved');
  };

  const handleNavigateBack = () => {
    flushDraft();
    onBack();
  };

  const handleNavigateDay = (delta: -1 | 1) => {
    flushDraft();
    onShiftDay(delta);
  };

  const handleSubmitTodo = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTodoText.trim();
    if (!clean) return;
    onAddTodo(dateKey, clean);
    setNewTodoText('');
  };

  const handleCommitEditTodo = (id: string) => {
    const clean = editingTodoText.trim();
    if (clean) {
      onEditTodo(id, clean);
    }
    setEditingTodoId(null);
    setEditingTodoText('');
  };

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const err = validateImageFile(file, images.length);
    if (err) {
      setImageError(err);
      return;
    }
    setImageError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result);
      onAddImage(dateKey, dataUrl, file.type, file.size);
    };
    reader.readAsDataURL(file);
  };

  const sortedTodos = sortTodos(todos);
  const todoState = computeDayTodoState(todos);

  return (
    <div className="notebook-sheet day-detail-sheet">
      {/* Top day navigation bar */}
      <div className="day-nav-bar">
        <button
          type="button"
          className="back-pill-btn"
          onClick={handleNavigateBack}
          aria-label="返回月历"
        >
          <ArrowLeft size={16} />
          <span>月历</span>
        </button>

        <div className="day-nav-center">
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={() => handleNavigateDay(-1)}
            aria-label="前一天"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="day-nav-title">{formatFullDateZh(dateKey)}</span>
          <button
            type="button"
            className="icon-btn icon-btn-sm"
            onClick={() => handleNavigateDay(1)}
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
          {saveStatus === 'saving' ? '保存中…' : '已保存'}
        </span>
      </div>

      {/* Upper Section: Diary */}
      <section className="detail-section diary-section" aria-label="今日日记">
        <div className="section-header-row">
          <h3 className="section-title">今日手账日记</h3>
          <span className="section-hint">选一只 Q 风贴纸盖在日历上</span>
        </div>

        <div className="sticker-picker-row" role="group" aria-label="选择今日贴纸">
          {STICKERS.map((sticker) => {
            const active = stickerId === sticker.id;
            return (
              <button
                key={sticker.id}
                type="button"
                className={`sticker-chip ${active ? 'is-selected' : ''}`}
                onClick={() => handleSelectSticker(sticker.id)}
                title={`${sticker.label} · ${sticker.mood}`}
                aria-pressed={active}
              >
                {sticker.render(28)}
                <span>{sticker.mood}</span>
              </button>
            );
          })}
        </div>

        <textarea
          className="diary-textarea"
          value={content}
          onChange={(e) => handleContentChange(e.target.value)}
          placeholder="写下今天的碎碎念、小确幸或奇思妙想吧……"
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
                  onClick={() => onDeleteImage(img.id)}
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
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus size={18} />
                <span>
                  插图 ({images.length}/{MAX_IMAGES_PER_DAY})
                </span>
              </button>
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            hidden
            onChange={handleImageSelect}
          />
          {imageError && <p className="inline-error-text">{imageError}</p>}
        </div>
      </section>

      <div className="paper-divider" />

      {/* Lower Section: Todo List */}
      <section className="detail-section todo-section" aria-label="今日待办清单">
        <div className="section-header-row">
          <h3 className="section-title">今日待办清单</h3>
          {todoState.kind === 'all_done' ? (
            <span className="all-done-banner">
              <AllDoneStamp size={16} />
              <span>全部完成 · 已盖章</span>
            </span>
          ) : (
            <span className="section-hint">
              {todoState.total > 0
                ? `已完成 ${todoState.completed}/${todoState.total}`
                : '添加待办，全完自动盖章'}
            </span>
          )}
        </div>

        <form className="todo-add-form" onSubmit={handleSubmitTodo}>
          <input
            type="text"
            className="todo-add-input"
            value={newTodoText}
            onChange={(e) => setNewTodoText(e.target.value)}
            placeholder="记一条今天要做的事……"
            aria-label="新增待办内容"
          />
          <button type="submit" className="todo-add-btn" aria-label="添加待办">
            <Plus size={16} />
            <span>添加</span>
          </button>
        </form>

        {sortedTodos.length === 0 ? (
          <p className="empty-hint-box">今天还没有安排待办，轻松一下吧 ☕</p>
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
                    onClick={() => onToggleTodo(item.id)}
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
                      onBlur={() => handleCommitEditTodo(item.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleCommitEditTodo(item.id);
                        if (e.key === 'Escape') setEditingTodoId(null);
                      }}
                    />
                  ) : (
                    <span
                      className="todo-title"
                      onClick={() => onToggleTodo(item.id)}
                    >
                      {item.title}
                    </span>
                  )}

                  <div className="todo-actions">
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
                      onClick={() => onDeleteTodo(item.id)}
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
