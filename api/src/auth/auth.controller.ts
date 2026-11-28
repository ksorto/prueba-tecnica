import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { z } from 'zod';
import { Public } from './auth.decorators.js';
import { AuthService } from './auth.service.js';

const credentials = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  // POST con las credenciales en el body, no el GET con query string del PDF: en la URL
  // quedan en logs, historial y Referer (RFC 9110 §17.9). Ver «Supuestos y decisiones» en el README.
  @Public()
  @Post('login')
  @HttpCode(200)
  login(@Body({ schema: credentials }) { username, password }: z.infer<typeof credentials>) {
    return this.auth.login(username, password);
  }
}
