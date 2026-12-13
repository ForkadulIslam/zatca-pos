import { Body, Controller, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { idSchema } from '../common/validation.js';
import { matchBranchSchema, type MatchBranchDto } from './dto/match-branch.dto.js';
import { verifyInvoiceSchema, type VerifyInvoiceDto } from './dto/verify-invoice.dto.js';
import { ZatcaVerificationService } from './zatca-verification.service.js';
import { ZatcaService } from './zatca.service.js';

@Controller('zatca')
@UseGuards(JwtAuthGuard)
export class ZatcaController {
  constructor(
    private readonly zatcaService: ZatcaService,
    private readonly verificationService: ZatcaVerificationService,
  ) {}

  @Post('match-branch')
  matchBranch(@Body({ schema: matchBranchSchema }) body: MatchBranchDto) {
    return this.zatcaService.matchBranch(body.branch_product_key);
  }

  /** Sends one stored invoice to the engine as a simplified tax invoice. */
  @Post('invoices/:id/verify')
  verifyInvoice(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: verifyInvoiceSchema }) body: VerifyInvoiceDto,
  ) {
    return this.verificationService.verify(id, body.unit_id);
  }
}
