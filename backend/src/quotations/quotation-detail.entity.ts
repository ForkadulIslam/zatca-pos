import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { ProductUnit } from '../catalog/catalog.types.js';
import { QuotationEntity } from './quotation.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Quotation line items. Product fields are snapshotted at quotation time so a
 * later price, VAT or name change never rewrites the quotation.
 */
@Entity('quotation_details')
export class QuotationDetailEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  quotation_id: number;

  /** Deleting a quotation removes its lines; the relation is never loaded eagerly. */
  @ManyToOne(() => QuotationEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'quotation_id' })
  quotation?: QuotationEntity;

  /** 1-based position, keeps lines in the order they were entered. */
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

  /** Unit price at the time of the quotation, VAT inclusive. */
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
