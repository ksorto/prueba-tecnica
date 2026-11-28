import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { IS_PUBLIC, PUBLIC_UNTIL_SEEDED, ROLES, type AuthUser, type Role } from './auth.decorators.js';
import { SESSION_COOKIE } from './session-cookie.js';

/**
 * Guard global: autentica (401) y autoriza por rol (403).
 * El token se acepta en `Authorization: Bearer` (estándar), en el campo `token` del body
 * (lo pide el PDF para crear, editar y eliminar) o en la cookie httpOnly de la sesión (la usa el Front).
 * Se valida SIEMPRE con el secreto del servidor; el header X-Jwt-Secret que envía el Front se ignora.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly jwt: JwtService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const targets = [ctx.getHandler(), ctx.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_UNTIL_SEEDED, targets) && !(await this.auth.hasUsers())) {
      return true;
    }

    const request = ctx.switchToHttp().getRequest<Request & { user?: AuthUser }>();
    const token = extractToken(request);
    if (!token) throw new UnauthorizedException('Falta el token de acceso');

    let payload: { sub: number };
    try {
      payload = await this.jwt.verifyAsync(token, { algorithms: ['HS256'] });
    } catch {
      throw new UnauthorizedException('Token inválido');
    }

    // El rol se lee de la BD en cada request: un cambio de rol o un usuario borrado aplica al instante.
    const user = await this.auth.findUser(payload.sub);
    if (!user) throw new UnauthorizedException('Token inválido');
    request.user = user;

    // Sin @Roles: las lecturas quedan para cualquier usuario autenticado y las escrituras solo para
    // admin. Así una ruta nueva que se olvide del decorador nace cerrada, no abierta.
    const isRead = request.method === 'GET' || request.method === 'HEAD';
    const roles =
      this.reflector.getAllAndOverride<Role[] | undefined>(ROLES, targets) ?? (isRead ? undefined : ['admin']);
    if (roles && !roles.includes(user.role)) {
      throw new ForbiddenException('Tu rol no tiene permiso para esta acción');
    }
    return true;
  }
}

function extractToken(request: Request): string | undefined {
  const [scheme, value] = request.headers.authorization?.split(' ') ?? [];
  if (scheme === 'Bearer' && value) return value;
  const bodyToken: unknown = request.body?.token;
  if (typeof bodyToken === 'string' && bodyToken) return bodyToken;
  return readCookie(request.headers.cookie, SESSION_COOKIE);
}

function readCookie(header: string | undefined, name: string): string | undefined {
  for (const pair of header?.split(';') ?? []) {
    const [key, ...value] = pair.trim().split('=');
    if (key === name && value.length) return decodeURIComponent(value.join('='));
  }
  return undefined;
}
