import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

import { Branch } from '../branch/branch.entity.js';
import { Company } from '../company/company.entity.js';

/**
 * A salesman belongs to exactly one branch of one company.
 * `code` is unique per company and doubles as the login ID for the POS;
 * `password` holds its scrypt hash and is never selected by default.
 */
@Entity('salesman_info')
@Index(['company_id', 'code'], { unique: true })
export class Salesman {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  company_id: number;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company: Company;

  @Column({ type: 'int' })
  branch_id: number;

  @ManyToOne(() => Branch, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'branch_id' })
  branch: Branch;

  @Column({ type: 'varchar', length: 32 })
  code: string;

  @Column({ type: 'varchar', length: 180 })
  name: string;

  @Column({ type: 'varchar', length: 32 })
  phone: string;

  /** Scrypt hash produced by `hashPassword`. NULL until a login is set. */
  @Column({ type: 'varchar', length: 255, nullable: true, select: false })
  password: string | null;

  @CreateDateColumn({ type: 'datetime', precision: 3, default: () => 'CURRENT_TIMESTAMP(3)' })
  created_at: Date;

  @UpdateDateColumn({
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
    onUpdate: 'CURRENT_TIMESTAMP(3)',
  })
  updated_at: Date;
}
