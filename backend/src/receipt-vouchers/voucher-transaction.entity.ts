import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

export type VoucherType = 'Received' | 'Payment';

/**
 * One row per voucher. The table holds both receipt vouchers (`Received`) and
 * payment vouchers (`Payment`); each module writes its own `voucher_type`.
 */
@Entity('voucher_transactions')
export class VoucherTransaction {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 32 })
  voucher_no: string;

  @Index()
  @Column({ type: 'enum', enum: ['Received', 'Payment'], default: 'Received' })
  voucher_type: VoucherType;

  @Index()
  @Column({ type: 'date' })
  voucher_date: string;

  @Index()
  @Column({ type: 'int', nullable: true })
  branch_id: number | null;

  @Index()
  @Column({ type: 'int', nullable: true })
  salesman_id: number | null;

  @Index()
  @Column({ type: 'int', nullable: true })
  customer_id: number | null;

  @Index()
  @Column({ type: 'int', nullable: true })
  supplier_id: number | null;

  @Column({ type: 'decimal', precision: 15, scale: 2, transformer: toNumber, default: 0 })
  debit: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, transformer: toNumber, default: 0 })
  credit: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, transformer: toNumber, default: 0 })
  balance_due: number;

  @Column({ type: 'varchar', length: 16 })
  debit_account_code: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  debit_account_name: string | null;

  @Column({ type: 'varchar', length: 16 })
  credit_account_code: string;

  @Column({ type: 'varchar', length: 180, nullable: true })
  credit_account_name: string | null;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description: string | null;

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
