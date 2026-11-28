import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { Public } from './auth.decorators.js';
import { AuthService } from './auth.service.js';

const credential = z.string().trim().min(1);

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // GET con credenciales en la URL: es el contrato del PDF. Quedan en logs e historial;
  // ver «Supuestos y decisiones» en el README.
  @Public()
  @Get('login')
  login(
    @Query('username', { schema: credential }) username: string,
    @Query('password', { schema: credential }) password: string,
  ) {
    return this.auth.login(username, password);
  }
}
