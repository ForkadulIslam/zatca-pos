import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import type { Product as ProductRecord, ProductUnit } from './catalog.types.js';
import { Category } from './category.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/** A sellable product. Column names match the API's snake_case payloads. */
@Entity('products')
export class Product implements ProductRecord {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 180 })
  name_en: string;

  @Column({ type: 'varchar', length: 180 })
  name_ar: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  barcode: string;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64 })
  sku: string;

  @Column({ type: 'varchar', length: 64 })
  category_id: string;

  @ManyToOne(() => Category, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  /** Selling price, VAT inclusive (SAR). */
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: toNumber })
  price: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: toNumber })
  cost_price: number;

  @Column({ type: 'decimal', precision: 5, scale: 4, transformer: toNumber })
  vat_rate: number;

  @Column({ type: 'enum', enum: ['piece', 'kg', 'pack', 'box', 'liter'] })
  unit: ProductUnit;

  @Column({ type: 'int' })
  stock_quantity: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  color: string | null;
}
