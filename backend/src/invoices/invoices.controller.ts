import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import { createInvoiceSchema, type CreateInvoiceDto } from './dto/create-invoice.dto.js';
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

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.invoicesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createInvoiceSchema }) body: CreateInvoiceDto) {
    return this.invoicesService.create(body);
  }
}
