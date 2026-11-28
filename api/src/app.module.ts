import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module.js';
import { DatabaseModule } from './db/database.js';
import { LoadModule } from './load/load.module.js';

@Module({
  imports: [DatabaseModule, AuthModule, LoadModule],
})
export class AppModule {}
