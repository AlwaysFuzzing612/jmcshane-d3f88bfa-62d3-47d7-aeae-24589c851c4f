import {
  Component,
  HostListener,
  inject,
  OnInit,
  output,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { AuditEntryDto, AuditLogPage, AuditOutcome } from '@taskhive/data';
import { API_BASE } from '../core/api';

/** Slide-over panel showing the audit trail. Owner/Admin only. */
@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './audit-log.component.html',
})
export class AuditLogComponent implements OnInit {
  private readonly http = inject(HttpClient);

  readonly closed = output<void>();

  protected readonly entries = signal<AuditEntryDto[]>([]);
  protected readonly loading = signal(true);
  protected readonly deniedOutcome = AuditOutcome.Denied;

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    this.closed.emit();
  }

  async ngOnInit(): Promise<void> {
    try {
      const page = await firstValueFrom(
        this.http.get<AuditLogPage>(`${API_BASE}/audit-log?pageSize=100`)
      );
      this.entries.set(page.entries);
    } finally {
      this.loading.set(false);
    }
  }
}
