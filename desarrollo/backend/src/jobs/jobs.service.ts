
import {
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { db } from '../prisma/db.js';
import type { CreateJobDto } from './dto/create-job.dto.js';

@Injectable()
export class JobsService {

  // CREAR UNA CHAMBA
  async create(data: CreateJobDto, clientId: number) {
    const job = await db.orm.public.Job
      .select(
        'id',
        'title',
        'description',
        'category',
        'budget',
        'city',
        'status',
        'clientId',
        'createdAt',
      )
      .create({
        title: data.title.trim(),
        description: data.description.trim(),
        category: data.category.trim(),
        budget: data.budget ?? null,
        city: data.city.trim(),
        status: 'OPEN',
        clientId,
      });

    return {
      message: 'Chamba publicada correctamente',
      job,
    };
  }

  // LISTAR CHAMBAS DISPONIBLES
  async findAll() {
    return db.orm.public.Job
      .where({ status: 'OPEN' })
      .select(
        'id',
        'title',
        'description',
        'category',
        'budget',
        'city',
        'status',
        'createdAt',
      )
      .all();
  }

  // CONSULTAR MIS PUBLICACIONES
  async findMine(clientId: number) {
    return db.orm.public.Job
      .where({ clientId })
      .select(
        'id',
        'title',
        'description',
        'category',
        'budget',
        'city',
        'status',
        'createdAt',
      )
      .all();
  }

  // CONSULTAR UNA CHAMBA POR ID
  async findOne(id: number) {
    const jobs = await db.orm.public.Job
      .where({ id })
      .select(
        'id',
        'title',
        'description',
        'category',
        'budget',
        'city',
        'status',
        'clientId',
        'createdAt',
      )
      .limit(1)
      .all();

    const job = jobs[0];

    if (!job) {
      throw new NotFoundException(
        'La chamba solicitada no existe',
      );
    }

    return job;
  }
}
