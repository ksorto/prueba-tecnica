import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';

export type Role = 'admin' | 'manager';

export interface AuthUser {
  id: number;
  username: string;
  role: Role;
}

export const IS_PUBLIC = 'isPublic';
export const PUBLIC_UNTIL_SEEDED = 'publicUntilSeeded';
export const ROLES = 'roles';

/** Ruta sin token (login, logout, health). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/** Sin token solo mientras no exista ningún usuario (la instalación); después aplica el guard normal. */
export const PublicUntilSeeded = () => SetMetadata(PUBLIC_UNTIL_SEEDED, true);

/** Roles que pueden usar la ruta. Sin decorador: GET para cualquier autenticado, el resto solo admin. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES, roles);

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): AuthUser => ctx.switchToHttp().getRequest().user,
);
