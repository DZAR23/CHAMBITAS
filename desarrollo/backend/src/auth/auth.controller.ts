
import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuthService } from './auth.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { LoginDto } from './dto/login.dto.js';

import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from './jwt-auth.guard.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
  ) {}

  // REGISTRO DE USUARIOS
  @Post('register')
  register(@Body() data: RegisterDto) {
    return this.authService.register(data);
  }

  // INICIO DE SESIÓN
  @Post('login')
  login(@Body() data: LoginDto) {
    return this.authService.login(data);
  }

  // PERFIL DEL USUARIO AUTENTICADO
  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@Req() request: AuthenticatedRequest) {
    return this.authService.getProfile(
      request.user!.sub,
    );
  }
}
