import React, { useEffect, useRef, useState } from 'react';
import { Download, Images, Sparkles, Trash2, Upload } from 'lucide-react';
import { estimateStorageUsage } from '../db/database';
import { deleteDiaryImagesBatch, getAllImagesDesc } from '../db/repository';
import type {
  BackupImportMode,
  BackupMergeDiffPreview,
  BackupPayloadV1,
  DiaryImage,
  ThemeId,
} from '../types/models';
import {
  computeBackupMergeDiff,
  createBackupPayload,
  importBackupPayload,
  parseAndValidateBackup,
} from '../utils/backup';
import { getTodayDateKey } from '../utils/date';
import { ModalDialog } from './ModalDialog';

interface SettingsModalProps {
  open: boolean;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  autoRollover: boolean;
  onChangeAutoRollover: (enabled: boolean) => Promise<number>;
  diaryCount: number;
  todoCount: number;
  imageCount: number;
  onDataChanged: () => Promise<void>;
  onLoadSampleData: () => Promise<void>;
  onClose: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function SettingsModal({
  open,
  theme,
  onChangeTheme,
  autoRollover,
  onChangeAutoRollover,
  diaryCount,
  todoCount,
  imageCount,
  onDataChanged,
  onLoadSampleData,
  onClose,
}: SettingsModalProps) {
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [confirmOverwrite, setConfirmOverwrite] = useState(false);
  const [pendingPayload, setPendingPayload] = useState<BackupPayloadV1 | null>(null);
  const [pendingDiff, setPendingDiff] = useState<BackupMergeDiffPreview | null>(null);

  const [storageText, setStorageText] = useState('计算中…');
  const [showImageManager, setShowImageManager] = useState(false);
  const [allImages, setAllImages] = useState<DiaryImage[]>([]);
  const [selectedImageIds, setSelectedImageIds] = useState<Set<string>>(new Set());

  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshStorageAndImages = async () => {
    const est = await estimateStorageUsage();
    setStorageText(
      est.quotaBytes
        ? `${formatBytes(est.usageBytes)} / ${formatBytes(est.quotaBytes)}`
        : `约 ${formatBytes(est.usageBytes)}`
    );
    const imgs = await getAllImagesDesc();
    setAllImages(imgs);
  };

  useEffect(() => {
    if (open) {
      setNotice(null);
      setError(null);
      setPendingPayload(null);
      setPendingDiff(null);
      setConfirmOverwrite(false);
      setSelectedImageIds(new Set());
      void refreshStorageAndImages();
    }
  }, [open, imageCount]);

  const handleExport = async () => {
    setError(null);
    setNotice(null);
    try {
      const payload = await createBackupPayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `q-notebook-backup-${getTodayDateKey()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('已导出版本化 JSON 备份（含日记、待办、图片、作息表及打卡记录）');
    } catch (err) {
      setError(err instanceof Error ? err.message : '导出备份失败');
    }
  };

  const handlePickImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setNotice(null);
    setConfirmOverwrite(false);
    try {
      const text = await file.text();
      const { payload, preview } = parseAndValidateBackup(text);
      const diff = await computeBackupMergeDiff(payload, preview);
      setPendingPayload(payload);
      setPendingDiff(diff);
    } catch (err) {
      setPendingPayload(null);
      setPendingDiff(null);
      setError(err instanceof Error ? err.message : '无法解析备份文件');
    }
  };

  const handleExecuteImport = async () => {
    if (!pendingPayload) return;
    if (importMode === 'overwrite' && !confirmOverwrite) {
      setError('覆盖恢复会清空当前全部本地数据，请先勾选下方确认框');
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await importBackupPayload(pendingPayload, importMode);
      await onDataChanged();
      await refreshStorageAndImages();
      setPendingPayload(null);
      setPendingDiff(null);
      setConfirmOverwrite(false);
      setNotice(importMode === 'merge' ? '备份合并导入完成！' : '备份覆盖恢复完成！');
    } catch (err) {
      setError(err instanceof Error ? err.message : '导入失败，原有数据已回滚保留');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleSelectImage = (id: string) => {
    setSelectedImageIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleBatchDeleteImages = async () => {
    if (selectedImageIds.size === 0) return;
    setBusy(true);
    setError(null);
    try {
      await deleteDiaryImagesBatch(Array.from(selectedImageIds));
      setSelectedImageIds(new Set());
      await onDataChanged();
      await refreshStorageAndImages();
      setNotice('已批量删除所选历史图片并释放本地空间');
    } catch (err) {
      setError(err instanceof Error ? err.message : '批量删除失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="手账设置与备份"
      subtitle="V1 纯本地离线存储（IndexedDB）· 手机与桌面数据独立"
      maxWidth={440}
    >
      <div className="settings-panel">
        <div className="settings-block">
          <h4>手账主题配色</h4>
          <div className="theme-picker-grid" role="radiogroup" aria-label="选择手账主题配色">
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'sky'}
              className={`theme-choice-card ${theme === 'sky' ? 'is-active' : ''}`}
              onClick={() => onChangeTheme('sky')}
            >
              <span className="theme-preview-chip is-sky" />
              <div>
                <strong>天蓝色</strong>
                <span>清新通透</span>
              </div>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'bordeaux'}
              className={`theme-choice-card ${theme === 'bordeaux' ? 'is-active' : ''}`}
              onClick={() => onChangeTheme('bordeaux')}
            >
              <span className="theme-preview-chip is-bordeaux" />
              <div>
                <strong>波尔多红</strong>
                <span>复古优雅</span>
              </div>
            </button>
          </div>
        </div>

        <div className="settings-block">
          <h4>待办顺延</h4>
          <label className="settings-switch-row" htmlFor="auto-rollover-toggle">
            <div className="settings-switch-text">
              <strong>未完成待办自动顺延到今天</strong>
              <span>次日打开手账时，自动把过去未完成的待办移至今天，无需重复添加</span>
            </div>
            <input
              id="auto-rollover-toggle"
              type="checkbox"
              className="settings-switch-input"
              checked={autoRollover}
              onChange={async (e) => {
                const next = e.target.checked;
                setError(null);
                setNotice(null);
                try {
                  const moved = await onChangeAutoRollover(next);
                  if (next && moved > 0) {
                    setNotice(`已开启自动顺延，并将 ${moved} 条往期未完成待办顺延至今天`);
                  } else {
                    setNotice(
                      next
                        ? '已开启未完成待办自动顺延'
                        : '已关闭自动顺延（仍可在单日页手动顺延）'
                    );
                  }
                } catch (err) {
                  setError(err instanceof Error ? err.message : '更新自动顺延设置失败');
                }
              }}
            />
          </label>
        </div>

        <div className="settings-stat-card">
          <div className="settings-stat-item">
            <strong>{diaryCount}</strong>
            <span>日记天数</span>
          </div>
          <div className="settings-stat-item">
            <strong>{todoCount}</strong>
            <span>待办条数</span>
          </div>
          <div className="settings-stat-item">
            <strong>{imageCount}</strong>
            <span>手账插图</span>
          </div>
        </div>

        <div className="storage-meta-bar">
          <span>本地已用空间：{storageText}</span>
          <button
            type="button"
            className="today-pill-btn"
            onClick={() => setShowImageManager((v) => !v)}
          >
            <Images size={12} /> {showImageManager ? '收起图片管理' : '历史图片管理'}
          </button>
        </div>

        {showImageManager && (
          <div className="image-manager-box">
            {allImages.length === 0 ? (
              <p className="settings-desc">暂无已保存的历史插图。</p>
            ) : (
              <>
                <div className="image-manager-list">
                  {allImages.map((img) => {
                    const checked = selectedImageIds.has(img.id);
                    return (
                      <label key={img.id} className="image-manager-row">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => handleToggleSelectImage(img.id)}
                        />
                        <img src={img.dataUrl} alt="" className="image-manager-thumb" />
                        <div className="image-manager-info">
                          <strong>{img.date}</strong>
                          <span>{formatBytes(img.size)}</span>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="secondary-btn full-width"
                  disabled={busy || selectedImageIds.size === 0}
                  onClick={() => void handleBatchDeleteImages()}
                >
                  <Trash2 size={15} />
                  <span>批量删除所选图片（{selectedImageIds.size}）</span>
                </button>
              </>
            )}
          </div>
        )}

        <div className="settings-block">
          <h4>备份导出</h4>
          <p className="settings-desc">
            清理浏览器站点数据可能导致本地记录丢失，建议定期手动导出 JSON 备份。
          </p>
          <button type="button" className="secondary-btn full-width" onClick={() => void handleExport()}>
            <Download size={16} />
            <span>导出 JSON 备份文件</span>
          </button>
        </div>

        <div className="settings-block">
          <h4>备份导入</h4>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => void handlePickImportFile(e)}
          />
          <button
            type="button"
            className="secondary-btn full-width"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={16} />
            <span>选择 JSON 备份文件并预览</span>
          </button>

          {pendingDiff && (
            <div className="import-preview-card">
              <div className="import-preview-title">导入预览摘要（v{pendingDiff.schemaVersion}）</div>
              <ul className="import-diff-list">
                <li>
                  日记：新增 {pendingDiff.diaries.add} · 更新 {pendingDiff.diaries.update} · 保留{' '}
                  {pendingDiff.diaries.keep}
                </li>
                <li>
                  待办：新增 {pendingDiff.todos.add} · 更新 {pendingDiff.todos.update} · 保留{' '}
                  {pendingDiff.todos.keep}
                </li>
                <li>
                  作息模板：新增 {pendingDiff.routines.add} · 更新 {pendingDiff.routines.update} · 保留{' '}
                  {pendingDiff.routines.keep}
                </li>
                <li>
                  作息打卡：新增 {pendingDiff.routineCheckins.add} · 更新{' '}
                  {pendingDiff.routineCheckins.update} · 保留 {pendingDiff.routineCheckins.keep}
                </li>
                <li>
                  图片：新增 {pendingDiff.images.add} · 去重跳过 {pendingDiff.images.skip}
                </li>
              </ul>

              <div className="import-mode-group">
                <label className={`mode-option ${importMode === 'merge' ? 'is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'merge'}
                    onChange={() => setImportMode('merge')}
                  />
                  <div>
                    <strong>合并记录（默认）</strong>
                    <span>仅新增与更新（不传播删除，非双端镜像）；冲突按较新时间保留</span>
                  </div>
                </label>
                <label className={`mode-option ${importMode === 'overwrite' ? 'is-selected' : ''}`}>
                  <input
                    type="radio"
                    name="importMode"
                    checked={importMode === 'overwrite'}
                    onChange={() => setImportMode('overwrite')}
                  />
                  <div>
                    <strong>覆盖恢复</strong>
                    <span>清空本地全部数据后完整还原备份文件</span>
                  </div>
                </label>
              </div>

              {importMode === 'overwrite' && (
                <label className="overwrite-confirm-check">
                  <input
                    type="checkbox"
                    checked={confirmOverwrite}
                    onChange={(e) => setConfirmOverwrite(e.target.checked)}
                  />
                  <span>我已确认覆盖将清空当前全部本地记录</span>
                </label>
              )}

              <button
                type="button"
                className="primary-btn full-width"
                disabled={busy}
                onClick={() => void handleExecuteImport()}
              >
                <span>{busy ? '正在导入…' : `确认执行${importMode === 'merge' ? '合并导入' : '覆盖恢复'}`}</span>
              </button>
            </div>
          )}
        </div>

        <div className="settings-footer-row">
          <button
            type="button"
            className="ghost-btn"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onLoadSampleData();
                await refreshStorageAndImages();
                setNotice('已写入示例手账数据');
              } catch (err) {
                setError(err instanceof Error ? err.message : '载入示例失败');
              } finally {
                setBusy(false);
              }
            }}
          >
            <Sparkles size={15} />
            <span>填充示例数据</span>
          </button>
        </div>

        {notice && <p className="settings-notice">{notice}</p>}
        {error && <p className="inline-error-text">{error}</p>}
      </div>
    </ModalDialog>
  );
}
