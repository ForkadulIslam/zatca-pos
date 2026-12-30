import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import {
  createSupplierBalanceSchema,
  type CreateSupplierBalanceDto,
} from './dto/create-supplier-balance.dto.js';
import {
  createSupplierOpeningBalanceSchema,
  type CreateSupplierOpeningBalanceDto,
} from './dto/create-supplier-opening-balance.dto.js';
import {
  supplierStatementQuerySchema,
  type SupplierStatementQuery,
} from './dto/supplier-statement-query.dto.js';
import { SupplierBalanceService } from './supplier-balance.service.js';

@Controller(['supplier-balance', 'supplier-balances'])
export class SupplierBalanceController {
  constructor(private readonly supplierBalanceService: SupplierBalanceService) {}

  @Get('supplier-statement')
  getSupplierStatement(@Query({ schema: supplierStatementQuerySchema }) query: SupplierStatementQuery) {
    return this.supplierBalanceService.getSupplierStatement(query);
  }

  @Post()
  create(@Body({ schema: createSupplierBalanceSchema }) body: CreateSupplierBalanceDto) {
    return this.supplierBalanceService.create(body);
  }

  @Post('opening-balance')
  createOpeningBalance(@Body({ schema: createSupplierOpeningBalanceSchema }) body: CreateSupplierOpeningBalanceDto) {
    return this.supplierBalanceService.createOpeningBalance(body);
  }
}
