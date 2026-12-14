import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module.js';
import { BranchModule } from '../branch/branch.module.js';
import { InvoiceDetailEntity } from '../invoices/invoice-detail.entity.js';
import { InvoiceReturnDetailEntity } from '../invoices/invoice-return-detail.entity.js';
import { InvoiceEntity } from '../invoices/invoice.entity.js';
import { ZatcaVerificationService } from './zatca-verification.service.js';
import { ZatcaController } from './zatca.controller.js';
import { ZatcaService } from './zatca.service.js';

@Module({
  imports: [
    AuthModule,
    BranchModule,
    TypeOrmModule.forFeature([InvoiceEntity, InvoiceDetailEntity, InvoiceReturnDetailEntity]),
  ],
  controllers: [ZatcaController],
  providers: [ZatcaService, ZatcaVerificationService],
  exports: [ZatcaService],
})
export class ZatcaModule {}
