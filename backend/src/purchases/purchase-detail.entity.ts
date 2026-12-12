import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PurchaseEntity } from './purchase.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Received line items. Product fields are snapshotted at receipt time so a
 * later rename or price change never rewrites history.
 */
@Entity('purchase_details')
export class PurchaseDetailEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  purchase_id: number;

  @ManyToOne(() => PurchaseEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'purchase_id' })
  purchase?: PurchaseEntity;

  @Column({ type: 'int' })
  line_number: number;

  @Index()
  @Column({ type: 'int' })
  product_id: number;

  @Column({ type: 'varchar', length: 180 })
  product_name_en: string;

  @Column({ type: 'varchar', length: 180 })
  product_name_ar: string;

  @Column({ type: 'varchar', length: 64 })
  barcode: string;

  @Column({ type: 'varchar', length: 64 })
  sku: string;

  @Column({ type: 'int', nullable: true })
  unit_id: number | null;

  @Column({ type: 'varchar', length: 32, default: 'PCS' })
  unit: string;

  @Column({ type: 'decimal', precision: 12, scale: 4, default: 1, transformer: toNumber })
  conversion_factor: number;

  /** Quantity in the purchased unit (supports weighed goods). */
  @Column({ type: 'decimal', precision: 12, scale: 3, transformer: toNumber })
  quantity: number;

  /** `quantity * conversion_factor`: how much stock this line added. */
  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0, transformer: toNumber })
  base_quantity: number;

  /** Cost of one purchased unit, excluding VAT. */
  @Column({ type: 'decimal', precision: 12, scale: 4, transformer: toNumber })
  unit_cost: number;

  /** `unit_cost / conversion_factor`, excluding VAT. */
  @Column({ type: 'decimal', precision: 12, scale: 4, default: 0, transformer: toNumber })
  base_unit_cost: number;

  @Column({ type: 'decimal', precision: 5, scale: 4, transformer: toNumber })
  vat_rate: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  discount_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  net_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  tax_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  line_total: number;
}
