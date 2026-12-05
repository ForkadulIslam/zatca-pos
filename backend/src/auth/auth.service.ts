import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { Company } from '../company/company.entity.js';
import { hashPassword, verifyPassword } from '../common/password.js';
import { Salesman } from '../salesman/salesman.entity.js';
import type { AuthUser, JwtPayload, LoginResponse } from './auth.types.js';
import type { ChangePasswordDto } from './dto/change-password.dto.js';
import type { CompanyLoginDto, SalesmanLoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  /** Token lifetime in seconds; mirrors the JWT sign option. */
  private readonly expiresIn: number;

  constructor(
    @InjectRepository(Company)
    private readonly companies: Repository<Company>,
    @InjectRepository(Salesman)
    private readonly salesmen: Repository<Salesman>,
    private readonly jwtService: JwtService,
  ) {
    this.expiresIn = Number(process.env.JWT_EXPIRES_IN ?? 86_400);
  }

  async loginCompany({ login_id, password }: CompanyLoginDto): Promise<LoginResponse> {
    // `password` has select:false on the entity, so ask for it explicitly.
    const company = await this.companies
      .createQueryBuilder('company')
      .addSelect('company.password')
      .where('company.login_id = :loginId', { loginId: login_id })
      .getOne();

    if (!company || !verifyPassword(password, company.password)) {
      throw new UnauthorizedException('Invalid login ID or password');
    }

    return this.issueToken({
      id: company.id,
      role: 'company',
      name: company.name,
      login_id: company.login_id ?? login_id,
      company_id: company.id,
    });
  }

  async loginSalesman({ code, password }: SalesmanLoginDto): Promise<LoginResponse> {
    // Codes are unique per company and the application is single-tenant, so the
    // lowest id wins if historical rows reused a code across companies.
    const salesman = await this.salesmen
      .createQueryBuilder('salesman')
      .addSelect('salesman.password')
      .where('salesman.code = :code', { code })
      .orderBy('salesman.id', 'ASC')
      .getOne();

    if (!salesman || !verifyPassword(password, salesman.password)) {
      throw new UnauthorizedException('Invalid code or password');
    }

    return this.issueToken({
      id: salesman.id,
      role: 'salesman',
      name: salesman.name,
      code: salesman.code,
      company_id: salesman.company_id,
      branch_id: salesman.branch_id,
    });
  }

  /**
   * Replaces the signed-in account's password after the current one verifies.
   * The role comes from the bearer token, so a company admin and a salesman each
   * change their own row and never the other role's.
   */
  async changePassword(
    user: JwtPayload,
    { current_password, new_password }: ChangePasswordDto,
  ): Promise<void> {
    if (user.role === 'company') {
      // `password` has select:false on the entity, so ask for it explicitly.
      const company = await this.companies
        .createQueryBuilder('company')
        .addSelect('company.password')
        .where('company.id = :id', { id: user.sub })
        .getOne();

      if (!company || !verifyPassword(current_password, company.password)) {
        throw new UnauthorizedException('Current password is incorrect');
      }

      await this.companies.update(
        { id: company.id },
        { password: hashPassword(new_password) },
      );
      return;
    }

    const salesman = await this.salesmen
      .createQueryBuilder('salesman')
      .addSelect('salesman.password')
      .where('salesman.id = :id', { id: user.sub })
      .getOne();

    if (!salesman || !verifyPassword(current_password, salesman.password)) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    await this.salesmen.update(
      { id: salesman.id },
      { password: hashPassword(new_password) },
    );
  }

  private async issueToken(user: AuthUser): Promise<LoginResponse> {
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role,
      company_id: user.company_id,
      ...(user.role === 'salesman' ? { branch_id: user.branch_id } : {}),
    };

    return {
      access_token: await this.jwtService.signAsync(payload),
      token_type: 'Bearer',
      expires_in: this.expiresIn,
      user,
    };
  }
}
