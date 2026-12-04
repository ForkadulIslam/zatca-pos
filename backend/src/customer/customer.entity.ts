import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * A B2B customer billed for tax invoices. The ZATCA address fields and the VAT
 * number are required; `vat_number` is unique across all customers.
 */
@Entity('customers')
export class Customer {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 180 })
  name: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 15 })
  vat_number: string;

  @Column({ type: 'varchar', length: 180 })
  street: string;

  @Column({ type: 'varchar', length: 20 })
  building: string;

  @Column({ type: 'varchar', length: 120 })
  city: string;

  @Column({ type: 'varchar', length: 20 })
  postal: string;

  @Column({ type: 'varchar', length: 120 })
  city_subdivision: string;

  @Column({ type: 'varchar', length: 20 })
  plot: string;

  @Column({ type: 'varchar', length: 20 })
  crn: string;

  @Column({ type: 'varchar', length: 32, nullable: true })
  phone: string | null;

  @Column({ type: 'varchar', length: 180, nullable: true })
  email: string | null;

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
