import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import type { ProductUnitRecord } from './catalog.types.js';
import { Product } from './product.entity.js';
import { Unit } from './unit.entity.js';

const toNumber = {
  to: (value: number): number => value,
  from: (value: string | number): number => Number(value),
};

/**
 * Per-product packaging/trade unit with conversion factor to the product's
 * base unit, optional packaging barcode, cost/sale pricing, and sell/buy flags.
 */
@Entity('product_units')
@Index(['product_id', 'unit_id'], { unique: true })
export class ProductUnitEntity implements ProductUnitRecord {
  @PrimaryGeneratedColumn()
  id: number;

  @Index()
  @Column({ type: 'int' })
  product_id: number;

  @ManyToOne(() => Product, (product) => product.units, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'product_id' })
  product?: Product;

  @Index()
  @Column({ type: 'int' })
  unit_id: number;

  @ManyToOne(() => Unit, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'unit_id' })
  unit?: Unit;

  /** Number of base units in 1 of this unit (base unit = 1). */
  @Column({ type: 'decimal', precision: 12, scale: 4, transformer: toNumber })
  conversion_factor: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 64, nullable: true })
  barcode: string | null;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: toNumber })
  sale_price: number;

  @Column({ type: 'decimal', precision: 10, scale: 2, transformer: toNumber })
  cost_price: number;

  @Column({ type: 'boolean', default: true })
  can_sell: boolean;

  @Column({ type: 'boolean', default: true })
  can_purchase: boolean;

  @Column({ type: 'boolean', default: false })
  is_default_sale: boolean;

  @Column({ type: 'boolean', default: false })
  is_default_purchase: boolean;
}
