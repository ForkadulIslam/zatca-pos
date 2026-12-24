import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchModule } from '../branch/branch.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { SalesmanModule } from '../salesman/salesman.module.js';
import { QuotationDetailEntity } from './quotation-detail.entity.js';
import { QuotationEntity } from './quotation.entity.js';
import { QuotationsController } from './quotations.controller.js';
import { QuotationsService } from './quotations.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([QuotationEntity, QuotationDetailEntity]),
    CatalogModule,
    SalesmanModule,
    BranchModule,
  ],
  controllers: [QuotationsController],
  providers: [QuotationsService],
})
export class QuotationsModule {}
