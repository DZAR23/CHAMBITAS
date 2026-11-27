
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { WorkersController } from './workers.controller.js';
import { WorkersService } from './workers.service.js';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET,
    }),
  ],
  controllers: [WorkersController],
  providers: [WorkersService],
})
export class WorkersModule {}
