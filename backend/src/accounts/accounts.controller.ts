import { Body, Controller, Get, Post } from '@nestjs/common';
import { AccountsService } from './accounts.service.js';
import { createAccountSchema, type CreateAccountDto } from './dto/account.dto.js';

@Controller('accounts')
export class AccountsController {
  constructor(private readonly accountsService: AccountsService) {}

  @Get()
  findAll() {
    return this.accountsService.findAll();
  }

  @Post()
  create(@Body({ schema: createAccountSchema }) body: CreateAccountDto) {
    return this.accountsService.create(body);
  }
}
