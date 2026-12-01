import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AuthModule } from './auth/auth.module.js';
import { CatalogModule } from './catalog/catalog.module.js';
import { DatabaseModule } from './database/database.module.js';
import { InvoicesModule } from './invoices/invoices.module.js';

@Module({
  imports: [DatabaseModule, AuthModule, CatalogModule, InvoicesModule],
  controllers: [AppController],
})
export class AppModule {}
