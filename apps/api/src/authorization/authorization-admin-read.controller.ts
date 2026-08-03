import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { AuthSessionGuard } from '../auth/auth-session.guard';
import { AuthorizationCell } from './authorization-cell.decorator';
import { AuthorizationCellGuard } from './authorization-cell.guard';
import { AuthorizationAdminQueryService } from './authorization-admin-query.service';
import {
  AuthorizationAdminPageQueryDto,
  AuthorizationIdParamDto,
  AuthorizationPrincipalParamsDto,
  AuthorizationPrincipalsQueryDto,
} from './dto/authorization-admin-read.dto';

@Controller('authorization')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class AuthorizationAdminReadController {
  constructor(private readonly queries: AuthorizationAdminQueryService) {}

  @Get('system-state')
  @AuthorizationCell('authorization.system', 'view')
  getSystemState() {
    return this.queries.getSystemState();
  }

  @Get('catalog/resources')
  @AuthorizationCell('authorization.catalog', 'view')
  listResources(@Query() query: AuthorizationAdminPageQueryDto) {
    return this.queries.listResources(query.limit, query.afterId);
  }

  @Get('catalog/actions')
  @AuthorizationCell('authorization.catalog', 'view')
  listActions(@Query() query: AuthorizationAdminPageQueryDto) {
    return this.queries.listActions(query.limit, query.afterId);
  }

  @Get('catalog/cells')
  @AuthorizationCell('authorization.catalog', 'view')
  listCells(@Query() query: AuthorizationAdminPageQueryDto) {
    return this.queries.listCells(query.limit, query.afterId);
  }

  @Get('job-titles')
  @AuthorizationCell('authorization.job_titles', 'view')
  listJobTitles(@Query() query: AuthorizationAdminPageQueryDto) {
    return this.queries.listJobTitles(query.limit, query.afterId);
  }

  @Get('job-titles/:id')
  @AuthorizationCell('authorization.job_titles', 'view')
  getJobTitle(@Param() params: AuthorizationIdParamDto) {
    return this.queries.getJobTitle(params.id);
  }

  @Get('roles')
  @AuthorizationCell('authorization.roles', 'view')
  listRoles(@Query() query: AuthorizationAdminPageQueryDto) {
    return this.queries.listRoles(query.limit, query.afterId);
  }

  @Get('roles/:id')
  @AuthorizationCell('authorization.roles', 'view')
  getRole(@Param() params: AuthorizationIdParamDto) {
    return this.queries.getRole(params.id);
  }

  @Get('principals')
  @AuthorizationCell('authorization.principals', 'view')
  listPrincipals(@Query() query: AuthorizationPrincipalsQueryDto) {
    return this.queries.listPrincipals(query.limit, query.afterId, query.principalType);
  }

  @Get('principals/:principalType/:principalId')
  @AuthorizationCell('authorization.principals', 'view')
  getPrincipal(@Param() params: AuthorizationPrincipalParamsDto) {
    return this.queries.getPrincipal(params.principalType, params.principalId);
  }

  @Get('audit-events')
  @AuthorizationCell('authorization.audit', 'view')
  listAuditEvents(@Query() query: AuthorizationAdminPageQueryDto) {
    return this.queries.listAuditEvents(query.limit, query.afterId);
  }
}
