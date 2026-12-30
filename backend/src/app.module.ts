import { Module } from '@nestjs/common';
import { AccountLinksModule } from './account-links/account-links.module.js';
import { AccountTransactionDetailsModule } from './account-transaction-details/account-transaction-details.module.js';
import { AccountsModule } from './accounts/accounts.module.js';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { BranchModule } from './branch/branch.module.js';
import { CustomerBalanceModule } from './customer-balance/customer-balance.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { CompanyModule } from './company/company.module.js';
import { CustomerModule } from './customer/customer.module.js';
import { DatabaseModule } from './database/database.module.js';
import { InvoicesModule } from './invoices/invoices.module.js';
import { PurchasesModule } from './purchases/purchases.module.js';
import { QuotationsModule } from './quotations/quotations.module.js';
import { ReceiptVouchersModule } from './receipt-vouchers/receipt-vouchers.module.js';
import { PaymentVouchersModule } from './payment-vouchers/payment-vouchers.module.js';
import { SalesmanModule } from './salesman/salesman.module.js';
import { SupplierBalanceModule } from './supplier-balance/supplier-balance.module.js';
import { SupplierModule } from './supplier/supplier.module.js';
import { ZatcaModule } from './zatca/zatca.module.js';

@Module({
  imports: [
    DatabaseModule,
    AccountLinksModule,
    AccountTransactionDetailsModule,
    AccountsModule,
    AuthModule,
    CatalogModule,
    InvoicesModule,
    PurchasesModule,
    QuotationsModule,
    ReceiptVouchersModule,
    PaymentVouchersModule,
    CompanyModule,
    BranchModule,
    CustomerBalanceModule,
    CustomerModule,
    SalesmanModule,
    SupplierBalanceModule,
    SupplierModule,
    ZatcaModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
