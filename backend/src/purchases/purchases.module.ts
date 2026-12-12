import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogModule } from '../catalog/catalog.module.js';
import { SupplierModule } from '../supplier/supplier.module.js';
import { PurchaseDetailEntity } from './purchase-detail.entity.js';
import { PurchaseEntity } from './purchase.entity.js';
import { PurchasesController } from './purchases.controller.js';
import { PurchasesService } from './purchases.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([PurchaseEntity, PurchaseDetailEntity]),
    CatalogModule,
    SupplierModule,
  ],
  controllers: [PurchasesController],
  providers: [PurchasesService],
})
export class PurchasesModule {}
