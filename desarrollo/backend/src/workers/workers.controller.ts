
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { WorkersService } from './workers.service.js';
import { CreateWorkerProfileDto } from './dto/create-worker-profile.dto.js';

import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/jwt-auth.guard.js';

@Controller('workers')
export class WorkersController {
  constructor(
    private readonly workersService: WorkersService,
  ) {}

  // Crear perfil de trabajador
  @Post('profile')
  @UseGuards(JwtAuthGuard)
  createProfile(
    @Req() request: AuthenticatedRequest,
    @Body() data: CreateWorkerProfileDto,
  ) {
    return this.workersService.createProfile(
      request.user!.sub,
      data,
    );
  }

  // Listar trabajadores disponibles
  @Get()
  findAll() {
    return this.workersService.findAll();
  }

  // Consultar mi perfil
  @Get('me')
  @UseGuards(JwtAuthGuard)
  findMine(@Req() request: AuthenticatedRequest) {
    return this.workersService.findMine(
      request.user!.sub,
    );
  }

  // Actualizar mi perfil
  @Patch('me')
  @UseGuards(JwtAuthGuard)
  updateMine(
    @Req() request: AuthenticatedRequest,
    @Body() data: CreateWorkerProfileDto,
  ) {
    return this.workersService.updateMine(
      request.user!.sub,
      data,
    );
  }

  // Consultar perfil público
  @Get(':id')
  findOne(@Param('id', ParseIntPipe) id: number) {
    return this.workersService.findOne(id);
  }
}
