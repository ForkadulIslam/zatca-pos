import { Body, Controller, Get, Param, Post, Put } from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import {
  createInvoiceSchema,
  updateInvoiceSchema,
  type CreateInvoiceDto,
  type UpdateInvoiceDto,
} from './dto/create-invoice.dto.js';
import { InvoicesService } from './invoices.service.js';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  findAll() {
    return this.invoicesService.findAll();
  }

  @Get('pos')
  findAllPos() {
    return this.invoicesService.findPosInvoices();
  }

  @Get('erp')
  findAllErp() {
    return this.invoicesService.findErpInvoices();
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.invoicesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createInvoiceSchema }) body: CreateInvoiceDto) {
    return this.invoicesService.create(body);
  }

  @Put(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateInvoiceSchema }) body: UpdateInvoiceDto,
  ) {
    return this.invoicesService.update(id, body);
  }
}
