import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { compare, hashSync } from 'bcryptjs';
import { Repository } from 'typeorm';
import { AuditOutcome, LoginResponse } from '@taskhive/data';
import { User } from '../entities';
import { AuditService } from '../audit/audit.service';
import { toAuthenticatedUser } from './user-loader.service';

@Injectable()
export class AuthService {
  /**
   * Compared against when the email is unknown, so failed logins cost the
   * same whether or not the account exists.
   */
  private readonly placeholderHash = hashSync('placeholder-password', 10);

  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService
  ) {}

  async login(email: string, password: string): Promise<LoginResponse> {
    const user = await this.userRepository
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .leftJoinAndSelect('user.role', 'role')
      .leftJoinAndSelect('user.organization', 'organization')
      .where('user.email = :email', { email })
      .getOne();

    const passwordMatches = await compare(
      password,
      user?.passwordHash ?? this.placeholderHash
    );

    if (!user || !passwordMatches) {
      await this.auditService.record({
        actorId: user?.id ?? null,
        actorEmail: email,
        action: 'auth:login',
        resourceType: 'session',
        outcome: AuditOutcome.Denied,
        detail: 'bad credentials',
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    const accessToken = await this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      action: 'auth:login',
      resourceType: 'session',
      outcome: AuditOutcome.Allowed,
    });

    return { accessToken, user: toAuthenticatedUser(user) };
  }
}
