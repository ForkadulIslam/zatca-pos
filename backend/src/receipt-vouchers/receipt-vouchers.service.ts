import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, type EntityManager } from 'typeorm';
import { AccountLink } from '../account-links/account-link.entity.js';
import { CustomerBalance } from '../customer-balance/customer-balance.entity.js';
import type { CreateReceiptVoucherDto } from './dto/create-receipt-voucher.dto.js';
import { VoucherTransaction } from './voucher-transaction.entity.js';

/** Fixed credit account for receipt vouchers (accounts receivable). */
const CREDIT_ACCOUNT_CODE = '1103001';
const CREDIT_PARENT = 'Receipt Voucher';



@Injectable()
export class ReceiptVouchersService {
  constructor(
    @InjectRepository(VoucherTransaction)
    private readonly vouchers: Repository<VoucherTransaction>,
    @InjectRepository(AccountLink)
    private readonly accountLinks: Repository<AccountLink>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreateReceiptVoucherDto): Promise<VoucherTransaction> {
    const debitName = await this.accountName(dto.debit_account_code, null);
    if (!debitName) {
      throw new BadRequestException(
        `Debit account code ${dto.debit_account_code} was not found in account links`,
      );
    }

    const creditName = await this.accountName(CREDIT_ACCOUNT_CODE, CREDIT_PARENT);
    if (!creditName) {
      throw new BadRequestException(
        `Credit account code ${CREDIT_ACCOUNT_CODE} was not found in account links`,
      );
    }

    const voucherDate = dto.voucher_date;
    const lockName = `receipt-voucher-number:${voucherDate.replace(/-/g, '')}`;

    return this.runLockedTransaction(lockName, async (manager) => {
      const voucherNo = await this.nextVoucherNumber(manager, voucherDate);
      const repo = manager.getRepository(VoucherTransaction);
      const created = repo.create({
        voucher_no: voucherNo,
        voucher_type: 'Received',
        voucher_date: voucherDate,
        branch_id: dto.branch_id,
        salesman_id: dto.salesman_id ?? null,
        customer_id: dto.customer_id ?? null,
        supplier_id: null,
        debit: 0,
        credit: dto.received_amount,
        balance_due: dto.due_amount,
        debit_account_code: dto.debit_account_code,
        debit_account_name: dto.debit_account_name,
        credit_account_code: CREDIT_ACCOUNT_CODE,
        credit_account_name: creditName,
        description: dto.description?.trim() || null,
      });
      const saved = await repo.save(created);

      // Customer balance ledger: record how this receipt voucher affects the customer.
      const cbRepo = manager.getRepository(CustomerBalance);
      await cbRepo.insert({
        branch_id: dto.branch_id,
        salesman_id: dto.salesman_id ?? null,
        customer_id: dto.customer_id ?? null,
        transaction_type: 'Receipt Voucher',
        transaction_number: voucherNo,
        transaction_date: voucherDate,
        debit: 0,
        credit: dto.received_amount,
        remarks: dto.description?.trim() || null,
      });

      return saved;
    });
  }

  /**
   * Display name for an account code from `account_links`, as "Parent - Child".
   * When `preferredParent` is set, that parent's row wins over other rows that
   * share the same code.
   */
  private async accountName(code: string, preferredParent: string | null): Promise<string | null> {
    const rows = await this.accountLinks.find({ where: { account_code: code } });
    if (rows.length === 0) return null;
    const match =
      (preferredParent ? rows.find((row) => row.parent === preferredParent) : undefined) ?? rows[0]!;
    return `${match.parent} - ${match.child}`;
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
        throw new Error('Could not lock the voucher number sequence');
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

  /** Next receipt voucher number for one date: `RV-YYYYMMDD-0001`. */
  private async nextVoucherNumber(manager: EntityManager, voucherDate: string): Promise<string> {
    const prefix = `RV-${voucherDate.replace(/-/g, '')}-`;

    const last = await manager
      .getRepository(VoucherTransaction)
      .createQueryBuilder('voucher')
      .where('voucher.voucher_no LIKE :prefix', { prefix: `${prefix}%` })
      .orderBy('voucher.voucher_no', 'DESC')
      .getOne();

    const lastSequence = last ? Number(last.voucher_no.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }
}
