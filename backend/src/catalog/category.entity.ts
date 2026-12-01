import { Column, Entity, PrimaryColumn } from 'typeorm';
import type { Category as CategoryRecord } from './catalog.types.js';

/** A product category. Column names match the API's snake_case payloads. */
@Entity('categories')
export class Category implements CategoryRecord {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Column({ type: 'varchar', length: 180 })
  name_en: string;

  @Column({ type: 'varchar', length: 180 })
  name_ar: string;

  @Column({ type: 'varchar', length: 60, nullable: true })
  icon: string | null;
}
