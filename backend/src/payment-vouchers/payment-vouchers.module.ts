import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountLink } from '../account-links/account-link.entity.js';
import { SupplierBalance } from '../supplier-balance/supplier-balance.entity.js';
import { VoucherTransaction } from '../receipt-vouchers/voucher-transaction.entity.js';
import { PaymentVouchersController } from './payment-vouchers.controller.js';
import { PaymentVouchersService } from './payment-vouchers.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([VoucherTransaction, AccountLink, SupplierBalance])],
  controllers: [PaymentVouchersController],
  providers: [PaymentVouchersService],
})
export class PaymentVouchersModule {}