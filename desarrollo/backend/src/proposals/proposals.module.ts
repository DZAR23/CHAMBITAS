
import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';

import { ProposalsController } from './proposals.controller.js';
import { ProposalsService } from './proposals.service.js';
import { ProposalTransactionService } from './proposal-transaction.service.js';

@Module({
  imports: [
    JwtModule.register({
      secret: process.env.JWT_SECRET,
    }),
  ],
  controllers: [ProposalsController],
  providers: [
    ProposalsService,
    ProposalTransactionService,
  ],
})
export class ProposalsModule {}
