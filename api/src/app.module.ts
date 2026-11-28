import { Module } from '@nestjs/common';
import { DatabaseModule } from './db/database.js';
import { LoadModule } from './load/load.module.js';

@Module({
  imports: [DatabaseModule, LoadModule],
})
export class AppModule {}
