import { Controller, Get, Headers, Param, Query } from '@nestjs/common';
import { Public } from '@nestjs/authentication';
import {
  type PublicPerformanceRawQuery,
  PublicApiUseCase,
} from '../../application/use-cases/public-api.use-case';

@Controller('public/v1/performance')
export class PublicApiController {
  constructor(private readonly useCase: PublicApiUseCase) {}

  @Get('organizations')
  @Public()
  organizations(
    @Headers('authorization') auth: string | undefined,
    @Headers('x-api-key') apiKey: string | undefined,
    @Query() query: PublicPerformanceRawQuery,
  ) {
    return this.useCase.getOrganizations(auth, apiKey, query);
  }

  @Get('projects')
  @Public()
  projects(
    @Headers('authorization') auth: string | undefined,
    @Headers('x-api-key') apiKey: string | undefined,
    @Query() query: PublicPerformanceRawQuery,
  ) {
    return this.useCase.getProjects(auth, apiKey, query);
  }

  @Get('projects/:id/members')
  @Public()
  projectMembers(
    @Headers('authorization') auth: string | undefined,
    @Headers('x-api-key') apiKey: string | undefined,
    @Param('id') projectId: string,
    @Query() query: PublicPerformanceRawQuery,
  ) {
    return this.useCase.getProjectMembers(auth, apiKey, projectId, query);
  }

  @Get('members')
  @Public()
  members(
    @Headers('authorization') auth: string | undefined,
    @Headers('x-api-key') apiKey: string | undefined,
    @Query() query: PublicPerformanceRawQuery,
  ) {
    return this.useCase.getMembers(auth, apiKey, query);
  }
}
