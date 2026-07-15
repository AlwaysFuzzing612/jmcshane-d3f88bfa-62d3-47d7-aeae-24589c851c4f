import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedUser } from '@taskhive/data';
import { permissionsForRole } from '@taskhive/auth';
import { AuthUserLoader } from '@taskhive/auth/nest';
import { User } from '../entities';

export function toAuthenticatedUser(user: User): AuthenticatedUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    role: user.role.name,
    roleLevel: user.role.level,
    organization: {
      id: user.organization.id,
      name: user.organization.name,
      parentId: user.organization.parentId,
    },
    permissions: permissionsForRole(user.role.name),
  };
}

@Injectable()
export class UserLoaderService implements AuthUserLoader {
  constructor(
    @InjectRepository(User)
    private readonly userRepository: Repository<User>
  ) {}

  async loadById(userId: string): Promise<AuthenticatedUser | null> {
    const user = await this.userRepository.findOne({ where: { id: userId } });
    return user ? toAuthenticatedUser(user) : null;
  }
}
