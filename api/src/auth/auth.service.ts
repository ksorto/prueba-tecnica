import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { JwtService } from '@nestjs/jwt';
import { eq } from 'drizzle-orm';
import type { Database } from '../db/database.js';
import { appUser } from '../db/schema.js';
import type { AuthUser } from './auth.decorators.js';
import { verifyPassword } from './password.js';

@Injectable()
export class AuthService {
  constructor(
    @InjectDrizzle() private readonly db: Database,
    private readonly jwt: JwtService,
  ) {}

  async login(username: string, password: string): Promise<{ accessToken: string }> {
    const [found] = await this.db.select().from(appUser).where(eq(appUser.username, username));
    // Se verifica el hash aunque el usuario no exista (hash señuelo) y el mensaje es el mismo
    // en ambos casos: ni el tiempo ni el texto revelan qué usuarios existen.
    const valid = await verifyPassword(password, found?.passwordHash);
    if (!found || !valid) throw new UnauthorizedException('Usuario o contraseña incorrectos');

    const accessToken = await this.jwt.signAsync({ sub: found.id, username: found.username, role: found.role });
    return { accessToken };
  }

  async hasUsers(): Promise<boolean> {
    const [any] = await this.db.select({ id: appUser.id }).from(appUser).limit(1);
    return any !== undefined;
  }

  async findUser(id: number): Promise<AuthUser | undefined> {
    const [found] = await this.db
      .select({ id: appUser.id, username: appUser.username, role: appUser.role })
      .from(appUser)
      .where(eq(appUser.id, id));
    return found;
  }
}
