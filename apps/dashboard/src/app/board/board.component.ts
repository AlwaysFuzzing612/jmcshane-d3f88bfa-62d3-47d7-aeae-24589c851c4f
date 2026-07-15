import { Component, HostListener, inject, OnInit, signal, viewChild, ElementRef } from '@angular/core';
import {
  CdkDragDrop,
  CdkDrag,
  CdkDropList,
  CdkDropListGroup,
} from '@angular/cdk/drag-drop';
import { TaskCategory, TaskDto, TaskStatus } from '@taskhive/data';
import { AuthStore } from '../core/auth.store';
import { ThemeStore } from '../core/theme.store';
import { HasPermissionDirective } from '../core/has-permission.directive';
import { TasksStore } from './tasks.store';
import { TaskCardComponent } from './task-card.component';
import { TaskDialogComponent, TaskDialogResult } from './task-dialog.component';
import { CompletionChartComponent } from './completion-chart.component';
import { AuditLogComponent } from './audit-log.component';

const COLUMN_LABELS: Record<TaskStatus, string> = {
  [TaskStatus.Todo]: 'To do',
  [TaskStatus.InProgress]: 'In progress',
  [TaskStatus.Done]: 'Done',
};

@Component({
  selector: 'app-board',
  standalone: true,
  imports: [
    CdkDropListGroup,
    CdkDropList,
    CdkDrag,
    HasPermissionDirective,
    TaskCardComponent,
    TaskDialogComponent,
    CompletionChartComponent,
    AuditLogComponent,
  ],
  templateUrl: './board.component.html',
})
export class BoardComponent implements OnInit {
  protected readonly tasksStore = inject(TasksStore);
  protected readonly authStore = inject(AuthStore);
  protected readonly theme = inject(ThemeStore);

  protected readonly columnLabels = COLUMN_LABELS;
  protected readonly categories = Object.values(TaskCategory);
  protected readonly statuses = Object.values(TaskStatus);

  protected readonly dialogOpen = signal(false);
  protected readonly editing = signal<TaskDto | null>(null);
  protected readonly auditOpen = signal(false);

  private readonly searchInput =
    viewChild<ElementRef<HTMLInputElement>>('searchInput');

  ngOnInit(): void {
    void this.tasksStore.load();
  }

  protected async onDrop(
    event: CdkDragDrop<TaskDto[]>,
    status: TaskStatus
  ): Promise<void> {
    const task = event.item.data as TaskDto;
    if (event.previousContainer !== event.container) {
      await this.tasksStore.moveTo(task.id, status);
    }
  }

  protected openCreate(): void {
    this.tasksStore.clearError();
    this.editing.set(null);
    this.dialogOpen.set(true);
  }

  protected openEdit(task: TaskDto): void {
    this.tasksStore.clearError();
    this.editing.set(task);
    this.dialogOpen.set(true);
  }

  protected async onDialogSaved(result: TaskDialogResult): Promise<void> {
    let saved = false;
    if (result.create) {
      saved = await this.tasksStore.create(result.create);
    } else if (result.update) {
      saved = await this.tasksStore.update(
        result.update.id,
        result.update.changes
      );
    }
    // Keep the dialog open on failure so the error is visible and the
    // user's input isn't lost.
    if (saved) {
      this.closeDialog();
    }
  }

  protected closeDialog(): void {
    this.dialogOpen.set(false);
    this.editing.set(null);
  }

  protected async confirmDelete(task: TaskDto): Promise<void> {
    if (confirm(`Delete “${task.title}”?`)) {
      await this.tasksStore.remove(task.id);
    }
  }

  protected onSearch(value: string): void {
    this.tasksStore.setFilter({ search: value });
  }

  protected onStatusFilter(value: string): void {
    this.tasksStore.setFilter({ status: value as TaskStatus | 'all' });
  }

  protected onCategoryFilter(value: string): void {
    this.tasksStore.setFilter({ category: value as TaskCategory | 'all' });
  }

  /** Keyboard shortcuts: n = new task, / = focus search, t = toggle theme. */
  @HostListener('window:keydown', ['$event'])
  protected onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    const typing = ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName);
    if (typing || this.dialogOpen() || this.auditOpen()) {
      return;
    }
    if (event.key === 'n' && this.authStore.can('task:create')) {
      event.preventDefault();
      this.openCreate();
    } else if (event.key === '/') {
      event.preventDefault();
      this.searchInput()?.nativeElement.focus();
    } else if (event.key === 't') {
      this.theme.toggle();
    }
  }
}
