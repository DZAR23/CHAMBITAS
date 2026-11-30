
import 'dotenv/config';

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
} from '@nestjs/common';

import { Pool } from 'pg';
import type { PoolClient } from 'pg';

import type { CreateProposalDto } from './dto/create-proposal.dto.js';

@Injectable()
export class ProposalTransactionService
  implements OnModuleDestroy
{
  private readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  // ==========================================
  // MOTOR CENTRAL DE TRANSACCIONES
  // ==========================================

  private async transaction<T>(
    operation: (connection: PoolClient) => Promise<T>,
  ): Promise<T> {
    const connection = await this.pool.connect();

    let discardConnection = false;

    try {
      await connection.query('BEGIN');

      await connection.query(
        "SET LOCAL lock_timeout = '5s'",
      );

      await connection.query(
        "SET LOCAL statement_timeout = '15s'",
      );

      const result = await operation(connection);

      await connection.query('COMMIT');

      return result;
    } catch (error: unknown) {
      try {
        await connection.query('ROLLBACK');
      } catch {
        discardConnection = true;
      }

      const code =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? error.code
          : undefined;

      if (code === '23505') {
        throw new ConflictException(
          'Ya existe un registro con estos datos',
        );
      }

      if (
        code === '55P03' ||
        code === '40001' ||
        code === '40P01' ||
        code === '57014'
      ) {
        throw new ConflictException(
          'La operación no pudo completarse. Inténtalo nuevamente',
        );
      }

      throw error;
    } finally {
      connection.release(discardConnection);
    }
  }

  // ==========================================
  // VALIDAR USUARIO ACTIVO
  // ==========================================

  private async validateActiveUser(
    connection: PoolClient,
    userId: number,
  ): Promise<void> {
    const result = await connection.query(
      `
      SELECT id, "isActive"
      FROM public."User"
      WHERE id = $1
      FOR SHARE
      `,
      [userId],
    );

    if (
      !result.rows[0] ||
      !result.rows[0].isActive
    ) {
      throw new ForbiddenException(
        'La cuenta no se encuentra activa',
      );
    }
  }

  // ==========================================
  // BLOQUEAR CHAMBA
  // ==========================================

  private async lockJob(
    connection: PoolClient,
    jobId: number,
  ) {
    const result = await connection.query(
      `
      SELECT id, "clientId", status
      FROM public."Job"
      WHERE id = $1
      FOR UPDATE
      `,
      [jobId],
    );

    if (!result.rows[0]) {
      throw new NotFoundException(
        'La chamba no existe',
      );
    }

    return result.rows[0];
  }

  // ==========================================
  // BLOQUEAR CHAMBA Y PROPUESTA
  // ==========================================

  private async lockProposal(
    connection: PoolClient,
    proposalId: number,
  ) {
    const reference = await connection.query(
      `
      SELECT "jobId"
      FROM public."Proposal"
      WHERE id = $1
      `,
      [proposalId],
    );

    if (!reference.rows[0]) {
      throw new NotFoundException(
        'La propuesta no existe',
      );
    }

    // Siempre bloquear primero la chamba.
    const job = await this.lockJob(
      connection,
      reference.rows[0].jobId,
    );

    // Después bloquear la propuesta.
    const result = await connection.query(
      `
      SELECT id, "jobId", "workerId",
             amount, status
      FROM public."Proposal"
      WHERE id = $1
        AND "jobId" = $2
      FOR UPDATE
      `,
      [proposalId, job.id],
    );

    if (!result.rows[0]) {
      throw new NotFoundException(
        'La propuesta no existe',
      );
    }

    return {
      job,
      proposal: result.rows[0],
    };
  }

  // ==========================================
  // VALIDAR PROPIETARIO Y ESTADOS
  // ==========================================

  private validateDecision(
    job: {
      clientId: number;
      status: string;
    },
    proposal: {
      status: string;
    },
    clientId: number,
  ): void {
    if (job.clientId !== clientId) {
      throw new ForbiddenException(
        'No puedes gestionar propuestas de otra persona',
      );
    }

    if (job.status !== 'OPEN') {
      throw new ConflictException(
        'Esta chamba ya no está abierta',
      );
    }

    if (proposal.status !== 'PENDING') {
      throw new ConflictException(
        'La propuesta ya fue procesada',
      );
    }
  }

  // ==========================================
  // CREAR PROPUESTA
  // ==========================================

  async createProposal(
    workerId: number,
    data: CreateProposalDto,
  ) {
    if (
      !Number.isFinite(data.amount) ||
      data.amount < 0.01
    ) {
      throw new BadRequestException(
        'El importe de la propuesta no es válido',
      );
    }

    return this.transaction(async (connection) => {
      const job = await this.lockJob(
        connection,
        data.jobId,
      );

      await this.validateActiveUser(
        connection,
        workerId,
      );

      if (job.clientId === workerId) {
        throw new ForbiddenException(
          'No puedes postular a tu propia chamba',
        );
      }

      if (job.status !== 'OPEN') {
        throw new ConflictException(
          'Esta chamba ya no recibe propuestas',
        );
      }

      const profile = await connection.query(
        `
        SELECT id, "isAvailable"
        FROM public."WorkerProfile"
        WHERE "userId" = $1
        FOR SHARE
        `,
        [workerId],
      );

      if (!profile.rows[0]) {
        throw new ForbiddenException(
          'Primero debes crear tu perfil de trabajador',
        );
      }

      if (!profile.rows[0].isAvailable) {
        throw new ForbiddenException(
          'Debes activar tu disponibilidad para postular',
        );
      }

      const existing = await connection.query(
        `
        SELECT id
        FROM public."Proposal"
        WHERE "jobId" = $1
          AND "workerId" = $2
        `,
        [data.jobId, workerId],
      );

      if (existing.rowCount) {
        throw new ConflictException(
          'Ya enviaste una propuesta a esta chamba',
        );
      }

      const result = await connection.query(
        `
        INSERT INTO public."Proposal" (
          "jobId",
          "workerId",
          message,
          amount,
          status,
          "createdAt",
          "updatedAt"
        )
        VALUES (
          $1, $2, $3, $4,
          'PENDING', NOW(), NOW()
        )
        RETURNING
          id,
          "jobId",
          "workerId",
          message,
          amount,
          status,
          "createdAt"
        `,
        [
          data.jobId,
          workerId,
          data.message?.trim() ?? null,
          data.amount,
        ],
      );

      return {
        message: 'Propuesta enviada correctamente',
        proposal: result.rows[0],
      };
    });
  }

  // ==========================================
  // ACEPTAR PROPUESTA
  // ==========================================

  async acceptProposal(
    proposalId: number,
    clientId: number,
  ) {
    return this.transaction(async (connection) => {
      const { job, proposal } =
        await this.lockProposal(
          connection,
          proposalId,
        );

      this.validateDecision(
        job,
        proposal,
        clientId,
      );

      await this.validateActiveUser(
        connection,
        clientId,
      );

      await this.validateActiveUser(
        connection,
        proposal.workerId,
      );

      const accepted = await connection.query(
        `
        UPDATE public."Proposal"
        SET status = 'ACCEPTED',
            "updatedAt" = NOW()
        WHERE id = $1
          AND status = 'PENDING'
        `,
        [proposalId],
      );

      if (accepted.rowCount !== 1) {
        throw new ConflictException(
          'La propuesta ya fue procesada',
        );
      }

      await connection.query(
        `
        UPDATE public."Proposal"
        SET status = 'REJECTED',
            "updatedAt" = NOW()
        WHERE "jobId" = $1
          AND id <> $2
          AND status = 'PENDING'
        `,
        [job.id, proposalId],
      );

      const updatedJob = await connection.query(
        `
        UPDATE public."Job"
        SET status = 'IN_PROGRESS',
            "updatedAt" = NOW()
        WHERE id = $1
          AND status = 'OPEN'
        `,
        [job.id],
      );

      if (updatedJob.rowCount !== 1) {
        throw new ConflictException(
          'No se pudo actualizar la chamba',
        );
      }

      return {
        message: 'Propuesta aceptada correctamente',
        proposalId,
        jobId: job.id,
        jobStatus: 'IN_PROGRESS',
      };
    });
  }

  // ==========================================
  // RECHAZAR PROPUESTA
  // ==========================================

  async rejectProposal(
    proposalId: number,
    clientId: number,
  ) {
    return this.transaction(async (connection) => {
      const { job, proposal } =
        await this.lockProposal(
          connection,
          proposalId,
        );

      this.validateDecision(
        job,
        proposal,
        clientId,
      );

      await this.validateActiveUser(
        connection,
        clientId,
      );

      const result = await connection.query(
        `
        UPDATE public."Proposal"
        SET status = 'REJECTED',
            "updatedAt" = NOW()
        WHERE id = $1
          AND status = 'PENDING'
        `,
        [proposalId],
      );

      if (result.rowCount !== 1) {
        throw new ConflictException(
          'La propuesta ya fue procesada',
        );
      }

      return {
        message: 'Propuesta rechazada correctamente',
        proposalId,
      };
    });
  }
}
