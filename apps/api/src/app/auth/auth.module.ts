import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AUTH_USER_LOADER } from '@taskhive/auth/nest';
import { User } from '../entities';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UserLoaderService } from './user-loader.service';

/**
 * Global because the JWT guard runs on every route and needs the user
 * loader wherever it executes.
 */
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([User]),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { expiresIn: config.get('JWT_EXPIRES_IN') ?? '15m' },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    UserLoaderService,
    { provide: AUTH_USER_LOADER, useExisting: UserLoaderService },
  ],
  exports: [AUTH_USER_LOADER],
})
export class AuthModule {}
