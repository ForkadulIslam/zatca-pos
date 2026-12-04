import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { Repository } from 'typeorm';
import { isDuplicateEntry } from '../common/typeorm-errors.js';
import { Customer } from './customer.entity.js';
import type { CreateCustomerDto, UpdateCustomerDto } from './dto/customer.dto.js';

@Injectable()
export class CustomerService {
  constructor(
    @InjectRepository(Customer)
    private readonly customers: Repository<Customer>,
  ) {}

  findAll(): Promise<Customer[]> {
    return this.customers.find({ order: { name: 'ASC' } });
  }

  async findOneOrFail(id: number): Promise<Customer> {
    const customer = await this.customers.findOneBy({ id });
    if (!customer) {
      throw new NotFoundException(`Customer ${id} was not found`);
    }
    return customer;
  }

  async create(dto: CreateCustomerDto): Promise<Customer> {
    try {
      return await this.customers.save(
        this.customers.create({
          ...dto,
          phone: dto.phone ?? null,
          email: dto.email ?? null,
        }),
      );
    } catch (error) {
      throw this.translateWriteError(error);
    }
  }

  async update(id: number, changes: UpdateCustomerDto): Promise<Customer> {
    if (Object.keys(changes).length === 0) {
      return this.findOneOrFail(id);
    }

    try {
      const result = await this.customers.update({ id }, changes);
      if (!result.affected) {
        throw new NotFoundException(`Customer ${id} was not found`);
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw this.translateWriteError(error);
    }

    return this.findOneOrFail(id);
  }

  async remove(id: number): Promise<void> {
    const result = await this.customers.delete({ id });
    if (!result.affected) {
      throw new NotFoundException(`Customer ${id} was not found`);
    }
  }

  private translateWriteError(error: unknown): Error {
    if (isDuplicateEntry(error)) {
      return new ConflictException('Customer with this VAT number already exists');
    }
    return error instanceof Error ? error : new Error(String(error));
  }
}
