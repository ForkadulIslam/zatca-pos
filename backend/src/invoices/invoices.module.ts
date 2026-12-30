import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BranchModule } from '../branch/branch.module.js';
import { CatalogModule } from '../catalog/catalog.module.js';
import { SalesmanModule } from '../salesman/salesman.module.js';
import { AccountLink } from '../account-links/account-link.entity.js';
import { AccountTransactionDetail } from '../account-transaction-details/account-transaction-detail.entity.js';
import { InvoiceDetailEntity } from './invoice-detail.entity.js';
import { InvoiceEntity } from './invoice.entity.js';
import { InvoiceReturnDetailEntity } from './invoice-return-detail.entity.js';
import { CustomerBalance } from '../customer-balance/customer-balance.entity.js';
import { InvoicesController } from './invoices.controller.js';
import { InvoicesService } from './invoices.service.js';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      InvoiceEntity,
      InvoiceDetailEntity,
      InvoiceReturnDetailEntity,
      AccountLink,
      AccountTransactionDetail,
      CustomerBalance,
    ]),
    CatalogModule,
    SalesmanModule,
    BranchModule,
  ],
  controllers: [InvoicesController],
  providers: [InvoicesService],
})
export class InvoicesModule {}
