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
import { Company } from '../company/company.entity.js';

/**
 * A physical outlet of a company. `code` is unique per company and is the
 * short reference used on branch documents.
 */
@Entity('branch_info')
@Index(['company_id', 'code'], { unique: true })
export class Branch {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  company_id: number;

  @ManyToOne(() => Company, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'company_id' })
  company: Company;

  @Column({ type: 'varchar', length: 32 })
  code: string;

  @Column({ type: 'varchar', length: 180 })
  name: string;

  @Column({ type: 'varchar', length: 255 })
  location: string;

  /** ZATCA engine unit id of this branch device. Null until the branch links it. */
  @Index()
  @Column({ type: 'int', nullable: true })
  zatca_unit_id: number | null;

  /** Product key that matched the device, kept so the branch page can show it. */
  @Column({ type: 'varchar', length: 64, nullable: true })
  zatca_product_key: string | null;

  @Column({ type: 'datetime', precision: 3, nullable: true })
  zatca_matched_at: Date | null;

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
