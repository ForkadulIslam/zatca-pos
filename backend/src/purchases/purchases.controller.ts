import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import {
  createPurchaseSchema,
  type CreatePurchaseDto,
} from './dto/create-purchase.dto.js';
import { PurchasesService } from './purchases.service.js';

@Controller('purchases')
export class PurchasesController {
  constructor(private readonly purchasesService: PurchasesService) {}

  @Get()
  findAll() {
    return this.purchasesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.purchasesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createPurchaseSchema }) body: CreatePurchaseDto) {
    return this.purchasesService.create(body);
  }
}
