import { Module } from '@nestjs/common';
import { DatabaseModule } from './db/database.js';

@Module({
  imports: [DatabaseModule],
})
export class AppModule {}
