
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

    const existingUsers = await db.orm.public.User
      .where({ email })
      .select('id')
      .limit(1)
      .all();

    if (existingUsers.length > 0) {
      throw new ConflictException(
        'Este correo electrónico ya está registrado',
      );
    }

    const passwordHash = await bcrypt.hash(
      data.password,
      12,
    );

    try {
      const user = await db.orm.public.User
        .select('id', 'fullName', 'email', 'role')
        .create({
          fullName,
          email,
          passwordHash,
          role: 'CLIENT',
          isActive: true,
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

      if (code === '23505') {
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

    const users = await db.orm.public.User
      .where({ email })
      .select(
        'id',
        'email',
        'fullName',
        'passwordHash',
        'role',
        'isActive',
      )
      .limit(1)
      .all();

    const user = users[0];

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
    const users = await db.orm.public.User
      .where({
        id: userId,
        isActive: true,
      })
      .select(
        'id',
        'fullName',
        'email',
        'role',
        'phone',
        'createdAt',
      )
      .limit(1)
      .all();

    const user = users[0];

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
