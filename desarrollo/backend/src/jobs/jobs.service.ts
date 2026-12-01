import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { db } from '../prisma/db.js';
import type { CreateJobDto } from './dto/create-job.dto.js';

const jobPublicSelect = {
  id: true,
  title: true,
  description: true,
  category: true,
  budget: true,
  city: true,
  status: true,
  createdAt: true,
} as const;

const jobDetailSelect = {
  ...jobPublicSelect,
  clientId: true,
} as const;

@Injectable()
export class JobsService {

  // =====================================
  // CREAR UNA CHAMBA
  // =====================================

  async create(data: CreateJobDto, clientId: number) {
    const job = await db.job.create({
      data: {
        title: data.title.trim(),
        description: data.description.trim(),
        category: data.category.trim(),
        budget: data.budget ?? null,
        city: data.city.trim(),
        status: 'OPEN',
        clientId,
      },
      select: jobDetailSelect,
    });

    return {
      message: 'Chamba publicada correctamente',
      job,
    };
  }

  // =====================================
  // LISTAR CHAMBAS DISPONIBLES
  // =====================================

  async findAll() {
    return db.job.findMany({
      where: {
        status: 'OPEN',
      },
      select: jobPublicSelect,
    });
  }

  // =====================================
  // CONSULTAR MIS PUBLICACIONES
  // =====================================

  async findMine(clientId: number) {
    return db.job.findMany({
      where: {
        clientId,
      },
      select: jobPublicSelect,
    });
  }

  // =====================================
  // CONSULTAR UNA CHAMBA POR ID
  // =====================================

  async findOne(id: number) {
    const job = await db.job.findUnique({
      where: {
        id,
      },
      select: jobDetailSelect,
    });

    if (!job) {
      throw new NotFoundException(
        'La chamba solicitada no existe',
      );
    }

    return job;
  }
}
