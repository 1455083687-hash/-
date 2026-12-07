import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { db } from './db/database';
import { addTodo, updateTodo } from './db/repository';
import { getTodayDateKey, parseDateKey, shiftDateKey } from './utils/date';

describe('V1 Calendar Todo Notebook App (IndexedDB-backed)', () => {
  beforeEach(async () => {
    window.localStorage.clear();
    await db.transaction(
      'rw',
      [db.diaries, db.todos, db.images, db.routines, db.routineCheckins],
      async () => {
        await Promise.all([
          db.diaries.clear(),
          db.todos.clear(),
          db.images.clear(),
          db.routines.clear(),
          db.routineCheckins.clear(),
        ]);
      }
    );
  });

  it('opens on the current month calendar and highlights today', () => {
    render(<App />);
    const today = parseDateKey(getTodayDateKey());
    const shortYear = String(today.year).slice(-2);

    expect(screen.getByRole('button', { name: '打开年份手账总览' })).toHaveTextContent(
      `${shortYear}年${today.month}月`
    );
    expect(screen.getByRole('grid', { name: `${today.year}年${today.month}月日历` })).toBeInTheDocument();
  });

  it('supports flipping months and navigating via Year Overview modal', async () => {
    const user = userEvent.setup();
    render(<App />);

    const today = parseDateKey(getTodayDateKey());
    const expectedNextMonth = today.month === 12 ? 1 : today.month + 1;
    const expectedNextYear = today.month === 12 ? today.year + 1 : today.year;

    await user.click(screen.getByRole('button', { name: '翻到下个月' }));
    expect(
      screen.getByRole('grid', { name: `${expectedNextYear}年${expectedNextMonth}月日历` })
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '打开年份手账总览' }));
    expect(screen.getByText('年份手账总览')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /5月/ }));
    expect(screen.getByRole('grid', { name: `${expectedNextYear}年5月日历` })).toBeInTheDocument();
  });

  it('persists diary and todos to IndexedDB and updates all-done badge on completion', async () => {
    const user = userEvent.setup();
    render(<App />);
    const today = parseDateKey(getTodayDateKey());

    await user.click(
      screen.getByRole('button', {
        name: `${today.year}年${today.month}月${today.day}日（今天）`,
      })
    );

    expect(screen.getByText('今日日记')).toBeInTheDocument();
    expect(screen.getByText('今日待办')).toBeInTheDocument();

    // Add a todo and complete it
    await user.type(screen.getByLabelText('新增待办内容'), '完成 V1 测试');
    await user.click(screen.getByRole('button', { name: '添加待办' }));
    expect(await screen.findByText('完成 V1 测试')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '完成待办：完成 V1 测试' }));
    expect(await screen.findByText('全部完成')).toBeInTheDocument();

    // Edit diary and immediately click back -> awaits flush before leaving
    const textarea = screen.getByLabelText('日记内容');
    await user.type(textarea, '写入 IndexedDB 的真实日记');
    await user.click(screen.getByRole('button', { name: '返回月历' }));

    // Re-enter today and confirm persisted diary & todo
    await user.click(
      await screen.findByRole('button', {
        name: `${today.year}年${today.month}月${today.day}日（今天）`,
      })
    );
    await waitFor(() => {
      expect(screen.getByLabelText('日记内容')).toHaveValue('写入 IndexedDB 的真实日记');
    });
    expect(screen.getByText('完成 V1 测试')).toBeInTheDocument();
  });

  it('manages Routine slots with IndexedDB, rejects zero-duration, and toggles checkins', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '作息表视图' }));
    expect(screen.getByRole('heading', { name: 'MY ROUTINE' })).toBeInTheDocument();

    // Empty routine never shows all-done badge
    expect(screen.queryByText('作息全达标')).not.toBeInTheDocument();

    // Add a routine slot
    await user.type(screen.getByLabelText('作息事项内容'), '晚间散步');
    await user.click(screen.getByRole('button', { name: '添加作息' }));
    expect(await screen.findByText('晚间散步')).toBeInTheDocument();

    // Check it off -> single item checked lights up all-done badge
    await user.click(screen.getByRole('button', { name: '作息打卡：晚间散步' }));
    expect(await screen.findByText('作息全达标')).toBeInTheDocument();

    // Delete it -> badge disappears
    await user.click(screen.getByRole('button', { name: '删除作息：晚间散步' }));
    await waitFor(() => {
      expect(screen.queryByText('晚间散步')).not.toBeInTheDocument();
    });
    expect(screen.queryByText('作息全达标')).not.toBeInTheDocument();
  });

  it('persists theme preference across Sky Blue and Bordeaux Red in localStorage', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('sky');
    await user.click(screen.getByRole('button', { name: '切换为波尔多红主题' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('bordeaux');
    expect(window.localStorage.getItem('q-notebook-theme')).toBe('bordeaux');

    await user.click(screen.getByRole('button', { name: '打开设置与备份' }));
    await user.click(screen.getByRole('radio', { name: /天蓝色/ }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('sky');
    expect(window.localStorage.getItem('q-notebook-theme')).toBe('sky');
  });

  it('switches to Monthly Notes view, navigates back via 去记录 CTA, and opens PDF export modal', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Top bar action buttons carry clear visible labels
    expect(screen.getByRole('button', { name: '切换为波尔多红主题' })).toHaveTextContent('主题');
    expect(screen.getByRole('button', { name: '导出当月手账 PDF' })).toHaveTextContent('PDF');
    expect(screen.getByRole('button', { name: '打开设置与备份' })).toHaveTextContent('设置');

    await user.click(screen.getByRole('button', { name: '月度 Notes 视图' }));
    expect(screen.getByRole('heading', { name: 'Notes' })).toBeInTheDocument();

    // Empty Notes state provides a direct "去记录" button back to the calendar
    await user.click(screen.getByRole('button', { name: '去记录' }));
    const today = parseDateKey(getTodayDateKey());
    expect(screen.getByRole('grid', { name: `${today.year}年${today.month}月日历` })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '导出当月手账 PDF' }));
    expect(screen.getByText(/手账 PDF 导出/)).toBeInTheDocument();
  });

  it('uses date-accurate copy for non-today dates and simplified day numbers in calendar', async () => {
    const user = userEvent.setup();
    render(<App />);
    const today = parseDateKey(getTodayDateKey());

    // Current-month day cell shows day number only (not MM/DD)
    const todayCell = screen.getByRole('button', {
      name: `${today.year}年${today.month}月${today.day}日（今天）`,
    });
    expect(todayCell).toHaveTextContent(String(today.day));
    expect(todayCell.textContent).not.toContain('/');

    // Enter today then shift to previous day (past date)
    await user.click(todayCell);
    expect(screen.getByText('今日日记')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '前一天' }));
    expect(screen.getByText('当日日记')).toBeInTheDocument();
    expect(screen.getByText('当日待办')).toBeInTheDocument();
    expect(screen.queryByText('今日日记')).not.toBeInTheDocument();
    expect(screen.getByLabelText('日记内容').getAttribute('placeholder')).not.toContain('今天');
    expect(screen.getByLabelText('新增待办内容').getAttribute('placeholder')).not.toContain('今天');
  });

  it('auto-rolls over yesterday incomplete todos on startup and supports manual postpone & settings toggle', async () => {
    const user = userEvent.setup();
    const todayKey = getTodayDateKey();
    const yesterdayKey = shiftDateKey(todayKey, -1);

    // Seed yesterday with 1 completed and 1 incomplete todo
    const done = await addTodo(yesterdayKey, '昨日已完成');
    await updateTodo(done.id, { completed: true });
    await addTodo(yesterdayKey, '浇花');

    render(<App />);

    // Startup auto-rollover toast appears and opens today's detail page
    expect(await screen.findByText(/已自动将 1 条往期未完成待办顺延到今天/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '查看今天' }));

    expect(await screen.findByText('浇花')).toBeInTheDocument();
    expect(screen.queryByText('昨日已完成')).not.toBeInTheDocument();

    // Add another todo and postpone individually + batch to tomorrow
    await user.type(screen.getByLabelText('新增待办内容'), '泡脚');
    await user.click(screen.getByRole('button', { name: '添加待办' }));
    expect(await screen.findByText('泡脚')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '顺延到明天：浇花' }));
    await waitFor(() => {
      expect(screen.queryByText('浇花')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: '顺延到明天' }));
    await waitFor(() => {
      expect(screen.queryByText('泡脚')).not.toBeInTheDocument();
    });

    // Jump to tomorrow via feedback button and verify both todos moved there
    await user.click(screen.getByRole('button', { name: '去查看' }));
    expect(await screen.findByText('浇花')).toBeInTheDocument();
    expect(screen.getByText('泡脚')).toBeInTheDocument();

    // Toggle auto-rollover off in Settings and verify localStorage persistence
    await user.click(screen.getByRole('button', { name: '打开设置与备份' }));
    const rolloverCheckbox = screen.getByLabelText(/未完成待办自动顺延到今天/);
    expect(rolloverCheckbox).toBeChecked();
    await user.click(rolloverCheckbox);
    expect(rolloverCheckbox).not.toBeChecked();
    expect(window.localStorage.getItem('q-notebook-auto-rollover')).toBe('false');
  });
});
