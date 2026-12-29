import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Customer } from '../customer/customer.entity.js';
import { CustomerBalanceController } from './customer-balance.controller.js';
import { CustomerBalance } from './customer-balance.entity.js';
import { CustomerBalanceService } from './customer-balance.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([CustomerBalance, Customer])],
  controllers: [CustomerBalanceController],
  providers: [CustomerBalanceService],
  exports: [CustomerBalanceService],
})
export class CustomerBalanceModule {}
