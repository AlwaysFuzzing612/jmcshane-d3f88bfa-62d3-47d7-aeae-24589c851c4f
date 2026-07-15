import {
  Component,
  computed,
  HostListener,
  inject,
  input,
  OnInit,
  output,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import {
  CreateTaskPayload,
  TaskCategory,
  TaskDto,
  TaskStatus,
  UpdateTaskPayload,
} from '@taskhive/data';

export interface TaskDialogResult {
  create?: CreateTaskPayload;
  update?: { id: string; changes: UpdateTaskPayload };
}

/** Modal form for creating a new task or editing an existing one. */
@Component({
  selector: 'app-task-dialog',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './task-dialog.component.html',
})
export class TaskDialogComponent implements OnInit {
  private readonly fb = inject(FormBuilder);

  /** Passing a task switches the dialog into edit mode. */
  readonly task = input<TaskDto | null>(null);
  /** Server-side error from the last save attempt, shown inline. */
  readonly error = input<string | null>(null);
  readonly saved = output<TaskDialogResult>();
  readonly cancelled = output<void>();

  protected readonly statuses = Object.values(TaskStatus);
  protected readonly categories = Object.values(TaskCategory);
  protected readonly isEdit = computed(() => this.task() !== null);

  protected readonly form = this.fb.nonNullable.group({
    title: ['', [Validators.required, Validators.maxLength(200)]],
    description: ['', [Validators.maxLength(2000)]],
    status: [TaskStatus.Todo],
    category: [TaskCategory.Work],
  });

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.cancelled.emit();
  }

  ngOnInit(): void {
    const existing = this.task();
    if (existing) {
      this.form.patchValue({
        title: existing.title,
        description: existing.description,
        status: existing.status,
        category: existing.category,
      });
    }
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const current = this.task();
    if (current) {
      this.saved.emit({ update: { id: current.id, changes: value } });
    } else {
      this.saved.emit({ create: value });
    }
  }
}
