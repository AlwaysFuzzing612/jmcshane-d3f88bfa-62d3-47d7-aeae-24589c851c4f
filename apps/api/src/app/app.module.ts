import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtAuthGuard, PermissionsGuard } from '@taskhive/auth/nest';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { buildDataSourceOptions } from './database/datasource-options';
import { TasksModule } from './tasks/tasks.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        buildDataSourceOptions({
          databaseUrl: config.get('DATABASE_URL'),
          databasePath: config.get('DB_PATH'),
        }),
    }),
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 100 }],
      // Test-only escape hatch so functional suites aren't rate limited. The
      // NODE_ENV guard means it can never take effect in production.
      skipIf: () =>
        process.env.NODE_ENV === 'test' &&
        process.env.THROTTLE_DISABLED === 'true',
    }),
    AuditModule,
    AuthModule,
    TasksModule,
  ],
  providers: [
    // Order matters: rate limiting, then authentication, then authorization.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
  ],
})
export class AppModule {}
