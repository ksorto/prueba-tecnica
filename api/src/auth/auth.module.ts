import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthGuard } from './auth.guard.js';
import { AuthService } from './auth.service.js';

@Module({
  imports: [
    JwtModule.registerAsync({
      global: true,
      useFactory: () => {
        const secret = process.env.JWT_SECRET ?? '';
        // HS256 con un secreto corto se rompe por fuerza bruta: mejor no arrancar.
        if (Buffer.byteLength(secret) < 32) throw new Error('JWT_SECRET debe tener al menos 32 bytes');
        const expiresIn = process.env.JWT_EXPIRES_IN?.trim();
        return {
          secret,
          // Sin JWT_EXPIRES_IN el token no expira (requisito del PDF).
          signOptions: { algorithm: 'HS256' as const, ...(expiresIn ? { expiresIn: expiresIn as never } : {}) },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
