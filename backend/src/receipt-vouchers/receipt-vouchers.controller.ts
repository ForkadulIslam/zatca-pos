import { Body, Controller, Post } from '@nestjs/common';
import {
  createReceiptVoucherSchema,
  type CreateReceiptVoucherDto,
} from './dto/create-receipt-voucher.dto.js';
import { ReceiptVouchersService } from './receipt-vouchers.service.js';

@Controller('receipt-vouchers')
export class ReceiptVouchersController {
  constructor(private readonly receiptVouchersService: ReceiptVouchersService) {}

  @Post()
  create(@Body({ schema: createReceiptVoucherSchema }) body: CreateReceiptVoucherDto) {
    return this.receiptVouchersService.create(body);
  }
}
