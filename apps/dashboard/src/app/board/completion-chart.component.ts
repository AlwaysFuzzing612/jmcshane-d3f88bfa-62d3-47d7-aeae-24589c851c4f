import { Component, computed, input } from '@angular/core';
import { TaskStatus } from '@taskhive/data';

interface CompletionData {
  counts: Record<TaskStatus, number>;
  total: number;
}

interface Bar {
  label: string;
  count: number;
  percent: number;
  barClass: string;
}

/**
 * A small hand-drawn bar chart of task counts by status. No charting
 * dependency — a few divs sized by percentage keep the bundle lean.
 */
@Component({
  selector: 'app-completion-chart',
  standalone: true,
  template: `
    <div class="surface rounded-xl p-4">
      <div class="flex items-baseline justify-between mb-3">
        <h2 class="text-sm font-semibold">Progress</h2>
        <span class="text-xs text-slate-500">{{ donePercent() }}% done</span>
      </div>
      <div class="space-y-2">
        @for (bar of bars(); track bar.label) {
          <div>
            <div class="flex justify-between text-xs mb-1">
              <span>{{ bar.label }}</span>
              <span class="text-slate-500">{{ bar.count }}</span>
            </div>
            <div
              class="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden"
            >
              <div
                class="h-full rounded-full transition-all"
                [class]="bar.barClass"
                [style.width.%]="bar.percent"
              ></div>
            </div>
          </div>
        }
      </div>
    </div>
  `,
})
export class CompletionChartComponent {
  readonly data = input.required<CompletionData>();

  protected readonly bars = computed<Bar[]>(() => {
    const { counts, total } = this.data();
    const pct = (n: number) => (total === 0 ? 0 : Math.round((n / total) * 100));
    return [
      {
        label: 'To do',
        count: counts[TaskStatus.Todo],
        percent: pct(counts[TaskStatus.Todo]),
        barClass: 'bg-slate-400',
      },
      {
        label: 'In progress',
        count: counts[TaskStatus.InProgress],
        percent: pct(counts[TaskStatus.InProgress]),
        barClass: 'bg-amber-400',
      },
      {
        label: 'Done',
        count: counts[TaskStatus.Done],
        percent: pct(counts[TaskStatus.Done]),
        barClass: 'bg-emerald-500',
      },
    ];
  });

  protected readonly donePercent = computed(() => {
    const { counts, total } = this.data();
    return total === 0 ? 0 : Math.round((counts[TaskStatus.Done] / total) * 100);
  });
}
