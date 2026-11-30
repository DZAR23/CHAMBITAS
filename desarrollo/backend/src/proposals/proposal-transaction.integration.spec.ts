
import 'dotenv/config';

import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from 'vitest';

import { Pool } from 'pg';

import type {
  ProposalTransactionService,
} from './proposal-transaction.service.js';

const TEST_DATABASE =
  'chambitas_restore_20261127162236';

const enabled =
  process.env.CHAMBITAS_INTEGRATION_TEST === '1';

describe.skipIf(!enabled)(
  'ProposalTransactionService - PostgreSQL real',
  () => {
    let pool: Pool;
    let service: ProposalTransactionService;

    let originalUrl: string | undefined;
    let worker3: number;

    const clientId = 1;
    const workerId = 2;

    const createdJobs: number[] = [];

    beforeAll(async () => {
      originalUrl = process.env.DATABASE_URL;

      if (!originalUrl) {
        throw new Error('DATABASE_URL no configurada');
      }

      const url = new URL(originalUrl);

      // Protección contra uso accidental de producción.
      if (
        !['localhost', '127.0.0.1'].includes(
          url.hostname,
        ) ||
        url.port !== '5433'
      ) {
        throw new Error(
          'Las pruebas requieren PostgreSQL local',
        );
      }

      url.pathname = `/${TEST_DATABASE}`;

      process.env.DATABASE_URL = url.toString();

      pool = new Pool({
        connectionString: url.toString(),
        max: 5,
      });

      const database = await pool.query(
        'SELECT current_database() AS name',
      );

      if (
        database.rows[0].name !== TEST_DATABASE
      ) {
        throw new Error(
          'Base de pruebas incorrecta',
        );
      }

      const module = await import(
        './proposal-transaction.service.js'
      );

      service =
        new module.ProposalTransactionService();

      // Trabajador adicional exclusivo para pruebas.
      const user = await pool.query(
        `
        INSERT INTO public."User" (
          email,
          "passwordHash",
          "fullName",
          role,
          "isActive",
          "createdAt",
          "updatedAt"
        )
        VALUES (
          $1,
          'TEST_ONLY_INVALID_HASH',
          'Trabajador de concurrencia',
          'CLIENT',
          true,
          NOW(),
          NOW()
        )
        RETURNING id
        `,
        [
          `tx-test-${Date.now()}@example.invalid`,
        ],
      );

      worker3 = user.rows[0].id;

      await pool.query(
        `
        INSERT INTO public."WorkerProfile" (
          "userId",
          city,
          "isAvailable"
        )
        VALUES ($1, 'Trujillo', true)
        `,
        [worker3],
      );
    }, 30000);

    afterAll(async () => {
      try {
        if (service) {
          await service.onModuleDestroy();
        }

        if (pool) {
          if (createdJobs.length > 0) {
            await pool.query(
              `
              DELETE FROM public."Proposal"
              WHERE "jobId" = ANY($1::int[])
              `,
              [createdJobs],
            );

            await pool.query(
              `
              DELETE FROM public."Job"
              WHERE id = ANY($1::int[])
              `,
              [createdJobs],
            );
          }

          if (worker3) {
            await pool.query(
              `
              DELETE FROM public."WorkerProfile"
              WHERE "userId" = $1
              `,
              [worker3],
            );

            await pool.query(
              `
              DELETE FROM public."User"
              WHERE id = $1
              `,
              [worker3],
            );
          }
        }
      } finally {
        try {
          if (pool) {
            await pool.end();
          }
        } finally {
          if (originalUrl === undefined) {
            delete process.env.DATABASE_URL;
          } else {
            process.env.DATABASE_URL =
              originalUrl;
          }
        }
      }
    }, 30000);

    async function createJob() {
      const result = await pool.query(
        `
        INSERT INTO public."Job" (
          title,
          description,
          category,
          budget,
          city,
          status,
          "clientId",
          "createdAt",
          "updatedAt"
        )
        VALUES (
          'TX TEST',
          'Prueba automatizada de concurrencia',
          'TEST',
          100,
          'Trujillo',
          'OPEN',
          $1,
          NOW(),
          NOW()
        )
        RETURNING id
        `,
        [clientId],
      );

      const id = result.rows[0].id;

      createdJobs.push(id);

      return id;
    }

    async function propose(
      jobId: number,
      worker = workerId,
    ) {
      const result =
        await service.createProposal(worker, {
          jobId,
          amount: 100,
          message: 'Propuesta de prueba',
        });

      return result.proposal;
    }

    async function getState(jobId: number) {
      const job = await pool.query(
        `
        SELECT status
        FROM public."Job"
        WHERE id = $1
        `,
        [jobId],
      );

      const proposals = await pool.query(
        `
        SELECT id, status, "workerId"
        FROM public."Proposal"
        WHERE "jobId" = $1
        ORDER BY id
        `,
        [jobId],
      );

      return {
        jobStatus: job.rows[0].status,
        proposals: proposals.rows,
      };
    }

    function expectOneSuccess(
      results: PromiseSettledResult<unknown>[],
    ) {
      expect(
        results.filter(
          (r) => r.status === 'fulfilled',
        ),
      ).toHaveLength(1);

      const rejected = results.filter(
        (r) => r.status === 'rejected',
      );

      expect(rejected).toHaveLength(1);

      if (rejected[0].status === 'rejected') {
        expect(
          rejected[0].reason.getStatus(),
        ).toBe(409);
      }
    }

    // TX01
    it('crea una propuesta valida', async () => {
      const jobId = await createJob();
      const proposal = await propose(jobId);

      expect(proposal.status).toBe('PENDING');
      expect(proposal.amount).toBe(100);

      const state = await getState(jobId);

      expect(state.jobStatus).toBe('OPEN');
      expect(state.proposals).toHaveLength(1);
    });

    // TX02
    it('impide propuestas duplicadas simultaneas',
      async () => {
        const jobId = await createJob();

        const results = await Promise.allSettled([
          propose(jobId),
          propose(jobId),
        ]);

        expectOneSuccess(results);

        const state = await getState(jobId);

        expect(state.proposals).toHaveLength(1);
        expect(state.proposals[0].status)
          .toBe('PENDING');
      },
    );

    // TX03
    it('impide dos aceptaciones simultaneas',
      async () => {
        const jobId = await createJob();

        const a = await propose(jobId);
        const b = await propose(jobId, worker3);

        const results = await Promise.allSettled([
          service.acceptProposal(a.id, clientId),
          service.acceptProposal(b.id, clientId),
        ]);

        expectOneSuccess(results);

        const state = await getState(jobId);

        expect(state.jobStatus)
          .toBe('IN_PROGRESS');

        expect(
          state.proposals.map(
            (p) => p.status,
          ).sort(),
        ).toEqual([
          'ACCEPTED',
          'REJECTED',
        ]);
      },
    );

    // TX04
    it('coordina aceptacion y rechazo simultaneos',
      async () => {
        const jobId = await createJob();
        const proposal = await propose(jobId);

        const results = await Promise.allSettled([
          service.acceptProposal(
            proposal.id,
            clientId,
          ),
          service.rejectProposal(
            proposal.id,
            clientId,
          ),
        ]);

        expectOneSuccess(results);

        const state = await getState(jobId);

        const accepted =
          results[0].status === 'fulfilled';

        expect(state.proposals[0].status)
          .toBe(
            accepted ? 'ACCEPTED' : 'REJECTED',
          );

        expect(state.jobStatus)
          .toBe(
            accepted ? 'IN_PROGRESS' : 'OPEN',
          );
      },
    );

    // TX05
    it('impide propuestas pendientes en trabajos cerrados',
      async () => {
        const jobId = await createJob();
        const proposal = await propose(jobId);

        const results = await Promise.allSettled([
          service.acceptProposal(
            proposal.id,
            clientId,
          ),
          propose(jobId, worker3),
        ]);

        expect(results[0].status)
          .toBe('fulfilled');

        if (results[1].status === 'rejected') {
          expect(
            results[1].reason.getStatus(),
          ).toBe(409);
        }

        const state = await getState(jobId);

        expect(state.jobStatus)
          .toBe('IN_PROGRESS');

        expect(
          state.proposals.filter(
            (p) => p.status === 'PENDING',
          ),
        ).toHaveLength(0);

        expect(
          state.proposals.filter(
            (p) => p.status === 'ACCEPTED',
          ),
        ).toHaveLength(1);
      },
    );

    // TX06
    it('impide aceptar propuestas sin autorizacion',
      async () => {
        const jobId = await createJob();
        const proposal = await propose(jobId);

        await expect(
          service.acceptProposal(
            proposal.id,
            worker3,
          ),
        ).rejects.toMatchObject({
          status: 403,
        });

        const state = await getState(jobId);

        expect(state.jobStatus).toBe('OPEN');
        expect(state.proposals[0].status)
          .toBe('PENDING');
      },
    );

    // TX07
    it('impide postular a una chamba propia',
      async () => {
        const jobId = await createJob();

        await expect(
          propose(jobId, clientId),
        ).rejects.toMatchObject({
          status: 403,
        });

        const state = await getState(jobId);

        expect(state.proposals).toHaveLength(0);
      },
    );

    // TX08
    it('impide rechazar una propuesta aceptada',
      async () => {
        const jobId = await createJob();
        const proposal = await propose(jobId);

        await service.acceptProposal(
          proposal.id,
          clientId,
        );

        await expect(
          service.rejectProposal(
            proposal.id,
            clientId,
          ),
        ).rejects.toMatchObject({
          status: 409,
        });

        const state = await getState(jobId);

        expect(state.proposals[0].status)
          .toBe('ACCEPTED');
      },
    );

    // TX09
    it('impide postular sin disponibilidad',
      async () => {
        const jobId = await createJob();

        await pool.query(
          `
          UPDATE public."WorkerProfile"
          SET "isAvailable" = false
          WHERE "userId" = $1
          `,
          [worker3],
        );

        try {
          await expect(
            propose(jobId, worker3),
          ).rejects.toMatchObject({
            status: 403,
          });

          const state = await getState(jobId);

          expect(state.proposals)
            .toHaveLength(0);
        } finally {
          await pool.query(
            `
            UPDATE public."WorkerProfile"
            SET "isAvailable" = true
            WHERE "userId" = $1
            `,
            [worker3],
          );
        }
      },
    );

    // TX10
    it('conserva los datos ante un fallo SQL',
      async () => {
        const jobId = await createJob();

        const a = await propose(jobId);
        await propose(jobId, worker3);

        const constraint =
          `tx_test_fail_job_${jobId}`;

        // Fuerza un fallo en el ultimo UPDATE
        // de la transaccion de aceptacion.
        await pool.query(`
          ALTER TABLE public."Job"
          ADD CONSTRAINT "${constraint}"
          CHECK (
            id <> ${jobId}
            OR status <> 'IN_PROGRESS'
          )
        `);

        try {
          await expect(
            service.acceptProposal(
              a.id,
              clientId,
            ),
          ).rejects.toMatchObject({
            code: '23514',
          });

          const state = await getState(jobId);

          expect(state.jobStatus)
            .toBe('OPEN');

          expect(state.proposals)
            .toHaveLength(2);

          expect(
            state.proposals.every(
              (p) => p.status === 'PENDING',
            ),
          ).toBe(true);
        } finally {
          await pool.query(`
            ALTER TABLE public."Job"
            DROP CONSTRAINT IF EXISTS
              "${constraint}"
          `);
        }
      },
    );
  },
);
