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
import { SupplierService } from './supplier.service.js';
import {
  createSupplierSchema,
  updateSupplierSchema,
  type CreateSupplierDto,
  type UpdateSupplierDto,
} from './dto/supplier.dto.js';

@Controller('suppliers')
export class SupplierController {
  constructor(private readonly supplierService: SupplierService) {}

  @Get()
  findAll() {
    return this.supplierService.findAll();
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.supplierService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createSupplierSchema }) body: CreateSupplierDto) {
    return this.supplierService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateSupplierSchema }) body: UpdateSupplierDto,
  ) {
    return this.supplierService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.supplierService.remove(id);
  }
}
