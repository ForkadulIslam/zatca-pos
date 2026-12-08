import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { ProductUnit } from '../catalog/catalog.types.js';
import { InvoiceDetailEntity } from './invoice-detail.entity.js';
import { InvoiceEntity } from './invoice.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Returned line items for an invoice return (INV-RET). Mirrors `invoice_details`
 * but lives in its own table so a return never rewrites the original sale lines;
 * `return_quantity` records how many units were returned for that line.
 */
@Entity('invoice_return_details')
export class InvoiceReturnDetailEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  invoice_id: number;

  /** Deleting an invoice removes its lines; the relation is never loaded eagerly. */
  @ManyToOne(() => InvoiceEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'invoice_id' })
  invoice?: InvoiceEntity;

  @Index()
  @Column({ type: 'int' })
  original_detail_id: number;

  @ManyToOne(() => InvoiceDetailEntity, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'original_detail_id' })
  original_detail?: InvoiceDetailEntity;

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

  @Column({ type: 'enum', enum: ['piece', 'kg', 'pack', 'box', 'liter'] })
  unit: ProductUnit;

  /** Supports weighed goods (e.g. 1.250 kg). */
  @Column({ type: 'decimal', precision: 12, scale: 3, transformer: toNumber })
  quantity: number;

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

  /** Quantity returned for this line. */
  @Column({ type: 'decimal', precision: 12, scale: 3, transformer: toNumber })
  return_quantity: number;
}
