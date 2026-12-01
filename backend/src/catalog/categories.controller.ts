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
    @Param('id') id: string,
    @Body({ schema: updateCategorySchema }) body: UpdateCategoryDto,
  ) {
    return this.catalogService.updateCategory(id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@Param('id') id: string) {
    return this.catalogService.deleteCategory(id);
  }
}
