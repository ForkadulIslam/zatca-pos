import { Body, Controller, Param, Post, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard, type AuthenticatedRequest } from '../auth/jwt-auth.guard.js';
import { BranchService } from '../branch/branch.service.js';
import { idSchema } from '../common/validation.js';
import { matchBranchSchema, type MatchBranchDto } from './dto/match-branch.dto.js';
import { ZatcaVerificationService } from './zatca-verification.service.js';
import { ZatcaService } from './zatca.service.js';

@Controller('zatca')
@UseGuards(JwtAuthGuard)
export class ZatcaController {
  constructor(
    private readonly zatcaService: ZatcaService,
    private readonly verificationService: ZatcaVerificationService,
    private readonly branchService: BranchService,
  ) {}

  /**
   * Finds the ZATCA unit id of a branch product key and saves it on the branch.
   * Later verify calls read the unit id from the branch, not from the browser.
   */
  @Post('match-branch')
  async matchBranch(@Body({ schema: matchBranchSchema }) body: MatchBranchDto) {
    const match = await this.zatcaService.matchBranch(body.branch_product_key);
    const branch = await this.branchService.saveZatcaLink(
      body.branch_id,
      match.id,
      body.branch_product_key,
    );
    return {
      ...match,
      branch_id: branch.id,
      branch_name: branch.name,
      unit_id: branch.zatca_unit_id,
      matched_at: branch.zatca_matched_at,
    };
  }

  /** Sends one stored invoice to the engine, using its branch device. */
  @Post('invoices/:id/verify')
  verifyInvoice(@Param('id', { schema: idSchema }) id: number) {
    return this.verificationService.verify(id);
  }

  /** Sends one stored purchase to the engine, using the user's branch device. */
  @Post('purchases/:id/verify')
  verifyPurchase(
    @Param('id', { schema: idSchema }) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.verifyPurchase(id, request.user);
  }

  /** Sends one purchase return to the engine as a credit note. */
  @Post('purchase-returns/:id/verify')
  verifyPurchaseReturn(
    @Param('id', { schema: idSchema }) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.verificationService.verifyPurchaseReturn(id, request.user);
  }
}
