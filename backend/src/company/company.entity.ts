import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * The tenant company. Every branch and salesman belongs to one company.
 *
 * `custom_id` is the human-facing reference the company is known by
 * (e.g. AM-BRANCH-Jeddah); `vat_number` is its ZATCA registration.
 */
@Entity('company_info')
export class Company {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 180 })
  name: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 15 })
  vat_number: string;

  @Column({ type: 'varchar', length: 20 })
  crn: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  custom_id: string;

  @Column({ type: 'varchar', length: 180 })
  model: string;

  @Column({ type: 'varchar', length: 180 })
  industry: string;

  @Column({ type: 'varchar', length: 120 })
  city: string;

  @Column({ type: 'varchar', length: 120 })
  city_subdivision: string;

  @Column({ type: 'varchar', length: 180 })
  street: string;

  @Column({ type: 'varchar', length: 20 })
  building: string;

  @Column({ type: 'varchar', length: 20 })
  postal: string;

  @Column({ type: 'varchar', length: 20 })
  plot: string;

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
