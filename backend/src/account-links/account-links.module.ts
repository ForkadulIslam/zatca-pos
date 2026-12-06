import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AccountLink } from './account-link.entity.js';
import { AccountLinksController } from './account-links.controller.js';
import { AccountLinksService } from './account-links.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([AccountLink])],
  controllers: [AccountLinksController],
  providers: [AccountLinksService],
  exports: [AccountLinksService],
})
export class AccountLinksModule {}
