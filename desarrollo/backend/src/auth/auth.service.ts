import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';

import { db } from '../prisma/db.js';
import type { RegisterDto } from './dto/register.dto.js';
import type { LoginDto } from './dto/login.dto.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly jwtService: JwtService,
  ) {}

  // =====================================
  // REGISTRO DE USUARIOS
  // =====================================

  async register(data: RegisterDto) {
    const email = data.email.trim().toLowerCase();
    const fullName = data.fullName.trim();

    const existingUser = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      throw new ConflictException(
        'Este correo electrónico ya está registrado',
      );
    }

    const passwordHash = await bcrypt.hash(
      data.password,
      12,
    );

    try {
      const user = await db.user.create({
        data: {
          fullName,
          email,
          passwordHash,
          role: 'CLIENT',
          isActive: true,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
        },
      });

      return {
        message: 'Usuario registrado correctamente',
        user,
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
          'Este correo electrónico ya está registrado',
        );
      }

      throw new InternalServerErrorException(
        'No se pudo completar el registro',
      );
    }
  }

  // =====================================
  // INICIO DE SESIÓN
  // =====================================

  async login(data: LoginDto) {
    const email = data.email.trim().toLowerCase();

    const user = await db.user.findUnique({
      where: { email },
      select: {
        id: true,
        email: true,
        fullName: true,
        passwordHash: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedException(
        'Correo o contraseña incorrectos',
      );
    }

    const validPassword = await bcrypt.compare(
      data.password,
      user.passwordHash,
    );

    if (!validPassword) {
      throw new UnauthorizedException(
        'Correo o contraseña incorrectos',
      );
    }

    const accessToken =
      await this.jwtService.signAsync({
        sub: user.id,
        email: user.email,
        role: user.role,
      });

    return {
      message: 'Inicio de sesión exitoso',
      accessToken,
      tokenType: 'Bearer',
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
    };
  }

  // =====================================
  // PERFIL DEL USUARIO AUTENTICADO
  // =====================================

  async getProfile(userId: number) {
    const user = await db.user.findFirst({
      where: {
        id: userId,
        isActive: true,
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        role: true,
        phone: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new NotFoundException(
        'Usuario no encontrado',
      );
    }

    return {
      user,
    };
  }
}
