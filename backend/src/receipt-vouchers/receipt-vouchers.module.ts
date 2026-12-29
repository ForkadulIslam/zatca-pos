import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountLink } from '../account-links/account-link.entity.js';
import { CustomerBalance } from '../customer-balance/customer-balance.entity.js';
import { ReceiptVouchersController } from './receipt-vouchers.controller.js';
import { ReceiptVouchersService } from './receipt-vouchers.service.js';
import { VoucherTransaction } from './voucher-transaction.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([VoucherTransaction, AccountLink, CustomerBalance])],
  controllers: [ReceiptVouchersController],
  providers: [ReceiptVouchersService],
})
export class ReceiptVouchersModule {}
