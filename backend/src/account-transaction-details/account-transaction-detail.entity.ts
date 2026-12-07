import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity('account_transaction_details')
export class AccountTransactionDetail {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'date' })
  date: string;

  @Column({ type: 'varchar', length: 40 })
  transaction_type: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  transaction_sub_type: string | null;

  @Column({ type: 'varchar', length: 6 })
  account_code: string;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  debit: string;

  @Column({ type: 'decimal', precision: 15, scale: 2, default: 0 })
  credit: string;

  @Column({ type: 'varchar', length: 100, nullable: true })
  transaction_ref_no: string | null;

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
