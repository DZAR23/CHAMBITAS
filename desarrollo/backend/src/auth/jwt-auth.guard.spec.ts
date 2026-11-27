
import {
  ExecutionContext,
  UnauthorizedException,
} from '@nestjs/common';

import { JwtService } from '@nestjs/jwt';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { AuthenticatedRequest } from './jwt-auth.guard.js';
import { describe, beforeEach, it, expect, vi } from 'vitest';

describe('JwtAuthGuard', () => {
  let guard: JwtAuthGuard;

  const jwtServiceMock = {
    verifyAsync: vi.fn(),
  };

  function createContext(authorization?: string) {
    const request = {
      headers: {
        authorization,
      },
    } as AuthenticatedRequest;

    const context = {
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;

    return { context, request };
  }

  beforeEach(() => {
    vi.resetAllMocks();

    guard = new JwtAuthGuard(
      jwtServiceMock as unknown as JwtService,
    );
  });

  it('debe rechazar solicitudes sin token', async () => {
    const { context } = createContext();

    await expect(
      guard.canActivate(context),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    expect(jwtServiceMock.verifyAsync).not.toHaveBeenCalled();
  });

  it('debe rechazar encabezados con formato incorrecto', async () => {
    const { context } = createContext('Basic abc123');

    await expect(
      guard.canActivate(context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('debe permitir solicitudes con token válido', async () => {
    const payload = {
      sub: 1,
      email: 'test@example.com',
      role: 'CLIENT',
    };

    jwtServiceMock.verifyAsync.mockResolvedValue(payload);

    const { context, request } = createContext(
      'Bearer token-valido',
    );

    expect(await guard.canActivate(context)).toBe(true);

    expect(request.user).toEqual(payload);

    expect(jwtServiceMock.verifyAsync).toHaveBeenCalledWith(
      'token-valido',
    );
  });

  it('debe rechazar tokens inválidos', async () => {
    jwtServiceMock.verifyAsync.mockRejectedValue(
      new Error('invalid signature'),
    );

    const { context } = createContext(
      'Bearer token-invalido',
    );

    await expect(
      guard.canActivate(context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('debe rechazar tokens expirados', async () => {
    jwtServiceMock.verifyAsync.mockRejectedValue(
      new Error('jwt expired'),
    );

    const { context } = createContext(
      'Bearer token-expirado',
    );

    await expect(
      guard.canActivate(context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
