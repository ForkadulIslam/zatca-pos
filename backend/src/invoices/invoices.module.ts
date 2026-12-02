import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchModule } from '../branch/branch.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { SalesmanModule } from '../salesman/salesman.module.js';
import { InvoiceDetailEntity } from './invoice-detail.entity.js';
import { InvoiceEntity } from './invoice.entity.js';
import { InvoicesController } from './invoices.controller.js';
import { InvoicesService } from './invoices.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([InvoiceEntity, InvoiceDetailEntity]),
    CatalogModule,
    SalesmanModule,
    BranchModule,
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
