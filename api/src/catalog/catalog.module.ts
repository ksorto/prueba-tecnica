import { Module } from '@nestjs/common';
import { CategoriesController, ProductsController } from './catalog.controller.js';
import { CatalogService } from './catalog.service.js';

@Module({
  controllers: [ProductsController, CategoriesController],
  providers: [CatalogService],
})
export class CatalogModule {}
