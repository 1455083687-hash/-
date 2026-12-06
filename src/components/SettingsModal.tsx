import { useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import type { BackupImportMode, ThemeId } from '../types/models';
import { ModalDialog } from './ModalDialog';

interface SettingsModalProps {
  open: boolean;
  theme: ThemeId;
  onChangeTheme: (theme: ThemeId) => void;
  diaryCount: number;
  todoCount: number;
  imageCount: number;
  onExportJson: () => void;
  onResetDemo: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  theme,
  onChangeTheme,
  diaryCount,
  todoCount,
  imageCount,
  onExportJson,
  onResetDemo,
  onClose,
}: SettingsModalProps) {
  const [importMode, setImportMode] = useState<BackupImportMode>('merge');
  const [notice, setNotice] = useState<string | null>(null);

  const handleExport = () => {
    onExportJson();
    setNotice('已触发 JSON 备份下载（Demo 模拟数据）');
  };

  const handleReset = () => {
    onResetDemo();
    setNotice('已重置为初始演示数据');
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="手账设置与备份"
      subtitle="当前为前端交互 Demo（内存模拟数据，刷新后恢复默认）"
      maxWidth={420}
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

        <div className="settings-block">
          <h4>备份导出</h4>
          <p className="settings-desc">
            正式版使用浏览器本地 IndexedDB 存储，手机与桌面端数据独立，建议定期手动导出 JSON 备份。
          </p>
          <button type="button" className="secondary-btn full-width" onClick={handleExport}>
            <Download size={16} />
            <span>导出 JSON 备份文件</span>
          </button>
        </div>

        <div className="settings-block">
          <h4>导入策略预览（正式版）</h4>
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
                <span>同日期日记与同 ID 待办按较新时间保留，不删除本地记录</span>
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
                <span>清空本地后完整还原备份文件（需二次确认）</span>
              </div>
            </label>
          </div>
          <button
            type="button"
            className="secondary-btn full-width"
            onClick={() => setNotice(`已演示「${importMode === 'merge' ? '合并' : '覆盖'}」导入校验流程`)}
          >
            <Upload size={16} />
            <span>模拟选择备份文件并预览</span>
          </button>
        </div>

        <div className="settings-footer-row">
          <button type="button" className="ghost-btn" onClick={handleReset}>
            <RotateCcw size={15} />
            <span>重置演示数据</span>
          </button>
        </div>

        {notice && <p className="settings-notice">{notice}</p>}
      </div>
    </ModalDialog>
  );
}
