import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { hashPassword } from '../common/password.js';
import { isDuplicateEntry, isForeignKeyViolation } from '../common/typeorm-errors.js';
import { Company } from './company.entity.js';
import type { CreateCompanyDto, UpdateCompanyDto } from './dto/company.dto.js';

@Injectable()
export class CompanyService {
  constructor(
    @InjectRepository(Company)
    private readonly companies: Repository<Company>,
  ) {}

  findAll(): Promise<Company[]> {
    return this.companies.find({ order: { name: 'ASC' } });
  }

  async findOneOrFail(id: number): Promise<Company> {
    const company = await this.companies.findOneBy({ id });
    if (!company) {
      throw new NotFoundException(`Company ${id} was not found`);
    }
    return company;
  }

  async create(dto: CreateCompanyDto): Promise<Company> {
    try {
      const created = await this.companies.save(
        this.companies.create({ ...dto, password: hashPassword(dto.password) }),
      );
      // Re-read so the password hash never lands in an API response.
      return this.findOneOrFail(created.id);
    } catch (error) {
      throw this.translateWriteError(error, dto);
    }
  }

  async update(id: number, changes: UpdateCompanyDto): Promise<Company> {
    if (Object.keys(changes).length === 0) {
      return this.findOneOrFail(id);
    }

    const updates: UpdateCompanyDto = changes.password
      ? { ...changes, password: hashPassword(changes.password) }
      : changes;

    try {
      const result = await this.companies.update({ id }, updates);
      if (!result.affected) {
        throw new NotFoundException(`Company ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw this.translateWriteError(error, updates);
    }

    return this.findOneOrFail(id);
  }

  async remove(id: number): Promise<void> {
    try {
      const result = await this.companies.delete({ id });
      if (!result.affected) {
        throw new NotFoundException(`Company ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (isForeignKeyViolation(error)) {
        throw new ConflictException('Company still has branches or salesmen');
      }
      throw error;
    }
  }

  private translateWriteError(error: unknown, fields: UpdateCompanyDto): Error {
    if (isDuplicateEntry(error)) {
      return new ConflictException(
        `A company with VAT number ${fields.vat_number ?? ''}, custom ID ${fields.custom_id ?? ''} or login ID ${fields.login_id ?? ''} already exists`.trim(),
      );
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
