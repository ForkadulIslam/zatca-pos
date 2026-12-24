import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Salesman } from '../salesman/salesman.entity.js';
import type { PaidStatus, PaymentMethod } from '../invoices/invoice.types.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Quotation header. Mirrors an ERP sales invoice header, without the ZATCA
 * columns and without stock or accounting effects: a quotation is only an
 * offer, so nothing moves until it becomes an invoice.
 *
 * Customer and staff data are snapshotted so old quotations stay readable even
 * when a customer or salesman is edited later.
 */
@Entity('quotations')
export class QuotationEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 32 })
  quotation_number: string;

  @Index()
  @Column({ type: 'enum', enum: ['Paid', 'Due'], nullable: true })
  paid_status: PaidStatus | null;

  @Index()
  @Column({ type: 'datetime', precision: 3 })
  created_at: Date;

  /** NULL = walk-in customer. */
  @Index()
  @Column({ type: 'varchar', length: 64, nullable: true })
  customer_id: string | null;

  /** Defaults to "Walk-in Customer" in the API when customer_id is NULL. Supports Unicode (incl. Arabic). */
  @Column({ type: 'varchar', length: 180, nullable: true, charset: 'utf8mb4', collation: 'utf8mb4_unicode_ci' })
  customer_name: string | null;

  @Index()
  @Column({ type: 'int' })
  cashier_id: number;

  @ManyToOne(() => Salesman, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'cashier_id' })
  salesman?: Salesman;

  @Column({ type: 'varchar', length: 120 })
  cashier_name_en: string;

  @Column({ type: 'varchar', length: 120 })
  cashier_name_ar: string;

  /** Branch the salesman belongs to, snapshotted at quotation time. */
  @Index()
  @Column({ type: 'int', nullable: true })
  branch_id: number | null;

  @Column({ type: 'varchar', length: 120 })
  branch_name_en: string;

  @Column({ type: 'varchar', length: 120 })
  branch_name_ar: string;

  @Column({ type: 'varchar', length: 15 })
  vat_number: string;

  /** Totals excluding VAT. */
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  subtotal: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  tax_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  discount_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  grand_total: number;

  @Column({ type: 'enum', enum: ['cash', 'card', 'split'] })
  payment_method: PaymentMethod;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber, nullable: true })
  cash_tendered: number | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber, nullable: true })
  cash_change: number | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber, nullable: true })
  cash_amount: number | null;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber, nullable: true })
  card_amount: number | null;

  @Column({ type: 'varchar', length: 64, nullable: true })
  card_ref: string | null;
}
