import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AUTH_AUDIT_SINK } from '@taskhive/auth/nest';
import { AuditLog } from '../entities';
import { AuditController } from './audit.controller';
import { AuditService } from './audit.service';

/**
 * Global so the guards (registered app-wide) and every feature module can
 * report events without importing the module explicitly.
 */
@Global()
@Module({
  imports: [TypeOrmModule.forFeature([AuditLog])],
  controllers: [AuditController],
  providers: [
    AuditService,
    { provide: AUTH_AUDIT_SINK, useExisting: AuditService },
  ],
  exports: [AuditService, AUTH_AUDIT_SINK],
})
export class AuditModule {}
