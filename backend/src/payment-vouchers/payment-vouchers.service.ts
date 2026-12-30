import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository, type EntityManager } from 'typeorm';
import { AccountLink } from '../account-links/account-link.entity.js';
import { SupplierBalance } from '../supplier-balance/supplier-balance.entity.js';
import type { CreatePaymentVoucherDto } from './dto/create-payment-voucher.dto.js';
import { VoucherTransaction } from '../receipt-vouchers/voucher-transaction.entity.js';

const DEBIT_PARENT = 'Payment Voucher';
const DEBIT_CHILD = 'A/P-Debit';
const CREDIT_PARENT = 'Payment Voucher';
const CREDIT_CHILD_DEFAULT = 'Bank-Credit';

@Injectable()
export class PaymentVouchersService {
  constructor(
    @InjectRepository(VoucherTransaction)
    private readonly vouchers: Repository<VoucherTransaction>,
    @InjectRepository(AccountLink)
    private readonly accountLinks: Repository<AccountLink>,
    private readonly dataSource: DataSource,
  ) {}

  async create(dto: CreatePaymentVoucherDto): Promise<VoucherTransaction> {
    const debitLink = await this.accountLinks.findOne({
      where: { parent: DEBIT_PARENT, child: DEBIT_CHILD },
    });
    if (!debitLink || !debitLink.account_code?.trim()) {
      throw new BadRequestException(
        `Debit account for ${DEBIT_PARENT} / ${DEBIT_CHILD} was not found in account links`,
      );
    }
    const debitCode = debitLink.account_code.trim();
    const debitName = `${debitLink.parent} - ${debitLink.child}`;

    const creditName = await this.accountName(dto.credit_account_code, CREDIT_PARENT);
    if (!creditName) {
      throw new BadRequestException(
        `Credit account code ${dto.credit_account_code} was not found in account links`,
      );
    }

    const voucherDate = dto.voucher_date;
    const lockName = `payment-voucher-number:${voucherDate.replace(/-/g, '')}`;

    return this.runLockedTransaction(lockName, async (manager) => {
      const voucherNo = await this.nextVoucherNumber(manager, voucherDate);
      const repo = manager.getRepository(VoucherTransaction);
      const created = repo.create({
        voucher_no: voucherNo,
        voucher_type: 'Payment',
        voucher_date: voucherDate,
        branch_id: dto.branch_id,
        salesman_id: dto.salesman_id ?? null,
        customer_id: null,
        supplier_id: dto.supplier_id ?? null,
        debit: dto.paid_amount,
        credit: 0,
        balance_due: dto.due_amount,
        debit_account_code: debitCode,
        debit_account_name: debitName,
        credit_account_code: dto.credit_account_code,
        credit_account_name: dto.credit_account_name?.trim() || creditName,
        description: dto.description?.trim() || null,
      });
      const saved = await repo.save(created);

      // Supplier balance ledger: record how this payment voucher affects the supplier.
      if (dto.supplier_id) {
        const sbRepo = manager.getRepository(SupplierBalance);
        await sbRepo.insert({
          branch_id: dto.branch_id,
          salesman_id: dto.salesman_id ?? null,
          supplier_id: dto.supplier_id ?? null,
          transaction_type: 'Payment Voucher',
          transaction_number: voucherNo,
          transaction_date: voucherDate,
          debit: dto.paid_amount,
          credit: 0,
          remarks: dto.description?.trim() || null,
        });
      }

      return saved;
    });
  }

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

  private async nextVoucherNumber(manager: EntityManager, voucherDate: string): Promise<string> {
    const prefix = `PV-${voucherDate.replace(/-/g, '')}-`;

    const last = await manager
      .getRepository(VoucherTransaction)
      .createQueryBuilder('voucher')
      .where('voucher.voucher_no LIKE :prefix', { prefix: `${prefix}%` })
      .andWhere('voucher.voucher_type = :type', { type: 'Payment' })
      .orderBy('voucher.voucher_no', 'DESC')
      .getOne();

    const lastSequence = last ? Number(last.voucher_no.slice(prefix.length)) : 0;
    return `${prefix}${String(lastSequence + 1).padStart(4, '0')}`;
  }
}