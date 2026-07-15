import { Controller, Get, Query } from '@nestjs/common';
import { AuditLogPage } from '@taskhive/data';
import { RequirePermissions } from '@taskhive/auth/nest';
import { AuditQueryDto } from './audit-query.dto';
import { AuditService } from './audit.service';

@Controller('audit-log')
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  @RequirePermissions('audit:read')
  list(@Query() query: AuditQueryDto): Promise<AuditLogPage> {
    return this.auditService.page(query.page, query.pageSize);
  }
}
