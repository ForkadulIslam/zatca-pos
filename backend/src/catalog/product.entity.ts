import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { Product as ProductRecord, ProductUnit } from './catalog.types.js';
import { Category } from './category.entity.js';
import { ProductUnitEntity } from './product-unit.entity.js';
import { Unit } from './unit.entity.js';

/** MySQL returns DECIMAL columns as strings; the API speaks numbers. */
const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/** A sellable product. Stock is always stored in `base_unit_id`. */
@Entity('products')
export class Product implements ProductRecord {
  @PrimaryGeneratedColumn()
  id: number;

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

  @Column({ type: 'int' })
  category_id: number;

  @ManyToOne(() => Category, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'category_id' })
  category: Category;

  @Index()
  @Column({ type: 'int', nullable: true })
  base_unit_id: number | null;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT', nullable: true })
  @JoinColumn({ name: 'base_unit_id' })
  base_unit?: Unit | null;

  /** Selling price, VAT inclusive (SAR) per 1 base unit. */
  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: toNumber })
  price: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: toNumber })
  cost_price: number;

  @Column({ type: 'decimal', precision: 5, scale: 4, transformer: toNumber })
  vat_rate: number;

  @Column({ type: 'varchar', length: 32, default: 'PCS' })
  unit: ProductUnit;

  /** Always stored in the product's base unit (`base_unit_id`). */
  @Column({ type: 'decimal', precision: 12, scale: 3, default: 0, transformer: toNumber })
  stock_quantity: number;

  @Column({ type: 'varchar', length: 255, nullable: true })
  image: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  color: string | null;

  @OneToMany(() => ProductUnitEntity, (productUnit) => productUnit.product)
  units?: ProductUnitEntity[];

  /** Non-persisted hint populated by `findByBarcodeOrSku` when a unit barcode matches. */
  matched_unit_id?: number | null;
}
