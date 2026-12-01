import { Module } from '@nestjs/common';
import { DatabaseLifecycleService } from './database-lifecycle.service.js';

@Module({
  providers: [DatabaseLifecycleService],
})
export class DatabaseModule {}