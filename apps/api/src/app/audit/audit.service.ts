import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogPage, AuditOutcome } from '@taskhive/data';
import { AuthAuditSink, DeniedAccessEvent } from '@taskhive/auth/nest';
import { AuditLog } from '../entities';

export interface AuditRecord {
  actorId: string | null;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome: AuditOutcome;
  detail?: string | null;
}

/**
 * Persists every security-relevant event and mirrors it to the application
 * log, so the trail survives restarts but is still visible while developing.
 */
@Injectable()
export class AuditService implements AuthAuditSink {
  private readonly logger = new Logger('Audit');

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepository: Repository<AuditLog>
  ) {}

  async record(entry: AuditRecord): Promise<void> {
    await this.auditRepository.save(
      this.auditRepository.create({
        actorId: entry.actorId,
        actorEmail: entry.actorEmail,
        action: entry.action,
        resourceType: entry.resourceType,
        resourceId: entry.resourceId ?? null,
        outcome: entry.outcome,
        detail: entry.detail ?? null,
      })
    );

    const resource = entry.resourceId
      ? `${entry.resourceType}/${entry.resourceId}`
      : entry.resourceType;
    const line = `${entry.outcome.toUpperCase()} ${entry.actorEmail} → ${entry.action} on ${resource}${entry.detail ? ` (${entry.detail})` : ''}`;
    if (entry.outcome === AuditOutcome.Denied) {
      this.logger.warn(line);
    } else {
      this.logger.log(line);
    }
  }

  /** Sink for authorization denials raised inside the guards. */
  denied(event: DeniedAccessEvent): Promise<void> {
    return this.record({
      actorId: event.actor.id,
      actorEmail: event.actor.email,
      action: event.action,
      resourceType: event.resourceType,
      resourceId: event.resourceId ?? null,
      outcome: AuditOutcome.Denied,
      detail: event.detail,
    });
  }

  async page(page = 1, pageSize = 50): Promise<AuditLogPage> {
    const [rows, total] = await this.auditRepository.findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    return {
      entries: rows.map((row) => ({
        id: row.id,
        actorId: row.actorId,
        actorEmail: row.actorEmail,
        action: row.action,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        outcome: row.outcome,
        detail: row.detail,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      page,
      pageSize,
    };
  }
}
