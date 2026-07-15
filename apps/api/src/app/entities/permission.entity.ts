import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Persisted mirror of the permission catalog in libs/auth. Kept in the
 * database for inspectability and future per-role grants; runtime checks
 * use the catalog directly.
 */
@Entity('permissions')
export class Permission {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ unique: true })
  name!: string;

  @Column()
  description!: string;

  @Column({ type: 'int' })
  minLevel!: number;
}
