
import { Test, TestingModule } from '@nestjs/testing';
import { JwtService } from '@nestjs/jwt';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './jwt-auth.guard.js';
import { describe, beforeEach, it, expect, vi } from 'vitest';

describe('AuthController', () => {
  let controller: AuthController;

  const authServiceMock = {
    register: vi.fn(),
    login: vi.fn(),
    getProfile: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        {
          provide: AuthService,
          useValue: authServiceMock,
        },
        {
          provide: JwtService,
          useValue: {
            verifyAsync: vi.fn(),
          },
        },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('debe inicializar correctamente el controlador', () => {
    expect(controller).toBeDefined();
  });

  it('debe delegar el registro al servicio', async () => {
    const data = {
      fullName: 'Usuario de prueba',
      email: 'test@example.com',
      password: 'PasswordDePrueba123!',
    };

    const result = {
      message: 'Usuario registrado correctamente',
      user: {
        id: 1,
        fullName: data.fullName,
        email: data.email,
        role: 'CLIENT',
      },
    };

    authServiceMock.register.mockResolvedValue(result);

    expect(await controller.register(data)).toEqual(result);
    expect(authServiceMock.register).toHaveBeenCalledWith(data);
  });

  it('debe delegar el inicio de sesión al servicio', async () => {
    const data = {
      email: 'test@example.com',
      password: 'PasswordDePrueba123!',
    };

    const result = {
      message: 'Inicio de sesión exitoso',
      accessToken: 'token-simulado',
      tokenType: 'Bearer',
    };

    authServiceMock.login.mockResolvedValue(result);

    expect(await controller.login(data)).toEqual(result);
    expect(authServiceMock.login).toHaveBeenCalledWith(data);
  });

  it('debe consultar el perfil del usuario autenticado', async () => {
    const request = {
      user: {
        sub: 1,
        email: 'test@example.com',
        role: 'CLIENT',
      },
    } as AuthenticatedRequest;

    const result = {
      user: {
        id: 1,
        fullName: 'Usuario de prueba',
      },
    };

    authServiceMock.getProfile.mockResolvedValue(result);

    expect(await controller.me(request)).toEqual(result);
    expect(authServiceMock.getProfile).toHaveBeenCalledWith(1);
  });
});
