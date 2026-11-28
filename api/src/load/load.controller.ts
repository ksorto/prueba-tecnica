import { Controller, HttpCode, Post } from '@nestjs/common';
import { Public } from '../auth/auth.decorators.js';
import { LoadService } from './load.service.js';

@Controller('load')
export class LoadController {
  constructor(private readonly loadService: LoadService) {}

  // Sin token, como pide el PDF, para facilitar la instalación.
  @Public()
  @Post()
  @HttpCode(200)
  run() {
    return this.loadService.run();
  }
}
