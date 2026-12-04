import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import { CustomerService } from './customer.service.js';
import {
  createCustomerSchema,
  updateCustomerSchema,
  type CreateCustomerDto,
  type UpdateCustomerDto,
} from './dto/customer.dto.js';

@Controller('customers')
export class CustomerController {
  constructor(private readonly customerService: CustomerService) {}

  @Get()
  findAll() {
    return this.customerService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.customerService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createCustomerSchema }) body: CreateCustomerDto) {
    return this.customerService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateCustomerSchema }) body: UpdateCustomerDto,
  ) {
    return this.customerService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.customerService.remove(id);
  }
}
