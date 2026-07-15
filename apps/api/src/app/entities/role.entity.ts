import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import { RoleName } from '@taskhive/data';

@Entity('roles')
export class Role {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', unique: true })
  name!: RoleName;

  /** Privilege level; higher levels inherit lower-level permissions. */
  @Column({ type: 'int' })
  level!: number;
}
