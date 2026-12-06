import type { DayTodoState, TodoItem } from '../types/models';

export function computeDayTodoState(todos: readonly TodoItem[]): DayTodoState {
  const total = todos.length;
  if (total === 0) {
    return { kind: 'none', total: 0, completed: 0 };
  }

  const completed = todos.reduce((acc, item) => acc + (item.completed ? 1 : 0), 0);
  if (completed === total) {
    return { kind: 'all_done', total, completed };
  }

  return {
    kind: 'partial',
    total,
    completed,
    pending: total - completed,
    displayMode: total <= 3 ? 'dots' : 'ratio',
    ratioLabel: `${completed}/${total}`,
  };
}

export function sortTodos(todos: readonly TodoItem[]): TodoItem[] {
  return [...todos].sort((a, b) => {
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1; // Completed items sink to the bottom
    }
    return a.createdAt - b.createdAt;
  });
}
