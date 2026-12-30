import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

export type SupplierBalanceTransactionType =
  | 'Opening Balance'
  | 'Cash Purchase'
  | 'Credit Purchase'
  | 'Cash Purchase Return'
  | 'Credit Purchase Return'
  | 'Payment Voucher';

@Entity('supplier_balance')
export class SupplierBalance {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int', nullable: true })
  branch_id: number | null;

  @Index()
  @Column({ type: 'int', nullable: true })
  salesman_id: number | null;

  @Index()
  @Column({ type: 'int', nullable: true })
  supplier_id: number | null;

  @Column({
    type: 'enum',
    enum: [
      'Opening Balance',
      'Cash Purchase',
      'Credit Purchase',
      'Cash Purchase Return',
      'Credit Purchase Return',
      'Payment Voucher',
    ],
  })
  transaction_type: SupplierBalanceTransactionType;

  @Column({ type: 'varchar', length: 128 })
  transaction_number: string;

  @Index()
  @Column({ type: 'date' })
  transaction_date: string;

  @Column({ type: 'decimal', precision: 15, scale: 2, transformer: toNumber, default: 0 })
  debit: number;

  @Column({ type: 'decimal', precision: 15, scale: 2, transformer: toNumber, default: 0 })
  credit: number;

  @Column({ type: 'varchar', length: 500, nullable: true })
  remarks: string | null;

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
