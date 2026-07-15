export enum TaskStatus {
  Todo = 'todo',
  InProgress = 'in_progress',
  Done = 'done',
}

export enum TaskCategory {
  Work = 'work',
  Personal = 'personal',
  Other = 'other',
}

export interface TaskDto {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  category: TaskCategory;
  /** Position within its status column, ascending. */
  sortOrder: number;
  organizationId: string;
  organizationName: string;
  createdById: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTaskPayload {
  title: string;
  description?: string;
  status?: TaskStatus;
  category?: TaskCategory;
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string;
  status?: TaskStatus;
  category?: TaskCategory;
  sortOrder?: number;
}

export interface TaskListFilters {
  status?: TaskStatus;
  category?: TaskCategory;
  search?: string;
}
