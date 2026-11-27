
import {
  BadRequestException,
  ConflictException,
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
    private readonly proposalTransactionService: ProposalTransactionService,
  ) {}

  // ==========================================
  // OBTENER CHAMBA POR ID
  // ==========================================
  private async getJob(jobId: number) {
    const jobs = await db.orm.public.Job
      .where({ id: jobId })
      .select('id', 'clientId', 'status')
      .limit(1)
      .all();

    if (!jobs[0]) {
      throw new NotFoundException(
        'La chamba no existe',
      );
    }

    return jobs[0];
  }

  // ==========================================
  // OBTENER PROPUESTA POR ID
  // ==========================================
  private async getProposal(id: number) {
    const proposals = await db.orm.public.Proposal
      .where({ id })
      .select(
        'id',
        'jobId',
        'workerId',
        'message',
        'amount',
        'status',
        'createdAt',
      )
      .limit(1)
      .all();

    if (!proposals[0]) {
      throw new NotFoundException(
        'La propuesta no existe',
      );
    }

    return proposals[0];
  }

  // ==========================================
  // CREAR PROPUESTA
  // ==========================================
  async create(
    workerId: number,
    data: CreateProposalDto,
  ) {
    const job = await this.getJob(data.jobId);

    // Impedir postular a una chamba propia
    if (job.clientId === workerId) {
      throw new ForbiddenException(
        'No puedes postular a tu propia chamba',
      );
    }

    // Verificar que la chamba esté abierta
    if (job.status !== 'OPEN') {
      throw new BadRequestException(
        'Esta chamba ya no recibe propuestas',
      );
    }

    // Verificar perfil de trabajador
    const profiles = await db.orm.public.WorkerProfile
      .where({ userId: workerId })
      .select('id', 'isAvailable')
      .limit(1)
      .all();

    if (!profiles[0]) {
      throw new ForbiddenException(
        'Primero debes crear tu perfil de trabajador',
      );
    }

    // Verificar disponibilidad
    if (!profiles[0].isAvailable) {
      throw new ForbiddenException(
        'Debes activar tu disponibilidad para postular',
      );
    }

    // Impedir propuestas duplicadas
    const existing = await db.orm.public.Proposal
      .where({
        jobId: data.jobId,
        workerId,
      })
      .select('id')
      .limit(1)
      .all();

    if (existing.length > 0) {
      throw new ConflictException(
        'Ya enviaste una propuesta a esta chamba',
      );
    }

    // Registrar propuesta
    const proposal = await db.orm.public.Proposal
      .select(
        'id',
        'jobId',
        'workerId',
        'message',
        'amount',
        'status',
        'createdAt',
      )
      .create({
        jobId: data.jobId,
        workerId,
        amount: data.amount,
        message: data.message?.trim() ?? null,
        status: 'PENDING',
      });

    return {
      message: 'Propuesta enviada correctamente',
      proposal,
    };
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
    const job = await this.getJob(jobId);

    // Solo el propietario puede ver propuestas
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
  // ACEPTAR PROPUESTA CON TRANSACCIÓN
  // ==========================================
  async accept(
    id: number,
    clientId: number,
  ) {
    return this.proposalTransactionService.acceptProposal(
      id,
      clientId,
    );
  }

  // ==========================================
  // RECHAZAR PROPUESTA
  // ==========================================
  async reject(
    id: number,
    clientId: number,
  ) {
    const proposal = await this.getProposal(id);
    const job = await this.getJob(proposal.jobId);

    // Validar propietario
    if (job.clientId !== clientId) {
      throw new ForbiddenException(
        'Solo el cliente propietario puede rechazar',
      );
    }

    // Validar estado de la chamba
    if (job.status !== 'OPEN') {
      throw new ConflictException(
        'Esta chamba ya no está abierta',
      );
    }

    // Validar estado de la propuesta
    if (proposal.status !== 'PENDING') {
      throw new ConflictException(
        'Esta propuesta ya fue procesada',
      );
    }

    // Rechazar propuesta
    await db.orm.public.Proposal
      .where({ id })
      .update({
        status: 'REJECTED',
      });

    return {
      message: 'Propuesta rechazada correctamente',
      proposalId: id,
    };
  }
}
