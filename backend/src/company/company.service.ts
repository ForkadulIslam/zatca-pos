import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import type { Repository } from 'typeorm';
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

  async findOneOrFail(id: string): Promise<Company> {
    const company = await this.companies.findOneBy({ id });
    if (!company) {
      throw new NotFoundException(`Company ${id} was not found`);
    }
    return company;
  }

  async create(dto: CreateCompanyDto): Promise<Company> {
    try {
      return await this.companies.save(
        this.companies.create({ id: `comp-${randomUUID()}`, ...dto }),
      );
    } catch (error) {
      throw this.translateWriteError(error, dto);
    }
  }

  async update(id: string, changes: UpdateCompanyDto): Promise<Company> {
    if (Object.keys(changes).length === 0) {
      return this.findOneOrFail(id);
    }

    try {
      const result = await this.companies.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Company ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw this.translateWriteError(error, changes);
    }

    return this.findOneOrFail(id);
  }

  async remove(id: string): Promise<void> {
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
        `A company with VAT number ${fields.vat_number ?? ''} or custom ID ${fields.custom_id ?? ''} already exists`.trim(),
      );
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
