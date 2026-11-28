import { Body, Controller, Get, HttpCode, Post, Res } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import type { Response } from 'express';
import { z } from 'zod';
import { CurrentUser, Public, type AuthUser } from './auth.decorators.js';
import { AuthService } from './auth.service.js';
import { SESSION_COOKIE, sessionCookieOptions } from './session-cookie.js';

const credentials = z.object({
  username: z.string().trim().min(1),
  password: z.string().min(1),
});

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly jwt: JwtService,
  ) {}

  // POST con las credenciales en el body, no el GET con query string del PDF: en la URL
  // quedan en logs, historial y Referer (RFC 9110 §17.9). Ver «Supuestos y decisiones» en el README.
  // Devuelve { accessToken } (contrato del PDF, para curl) y además deja el token en una cookie
  // httpOnly, que es lo que usa el Front.
  @Public()
  @Post('login')
  @HttpCode(200)
  async login(
    @Body({ schema: credentials }) { username, password }: z.infer<typeof credentials>,
    @Res({ passthrough: true }) res: Response,
  ) {
    const result = await this.auth.login(username, password);
    const { exp } = this.jwt.decode<{ exp?: number }>(result.accessToken);
    res.cookie(SESSION_COOKIE, result.accessToken, sessionCookieOptions(exp));
    return result;
  }

  /** Quién es el usuario de la sesión. El Front lo necesita porque ya no puede leer el token. */
  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return { username: user.username, role: user.role };
  }

  // Pública: cerrar sesión tiene que funcionar aunque el token ya haya vencido.
  @Public()
  @Post('logout')
  @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(SESSION_COOKIE, sessionCookieOptions());
  }
}
