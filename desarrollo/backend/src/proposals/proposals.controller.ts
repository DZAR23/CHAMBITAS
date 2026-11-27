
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

import { ProposalsService } from './proposals.service.js';
import { CreateProposalDto } from './dto/create-proposal.dto.js';

import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../auth/jwt-auth.guard.js';

@Controller('proposals')
@UseGuards(JwtAuthGuard)
export class ProposalsController {
  constructor(
    private readonly proposalsService: ProposalsService,
  ) {}

  @Post()
  create(
    @Req() request: AuthenticatedRequest,
    @Body() data: CreateProposalDto,
  ) {
    return this.proposalsService.create(
      request.user!.sub,
      data,
    );
  }

  @Get('mine')
  findMine(@Req() request: AuthenticatedRequest) {
    return this.proposalsService.findMine(
      request.user!.sub,
    );
  }

  @Get('job/:jobId')
  findByJob(
    @Param('jobId', ParseIntPipe) jobId: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.proposalsService.findByJob(
      jobId,
      request.user!.sub,
    );
  }

  @Patch(':id/accept')
  accept(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.proposalsService.accept(
      id,
      request.user!.sub,
    );
  }

  @Patch(':id/reject')
  reject(
    @Param('id', ParseIntPipe) id: number,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.proposalsService.reject(
      id,
      request.user!.sub,
    );
  }
}
