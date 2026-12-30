import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, type Repository } from 'typeorm';
import type { CreateSupplierBalanceDto } from './dto/create-supplier-balance.dto.js';
import type { CreateSupplierOpeningBalanceDto } from './dto/create-supplier-opening-balance.dto.js';
import { SupplierBalance } from './supplier-balance.entity.js';
import { Supplier } from '../supplier/supplier.entity.js';
import type { SupplierStatementQuery } from './dto/supplier-statement-query.dto.js';
import type {
  SupplierStatementResult,
  SupplierStatementRow,
} from './supplier-balance.types.js';

const round2 = (value: number) => Math.round(value * 100) / 100;

@Injectable()
export class SupplierBalanceService {
  constructor(
    @InjectRepository(SupplierBalance)
    private readonly supplierBalances: Repository<SupplierBalance>,
    @InjectRepository(Supplier)
    private readonly suppliers: Repository<Supplier>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateSupplierBalanceDto): Promise<SupplierBalance> {
    const created = this.supplierBalances.create({
      branch_id: dto.branch_id ?? null,
      salesman_id: dto.salesman_id ?? null,
      supplier_id: dto.supplier_id ?? null,
      transaction_type: dto.transaction_type,
      transaction_number: dto.transaction_number,
      transaction_date: dto.transaction_date,
      debit: dto.debit ?? 0,
      credit: dto.credit ?? 0,
      remarks: dto.remarks?.trim() || null,
    });
    return this.supplierBalances.save(created);
  }

  async createOpeningBalance(dto: CreateSupplierOpeningBalanceDto): Promise<SupplierBalance> {
    const lockName = `supplier-opening-balance-number:${dto.transaction_date.replace(/-/g, '')}`;
    return this.runLockedTransaction(lockName, async (manager) => {
      const voucherNo = await this.nextOpeningBalanceNumber(manager, dto.transaction_date);
      const repo = manager.getRepository(SupplierBalance);
      const created = repo.create({
        branch_id: dto.branch_id,
        salesman_id: dto.salesman_id ?? null,
        supplier_id: dto.supplier_id,
        transaction_type: 'Opening Balance',
        transaction_number: voucherNo,
        transaction_date: dto.transaction_date,
        debit: 0,
        credit: dto.amount,
        remarks: dto.remarks?.trim() || null,
      });
      return repo.save(created);
    });
  }

  private async runLockedTransaction<T>(
    lockName: string,
    work: (manager: EntityManager) => Promise<T>,
  ): Promise<T> {
    const queryRunner = this.dataSource.createQueryRunner();
    await queryRunner.connect();
    await queryRunner.startTransaction();
    let locked = false;
    try {
      const rows = await queryRunner.query('SELECT GET_LOCK(?, 10) AS acquired', [lockName]);
      if (Number(rows?.[0]?.acquired) !== 1) {
        throw new Error('Could not lock the opening balance number sequence');
      }
      locked = true;
      const result = await work(queryRunner.manager);
      await queryRunner.commitTransaction();
      return result;
    } catch (error) {
      if (queryRunner.isTransactionActive) {
        await queryRunner.rollbackTransaction();
      }
      throw error;
    } finally {
      if (locked) {
        try {
          await queryRunner.query('SELECT RELEASE_LOCK(?)', [lockName]);
        } catch {
          // The connection is about to be released; MySQL frees the lock with it.
        }
      }
      await queryRunner.release();
    }
  }

  private async nextOpeningBalanceNumber(manager: EntityManager, voucherDate: string): Promise<string> {
    const prefix = `OB-${voucherDate.replace(/-/g, '')}-`;
    const last = await manager
      .getRepository(SupplierBalance)
      .createQueryBuilder('sb')
      .where('sb.transaction_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('sb.transaction_number', 'DESC')
      .getOne();
    const lastSequence = last ? Number(last.transaction_number.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }

  async getSupplierStatement(query: SupplierStatementQuery): Promise<SupplierStatementResult> {
    const supplier = await this.suppliers.findOneBy({ id: query.supplier_id });
    const supplierName = supplier?.name ?? null;

    let beginningBalance = 0;
    if (query.from) {
      const beginningQb = this.supplierBalances
        .createQueryBuilder('sb')
        .where('sb.supplier_id = :supplierId', { supplierId: query.supplier_id })
        .andWhere('sb.transaction_date < :from', { from: query.from });
      if (query.salesman_id) beginningQb.andWhere('sb.salesman_id = :salesmanId', { salesmanId: query.salesman_id });
      if (query.branch_id) beginningQb.andWhere('sb.branch_id = :branchId', { branchId: query.branch_id });

      const beginningRows = await beginningQb.getMany();
      beginningBalance = round2(
        beginningRows.reduce((sum, row) => sum + (Number(row.debit) - Number(row.credit)), 0),
      );
    }

    const detailQb = this.supplierBalances
      .createQueryBuilder('sb')
      .where('sb.supplier_id = :supplierId', { supplierId: query.supplier_id });
    if (query.from) detailQb.andWhere('sb.transaction_date >= :from', { from: query.from });
    if (query.to) detailQb.andWhere('sb.transaction_date <= :to', { to: query.to });
    if (query.salesman_id) detailQb.andWhere('sb.salesman_id = :salesmanId', { salesmanId: query.salesman_id });
    if (query.branch_id) detailQb.andWhere('sb.branch_id = :branchId', { branchId: query.branch_id });
    detailQb.orderBy('sb.transaction_date', 'ASC').addOrderBy('sb.created_at', 'ASC').addOrderBy('sb.id', 'ASC');

    const detailRows = await detailQb.getMany();

    const rows: SupplierStatementRow[] = [];
    rows.push({
      date: null,
      doc_number: null,
      doc_type: 'B/F',
      description: null,
      debit: 0,
      credit: 0,
      balance: beginningBalance,
    });

    let running = beginningBalance;
    let totalDebit = 0;
    let totalCredit = 0;
    for (const row of detailRows) {
      const debit = Number(row.debit) || 0;
      const credit = Number(row.credit) || 0;
      running = round2(running + debit - credit);
      totalDebit = round2(totalDebit + debit);
      totalCredit = round2(totalCredit + credit);
      rows.push({
        date: row.transaction_date,
        doc_number: row.transaction_number,
        doc_type: row.transaction_type,
        description: row.remarks,
        debit,
        credit,
        balance: running,
      });
    }

    return {
      supplier_id: query.supplier_id,
      supplier_name: supplierName,
      from: query.from ?? null,
      to: query.to ?? null,
      rows,
      summary: {
        beginning_balance: beginningBalance,
        total_debit: totalDebit,
        total_credit: totalCredit,
        final_balance: running,
      },
    };
  }
}
