import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { getTodayDateKey, parseDateKey } from './utils/date';

describe('Q-style Calendar Todo Notebook Demo', () => {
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

    // Open Year Overview and jump to May of current browse year
    await user.click(screen.getByRole('button', { name: '打开年份手账总览' }));
    expect(screen.getByText('年份手账总览')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /5月/ }));
    expect(screen.getByRole('grid', { name: `${expectedNextYear}年5月日历` })).toBeInTheDocument();
  });

  it('opens single-day page, edits diary/todos, and updates all-done stamp on completion', async () => {
    const user = userEvent.setup();
    render(<App />);
    const today = parseDateKey(getTodayDateKey());

    // Open today's cell
    await user.click(
      screen.getByRole('button', {
        name: `${today.year}年${today.month}月${today.day}日（今天）`,
      })
    );

    expect(screen.getByText('今日日记')).toBeInTheDocument();
    expect(screen.getByText('今日待办清单')).toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '选择今日贴纸' })).not.toBeInTheDocument();

    // Add a new todo and check off all incomplete todos
    const input = screen.getByLabelText('新增待办内容');
    await user.type(input, '测试新增待办');
    await user.click(screen.getByRole('button', { name: '添加待办' }));
    expect(screen.getByText('测试新增待办')).toBeInTheDocument();

    // Complete remaining incomplete todos
    const checkButtons = screen.getAllByRole('button', { name: /^完成待办：/ });
    for (const btn of checkButtons) {
      await user.click(btn);
    }

    expect(screen.getByText('全部完成')).toBeInTheDocument();

    // Edit diary and return immediately -> content should be flushed and preserved
    const textarea = screen.getByLabelText('日记内容');
    await user.clear(textarea);
    await user.type(textarea, '立刻返回也能保存的日记内容');
    await user.click(screen.getByRole('button', { name: '返回月历' }));

    // Re-enter today and confirm persisted diary
    await user.click(
      screen.getByRole('button', {
        name: `${today.year}年${today.month}月${today.day}日（今天）`,
      })
    );
    expect(screen.getByLabelText('日记内容')).toHaveValue('立刻返回也能保存的日记内容');
  });

  it('switches to Monthly Notes view and toggles todo review', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '月度 Notes 视图' }));
    expect(screen.getByRole('heading', { name: 'Notes' })).toBeInTheDocument();

    const toggle = screen.getByLabelText('显示待办回顾');
    expect(toggle).not.toBeChecked();
    await user.click(toggle);
    expect(toggle).toBeChecked();
  });

  it('opens PDF export preview and settings modal', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '导出当月手账 PDF' }));
    expect(screen.getByText(/手账 PDF 预览/)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: '关闭弹窗' })[0]);

    await user.click(screen.getByRole('button', { name: '打开设置与备份' }));
    expect(screen.getByText('手账设置与备份')).toBeInTheDocument();
  });

  it('switches to Routine page, toggles weekday/weekend, and adds/checks/deletes slots', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(screen.getByRole('button', { name: '作息表视图' }));
    expect(screen.getByRole('heading', { name: 'MY ROUTINE' })).toBeInTheDocument();

    // Switch to weekend template
    await user.click(screen.getByRole('tab', { name: '周末' }));
    expect(screen.getByText(/自然醒/)).toBeInTheDocument();

    // Add a new routine slot
    await user.type(screen.getByLabelText('作息事项内容'), '午后画小插画');
    await user.click(screen.getByRole('button', { name: '添加作息' }));
    expect(screen.getByText('午后画小插画')).toBeInTheDocument();

    // Check it off
    await user.click(screen.getByRole('button', { name: '作息打卡：午后画小插画' }));
    expect(screen.getByRole('button', { name: '取消作息打卡：午后画小插画' })).toBeInTheDocument();

    // Delete it
    await user.click(screen.getByRole('button', { name: '删除作息：午后画小插画' }));
    expect(screen.queryByText('午后画小插画')).not.toBeInTheDocument();
  });

  it('switches between Sky Blue and Bordeaux Red themes from top bar and settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe('sky');

    // Toggle via quick button in top bar
    await user.click(screen.getByRole('button', { name: '切换为波尔多红主题' }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('bordeaux');

    // Switch back to Sky Blue via Settings modal
    await user.click(screen.getByRole('button', { name: '打开设置与备份' }));
    await user.click(screen.getByRole('radio', { name: /天蓝色/ }));
    expect(document.documentElement.getAttribute('data-theme')).toBe('sky');
  });
});
