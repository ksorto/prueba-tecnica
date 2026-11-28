import { Controller, HttpCode, Post } from '@nestjs/common';
import { LoadService } from './load.service.js';

@Controller('load')
export class LoadController {
  constructor(private readonly loadService: LoadService) {}

  // Sin token, como pide el PDF, para facilitar la instalación.
  @Post()
  @HttpCode(200)
  run() {
    return this.loadService.run();
  }
}
