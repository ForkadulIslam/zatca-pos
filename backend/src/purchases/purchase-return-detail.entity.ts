import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { PurchaseReturnEntity } from './purchase-return.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/** One returned purchase line. Product fields are snapshotted at return time. */
@Entity('purchase_return_details')
export class PurchaseReturnDetailEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  return_id: number;

  @ManyToOne(() => PurchaseReturnEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'return_id' })
  purchaseReturn?: PurchaseReturnEntity;

  /** The purchase line this return points to. */
  @Index()
  @Column({ type: 'int' })
  original_detail_id: number;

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

  /** Purchased quantity on the original line. */
  @Column({ type: 'decimal', precision: 12, scale: 3, transformer: toNumber })
  quantity: number;

  /** Base quantity on the original line. */
  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0, transformer: toNumber })
  base_quantity: number;

  /** Cost of one unit on the original line, excluding VAT. */
  @Column({ type: 'decimal', precision: 12, scale: 4, transformer: toNumber })
  unit_cost: number;

  @Column({ type: 'decimal', precision: 5, scale: 4, transformer: toNumber })
  vat_rate: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  discount_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  net_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  tax_amount: number;

  /** Net + VAT refunded for this return line. */
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  line_total: number;

  /** Returned quantity in the purchase unit. */
  @Column({ type: 'decimal', precision: 12, scale: 3, transformer: toNumber })
  return_quantity: number;

  /** `return_quantity * conversion_factor`: stock removed. */
  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0, transformer: toNumber })
  base_return_quantity: number;
}
