import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountTransactionDetail } from './account-transaction-detail.entity.js';

@Module({
  imports: [TypeOrmModule.forFeature([AccountTransactionDetail])],
})
export class AccountTransactionDetailsModule {}
