import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';

/**
 * One node of the chart of accounts. The 1/2/4/7-digit `code` builds the tree
 * (`1101001` -> `1101` -> `11` -> `1`), while `level` stores the depth for
 * easy listing: 1 = class, 4 = postable ledger account.
 */
@Entity('accounts')
export class Account {
  @PrimaryGeneratedColumn()
  id: number;

  @Index({ unique: true })
  @Column({ type: 'varchar', length: 16 })
  code: string;

  @Column({ type: 'varchar', length: 150 })
  name: string;

  /** NULL only for the five level-1 classes. */
  @Index()
  @Column({ type: 'int', nullable: true })
  parent_id: number | null;

  @ManyToOne(() => Account, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'parent_id' })
  parent?: Account;

  @Column({ type: 'tinyint', unsigned: true })
  level: number;

  @CreateDateColumn({ type: 'datetime', precision: 3, default: () => 'CURRENT_TIMESTAMP(3)' })
  created_at: Date;

  @UpdateDateColumn({
    type: 'datetime',
    precision: 3,
    default: () => 'CURRENT_TIMESTAMP(3)',
    onUpdate: 'CURRENT_TIMESTAMP(3)',
  })
  updated_at: Date;
}
