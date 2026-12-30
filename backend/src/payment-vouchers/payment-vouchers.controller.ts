import { Body, Controller, Post } from '@nestjs/common';
import {
  createPaymentVoucherSchema,
  type CreatePaymentVoucherDto,
} from './dto/create-payment-voucher.dto.js';
import { PaymentVouchersService } from './payment-vouchers.service.js';

@Controller('payment-vouchers')
export class PaymentVouchersController {
  constructor(private readonly paymentVouchersService: PaymentVouchersService) {}

  @Post()
  create(@Body({ schema: createPaymentVoucherSchema }) body: CreatePaymentVoucherDto) {
    return this.paymentVouchersService.create(body);
  }
}