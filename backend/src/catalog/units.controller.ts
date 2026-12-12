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
import { CatalogService } from './catalog.service.js';
import {
  createUnitSchema,
  updateUnitSchema,
  type CreateUnitDto,
  type UpdateUnitDto,
} from './dto/unit.dto.js';

@Controller('units')
export class UnitsController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  findAll() {
    return this.catalogService.getUnits();
  }

  @Post()
  create(@Body({ schema: createUnitSchema }) body: CreateUnitDto) {
    return this.catalogService.createUnit(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateUnitSchema }) body: UpdateUnitDto,
  ) {
    return this.catalogService.updateUnit(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.catalogService.deleteUnit(id);
  }
}
