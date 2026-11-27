
import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { db } from '../prisma/db.js';
import type { CreateWorkerProfileDto } from './dto/create-worker-profile.dto.js';

@Injectable()
export class WorkersService {
  // Crear perfil de trabajador
  async createProfile(
    userId: number,
    data: CreateWorkerProfileDto,
  ) {
    const existing = await db.orm.public.WorkerProfile
      .where({ userId })
      .select('id')
      .limit(1)
      .all();

    if (existing.length > 0) {
      throw new ConflictException(
        'Ya tienes un perfil de trabajador',
      );
    }

    const profile = await db.orm.public.WorkerProfile
      .select(
        'id',
        'userId',
        'description',
        'experience',
        'city',
        'isAvailable',
      )
      .create({
        userId,
        description: data.description?.trim() ?? null,
        experience: data.experience?.trim() ?? null,
        city: data.city?.trim() || 'Trujillo',
        isAvailable: data.isAvailable ?? true,
      });

    return {
      message: 'Perfil de trabajador creado correctamente',
      profile,
    };
  }

  // Listar trabajadores disponibles
  async findAll() {
    return db.orm.public.WorkerProfile
      .where({ isAvailable: true })
      .select(
        'id',
        'userId',
        'description',
        'experience',
        'city',
        'isAvailable',
      )
      .all();
  }

  // Consultar mi perfil
  async findMine(userId: number) {
    const profiles = await db.orm.public.WorkerProfile
      .where({ userId })
      .select(
        'id',
        'userId',
        'description',
        'experience',
        'city',
        'isAvailable',
      )
      .limit(1)
      .all();

    if (!profiles[0]) {
      throw new NotFoundException(
        'Todavía no tienes un perfil de trabajador',
      );
    }

    return profiles[0];
  }

  // Consultar perfil público
  async findOne(id: number) {
    const profiles = await db.orm.public.WorkerProfile
      .where({ id })
      .select(
        'id',
        'userId',
        'description',
        'experience',
        'city',
        'isAvailable',
      )
      .limit(1)
      .all();

    if (!profiles[0]) {
      throw new NotFoundException(
        'Trabajador no encontrado',
      );
    }

    return profiles[0];
  }

  // Actualizar mi perfil
  async updateMine(
    userId: number,
    data: CreateWorkerProfileDto,
  ) {
    await this.findMine(userId);

    const changes: {
      description?: string;
      experience?: string;
      city?: string;
      isAvailable?: boolean;
    } = {};

    if (data.description !== undefined) {
      changes.description = data.description.trim();
    }

    if (data.experience !== undefined) {
      changes.experience = data.experience.trim();
    }

    if (data.city !== undefined) {
      changes.city = data.city.trim();
    }

    if (data.isAvailable !== undefined) {
      changes.isAvailable = data.isAvailable;
    }

    if (Object.keys(changes).length === 0) {
      return {
        message: 'No se enviaron cambios',
        profile: await this.findMine(userId),
      };
    }

    await db.orm.public.WorkerProfile
      .where({ userId })
      .update(changes);

    return {
      message: 'Perfil actualizado correctamente',
      profile: await this.findMine(userId),
    };
  }
}
