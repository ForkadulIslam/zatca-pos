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
  createCategorySchema,
  updateCategorySchema,
  type CreateCategoryDto,
  type UpdateCategoryDto,
} from './dto/category.dto.js';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly catalogService: CatalogService) {}

  @Get()
  findAll() {
    return this.catalogService.getCategories();
  }

  @Post()
  create(@Body({ schema: createCategorySchema }) body: CreateCategoryDto) {
    return this.catalogService.createCategory(body);
  }

  @Patch(':id')
  update(
    @Param('id', { schema: idSchema }) id: number,
    @Body({ schema: updateCategorySchema }) body: UpdateCategoryDto,
  ) {
    return this.catalogService.updateCategory(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id', { schema: idSchema }) id: number) {
    return this.catalogService.deleteCategory(id);
  }
}
