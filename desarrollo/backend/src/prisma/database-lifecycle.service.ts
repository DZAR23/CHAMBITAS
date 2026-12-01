import {
  Injectable,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';

import { db } from './db.js';

@Injectable()
export class DatabaseLifecycleService
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    await db.$connect();
  }

  async onModuleDestroy() {
    await db.$disconnect();
  }
}