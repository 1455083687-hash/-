import { useEffect, useMemo, useState } from 'react';
import { BookOpen, CalendarDays, ChevronDown, Clock, FileDown, Menu } from 'lucide-react';
import { CalendarPage } from './components/CalendarPage';
import { DayDetailPage } from './components/DayDetailPage';
import { MonthlyNotesPage } from './components/MonthlyNotesPage';
import { PdfExportModal } from './components/PdfExportModal';
import { RoutinePage } from './components/RoutinePage';
import { SettingsModal } from './components/SettingsModal';
import { YearOverviewModal } from './components/YearOverviewModal';
import { createInitialMockData, type DemoStoreState } from './data/mockData';
import type { DateKey, DiaryImage, RoutineSlot, ThemeId, TodoItem } from './types/models';
import { getTodayDateKey, parseDateKey, shiftDateKey, shiftMonth } from './utils/date';
import { hashString } from './utils/image';

type ActiveView = 'calendar' | 'day' | 'notes' | 'routine';

const THEME_META_COLOR: Record<ThemeId, string> = {
  sky: '#eef6fc',
  bordeaux: '#faf1f2',
};

export function App() {
  const todayKey = useMemo(() => getTodayDateKey(), []);
  const todayParts = useMemo(() => parseDateKey(todayKey), [todayKey]);

  const [store, setStore] = useState<DemoStoreState>(() => createInitialMockData(todayKey));
  const [theme, setTheme] = useState<ThemeId>('sky');
  const [view, setView] = useState<ActiveView>('calendar');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', THEME_META_COLOR[theme]);
    }
  }, [theme]);
  const [year, setYear] = useState(todayParts.year);
  const [month, setMonth] = useState(todayParts.month);
  const [selectedDate, setSelectedDate] = useState<DateKey>(todayKey);

  const [flipDirection, setFlipDirection] = useState<'next' | 'prev' | null>(null);
  const [flipKey, setFlipKey] = useState(0);

  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [browseYear, setBrowseYear] = useState(todayParts.year);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [settingsModalOpen, setSettingsModalOpen] = useState(false);

  const todosByDate = useMemo(() => {
    const map: Record<DateKey, TodoItem[]> = {};
    for (const t of store.todos) {
      (map[t.date] ??= []).push(t);
    }
    return map;
  }, [store.todos]);

  const imagesByDate = useMemo(() => {
    const map: Record<DateKey, DiaryImage[]> = {};
    for (const img of store.images) {
      (map[img.date] ??= []).push(img);
    }
    return map;
  }, [store.images]);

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

  const handleSaveDiary = (dateKey: DateKey, content: string, stickerId: string | null) => {
    setStore((prev) => {
      const nextDiaries = { ...prev.diaries };
      if (!content.trim() && !stickerId) {
        delete nextDiaries[dateKey];
      } else {
        nextDiaries[dateKey] = {
          date: dateKey,
          content,
          stickerId,
          updatedAt: Date.now(),
        };
      }
      return { ...prev, diaries: nextDiaries };
    });
  };

  const handleAddTodo = (dateKey: DateKey, title: string) => {
    const now = Date.now();
    const newItem: TodoItem = {
      id: `demo-${now}-${Math.random().toString(36).slice(2, 7)}`,
      date: dateKey,
      title,
      completed: false,
      createdAt: now,
      updatedAt: now,
    };
    setStore((prev) => ({ ...prev, todos: [...prev.todos, newItem] }));
  };

  const handleToggleTodo = (id: string) => {
    setStore((prev) => ({
      ...prev,
      todos: prev.todos.map((t) =>
        t.id === id ? { ...t, completed: !t.completed, updatedAt: Date.now() } : t
      ),
    }));
  };

  const handleEditTodo = (id: string, title: string) => {
    setStore((prev) => ({
      ...prev,
      todos: prev.todos.map((t) =>
        t.id === id ? { ...t, title, updatedAt: Date.now() } : t
      ),
    }));
  };

  const handleDeleteTodo = (id: string) => {
    setStore((prev) => ({
      ...prev,
      todos: prev.todos.filter((t) => t.id !== id),
    }));
  };

  const handleAddImage = (dateKey: DateKey, dataUrl: string, mimeType: string, size: number) => {
    const img: DiaryImage = {
      id: `img-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      date: dateKey,
      dataUrl,
      mimeType,
      size,
      hash: hashString(dataUrl),
      createdAt: Date.now(),
    };
    setStore((prev) => ({ ...prev, images: [...prev.images, img] }));
  };

  const handleDeleteImage = (id: string) => {
    setStore((prev) => ({
      ...prev,
      images: prev.images.filter((img) => img.id !== id),
    }));
  };

  const fallbackRoutines = useMemo(() => createInitialMockData(todayKey).routines, [todayKey]);
  const activeRoutines = store.routines ?? fallbackRoutines;

  const handleAddRoutine = (slot: Omit<RoutineSlot, 'id' | 'checkedToday'>) => {
    const newSlot: RoutineSlot = {
      ...slot,
      id: `rt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      checkedToday: false,
    };
    setStore((prev) => ({
      ...prev,
      routines: [...(prev.routines ?? fallbackRoutines), newSlot],
    }));
  };

  const handleUpdateRoutine = (id: string, patch: Partial<Omit<RoutineSlot, 'id'>>) => {
    setStore((prev) => ({
      ...prev,
      routines: (prev.routines ?? fallbackRoutines).map((r) =>
        r.id === id ? { ...r, ...patch } : r
      ),
    }));
  };

  const handleToggleRoutine = (id: string) => {
    setStore((prev) => ({
      ...prev,
      routines: (prev.routines ?? fallbackRoutines).map((r) =>
        r.id === id ? { ...r, checkedToday: !r.checkedToday } : r
      ),
    }));
  };

  const handleDeleteRoutine = (id: string) => {
    setStore((prev) => ({
      ...prev,
      routines: (prev.routines ?? fallbackRoutines).filter((r) => r.id !== id),
    }));
  };

  const handleExportJson = () => {
    const payload = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      diaries: Object.values(store.diaries),
      todos: store.todos,
      images: store.images,
      routines: store.routines,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `q-notebook-demo-backup-${todayKey}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const shortYear = String(year).slice(-2);

  return (
    <div className="app-shell" data-theme={theme}>
      {/* Top bar */}
      <header className="top-bar">
        <div className="top-bar-inner">
          <div className="top-bar-left">
            <button
              type="button"
              className={`top-tab-btn ${view === 'calendar' || view === 'day' ? 'is-active' : ''}`}
              onClick={() => setView('calendar')}
              aria-label="月历视图"
            >
              <CalendarDays size={15} />
              <span>月历</span>
            </button>
            <button
              type="button"
              className={`top-tab-btn ${view === 'notes' ? 'is-active' : ''}`}
              onClick={() => setView('notes')}
              aria-label="月度 Notes 视图"
            >
              <BookOpen size={15} />
              <span>Notes</span>
            </button>
            <button
              type="button"
              className={`top-tab-btn ${view === 'routine' ? 'is-active' : ''}`}
              onClick={() => setView('routine')}
              aria-label="作息表视图"
            >
              <Clock size={15} />
              <span>作息</span>
            </button>
          </div>

          <button
            type="button"
            className="top-month-trigger"
            onClick={() => {
              setBrowseYear(year);
              setYearModalOpen(true);
            }}
            aria-label="打开年份手账总览"
          >
            <span>{shortYear}年{month}月</span>
            <ChevronDown size={15} />
          </button>

          <div className="top-bar-right">
            <button
              type="button"
              className="theme-quick-btn"
              onClick={() => setTheme((t) => (t === 'sky' ? 'bordeaux' : 'sky'))}
              aria-label={theme === 'sky' ? '切换为波尔多红主题' : '切换为天蓝色主题'}
              title={theme === 'sky' ? '当前：天蓝色（点击切波尔多红）' : '当前：波尔多红（点击切天蓝色）'}
            >
              <span className={`theme-swatch-dot is-${theme}`} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setPdfModalOpen(true)}
              aria-label="导出当月手账 PDF"
              title="导出当月手账 PDF"
            >
              <FileDown size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => setSettingsModalOpen(true)}
              aria-label="打开设置与备份"
              title="设置与备份"
            >
              <Menu size={19} />
            </button>
          </div>
        </div>
      </header>

      {/* Main desk & leather notebook stage */}
      <main className="desk-stage">
        <div className="demo-ribbon" role="note">
          交互 Demo · 模拟数据可自由编辑日记、勾选待办、填写作息表、左右滑动翻书
        </div>

        <div className="leather-cover">
          <div className="notebook-spine" aria-hidden="true" />
          <div className="paper-stage">
            {view === 'calendar' && (
              <CalendarPage
                year={year}
                month={month}
                todayKey={todayKey}
                diaries={store.diaries}
                todosByDate={todosByDate}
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
                diary={store.diaries[selectedDate]}
                todos={todosByDate[selectedDate] ?? []}
                images={imagesByDate[selectedDate] ?? []}
                onBack={() => setView('calendar')}
                onShiftDay={handleShiftDay}
                onSaveDiary={handleSaveDiary}
                onAddTodo={handleAddTodo}
                onToggleTodo={handleToggleTodo}
                onEditTodo={handleEditTodo}
                onDeleteTodo={handleDeleteTodo}
                onAddImage={handleAddImage}
                onDeleteImage={handleDeleteImage}
              />
            )}

            {view === 'notes' && (
              <MonthlyNotesPage
                year={year}
                month={month}
                diaries={store.diaries}
                todosByDate={todosByDate}
                imagesByDate={imagesByDate}
                onSelectDate={handleSelectDateFromNotes}
              />
            )}

            {view === 'routine' && (
              <RoutinePage
                routines={activeRoutines}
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
        diaries={store.diaries}
        todos={store.todos}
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
        diaries={store.diaries}
        todosByDate={todosByDate}
        imagesByDate={imagesByDate}
        onClose={() => setPdfModalOpen(false)}
      />

      <SettingsModal
        open={settingsModalOpen}
        theme={theme}
        onChangeTheme={setTheme}
        diaryCount={Object.keys(store.diaries).length}
        todoCount={store.todos.length}
        imageCount={store.images.length}
        onExportJson={handleExportJson}
        onResetDemo={() => setStore(createInitialMockData(todayKey))}
        onClose={() => setSettingsModalOpen(false)}
      />
    </div>
  );
}

export default App;
