import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { createInvoiceSchema, type CreateInvoiceDto } from './dto/create-invoice.dto.js';
import { InvoicesService } from './invoices.service.js';

@Controller('invoices')
export class InvoicesController {
  constructor(private readonly invoicesService: InvoicesService) {}

  @Get()
  findAll() {
    return this.invoicesService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.invoicesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createInvoiceSchema }) body: CreateInvoiceDto) {
    return this.invoicesService.create(body);
  }
}
