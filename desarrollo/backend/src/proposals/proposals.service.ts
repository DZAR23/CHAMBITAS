
import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { db } from '../prisma/db.js';

import type { CreateProposalDto } from './dto/create-proposal.dto.js';

import { ProposalTransactionService } from './proposal-transaction.service.js';

@Injectable()
export class ProposalsService {
  constructor(
    private readonly proposalTransactionService:
      ProposalTransactionService,
  ) {}

  // ==========================================
  // CREAR PROPUESTA
  // ==========================================

  async create(
    workerId: number,
    data: CreateProposalDto,
  ) {
    return this.proposalTransactionService
      .createProposal(workerId, data);
  }

  // ==========================================
  // CONSULTAR MIS PROPUESTAS
  // ==========================================

  async findMine(workerId: number) {
    return db.orm.public.Proposal
      .where({ workerId })
      .select(
        'id',
        'jobId',
        'workerId',
        'message',
        'amount',
        'status',
        'createdAt',
      )
      .all();
  }

  // ==========================================
  // CONSULTAR PROPUESTAS DE UNA CHAMBA
  // ==========================================

  async findByJob(
    jobId: number,
    clientId: number,
  ) {
    const jobs = await db.orm.public.Job
      .where({ id: jobId })
      .select('id', 'clientId', 'status')
      .limit(1)
      .all();

    const job = jobs[0];

    if (!job) {
      throw new NotFoundException(
        'La chamba no existe',
      );
    }

    if (job.clientId !== clientId) {
      throw new ForbiddenException(
        'No puedes consultar propuestas de otra persona',
      );
    }

    return db.orm.public.Proposal
      .where({ jobId })
      .select(
        'id',
        'jobId',
        'workerId',
        'message',
        'amount',
        'status',
        'createdAt',
      )
      .all();
  }

  // ==========================================
  // ACEPTAR PROPUESTA
  // ==========================================

  async accept(
    id: number,
    clientId: number,
  ) {
    return this.proposalTransactionService
      .acceptProposal(id, clientId);
  }

  // ==========================================
  // RECHAZAR PROPUESTA
  // ==========================================

  async reject(
    id: number,
    clientId: number,
  ) {
    return this.proposalTransactionService
      .rejectProposal(id, clientId);
  }
}
