import { Body, Controller, Get, Param, Post, Put, Query } from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import {
  createInvoiceReturnSchema,
  type CreateInvoiceReturnDto,
} from './dto/create-invoice-return.dto.js';
import {
  createInvoiceSchema,
  updateInvoiceSchema,
  type CreateInvoiceDto,
  type UpdateInvoiceDto,
} from './dto/create-invoice.dto.js';
import {
  dayWiseReportDetailsQuerySchema,
  dayWiseReportQuerySchema,
  type DayWiseReportDetailsQuery,
  type DayWiseReportQuery,
} from './dto/report-query.dto.js';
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

  @Get('returns')
  findAllReturns() {
    return this.invoicesService.findReturnInvoices();
  }

  @Get('day-wise')
  getDayWiseReport(@Query({ schema: dayWiseReportQuerySchema }) query: DayWiseReportQuery) {
    return this.invoicesService.getDayWiseReport(query);
  }

  @Get('day-wise/details')
  getDayWiseReportDetails(
    @Query({ schema: dayWiseReportDetailsQuerySchema }) query: DayWiseReportDetailsQuery,
  ) {
    return this.invoicesService.getDayWiseReportDetails(query);
  }

  @Get('sales-with-vat')
  getSalesWithVatReport(@Query({ schema: dayWiseReportQuerySchema }) query: DayWiseReportQuery) {
    return this.invoicesService.getSalesWithVatReport(query);
  }

  @Get(':id/returnable')
  findReturnable(@Param('id', { schema: idSchema }) id: number) {
    return this.invoicesService.getReturnableInvoice(id);
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.invoicesService.findOne(id);
  }

  @Post()
  create(@Body({ schema: createInvoiceSchema }) body: CreateInvoiceDto) {
    return this.invoicesService.create(body);
  }

  @Post('returns')
  createReturn(@Body({ schema: createInvoiceReturnSchema }) body: CreateInvoiceReturnDto) {
    return this.invoicesService.createReturn(body);
  }

  @Put(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateInvoiceSchema }) body: UpdateInvoiceDto,
  ) {
    return this.invoicesService.update(id, body);
  }
}
