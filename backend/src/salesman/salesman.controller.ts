import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { idSchema } from '../common/validation.js';
import {
  createSalesmanSchema,
  salesmanQuerySchema,
  updateSalesmanSchema,
  type CreateSalesmanDto,
  type SalesmanQuery,
  type UpdateSalesmanDto,
} from './dto/salesman.dto.js';
import { SalesmanService } from './salesman.service.js';

@Controller('salesmen')
export class SalesmanController {
  constructor(private readonly salesmanService: SalesmanService) {}

  @Get()
  findAll(@Query({ schema: salesmanQuerySchema }) query: SalesmanQuery) {
    return this.salesmanService.findAll({
      ...(query.company_id ? { company_id: query.company_id } : {}),
      ...(query.branch_id ? { branch_id: query.branch_id } : {}),
    });
  }

  @Get(':id')
  findOne(@Param('id', { schema: idSchema }) id: number) {
    return this.salesmanService.findOneOrFail(id);
  }

  @Post()
  create(@Body({ schema: createSalesmanSchema }) body: CreateSalesmanDto) {
    return this.salesmanService.create(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateSalesmanSchema }) body: UpdateSalesmanDto,
  ) {
    return this.salesmanService.update(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.salesmanService.remove(id);
  }
}
