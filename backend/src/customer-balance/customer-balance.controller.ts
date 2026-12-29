import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  createCustomerBalanceSchema,
  type CreateCustomerBalanceDto,
} from './dto/create-customer-balance.dto.js';
import {
  createOpeningBalanceSchema,
  type CreateOpeningBalanceDto,
} from './dto/create-opening-balance.dto.js';
import {
  customerStatementQuerySchema,
  type CustomerStatementQuery,
} from './dto/customer-statement-query.dto.js';
import { CustomerBalanceService } from './customer-balance.service.js';

@Controller(['customer-balance', 'customer-balances'])
export class CustomerBalanceController {
  constructor(private readonly customerBalanceService: CustomerBalanceService) {}

  @Get('customer-statement')
  getCustomerStatement(@Query({ schema: customerStatementQuerySchema }) query: CustomerStatementQuery) {
    return this.customerBalanceService.getCustomerStatement(query);
  }

  @Post()
  create(@Body({ schema: createCustomerBalanceSchema }) body: CreateCustomerBalanceDto) {
    return this.customerBalanceService.create(body);
  }

  @Post('opening-balance')
  createOpeningBalance(@Body({ schema: createOpeningBalanceSchema }) body: CreateOpeningBalanceDto) {
    return this.customerBalanceService.createOpeningBalance(body);
  }
}
