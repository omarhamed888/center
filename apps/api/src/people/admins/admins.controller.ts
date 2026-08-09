import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Req,
  UseGuards,
  Query,
} from '@nestjs/common';
import type { AuthenticatedSession } from '../../auth/auth.service';
import { AuthSessionGuard } from '../../auth/auth-session.guard';
import { AuthorizationCell } from '../../authorization/authorization-cell.decorator';
import { AuthorizationCellGuard } from '../../authorization/authorization-cell.guard';
import {
  AdminIdParamDto,
  ChangeAdminActiveDto,
  CreateAdminDto,
  UpdateAdminDto,
} from './dto/admin.dto';
import { AdminsService } from './admins.service';
import { CrudListQueryDto } from '../../common/pagination/crud-list-query.dto';

type AuthedRequest = { authSession?: AuthenticatedSession };

@Controller('people/admins')
@UseGuards(AuthSessionGuard, AuthorizationCellGuard)
export class AdminsController {
  constructor(private readonly admins: AdminsService) {}

  @Get()
  @AuthorizationCell('people.admins', 'view')
  list(@Query() query: CrudListQueryDto) {
    return this.admins.list(query);
  }

  @Post('change-active')
  @HttpCode(200)
  @AuthorizationCell('people.admins', 'update')
  changeActive(@Body() body: ChangeAdminActiveDto, @Req() req: AuthedRequest) {
    return this.admins.changeActive(body.id, body.value, req.authSession);
  }

  @Get('options/roles')
  @AuthorizationCell('people.admins', 'view')
  roleOptions() {
    return this.admins.listRoleOptions();
  }

  @Get(':id')
  @AuthorizationCell('people.admins', 'view')
  show(@Param() params: AdminIdParamDto) {
    return this.admins.show(params.id);
  }

  @Post()
  @AuthorizationCell('people.admins', 'create')
  create(@Body() body: CreateAdminDto) {
    return this.admins.create(body);
  }

  @Put(':id')
  @AuthorizationCell('people.admins', 'update')
  update(@Param() params: AdminIdParamDto, @Body() body: UpdateAdminDto) {
    return this.admins.update(params.id, body);
  }

  @Delete(':id')
  @HttpCode(204)
  @AuthorizationCell('people.admins', 'delete')
  async remove(@Param() params: AdminIdParamDto, @Req() req: AuthedRequest): Promise<void> {
    await this.admins.remove(params.id, req.authSession);
  }
}
