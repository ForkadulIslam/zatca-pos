import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, type Repository } from 'typeorm';
import type { CreateCustomerBalanceDto } from './dto/create-customer-balance.dto.js';
import type { CreateOpeningBalanceDto } from './dto/create-opening-balance.dto.js';
import { CustomerBalance } from './customer-balance.entity.js';
import { Customer } from '../customer/customer.entity.js';
import type { CustomerStatementQuery } from './dto/customer-statement-query.dto.js';
import type {
  CustomerStatementResult,
  CustomerStatementRow,
} from './customer-balance.types.js';

const round2 = (value: number) => Math.round(value * 100) / 100;

@Injectable()
export class CustomerBalanceService {
  constructor(
    @InjectRepository(CustomerBalance)
    private readonly customerBalances: Repository<CustomerBalance>,
    @InjectRepository(Customer)
    private readonly customers: Repository<Customer>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateCustomerBalanceDto): Promise<CustomerBalance> {
    const created = this.customerBalances.create({
      branch_id: dto.branch_id ?? null,
      salesman_id: dto.salesman_id ?? null,
      customer_id: dto.customer_id ?? null,
      transaction_type: dto.transaction_type,
      transaction_number: dto.transaction_number,
      transaction_date: dto.transaction_date,
      debit: dto.debit ?? 0,
      credit: dto.credit ?? 0,
      remarks: dto.remarks?.trim() || null,
    });
    return this.customerBalances.save(created);
  }

  async createOpeningBalance(dto: CreateOpeningBalanceDto): Promise<CustomerBalance> {
    const lockName = `opening-balance-number:${dto.transaction_date.replace(/-/g, '')}`;
    return this.runLockedTransaction(lockName, async (manager) => {
      const voucherNo = await this.nextOpeningBalanceNumber(manager, dto.transaction_date);
      const repo = manager.getRepository(CustomerBalance);
      const created = repo.create({
        branch_id: dto.branch_id,
        salesman_id: dto.salesman_id ?? null,
        customer_id: dto.customer_id,
        transaction_type: 'Opening Balance',
        transaction_number: voucherNo,
        transaction_date: dto.transaction_date,
        debit: dto.side === 'debit' ? dto.amount : 0,
        credit: dto.side === 'credit' ? dto.amount : 0,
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
      .getRepository(CustomerBalance)
      .createQueryBuilder('cb')
      .where('cb.transaction_number LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('cb.transaction_number', 'DESC')
      .getOne();
    const lastSequence = last ? Number(last.transaction_number.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }

  async getCustomerStatement(query: CustomerStatementQuery): Promise<CustomerStatementResult> {
    const customer = await this.customers.findOneBy({ id: query.customer_id });
    const customerName = customer?.name ?? null;

    // Beginning balance: sum of (debit - credit) for rows before from date.
    // When no from date is given, there is no "before" period, so beginning
    // balance stays 0 (and all rows are shown as detail rows).
    let beginningBalance = 0;
    if (query.from) {
      const beginningQb = this.customerBalances
        .createQueryBuilder('cb')
        .where('cb.customer_id = :customerId', { customerId: query.customer_id })
        .andWhere('cb.transaction_date < :from', { from: query.from });
      if (query.salesman_id) beginningQb.andWhere('cb.salesman_id = :salesmanId', { salesmanId: query.salesman_id });
      if (query.branch_id) beginningQb.andWhere('cb.branch_id = :branchId', { branchId: query.branch_id });

      const beginningRows = await beginningQb.getMany();
      beginningBalance = round2(
        beginningRows.reduce((sum, row) => sum + (Number(row.debit) - Number(row.credit)), 0),
      );
    }

    // Detail rows within range.
    const detailQb = this.customerBalances
      .createQueryBuilder('cb')
      .where('cb.customer_id = :customerId', { customerId: query.customer_id });
    if (query.from) detailQb.andWhere('cb.transaction_date >= :from', { from: query.from });
    if (query.to) detailQb.andWhere('cb.transaction_date <= :to', { to: query.to });
    if (query.salesman_id) detailQb.andWhere('cb.salesman_id = :salesmanId', { salesmanId: query.salesman_id });
    if (query.branch_id) detailQb.andWhere('cb.branch_id = :branchId', { branchId: query.branch_id });
    detailQb.orderBy('cb.transaction_date', 'ASC').addOrderBy('cb.created_at', 'ASC').addOrderBy('cb.id', 'ASC');

    const detailRows = await detailQb.getMany();

    const rows: CustomerStatementRow[] = [];
    // B/F row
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
      customer_id: query.customer_id,
      customer_name: customerName,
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
