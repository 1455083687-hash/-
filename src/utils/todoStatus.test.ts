import { describe, expect, it } from 'vitest';
import type { TodoItem } from '../types/models';
import { computeDayTodoState, sortTodos } from './todoStatus';

function makeTodo(overrides: Partial<TodoItem>): TodoItem {
  return {
    id: overrides.id ?? 't1',
    date: overrides.date ?? '2026-12-06',
    title: overrides.title ?? '写手账',
    completed: overrides.completed ?? false,
    createdAt: overrides.createdAt ?? 1000,
    updatedAt: overrides.updatedAt ?? 1000,
  };
}

describe('computeDayTodoState', () => {
  it('returns none when there are 0 todos (never shows all_done stamp)', () => {
    expect(computeDayTodoState([])).toEqual({ kind: 'none', total: 0, completed: 0 });
  });

  it('shows dots mode when total <= 3 and not all done', () => {
    const state = computeDayTodoState([
      makeTodo({ id: '1', completed: true }),
      makeTodo({ id: '2', completed: false }),
      makeTodo({ id: '3', completed: false }),
    ]);
    expect(state).toEqual({
      kind: 'partial',
      total: 3,
      completed: 1,
      pending: 2,
      displayMode: 'dots',
      ratioLabel: '1/3',
    });
  });

  it('shows ratio mode when total > 3 and not all done', () => {
    const state = computeDayTodoState([
      makeTodo({ id: '1', completed: true }),
      makeTodo({ id: '2', completed: true }),
      makeTodo({ id: '3', completed: false }),
      makeTodo({ id: '4', completed: false }),
    ]);
    expect(state).toEqual({
      kind: 'partial',
      total: 4,
      completed: 2,
      pending: 2,
      displayMode: 'ratio',
      ratioLabel: '2/4',
    });
  });

  it('returns all_done when total >= 1 and all completed, and updates on add/delete', () => {
    const doneList = [
      makeTodo({ id: '1', completed: true }),
      makeTodo({ id: '2', completed: true }),
    ];
    expect(computeDayTodoState(doneList)).toEqual({ kind: 'all_done', total: 2, completed: 2 });

    // Adding an incomplete todo revokes all_done
    const afterAdd = [...doneList, makeTodo({ id: '3', completed: false })];
    expect(computeDayTodoState(afterAdd).kind).toBe('partial');

    // Deleting the last incomplete todo restores all_done
    const afterDeletePending = afterAdd.filter((t) => t.id !== '3');
    expect(computeDayTodoState(afterDeletePending).kind).toBe('all_done');

    // Deleting all todos clears both stamp and dots
    expect(computeDayTodoState([]).kind).toBe('none');
  });

  it('sorts completed todos to the bottom while keeping creation order', () => {
    const sorted = sortTodos([
      makeTodo({ id: '1', completed: true, createdAt: 100 }),
      makeTodo({ id: '2', completed: false, createdAt: 200 }),
      makeTodo({ id: '3', completed: false, createdAt: 150 }),
      makeTodo({ id: '4', completed: true, createdAt: 50 }),
    ]);
    expect(sorted.map((t) => t.id)).toEqual(['3', '2', '4', '1']);
  });
});
