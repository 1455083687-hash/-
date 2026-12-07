import { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, CalendarDays, ChevronDown, Clock, FileDown, Settings, X } from 'lucide-react';
import { CalendarPage } from './components/CalendarPage';
import { DayDetailPage } from './components/DayDetailPage';
import { MonthlyNotesPage } from './components/MonthlyNotesPage';
import { PdfExportModal } from './components/PdfExportModal';
import { RoutinePage } from './components/RoutinePage';
import { SettingsModal } from './components/SettingsModal';
import { YearOverviewModal } from './components/YearOverviewModal';
import { createSampleBackupPayload } from './data/mockData';
import {
  addDiaryImage,
  addRoutineSlot,
  addTodo,
  deleteDiaryImage,
  deleteRoutineSlot,
  deleteTodo,
  getAllRoutineSlots,
  getDatabaseCounts,
  getMonthData,
  getRoutineCheckinsByDate,
  getYearSummary,
  moveIncompleteTodosToDate,
  moveTodoToDate,
  rolloverOverdueTodos,
  saveDiary,
  toggleRoutineCheckin,
  updateRoutineSlot,
  updateTodo,
  type MonthDataSnapshot,
  type YearMonthSummary,
} from './db/repository';
import type { DateKey, RoutineSlot, ThemeId } from './types/models';
import { importBackupPayload } from './utils/backup';
import { getTodayDateKey, parseDateKey, shiftDateKey, shiftMonth } from './utils/date';
import type { CompressedImageResult } from './utils/image';

type ActiveView = 'calendar' | 'day' | 'notes' | 'routine';

const THEME_STORAGE_KEY = 'q-notebook-theme';
const AUTO_ROLLOVER_STORAGE_KEY = 'q-notebook-auto-rollover';
const LAST_ROLLOVER_DATE_KEY = 'q-notebook-last-rollover-date';

const THEME_META_COLOR: Record<ThemeId, string> = {
  sky: '#eef6fc',
  bordeaux: '#faf1f2',
};

function readSavedTheme(): ThemeId {
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'sky' || saved === 'bordeaux') return saved;
  } catch {
    // Ignore storage read errors
  }
  return 'sky';
}

function readAutoRolloverSetting(): boolean {
  try {
    const saved = window.localStorage.getItem(AUTO_ROLLOVER_STORAGE_KEY);
    if (saved === 'false') return false;
  } catch {
    // Ignore storage read errors
  }
  return true;
}

function readLastRolloverDate(): DateKey | null {
  try {
    return window.localStorage.getItem(LAST_ROLLOVER_DATE_KEY);
  } catch {
    return null;
  }
}

function writeLastRolloverDate(dateKey: DateKey): void {
  try {
    window.localStorage.setItem(LAST_ROLLOVER_DATE_KEY, dateKey);
  } catch {
    // Ignore storage write errors
  }
}

const EMPTY_MONTH: MonthDataSnapshot = {
  diariesByDate: {},
  todosByDate: {},
  imagesByDate: {},
};

export function App() {
  const [todayKey, setTodayKey] = useState<DateKey>(() => getTodayDateKey());
  const todayParts = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [theme, setTheme] = useState<ThemeId>(readSavedTheme);
  const [autoRollover, setAutoRollover] = useState<boolean>(readAutoRolloverSetting);
  const [rolloverNotice, setRolloverNotice] = useState<number | null>(null);
  const [view, setView] = useState<ActiveView>('calendar');
  const [year, setYear] = useState(todayParts.year);
  const [month, setMonth] = useState(todayParts.month);
  const [selectedDate, setSelectedDate] = useState<DateKey>(todayKey);

  const [monthData, setMonthData] = useState<MonthDataSnapshot>(EMPTY_MONTH);
  const [routines, setRoutines] = useState<RoutineSlot[]>([]);
  const [todayCheckins, setTodayCheckins] = useState<Record<string, boolean>>({});
  const [dbCounts, setDbCounts] = useState({ diaryCount: 0, todoCount: 0, imageCount: 0 });

  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);
  const [flipKey, setFlipKey] = useState(0);

  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [browseYear, setBrowseYear] = useState(todayParts.year);
  const [yearSummaries, setYearSummaries] = useState<YearMonthSummary[]>([]);

  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  // Sync theme to documentElement, meta theme-color, and localStorage
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLOR[theme]);
    }
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write errors
    }
  }, [theme]);

  const refreshMonthData = useCallback(async (targetY: number, targetM: number) => {
    const [snapshot, counts] = await Promise.all([
      getMonthData(targetY, targetM),
      getDatabaseCounts(),
    ]);
    setMonthData(snapshot);
    setDbCounts({
      diaryCount: counts.diaryCount,
      todoCount: counts.todoCount,
      imageCount: counts.imageCount,
    });
  }, []);

  const refreshRoutines = useCallback(async () => {
    const [slots, checkins] = await Promise.all([
      getAllRoutineSlots(),
      getRoutineCheckinsByDate(todayKey),
    ]);
    setRoutines(slots);
    const map: Record<string, boolean> = {};
    for (const c of checkins) {
      map[c.slotId] = c.checked;
    }
    setTodayCheckins(map);
  }, [todayKey]);

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshMonthData(year, month), refreshRoutines()]);
  }, [refreshMonthData, refreshRoutines, year, month]);

  // Refresh todayKey when returning to the app after midnight
  useEffect(() => {
    const syncToday = () => {
      if (document.visibilityState === 'visible') {
        const current = getTodayDateKey();
        setTodayKey((prev) => (prev === current ? prev : current));
      }
    };
    document.addEventListener('visibilitychange', syncToday);
    window.addEventListener('focus', syncToday);
    return () => {
      document.removeEventListener('visibilitychange', syncToday);
      window.removeEventListener('focus', syncToday);
    };
  }, []);

  // Auto-rollover past incomplete todos to today once per natural day when enabled
  useEffect(() => {
    if (!autoRollover) return;
    if (readLastRolloverDate() === todayKey) return;
    let cancelled = false;
    void (async () => {
      try {
        const movedCount = await rolloverOverdueTodos(todayKey);
        if (cancelled) return;
        writeLastRolloverDate(todayKey);
        if (movedCount > 0) {
          setRolloverNotice(movedCount);
          await refreshMonthData(year, month);
        }
      } catch {
        // Ignore transient storage errors during startup rollover
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [autoRollover, todayKey, year, month, refreshMonthData]);

  useEffect(() => {
    void refreshMonthData(year, month);
  }, [year, month, refreshMonthData]);

  useEffect(() => {
    void refreshRoutines();
  }, [refreshRoutines]);

  useEffect(() => {
    if (!yearModalOpen) return;
    void getYearSummary(browseYear).then(setYearSummaries);
  }, [yearModalOpen, browseYear]);

  const handleShiftMonth = (delta: -1 | 1) => {
    const next = shiftMonth(year, month, delta);
    if (next.year === year && next.month === month) return;
    setFlipDirection(delta > 0 ? 'next' : 'prev');
    setFlipKey((k) => k + 1);
    setYear(next.year);
    setMonth(next.month);
  };

  const handleGoToday = () => {
    if (year !== todayParts.year || month !== todayParts.month) {
      const goingForward =
        todayParts.year > year || (todayParts.year === year && todayParts.month > month);
      setFlipDirection(goingForward ? 'next' : 'prev');
      setFlipKey((k) => k + 1);
      setYear(todayParts.year);
      setMonth(todayParts.month);
    }
    setView('calendar');
  };

  const handleSelectDateFromCalendar = (dateKey: DateKey, isCurrentMonth: boolean) => {
    const parts = parseDateKey(dateKey);
    if (!isCurrentMonth) {
      setYear(parts.year);
      setMonth(parts.month);
    }
    setSelectedDate(dateKey);
    setView('day');
  };

  const handleSelectDateFromNotes = (dateKey: DateKey) => {
    const parts = parseDateKey(dateKey);
    setYear(parts.year);
    setMonth(parts.month);
    setSelectedDate(dateKey);
    setView('day');
  };

  const handleShiftDay = (delta: -1 | 1) => {
    const nextKey = shiftDateKey(selectedDate, delta);
    const parts = parseDateKey(nextKey);
    setSelectedDate(nextKey);
    setYear(parts.year);
    setMonth(parts.month);
  };

  const handleSaveDiary = async (dateKey: DateKey, content: string) => {
    await saveDiary({ date: dateKey, content, stickerId: null });
    const parts = parseDateKey(dateKey);
    await refreshMonthData(parts.year, parts.month);
  };

  const handleAddTodo = async (dateKey: DateKey, title: string) => {
    await addTodo(dateKey, title);
    await refreshMonthData(year, month);
  };

  const handleToggleTodo = async (id: string) => {
    const current = (monthData.todosByDate[selectedDate] ?? []).find((t) => t.id === id);
    if (!current) return;
    await updateTodo(id, { completed: !current.completed });
    await refreshMonthData(year, month);
  };

  const handleEditTodo = async (id: string, title: string) => {
    await updateTodo(id, { title });
    await refreshMonthData(year, month);
  };

  const handleDeleteTodo = async (id: string) => {
    await deleteTodo(id);
    await refreshMonthData(year, month);
  };

  const handlePostponeTodo = async (id: string, fromDate: DateKey) => {
    const nextDate = shiftDateKey(fromDate, 1);
    if (nextDate === fromDate) return;
    await moveTodoToDate(id, nextDate);
    await refreshMonthData(year, month);
  };

  const handlePostponeAllTodos = async (fromDate: DateKey): Promise<number> => {
    const nextDate = shiftDateKey(fromDate, 1);
    if (nextDate === fromDate) return 0;
    const moved = await moveIncompleteTodosToDate(fromDate, nextDate);
    if (moved > 0) {
      await refreshMonthData(year, month);
    }
    return moved;
  };

  const handleChangeAutoRollover = async (enabled: boolean): Promise<number> => {
    setAutoRollover(enabled);
    try {
      window.localStorage.setItem(AUTO_ROLLOVER_STORAGE_KEY, String(enabled));
    } catch {
      // Ignore storage write errors
    }
    if (!enabled) {
      setRolloverNotice(null);
      return 0;
    }
    const moved = await rolloverOverdueTodos(todayKey);
    writeLastRolloverDate(todayKey);
    if (moved > 0) {
      await refreshMonthData(year, month);
    }
    return moved;
  };

  const handleAddImage = async (dateKey: DateKey, compressed: CompressedImageResult) => {
    await addDiaryImage({
      date: dateKey,
      dataUrl: compressed.dataUrl,
      mimeType: compressed.mimeType,
      size: compressed.size,
      hash: compressed.hash,
    });
    await refreshMonthData(year, month);
  };

  const handleDeleteImage = async (id: string) => {
    await deleteDiaryImage(id);
    await refreshMonthData(year, month);
  };

  const handleAddRoutine = async (slot: Omit<RoutineSlot, 'id' | 'updatedAt'>) => {
    await addRoutineSlot(slot);
    await refreshRoutines();
  };

  const handleUpdateRoutine = async (id: string, patch: Partial<Omit<RoutineSlot, 'id'>>) => {
    await updateRoutineSlot(id, patch);
    await refreshRoutines();
  };

  const handleToggleRoutine = async (slotId: string) => {
    await toggleRoutineCheckin(todayKey, slotId);
    await refreshRoutines();
  };

  const handleDeleteRoutine = async (id: string) => {
    await deleteRoutineSlot(id, todayKey);
    await refreshRoutines();
  };

  const handleLoadSampleData = async () => {
    const sample = createSampleBackupPayload(todayKey);
    await importBackupPayload(sample, 'merge');
    await refreshAll();
  };

  const shortYear = String(year).slice(-2);

  return (
    <div className="app-shell" data-theme={theme}>
      <header className="top-bar">
        <div className="top-bar-inner">
          <nav className="top-bar-left" aria-label="主视图切换">
            <button
              type="button"
              className={`top-tab-btn ${view === 'calendar' || view === 'day' ? 'is-active' : ''}`}
              onClick={() => setView('calendar')}
              aria-label="月历视图"
            >
              <CalendarDays size={15} aria-hidden="true" />
              <span>月历</span>
            </button>
            <button
              type="button"
              className={`top-tab-btn ${view === 'notes' ? 'is-active' : ''}`}
              onClick={() => setView('notes')}
              aria-label="月度 Notes 视图"
            >
              <BookOpen size={15} aria-hidden="true" />
              <span>Notes</span>
            </button>
            <button
              type="button"
              className={`top-tab-btn ${view === 'routine' ? 'is-active' : ''}`}
              onClick={() => setView('routine')}
              aria-label="作息表视图"
            >
              <Clock size={15} aria-hidden="true" />
              <span>作息</span>
            </button>
          </nav>

          <button
            type="button"
            className="top-month-trigger"
            onClick={() => {
              setBrowseYear(year);
              setYearModalOpen(true);
            }}
            aria-label="打开年份手账总览"
          >
            <span>
              {shortYear}年{month}月
            </span>
            <ChevronDown size={15} aria-hidden="true" />
          </button>

          <div className="top-bar-right">
            <button
              type="button"
              className="top-action-btn theme-quick-btn"
              onClick={() => setTheme((t) => (t === 'sky' ? 'bordeaux' : 'sky'))}
              aria-label={theme === 'sky' ? '切换为波尔多红主题' : '切换为天蓝色主题'}
              title={
                theme === 'sky'
                  ? '当前：天蓝色（点击切波尔多红）'
                  : '当前：波尔多红（点击切天蓝色）'
              }
            >
              <span className={`theme-swatch-dot is-${theme}`} aria-hidden="true" />
              <span>主题</span>
            </button>
            <button
              type="button"
              className="top-action-btn"
              onClick={() => setPdfModalOpen(true)}
              aria-label="导出当月手账 PDF"
              title="导出当月手账 PDF"
            >
              <FileDown size={15} aria-hidden="true" />
              <span>PDF</span>
            </button>
            <button
              type="button"
              className="top-action-btn"
              onClick={() => setSettingsModalOpen(true)}
              aria-label="打开设置与备份"
              title="设置与备份"
            >
              <Settings size={15} aria-hidden="true" />
              <span>设置</span>
            </button>
          </div>
        </div>
      </header>

      <main className="desk-stage">
        {rolloverNotice !== null && (
          <div className="rollover-toast-banner" role="status" aria-live="polite">
            <span>已自动将 {rolloverNotice} 条往期未完成待办顺延到今天</span>
            <div className="rollover-toast-actions">
              <button
                type="button"
                className="today-pill-btn"
                onClick={() => {
                  setYear(todayParts.year);
                  setMonth(todayParts.month);
                  setSelectedDate(todayKey);
                  setView('day');
                  setRolloverNotice(null);
                }}
              >
                查看今天
              </button>
              <button
                type="button"
                className="icon-btn icon-btn-xs"
                aria-label="关闭顺延提示"
                onClick={() => setRolloverNotice(null)}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
        <div className="leather-cover">
          <div className="notebook-spine" aria-hidden="true" />
          <div className="paper-stage">
            {view === 'calendar' && (
              <CalendarPage
                year={year}
                month={month}
                todayKey={todayKey}
                diaries={monthData.diariesByDate}
                todosByDate={monthData.todosByDate}
                flipDirection={flipDirection}
                flipKey={flipKey}
                onSelectDate={handleSelectDateFromCalendar}
                onShiftMonth={handleShiftMonth}
                onGoToday={handleGoToday}
              />
            )}

            {view === 'day' && (
              <DayDetailPage
                dateKey={selectedDate}
                todayKey={todayKey}
                diary={monthData.diariesByDate[selectedDate]}
                todos={monthData.todosByDate[selectedDate] ?? []}
                images={monthData.imagesByDate[selectedDate] ?? []}
                onBack={() => setView('calendar')}
                onShiftDay={handleShiftDay}
                onSaveDiary={handleSaveDiary}
                onAddTodo={handleAddTodo}
                onToggleTodo={handleToggleTodo}
                onEditTodo={handleEditTodo}
                onDeleteTodo={handleDeleteTodo}
                onPostponeTodo={handlePostponeTodo}
                onPostponeAllTodos={handlePostponeAllTodos}
                onAddImage={handleAddImage}
                onDeleteImage={handleDeleteImage}
              />
            )}

            {view === 'notes' && (
              <MonthlyNotesPage
                year={year}
                month={month}
                diaries={monthData.diariesByDate}
                todosByDate={monthData.todosByDate}
                imagesByDate={monthData.imagesByDate}
                onSelectDate={handleSelectDateFromNotes}
                onGoCalendar={() => setView('calendar')}
              />
            )}

            {view === 'routine' && (
              <RoutinePage
                routines={routines}
                todayCheckins={todayCheckins}
                onAddSlot={handleAddRoutine}
                onUpdateSlot={handleUpdateRoutine}
                onToggleSlot={handleToggleRoutine}
                onDeleteSlot={handleDeleteRoutine}
              />
            )}
          </div>
          <div className="paper-edges-right" aria-hidden="true" />
        </div>
      </main>

      <YearOverviewModal
        open={yearModalOpen}
        year={browseYear}
        activeYear={year}
        activeMonth={month}
        summaries={yearSummaries}
        onChangeBrowseYear={setBrowseYear}
        onSelectMonth={(nextY, nextM) => {
          const goingForward = nextY > year || (nextY === year && nextM > month);
          setFlipDirection(goingForward ? 'next' : 'prev');
          setFlipKey((k) => k + 1);
          setYear(nextY);
          setMonth(nextM);
          setView('calendar');
        }}
        onClose={() => setYearModalOpen(false)}
      />

      <PdfExportModal
        open={pdfModalOpen}
        year={year}
        month={month}
        theme={theme}
        diaries={monthData.diariesByDate}
        todosByDate={monthData.todosByDate}
        imagesByDate={monthData.imagesByDate}
        onClose={() => setPdfModalOpen(false)}
      />

      <SettingsModal
        open={settingsModalOpen}
        theme={theme}
        onChangeTheme={setTheme}
        autoRollover={autoRollover}
        onChangeAutoRollover={handleChangeAutoRollover}
        diaryCount={dbCounts.diaryCount}
        todoCount={dbCounts.todoCount}
        imageCount={dbCounts.imageCount}
        onDataChanged={refreshAll}
        onLoadSampleData={handleLoadSampleData}
        onClose={() => setSettingsModalOpen(false)}
      />
    </div>
  );
}

export default App;
