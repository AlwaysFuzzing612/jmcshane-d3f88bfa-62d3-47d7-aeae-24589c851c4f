import {
  Column,
  Entity,
  Index,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Organization } from './organization.entity';
import { Role } from './role.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column()
  email!: string;

  @Column()
  displayName!: string;

  /** Excluded from default selects; only the login path reads it. */
  @Column({ select: false })
  passwordHash!: string;

  @Column()
  roleId!: string;

  @ManyToOne(() => Role, { eager: true })
  role!: Role;

  @Column()
  organizationId!: string;

  @ManyToOne(() => Organization, { eager: true })
  organization!: Organization;
}
