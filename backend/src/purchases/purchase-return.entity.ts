import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Supplier } from '../supplier/supplier.entity.js';
import { PurchaseEntity } from './purchase.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Purchase return (goods sent back to the supplier) header. Creating one
 * removes stock in base units. Supplier fields are snapshotted so old returns
 * stay readable after the supplier is edited.
 */
@Entity('purchase_returns')
export class PurchaseReturnEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 32 })
  return_number: string;

  @Index()
  @Column({ type: 'int' })
  purchase_id: number;

  @ManyToOne(() => PurchaseEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'purchase_id' })
  purchase?: PurchaseEntity;

  @Column({ type: 'varchar', length: 32 })
  purchase_number: string;

  @Index()
  @Column({ type: 'int' })
  supplier_id: number;

  @ManyToOne(() => Supplier, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'supplier_id' })
  supplier?: Supplier;

  @Column({ type: 'varchar', length: 40 })
  supplier_code: string;

  @Column({ type: 'varchar', length: 180 })
  supplier_name: string;

  @Column({ type: 'varchar', length: 15 })
  supplier_vat_number: string;

  @Column({ type: 'datetime', precision: 3 })
  created_at: Date;

  @Column({ type: 'varchar', length: 255, nullable: true })
  return_reason: string | null;

  /** Totals excluding VAT. */
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  subtotal: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  tax_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  discount_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  grand_total: number;

  /** NULL until this return is sent to the ZATCA engine as a credit note. */
  @Index()
  @Column({ type: 'enum', enum: ['VERIFIED', 'FAILED'], nullable: true })
  zatca_status: 'VERIFIED' | 'FAILED' | null;

  /** Branch `unit_id` that signed this credit note. */
  @Column({ type: 'int', nullable: true })
  zatca_unit_id: number | null;

  @Column({ type: 'datetime', precision: 3, nullable: true })
  zatca_verified_at: Date | null;

  /** Credit note hash returned by the ZATCA engine. */
  @Column({ type: 'varchar', length: 128, nullable: true })
  zatca_invoice_hash: string | null;

  /** Base64 QR code returned by the ZATCA engine. */
  @Column({ type: 'text', nullable: true })
  zatca_qr_code: string | null;

  /** Engine message or compliance warning, shown as the reason on failure. */
  @Column({ type: 'varchar', length: 500, nullable: true })
  zatca_message: string | null;
}
