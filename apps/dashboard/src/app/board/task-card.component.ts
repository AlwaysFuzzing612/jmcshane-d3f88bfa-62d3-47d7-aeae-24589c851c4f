import { Component, input, output } from '@angular/core';
import { TaskCategory, TaskDto } from '@taskhive/data';
import { HasPermissionDirective } from '../core/has-permission.directive';

const CATEGORY_STYLES: Record<TaskCategory, string> = {
  [TaskCategory.Work]:
    'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300',
  [TaskCategory.Personal]:
    'bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300',
  [TaskCategory.Other]:
    'bg-slate-200 text-slate-600 dark:bg-slate-700 dark:text-slate-300',
};

@Component({
  selector: 'app-task-card',
  standalone: true,
  imports: [HasPermissionDirective],
  template: `
    <article
      class="task-card surface rounded-lg p-3 cursor-grab active:cursor-grabbing"
    >
      <div class="flex items-start justify-between gap-2">
        <h3 class="font-medium text-sm leading-snug">{{ task().title }}</h3>
        <span
          class="shrink-0 text-[10px] uppercase tracking-wide rounded-full px-2 py-0.5"
          [class]="categoryClass()"
        >
          {{ task().category }}
        </span>
      </div>

      @if (task().description) {
        <p class="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-2">
          {{ task().description }}
        </p>
      }

      <div class="flex items-center justify-between mt-3">
        <span class="text-[11px] text-slate-400">{{ task().createdByName }}</span>
        <div class="flex gap-1">
          <button
            *appHasPermission="'task:update'"
            type="button"
            (click)="edit.emit(task())"
            class="text-xs rounded px-2 py-1 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Edit task"
          >
            Edit
          </button>
          <button
            *appHasPermission="'task:delete'"
            type="button"
            (click)="remove.emit(task())"
            class="text-xs rounded px-2 py-1 text-red-600 hover:bg-red-50 dark:hover:bg-red-500/10"
            aria-label="Delete task"
          >
            Delete
          </button>
        </div>
      </div>
    </article>
  `,
})
export class TaskCardComponent {
  readonly task = input.required<TaskDto>();
  readonly edit = output<TaskDto>();
  readonly remove = output<TaskDto>();

  protected categoryClass(): string {
    return CATEGORY_STYLES[this.task().category];
  }
}
