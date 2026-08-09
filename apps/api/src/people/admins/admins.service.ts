import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { DataSource, Repository } from 'typeorm';
import type { AuthenticatedSession } from '../../auth/auth.service';
import { AdminEntity } from '../../identity/entities/admin.entity';
import { ModelHasRoleEntity } from '../../identity/entities/model-has-role.entity';
import { RoleEntity } from '../../identity/entities/role.entity';
import type { CreateAdminDto, UpdateAdminDto } from './dto/admin.dto';
import { resolveCrudListPage, type CrudListPageInput } from '../../common/pagination/crud-list-pagination';
import { syncAdminAuthorization } from './admin-authorization-sync';

const ADMIN_MODEL_TYPE = 'Modules\\AdminRoleAuthModule\\Models\\Admin';
const BCRYPT_ROUNDS = 12;

/** Persist Laravel-compatible `$2y$` bcrypt hashes (bcryptjs emits `$2a$`/`$2b$`). */
export async function hashLaravelPassword(password: string): Promise<string> {
  const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  if (hash.startsWith('$2a$') || hash.startsWith('$2b$')) return `$2y$${hash.slice(4)}`;
  return hash;
}

@Injectable()
export class AdminsService {
  constructor(
    private readonly source: DataSource,
    @InjectRepository(AdminEntity) private readonly admins: Repository<AdminEntity>,
    @InjectRepository(RoleEntity) private readonly roles: Repository<RoleEntity>,
    @InjectRepository(ModelHasRoleEntity) private readonly modelHasRoles: Repository<ModelHasRoleEntity>,
  ) {}

  async list(query: CrudListPageInput = {}) {
    try {
      const page = resolveCrudListPage(query);
      const rows = await this.admins.createQueryBuilder('admin')
        .orderBy('admin.name', 'ASC')
        .skip(page.skip)
        .take(page.take)
        .getMany();
      const roleByAdmin = await this.loadRoles(rows.map((row) => String(row.id)));
      return rows.map((row) => this.mapList(row, roleByAdmin.get(String(row.id)) ?? null));
    } catch {
      throw new ServiceUnavailableException('Admins service unavailable.');
    }
  }

  async listRoleOptions() {
    try {
      const roles = await this.roles.find({
        where: { guardName: 'admin' },
        order: { name: 'ASC' },
      });
      return roles.map((role) => ({ value: role.name, label: role.name }));
    } catch {
      throw new ServiceUnavailableException('Admin roles service unavailable.');
    }
  }

  async show(id: string) {
    try {
      const admin = await this.admins.findOne({ where: { id } });
      if (!admin) throw new NotFoundException('Not found.');
      const roleByAdmin = await this.loadRoles([id]);
      return this.mapDetail(admin, roleByAdmin.get(id) ?? null);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      throw new ServiceUnavailableException('Admins service unavailable.');
    }
  }

  async create(body: CreateAdminDto) {
    this.assertPasswordConfirmation(body.password, body.password_confirmation);
    try {
      await this.assertUniqueness(body);
      const role = await this.resolveAdminRole(body.role);
      const passwordHash = await hashLaravelPassword(body.password);
      const code = await this.allocateCode();
      return await this.source.transaction(async (manager) => {
        const saved = await manager.save(AdminEntity, {
          name: body.name.trim(),
          code,
          userName: body.user_name.trim(),
          email: this.nullableString(body.email),
          phone: body.phone,
          nationalId: this.nullableString(body.national_id),
          password: passwordHash,
          image: this.nullableString(body.image),
          active: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        });
        await manager.save(ModelHasRoleEntity, {
          roleId: role.id,
          modelId: String(saved.id),
          modelType: ADMIN_MODEL_TYPE,
        });
        await syncAdminAuthorization(manager, String(saved.id), String(role.id));
        return this.mapDetail(saved, { id: role.id, name: role.name });
      });
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Admins service unavailable.');
    }
  }

  async update(id: string, body: UpdateAdminDto) {
    this.assertPasswordConfirmation(body.password, body.password_confirmation);
    try {
      const admin = await this.admins.createQueryBuilder('admin')
        .addSelect('admin.password')
        .where('admin.id = :id', { id })
        .getOne();
      if (!admin) throw new NotFoundException('Not found.');
      await this.assertUniqueness(body, id);
      const role = await this.resolveAdminRole(body.role);
      const passwordHash = body.password && body.password.length > 0
        ? await hashLaravelPassword(body.password)
        : admin.password;
      admin.name = body.name.trim();
      admin.userName = body.user_name.trim();
      admin.email = this.nullableString(body.email);
      admin.phone = body.phone;
      admin.nationalId = this.nullableString(body.national_id);
      admin.password = passwordHash;
      if (body.image !== undefined && body.image !== null && body.image !== '') {
        admin.image = body.image;
      }
      admin.updatedAt = new Date();
      await this.source.transaction(async (manager) => {
        await manager.save(admin);
        await manager.delete(ModelHasRoleEntity, { modelId: id, modelType: ADMIN_MODEL_TYPE });
        await manager.save(ModelHasRoleEntity, {
          roleId: role.id,
          modelId: id,
          modelType: ADMIN_MODEL_TYPE,
        });
        await syncAdminAuthorization(manager, id, String(role.id));
      });
      return this.mapDetail(admin, { id: role.id, name: role.name });
    } catch (error) {
      if (
        error instanceof ConflictException
        || error instanceof BadRequestException
        || error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new ServiceUnavailableException('Admins service unavailable.');
    }
  }

  async remove(id: string, session?: AuthenticatedSession) {
    try {
      // Mirror Laravel DBAdminsRepository::delete — cannot delete own account
      if (session?.principalType === 'admin' && session.principalId === id) {
        throw new ConflictException('You cannot delete your own account.');
      }
      const admin = await this.admins.findOne({ where: { id } });
      if (!admin) throw new NotFoundException('Not found.');
      await this.source.transaction(async (manager) => {
        await manager.delete(ModelHasRoleEntity, { modelId: id, modelType: ADMIN_MODEL_TYPE });
        await manager.softRemove(admin);
      });
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Admins service unavailable.');
    }
  }

  async changeActive(id: string, value: string, session?: AuthenticatedSession) {
    try {
      // Mirror Laravel DBAdminsRepository::active — cannot deactivate own account
      if (session?.principalType === 'admin' && session.principalId === id) {
        return { type: 'error' as const, text: 'You cannot deactivate your own account.' };
      }
      const admin = await this.admins.findOne({ where: { id } });
      if (!admin) {
        return { type: 'error' as const, text: 'Something went wrong during the process.' };
      }
      admin.active = value === 'true';
      admin.updatedAt = new Date();
      await this.admins.save(admin);
      return {
        type: 'success' as const,
        text: value === 'true' ? 'Record activated successfully.' : 'Record deactivated successfully.',
      };
    } catch {
      return { type: 'error' as const, text: 'Something went wrong.' };
    }
  }

  private assertPasswordConfirmation(password?: string | null, confirmation?: string | null) {
    if (password === null || password === undefined || password === '') return;
    if (password !== confirmation) {
      throw new BadRequestException('password confirmation does not match.');
    }
  }

  private nullableString(value?: string | null): string | null {
    if (value === null || value === undefined) return null;
    const trimmed = String(value).trim();
    return trimmed.length === 0 ? null : trimmed;
  }

  private async allocateCode(): Promise<string> {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const code = `ADM${Date.now().toString(36).toUpperCase()}${randomBytes(2).toString('hex').toUpperCase()}`;
      const existing = await this.admins.createQueryBuilder('admin')
        .withDeleted()
        .where('admin.code = :code', { code })
        .getOne();
      if (!existing) return code;
    }
    throw new ServiceUnavailableException('Admins service unavailable.');
  }

  private async resolveAdminRole(roleName: string): Promise<RoleEntity> {
    const role = await this.roles.findOne({
      where: { name: roleName.trim(), guardName: 'admin' },
    });
    if (!role) throw new BadRequestException('role is invalid.');
    return role;
  }

  private async assertUniqueness(
    body: Pick<CreateAdminDto, 'user_name' | 'phone' | 'national_id' | 'email'>,
    ignoreId?: string,
  ) {
    // Mirror Laravel AdminRequest unique:admins (table-scoped only)
    const userName = body.user_name.trim();
    const userClash = this.admins.createQueryBuilder('admin').withDeleted().where('admin.user_name = :userName', { userName });
    if (ignoreId) userClash.andWhere('admin.id <> :ignoreId', { ignoreId });
    if (await userClash.getOne()) throw new ConflictException('user_name already exists.');

    const phoneClash = this.admins.createQueryBuilder('admin').withDeleted().where('admin.phone = :phone', { phone: body.phone });
    if (ignoreId) phoneClash.andWhere('admin.id <> :ignoreId', { ignoreId });
    if (await phoneClash.getOne()) throw new ConflictException('phone already exists.');

    const nationalId = this.nullableString(body.national_id);
    if (nationalId) {
      const nationalClash = this.admins.createQueryBuilder('admin').withDeleted()
        .where('admin.national_id = :nationalId', { nationalId });
      if (ignoreId) nationalClash.andWhere('admin.id <> :ignoreId', { ignoreId });
      if (await nationalClash.getOne()) throw new ConflictException('national_id already exists.');
    }

    const email = this.nullableString(body.email);
    if (email) {
      const emailClash = this.admins.createQueryBuilder('admin').withDeleted().where('admin.email = :email', { email });
      if (ignoreId) emailClash.andWhere('admin.id <> :ignoreId', { ignoreId });
      if (await emailClash.getOne()) throw new ConflictException('email already exists.');
    }
  }

  private async loadRoles(adminIds: string[]): Promise<Map<string, { id: string; name: string }>> {
    const map = new Map<string, { id: string; name: string }>();
    if (adminIds.length === 0) return map;
    const rows = await this.modelHasRoles.createQueryBuilder('link')
      .innerJoin(RoleEntity, 'role', 'role.id = link.role_id')
      .select(['link.model_id AS modelId', 'role.id AS roleId', 'role.name AS roleName'])
      .where('link.model_type = :modelType', { modelType: ADMIN_MODEL_TYPE })
      .andWhere('link.model_id IN (:...ids)', { ids: adminIds })
      .getRawMany<{ modelId: string; roleId: string; roleName: string }>();
    for (const row of rows) {
      if (!map.has(String(row.modelId))) {
        map.set(String(row.modelId), { id: String(row.roleId), name: row.roleName });
      }
    }
    return map;
  }

  private mapList(row: AdminEntity, role: { id: string; name: string } | null) {
    return {
      id: String(row.id),
      code: row.code,
      name: row.name,
      user_name: row.userName,
      phone: row.phone,
      active: Boolean(row.active),
      role: role?.name ?? null,
      role_id: role?.id ?? null,
    };
  }

  private mapDetail(row: AdminEntity, role: { id: string; name: string } | null) {
    return {
      id: String(row.id),
      code: row.code,
      name: row.name,
      user_name: row.userName,
      email: row.email,
      phone: row.phone,
      national_id: row.nationalId,
      image: row.image,
      active: Boolean(row.active),
      role: role?.name ?? null,
      role_id: role?.id ?? null,
    };
  }
}
