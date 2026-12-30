import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Supplier } from '../supplier/supplier.entity.js';
import type { PurchasePaidStatus, PurchasePaymentMethod } from './purchase.types.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Purchase (goods received) header. Creating one adds stock in base units and
 * refreshes the product cost. Supplier fields are snapshotted so old purchase
 * orders stay readable after the supplier is edited.
 */
@Entity('purchases')
export class PurchaseEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 32 })
  purchase_number: string;

  @Index()
  @Column({ type: 'int' })
  supplier_id: number;

  /** Branch that owns this purchase (resolved from the salesman). */
  @Index()
  @Column({ type: 'int', nullable: true })
  branch_id: number | null;

  /** Salesman who created this purchase. NULL for a company admin entry. */
  @Index()
  @Column({ type: 'int', nullable: true })
  salesman_id: number | null;

  @ManyToOne(() => Supplier, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'supplier_id' })
  supplier?: Supplier;

  @Column({ type: 'varchar', length: 40 })
  supplier_code: string;

  @Column({ type: 'varchar', length: 180 })
  supplier_name: string;

  @Column({ type: 'varchar', length: 15 })
  supplier_vat_number: string;

  /** The supplier's own invoice number, when they gave one. */
  @Index()
  @Column({ type: 'varchar', length: 64, nullable: true })
  supplier_invoice_no: string | null;

  @Column({ type: 'datetime', precision: 3 })
  created_at: Date;

  @Index()
  @Column({ type: 'enum', enum: ['Paid', 'Due'], default: 'Paid' })
  paid_status: PurchasePaidStatus;

  @Column({ type: 'enum', enum: ['cash', 'card', 'bank'], default: 'cash' })
  payment_method: PurchasePaymentMethod;

  @Column({ type: 'varchar', length: 500, nullable: true })
  notes: string | null;

  /** Totals excluding VAT. */
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  subtotal: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  tax_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  discount_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  grand_total: number;

  /** NULL until this purchase is sent to the ZATCA engine. */
  @Index()
  @Column({ type: 'enum', enum: ['VERIFIED', 'FAILED'], nullable: true })
  zatca_status: 'VERIFIED' | 'FAILED' | null;

  /** Branch `unit_id` that signed this purchase. */
  @Column({ type: 'int', nullable: true })
  zatca_unit_id: number | null;

  @Column({ type: 'datetime', precision: 3, nullable: true })
  zatca_verified_at: Date | null;

  /** Document hash returned by the ZATCA engine. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  zatca_invoice_hash: string | null;

  /** Base64 QR code returned by the ZATCA engine. */
  @Column({ type: 'text', nullable: true })
  zatca_qr_code: string | null;

  /** Engine message or compliance warning, shown as the reason on failure. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  zatca_message: string | null;
}
