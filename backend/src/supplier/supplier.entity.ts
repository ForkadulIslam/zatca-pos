import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * A B2B supplier we purchase from. Mirrors `Customer` (the ZATCA address
 * fields and the VAT number are required) and adds a `supplier_code` used to
 * identify the supplier in our own records.
 */
@Entity('suppliers')
export class Supplier {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 40 })
  supplier_code: string;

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
