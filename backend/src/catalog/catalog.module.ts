import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CatalogService } from './catalog.service.js';
import { CategoriesController } from './categories.controller.js';
import { Category } from './category.entity.js';
import { ProductUnitEntity } from './product-unit.entity.js';
import { Product } from './product.entity.js';
import { ProductsController } from './products.controller.js';
import { Unit } from './unit.entity.js';
import { UnitsController } from './units.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([Category, Product, Unit, ProductUnitEntity])],
  controllers: [CategoriesController, ProductsController, UnitsController],
  providers: [CatalogService],
  exports: [CatalogService],
})
export class CatalogModule {}
