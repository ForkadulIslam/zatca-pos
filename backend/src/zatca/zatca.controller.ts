import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import { matchBranchSchema, type MatchBranchDto } from './dto/match-branch.dto.js';
import { ZatcaService } from './zatca.service.js';

@Controller('zatca')
@UseGuards(JwtAuthGuard)
export class ZatcaController {
  constructor(private readonly zatcaService: ZatcaService) {}

  @Post('match-branch')
  matchBranch(@Body({ schema: matchBranchSchema }) body: MatchBranchDto) {
    return this.zatcaService.matchBranch(body.branch_product_key);
  }
}
