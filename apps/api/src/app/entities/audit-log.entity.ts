import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { AuditOutcome } from '@taskhive/data';

@Entity('audit_log')
export class AuditLog {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /** Null when the actor could not be identified (e.g. failed login). */
  @Column({ type: 'varchar', nullable: true })
  actorId!: string | null;

  @Column()
  actorEmail!: string;

  @Column()
  action!: string;

  @Column()
  resourceType!: string;

  @Column({ type: 'varchar', nullable: true })
  resourceId!: string | null;

  @Column({ type: 'varchar' })
  outcome!: AuditOutcome;

  @Column({ type: 'varchar', nullable: true })
  detail!: string | null;

  @Index()
  @CreateDateColumn()
  createdAt!: Date;
}
