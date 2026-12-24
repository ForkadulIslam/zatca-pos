import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import {
  createQuotationSchema,
  updateQuotationSchema,
  type CreateQuotationDto,
  type UpdateQuotationDto,
} from './dto/create-quotation.dto.js';
import { QuotationsService } from './quotations.service.js';

@Controller('quotations')
export class QuotationsController {
  constructor(private readonly quotationsService: QuotationsService) {}

  @Get()
  findAll() {
    return this.quotationsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.quotationsService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createQuotationSchema }) body: CreateQuotationDto) {
    return this.quotationsService.create(body);
  }

  @Put(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateQuotationSchema }) body: UpdateQuotationDto,
  ) {
    return this.quotationsService.update(id, body);
  }
}
