import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import {
  createPurchaseSchema,
  type CreatePurchaseDto,
} from './dto/create-purchase.dto.js';
import {
  createPurchaseReturnSchema,
  type CreatePurchaseReturnDto,
} from './dto/create-purchase-return.dto.js';
import {
  updatePurchaseSchema,
  type UpdatePurchaseDto,
} from './dto/update-purchase.dto.js';
import { PurchasesService } from './purchases.service.js';

@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Get()
  findAll() {
    return this.purchasesService.findAll();
  }

  @Get('returns')
  findAllReturns() {
    return this.purchasesService.findAllReturns();
  }

  @Get(':id/returnable')
  getReturnable(@Param('id', { schema: idSchema }) id: number) {
    return this.purchasesService.getReturnablePurchase(id);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.purchasesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createPurchaseSchema }) body: CreatePurchaseDto) {
    return this.purchasesService.create(body);
  }

  @Post('returns')
  createReturn(
    @Body({ schema: createPurchaseReturnSchema }) body: CreatePurchaseReturnDto,
  ) {
    return this.purchasesService.createReturn(body);
  }

  @Put(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updatePurchaseSchema }) body: UpdatePurchaseDto,
  ) {
    return this.purchasesService.update(id, body);
  }
}
