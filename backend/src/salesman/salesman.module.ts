import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchModule } from '../branch/branch.module.js';
import { CompanyModule } from '../company/company.module.js';
import { SalesmanController } from './salesman.controller.js';
import { Salesman } from './salesman.entity.js';
import { SalesmanService } from './salesman.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Salesman]), CompanyModule, BranchModule],
  controllers: [SalesmanController],
  providers: [SalesmanService],
  exports: [SalesmanService],
})
export class SalesmanModule {}
