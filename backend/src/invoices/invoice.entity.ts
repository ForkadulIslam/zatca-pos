import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { Salesman } from '../salesman/salesman.entity.js';
import type { InvoiceType, PaidStatus, PaymentMethod } from './invoice.types.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Sales header. One row per completed sale, independent of where it was made:
 * the POS screen writes `POS`, the ERP module will write `ERP`.
 *
 * Customer and staff data are snapshotted so old invoices stay readable even
 * when a customer or salesman is edited later. The `cashier_*` columns keep
 * their historical names but hold the salesman who completed the sale.
 * `customer_id` stays NULL for the anonymous walk-in customer, whose name is
 * then stored in `customer_name`.
 */
@Entity('invoices')
export class InvoiceEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 32 })
  invoice_number: string;

  /**
   * Client request id for a sale. A retry of the same request returns the
   * invoice that was already saved, so the sale is never created twice.
   * NULL for invoices written without a key (edits, returns, legacy rows).
   */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64, nullable: true })
  idempotency_key: string | null;

  @Index()
  @Column({ type: 'enum', enum: ['POS', 'ERP', 'INV-RET'], default: 'POS' })
  invoice_type: InvoiceType;

  @Index()
  @Column({ type: 'int', nullable: true })
  original_invoice_id: number | null;

  @ManyToOne(() => InvoiceEntity, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'original_invoice_id' })
  original_invoice?: InvoiceEntity | null;

  @Index()
  @Column({ type: 'varchar', length: 32, nullable: true })
  invoice_reference: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  return_reason: string | null;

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

  /** Branch the selling salesman belongs to, snapshotted at sale time. */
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

  /** Base64 ZATCA Phase 1 TLV payload for the receipt QR code. */
  @Column({ type: 'text' })
  qr_code_data: string;

  /** NULL until this invoice is sent to the ZATCA engine. */
  @Index()
  @Column({ type: 'enum', enum: ['VERIFIED', 'FAILED'], nullable: true })
  zatca_status: 'VERIFIED' | 'FAILED' | null;

  /** Branch `unit_id` that signed this invoice. */
  @Column({ type: 'int', nullable: true })
  zatca_unit_id: number | null;

  @Column({ type: 'datetime', precision: 3, nullable: true })
  zatca_verified_at: Date | null;

  /** Invoice hash returned by the ZATCA engine. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  zatca_invoice_hash: string | null;

  /** Base64 QR code returned by the ZATCA engine. */
  @Column({ type: 'text', nullable: true })
  zatca_qr_code: string | null;

  /** Engine message or compliance warning, shown as the reason on failure. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  zatca_message: string | null;
}
