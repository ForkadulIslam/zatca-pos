import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { AccountLink } from './account-link.entity.js';
import type { AccountLinksDto } from './dto/account-link.dto.js';

@Injectable()
export class AccountLinksService {
  constructor(
    @InjectRepository(AccountLink)
    private readonly links: Repository<AccountLink>,
  ) {}

  async findAll(): Promise<Record<string, Record<string, string>>> {
    const rows = await this.links.find();
    const result: Record<string, Record<string, string>> = {};
    for (const row of rows) {
      if (!result[row.parent]) result[row.parent] = {};
      result[row.parent][row.child] = row.account_code ?? '';
    }
    return result;
  }

  async saveAll(payload: AccountLinksDto): Promise<Record<string, Record<string, string>>> {
    for (const [parent, children] of Object.entries(payload)) {
      for (const [child, accountCode] of Object.entries(children)) {
        const existing = await this.links.findOneBy({ parent, child });
        if (existing) {
          existing.account_code = accountCode ?? '';
          await this.links.save(existing);
        } else {
          await this.links.save(
            this.links.create({ parent, child, account_code: accountCode ?? '' }),
          );
        }
      }
    }
    return this.findAll();
  }
}
