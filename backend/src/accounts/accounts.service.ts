import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { isDuplicateEntry } from '../common/typeorm-errors.js';
import { Account } from './account.entity.js';
import type { CreateAccountDto } from './dto/account.dto.js';

/** What the API returns: the code tree is enough, ids stay internal. */
export interface AccountView {
  id: number;
  code: string;
  account: string;
  level: number;
}

@Injectable()
export class AccountsService {
  constructor(
    @InjectRepository(Account)
    private readonly accounts: Repository<Account>,
  ) {}

  async findAll(): Promise<AccountView[]> {
    const accounts = await this.accounts.find({ order: { code: 'ASC' } });
    return accounts.map((account) => this.toView(account));
  }

  async create(dto: CreateAccountDto): Promise<AccountView> {
    const parentId = dto.parent_id ?? null;
    let level = 1;

    if (parentId !== null) {
      const parent = await this.findOneOrFail(parentId);
      if (parent.level >= 4) {
        throw new BadRequestException('Accounts cannot be nested deeper than level 4');
      }
      if (!dto.code.startsWith(parent.code) || dto.code.length <= parent.code.length) {
        throw new BadRequestException(
          `Account code ${dto.code} must extend parent code ${parent.code}`,
        );
      }
      level = parent.level + 1;
    }

    try {
      const created = await this.accounts.save(
        this.accounts.create({
          code: dto.code,
          name: dto.name,
          parent_id: parentId,
          level,
        }),
      );
      return this.toView(created);
    } catch (error) {
      if (isDuplicateEntry(error)) {
        throw new ConflictException(`Account code ${dto.code} already exists`);
      }
      throw error;
    }
  }

  private async findOneOrFail(id: number): Promise<Account> {
    const account = await this.accounts.findOneBy({ id });
    if (!account) {
      throw new NotFoundException(`Account ${id} was not found`);
    }
    return account;
  }

  private toView(account: Account): AccountView {
    return {
      id: account.id,
      code: account.code,
      account: account.name,
      level: account.level,
    };
  }
}
