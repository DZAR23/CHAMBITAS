import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { db } from '../prisma/db.js';

import type { CreateProposalDto } from './dto/create-proposal.dto.js';

import { ProposalTransactionService } from './proposal-transaction.service.js';

const proposalSelect = {
  id: true,
  jobId: true,
  workerId: true,
  message: true,
  amount: true,
  status: true,
  createdAt: true,
} as const;

@Injectable()
export class ProposalsService {
  constructor(
    private readonly proposalTransactionService:
      ProposalTransactionService,
  ) {}

  // =====================================
  // CREAR PROPUESTA
  // =====================================

  async create(
    workerId: number,
    data: CreateProposalDto,
  ) {
    return this.proposalTransactionService
      .createProposal(workerId, data);
  }

  // =====================================
  // CONSULTAR MIS PROPUESTAS
  // =====================================

  async findMine(workerId: number) {
    return db.proposal.findMany({
      where: { workerId },
      select: proposalSelect,
    });
  }

  // =====================================
  // CONSULTAR PROPUESTAS DE UNA CHAMBA
  // =====================================

  async findByJob(
    jobId: number,
    clientId: number,
  ) {
    const job = await db.job.findUnique({
      where: {
        id: jobId,
      },
      select: {
        id: true,
        clientId: true,
        status: true,
      },
    });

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

    return db.proposal.findMany({
      where: { jobId },
      select: proposalSelect,
    });
  }

  // =====================================
  // ACEPTAR PROPUESTA
  // =====================================

  async accept(
    id: number,
    clientId: number,
  ) {
    return this.proposalTransactionService
      .acceptProposal(id, clientId);
  }

  // =====================================
  // RECHAZAR PROPUESTA
  // =====================================

  async reject(
    id: number,
    clientId: number,
  ) {
    return this.proposalTransactionService
      .rejectProposal(id, clientId);
  }
}
