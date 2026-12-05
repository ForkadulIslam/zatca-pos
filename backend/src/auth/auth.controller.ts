import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service.js';
import {
  companyLoginSchema,
  salesmanLoginSchema,
  type CompanyLoginDto,
  type SalesmanLoginDto,
} from './dto/login.dto.js';
import { JwtAuthGuard, type AuthenticatedRequest } from './jwt-auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /** Company administrator login (`company_info.login_id` + password). */
  @Post('login/company')
  @HttpCode(HttpStatus.OK)
  loginCompany(@Body({ schema: companyLoginSchema }) body: CompanyLoginDto) {
    return this.authService.loginCompany(body);
  }

  /** Salesman login (`salesman_info.code` + password). */
  @Post('login/salesman')
  @HttpCode(HttpStatus.OK)
  loginSalesman(@Body({ schema: salesmanLoginSchema }) body: SalesmanLoginDto) {
    return this.authService.loginSalesman(body);
  }

  /** Echoes the claims of the bearer token, useful for session restore. */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return request.user;
  }
}
