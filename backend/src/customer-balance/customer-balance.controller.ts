import { Body, Controller, Post } from '@nestjs/common';
import {
  createCustomerBalanceSchema,
  type CreateCustomerBalanceDto,
} from './dto/create-customer-balance.dto.js';
import { CustomerBalanceService } from './customer-balance.service.js';

@Controller(['customer-balance', 'customer-balances'])
export class CustomerBalanceController {
  constructor(private readonly customerBalanceService: CustomerBalanceService) {}

  @Post()
  create(@Body({ schema: createCustomerBalanceSchema }) body: CreateCustomerBalanceDto) {
    return this.customerBalanceService.create(body);
  }
}
