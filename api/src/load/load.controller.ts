import { Controller, HttpCode, Post } from '@nestjs/common';
import { PublicUntilSeeded } from '../auth/auth.decorators.js';
import { LoadService } from './load.service.js';

@Controller('load')
export class LoadController {
  constructor(private readonly loadService: LoadService) {}

  // Sin token mientras la BD no tenga usuarios, como pide el PDF para facilitar la instalación.
  // Después solo admin: si fuera pública siempre, cualquiera reinsertaría los productos que el
  // admin eliminó (la carga vuelve a escribir las filas del CSV que falten).
  @PublicUntilSeeded()
  @Post()
  @HttpCode(200)
  run() {
    return this.loadService.run();
  }
}
