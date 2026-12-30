import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Supplier } from '../supplier/supplier.entity.js';
import { SupplierBalanceController } from './supplier-balance.controller.js';
import { SupplierBalance } from './supplier-balance.entity.js';
import { SupplierBalanceService } from './supplier-balance.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([SupplierBalance, Supplier])],
  controllers: [SupplierBalanceController],
  providers: [SupplierBalanceService],
  exports: [SupplierBalanceService],
})
export class SupplierBalanceModule {}
