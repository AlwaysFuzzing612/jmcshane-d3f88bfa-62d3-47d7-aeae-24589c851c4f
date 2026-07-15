import { computed, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import {
  CreateTaskPayload,
  TaskCategory,
  TaskDto,
  TaskStatus,
  UpdateTaskPayload,
} from '@taskhive/data';
import { API_BASE } from '../core/api';

export interface TaskFilters {
  status: TaskStatus | 'all';
  category: TaskCategory | 'all';
  search: string;
}

interface TasksState {
  tasks: TaskDto[];
  filters: TaskFilters;
  loading: boolean;
  error: string | null;
}

const STATUS_ORDER: TaskStatus[] = [
  TaskStatus.Todo,
  TaskStatus.InProgress,
  TaskStatus.Done,
];

const initialState: TasksState = {
  tasks: [],
  filters: { status: 'all', category: 'all', search: '' },
  loading: false,
  error: null,
};

function matches(task: TaskDto, filters: TaskFilters): boolean {
  if (filters.status !== 'all' && task.status !== filters.status) {
    return false;
  }
  if (filters.category !== 'all' && task.category !== filters.category) {
    return false;
  }
  if (filters.search) {
    const needle = filters.search.toLowerCase();
    return (
      task.title.toLowerCase().includes(needle) ||
      task.description.toLowerCase().includes(needle)
    );
  }
  return true;
}

export const TasksStore = signalStore(
  { providedIn: 'root' },
  withState(initialState),
  withComputed((store) => {
    const visible = computed(() =>
      store.tasks().filter((task) => matches(task, store.filters()))
    );
    return {
      visibleTasks: visible,
      columns: computed(() =>
        STATUS_ORDER.map((status) => ({
          status,
          tasks: visible()
            .filter((task) => task.status === status)
            .sort((a, b) => a.sortOrder - b.sortOrder),
        }))
      ),
      completion: computed(() => {
        const all = store.tasks();
        const counts = {
          [TaskStatus.Todo]: 0,
          [TaskStatus.InProgress]: 0,
          [TaskStatus.Done]: 0,
        };
        for (const task of all) {
          counts[task.status]++;
        }
        return { counts, total: all.length };
      }),
    };
  }),
  withMethods((store, http = inject(HttpClient)) => {
    const replaceTask = (updated: TaskDto) =>
      patchState(store, {
        tasks: store.tasks().map((task) =>
          task.id === updated.id ? updated : task
        ),
      });

    return {
      setFilter(patch: Partial<TaskFilters>): void {
        patchState(store, { filters: { ...store.filters(), ...patch } });
      },

      async load(): Promise<void> {
        patchState(store, { loading: true, error: null });
        try {
          const tasks = await firstValueFrom(
            http.get<TaskDto[]>(`${API_BASE}/tasks`)
          );
          patchState(store, { tasks, loading: false });
        } catch {
          patchState(store, {
            loading: false,
            error: 'Could not load tasks',
          });
        }
      },

      clearError(): void {
        patchState(store, { error: null });
      },

      async create(payload: CreateTaskPayload): Promise<boolean> {
        patchState(store, { error: null });
        try {
          const task = await firstValueFrom(
            http.post<TaskDto>(`${API_BASE}/tasks`, payload)
          );
          patchState(store, { tasks: [...store.tasks(), task] });
          return true;
        } catch {
          patchState(store, { error: 'Could not save the task' });
          return false;
        }
      },

      async update(id: string, payload: UpdateTaskPayload): Promise<boolean> {
        patchState(store, { error: null });
        try {
          const task = await firstValueFrom(
            http.put<TaskDto>(`${API_BASE}/tasks/${id}`, payload)
          );
          replaceTask(task);
          return true;
        } catch {
          patchState(store, { error: 'Could not save the task' });
          return false;
        }
      },

      async remove(id: string): Promise<void> {
        const previous = store.tasks();
        patchState(store, {
          tasks: previous.filter((task) => task.id !== id),
        });
        try {
          await firstValueFrom(http.delete<void>(`${API_BASE}/tasks/${id}`));
        } catch {
          patchState(store, { tasks: previous, error: 'Delete failed' });
        }
      },

      /**
       * Moves a task to a new status optimistically and rolls back if the
       * server rejects the change (e.g. a viewer forcing a drag).
       */
      async moveTo(id: string, status: TaskStatus): Promise<void> {
        const previous = store.tasks();
        const target = previous.find((task) => task.id === id);
        if (!target || target.status === status) {
          return;
        }
        patchState(store, {
          tasks: previous.map((task) =>
            task.id === id ? { ...task, status } : task
          ),
        });
        try {
          const saved = await firstValueFrom(
            http.put<TaskDto>(`${API_BASE}/tasks/${id}`, { status })
          );
          replaceTask(saved);
        } catch {
          patchState(store, { tasks: previous, error: 'Could not move task' });
        }
      },
    };
  })
);
