import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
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
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 180 })
  name: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 15 })
  vat_number: string;

  @Column({ type: 'varchar', length: 20 })
  crn: string;

  /** Company mobile number shown on printed receipts. */
  @Column({ type: 'varchar', length: 32, nullable: true })
  phone: string | null;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  custom_id: string;

  /** Company admin login. NULL for rows created before logins existed. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64, nullable: true })
  login_id: string | null;

  /** Scrypt hash produced by `hashPassword`; never selected by default. */
  @Column({ type: 'varchar', length: 255, nullable: true, select: false })
  password: string | null;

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
