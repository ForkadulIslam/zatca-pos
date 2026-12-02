import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CompanyModule } from '../company/company.module.js';
import { BranchController } from './branch.controller.js';
import { Branch } from './branch.entity.js';
import { BranchService } from './branch.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Branch]), CompanyModule],
  controllers: [BranchController],
  providers: [BranchService],
  exports: [BranchService],
})
export class BranchModule {}
