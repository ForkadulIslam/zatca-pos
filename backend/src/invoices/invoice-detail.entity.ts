import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { ProductUnit } from '../catalog/catalog.types.js';
import { InvoiceEntity } from './invoice.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Sold line items. Product fields are snapshotted at sale time so a later price,
 * VAT or name change never rewrites history; `product_id` is intentionally not
 * a foreign key for the same reason (products can be retired).
 */
@Entity('invoice_details')
export class InvoiceDetailEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  invoice_id: number;

  /** Deleting an invoice removes its lines; the relation is never loaded eagerly. */
  @ManyToOne(() => InvoiceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invoice_id' })
  invoice?: InvoiceEntity;

  /** 1-based position, keeps receipt lines in the order they were rung up. */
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

  @Column({ type: 'int' })
  category_id: number;

  @Column({ type: 'int', nullable: true })
  unit_id: number | null;

  @Column({ type: 'varchar', length: 32, default: 'PCS' })
  unit: ProductUnit;

  @Column({ type: 'decimal', precision: 12, scale: 4, default: 1, transformer: toNumber })
  conversion_factor: number;

  /** Supports weighed goods (e.g. 1.250 kg). */
  @Column({ type: 'decimal', precision: 12, scale: 3, transformer: toNumber })
  quantity: number;

  /** `quantity * conversion_factor` in the product's base unit. */
  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0, transformer: toNumber })
  base_quantity: number;

  /** Unit price at the time of sale, VAT inclusive. */
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  unit_price: number;

  @Column({ type: 'decimal', precision: 5, scale: 4, transformer: toNumber })
  vat_rate: number;

  /** Item discount plus this line's share of the order discount. */
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  discount_amount: number;

  /** Line value after discounts, VAT inclusive. */
  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  line_total: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  net_amount: number;

  @Column({ type: 'decimal', precision: 12, scale: 2, transformer: toNumber })
  tax_amount: number;
}
