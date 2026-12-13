import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { ZatcaController } from './zatca.controller.js';
import { ZatcaService } from './zatca.service.js';

@Module({
  imports: [AuthModule],
  controllers: [ZatcaController],
  providers: [ZatcaService],
  exports: [ZatcaService],
})
export class ZatcaModule {}
