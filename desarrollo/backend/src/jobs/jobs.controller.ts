
import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JobsService } from './jobs.service.js';
import { CreateJobDto } from './dto/create-job.dto.js';

import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/jwt-auth.guard.js';

@Controller('jobs')
export class JobsController {
  constructor(
    private readonly jobsService: JobsService,
  ) {}

  // PUBLICAR UNA NUEVA CHAMBA
  @Post()
  @UseGuards(JwtAuthGuard)
  create(
    @Body() data: CreateJobDto,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.jobsService.create(
      data,
      request.user!.sub,
    );
  }

  // LISTAR CHAMBAS DISPONIBLES
  @Get()
  findAll() {
    return this.jobsService.findAll();
  }

  // CONSULTAR MIS PUBLICACIONES
  @Get('mine')
  @UseGuards(JwtAuthGuard)
  findMine(@Req() request: AuthenticatedRequest) {
    return this.jobsService.findMine(
      request.user!.sub,
    );
  }

  // CONSULTAR EL DETALLE DE UNA CHAMBA
  @Get(':id')
  findOne(
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.jobsService.findOne(id);
  }
}
