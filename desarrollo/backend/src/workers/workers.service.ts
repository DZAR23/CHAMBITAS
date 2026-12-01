import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { db } from '../prisma/db.js';
import type { CreateWorkerProfileDto } from './dto/create-worker-profile.dto.js';

const workerSelect = {
  id: true,
  userId: true,
  description: true,
  experience: true,
  city: true,
  isAvailable: true,
} as const;

@Injectable()
export class WorkersService {

  // =====================================
  // CREAR PERFIL DE TRABAJADOR
  // =====================================

  async createProfile(
    userId: number,
    data: CreateWorkerProfileDto,
  ) {
    const existing = await db.workerProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (existing) {
      throw new ConflictException(
        'Ya tienes un perfil de trabajador',
      );
    }

    try {
      const profile = await db.workerProfile.create({
        data: {
          userId,
          description: data.description?.trim() ?? null,
          experience: data.experience?.trim() ?? null,
          city: data.city?.trim() || 'Trujillo',
          isAvailable: data.isAvailable ?? true,
        },
        select: workerSelect,
      });

      return {
        message: 'Perfil de trabajador creado correctamente',
        profile,
      };
    } catch (error: unknown) {
      const code =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? error.code
          : undefined;

      if (code === 'P2002' || code === '23505') {
        throw new ConflictException(
          'Ya tienes un perfil de trabajador',
        );
      }

      throw error;
    }
  }

  // =====================================
  // LISTAR TRABAJADORES DISPONIBLES
  // =====================================

  async findAll() {
    return db.workerProfile.findMany({
      where: {
        isAvailable: true,
      },
      select: workerSelect,
    });
  }

  // =====================================
  // CONSULTAR MI PERFIL
  // =====================================

  async findMine(userId: number) {
    const profile = await db.workerProfile.findUnique({
      where: { userId },
      select: workerSelect,
    });

    if (!profile) {
      throw new NotFoundException(
        'Todavía no tienes un perfil de trabajador',
      );
    }

    return profile;
  }

  // =====================================
  // CONSULTAR PERFIL PÚBLICO
  // =====================================

  async findOne(id: number) {
    const profile = await db.workerProfile.findUnique({
      where: { id },
      select: workerSelect,
    });

    if (!profile) {
      throw new NotFoundException(
        'Trabajador no encontrado',
      );
    }

    return profile;
  }

  // =====================================
  // ACTUALIZAR MI PERFIL
  // =====================================

  async updateMine(
    userId: number,
    data: CreateWorkerProfileDto,
  ) {
    const currentProfile = await this.findMine(userId);

    const changes: {
      description?: string;
      experience?: string;
      city?: string;
      isAvailable?: boolean;
    } = {};

    if (typeof data.description === 'string') {
      changes.description = data.description.trim();
    }

    if (typeof data.experience === 'string') {
      changes.experience = data.experience.trim();
    }

    if (typeof data.city === 'string') {
      changes.city = data.city.trim();
    }

    if (typeof data.isAvailable === 'boolean') {
      changes.isAvailable = data.isAvailable;
    }

    if (Object.keys(changes).length === 0) {
      return {
        message: 'No se enviaron cambios',
        profile: currentProfile,
      };
    }

    try {
      const profile = await db.workerProfile.update({
        where: { userId },
        data: changes,
        select: workerSelect,
      });

      return {
        message: 'Perfil actualizado correctamente',
        profile,
      };
    } catch (error: unknown) {
      const code =
        typeof error === 'object' &&
        error !== null &&
        'code' in error
          ? error.code
          : undefined;

      if (code === 'P2025') {
        throw new NotFoundException(
          'Todavía no tienes un perfil de trabajador',
        );
      }

      throw error;
    }
  }
}
