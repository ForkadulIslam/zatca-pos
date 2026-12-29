import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import type { CreateCustomerBalanceDto } from './dto/create-customer-balance.dto.js';
import { CustomerBalance } from './customer-balance.entity.js';

@Injectable()
export class CustomerBalanceService {
  constructor(
    @InjectRepository(CustomerBalance)
    private readonly customerBalances: Repository<CustomerBalance>,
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
}
