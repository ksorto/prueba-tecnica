import { Body, Controller, Delete, Get, Param, Patch, Post, Put } from '@nestjs/common';
import { z } from 'zod';
import { CurrentUser, Roles, type AuthUser } from '../auth/auth.decorators.js';
import {
  CatalogService,
  productInputSchema,
  productPatchSchema,
  type ProductInput,
  type ProductPatch,
} from './catalog.service.js';

const id = z.coerce.number().int().positive();

@Controller('products')
export class ProductsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list() {
    return this.catalog.listProducts();
  }

  @Get(':id')
  get(@Param('id', { schema: id }) productId: number) {
    return this.catalog.getProduct(productId);
  }

  @Roles('admin')
  @Post()
  create(@Body({ schema: productInputSchema }) body: ProductInput, @CurrentUser() user: AuthUser) {
    return this.catalog.createProduct(body, user);
  }

  // PUT exige los obligatorios (regla del PDF al editar); PATCH acepta cambios parciales.
  @Roles('admin')
  @Put(':id')
  replace(
    @Param('id', { schema: id }) productId: number,
    @Body({ schema: productInputSchema }) body: ProductInput,
    @CurrentUser() user: AuthUser,
  ) {
    return this.catalog.updateProduct(productId, body, user);
  }

  @Roles('admin')
  @Patch(':id')
  update(
    @Param('id', { schema: id }) productId: number,
    @Body({ schema: productPatchSchema }) body: ProductPatch,
    @CurrentUser() user: AuthUser,
  ) {
    return this.catalog.updateProduct(productId, body, user);
  }

  // Solo DELETE, no el GET /:id/delete del PDF: un GET no debe cambiar estado y lo puede disparar
  // un prefetch o un crawler (RFC 9110 §9.2.1). Ver «Supuestos y decisiones» en el README.
  @Roles('admin')
  @Delete(':id')
  remove(@Param('id', { schema: id }) productId: number) {
    return this.catalog.deleteProduct(productId);
  }
}

@Controller('categories')
export class CategoriesController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list() {
    return this.catalog.listCategories();
  }

  @Get(':categoryCode/subcategories')
  subcategories(@Param('categoryCode', { schema: z.string().trim().toUpperCase() }) categoryCode: string) {
    return this.catalog.listSubcategories(categoryCode);
  }
}
