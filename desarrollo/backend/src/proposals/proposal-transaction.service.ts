
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { Pool } from 'pg';

@Injectable()
export class ProposalTransactionService {
  private readonly pool = new Pool({
    connectionString: process.env.DATABASE_URL,
  });

  async acceptProposal(
    proposalId: number,
    clientId: number,
  ) {
    const connection = await this.pool.connect();

    try {
      await connection.query('BEGIN');

      // Bloqueamos primero la chamba asociada.
      const jobResult = await connection.query(
        `
        SELECT j.id, j."clientId", j.status
        FROM "Job" j
        INNER JOIN "Proposal" p ON p."jobId" = j.id
        WHERE p.id = $1
        FOR UPDATE OF j
        `,
        [proposalId],
      );

      if (jobResult.rowCount === 0) {
        throw new NotFoundException(
          'La propuesta no existe',
        );
      }

      const job = jobResult.rows[0];

      if (job.clientId !== clientId) {
        throw new ForbiddenException(
          'No puedes aceptar propuestas de otra persona',
        );
      }

      if (job.status !== 'OPEN') {
        throw new ConflictException(
          'Esta chamba ya no está abierta',
        );
      }

      // Bloqueamos la propuesta después de la chamba.
      const proposalResult = await connection.query(
        `
        SELECT id, status, "jobId"
        FROM "Proposal"
        WHERE id = $1
        FOR UPDATE
        `,
        [proposalId],
      );

      const proposal = proposalResult.rows[0];

      if (!proposal || proposal.status !== 'PENDING') {
        throw new ConflictException(
          'La propuesta ya fue procesada',
        );
      }

      // Aceptar la propuesta seleccionada.
      await connection.query(
        `
        UPDATE "Proposal"
        SET status = 'ACCEPTED',
            "updatedAt" = NOW()
        WHERE id = $1
        `,
        [proposalId],
      );

      // Rechazar las demás propuestas pendientes.
      await connection.query(
        `
        UPDATE "Proposal"
        SET status = 'REJECTED',
            "updatedAt" = NOW()
        WHERE "jobId" = $1
          AND id <> $2
          AND status = 'PENDING'
        `,
        [job.id, proposalId],
      );

      // Marcar la chamba como contratada.
      await connection.query(
        `
        UPDATE "Job"
        SET status = 'IN_PROGRESS',
            "updatedAt" = NOW()
        WHERE id = $1
        `,
        [job.id],
      );

      await connection.query('COMMIT');

      return {
        message: 'Propuesta aceptada correctamente',
        proposalId,
        jobId: job.id,
        jobStatus: 'IN_PROGRESS',
      };
    } catch (error) {
      await connection.query('ROLLBACK');
      throw error;
    } finally {
      connection.release();
    }
  }
}
