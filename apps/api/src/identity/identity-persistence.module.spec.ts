import { getMetadataArgsStorage } from 'typeorm';
import { AdminEntity } from './entities/admin.entity';
import { ModelHasPermissionEntity } from './entities/model-has-permission.entity';
import { ModelHasRoleEntity } from './entities/model-has-role.entity';
import { PermissionEntity } from './entities/permission.entity';
import { RoleEntity } from './entities/role.entity';
import { RoleHasPermissionEntity } from './entities/role-has-permission.entity';
import { StudentEntity } from './entities/student.entity';
import { TeacherEntity } from './entities/teacher.entity';
import { identityEntities, IdentityPersistenceModule } from './identity-persistence.module';

describe('IdentityPersistenceModule', () => {
  it('is completely absent when database access is disabled', () => {
    const module = IdentityPersistenceModule.register(false);
    expect(module.imports).toEqual([]);
    expect(module.providers).toEqual([]);
    expect(module.exports).toEqual([]);
  });

  it('registers only the legacy identity and permission tables when enabled', () => {
    expect(IdentityPersistenceModule.register(true).imports).toHaveLength(1);
    expect(identityEntities).toEqual([AdminEntity, TeacherEntity, StudentEntity, RoleEntity, PermissionEntity, ModelHasRoleEntity, ModelHasPermissionEntity, RoleHasPermissionEntity]);
  });

  it('maps exact table names, bigint IDs, secret selections, soft deletion, and decimal strings', () => {
    const metadata = getMetadataArgsStorage();
    expect(metadata.tables.filter((table) => identityEntities.includes(table.target as typeof AdminEntity)).map((table) => String(table.name)).sort())
      .toEqual(['admins', 'model_has_permissions', 'model_has_roles', 'permissions', 'role_has_permissions', 'roles', 'students', 'teachers']);

    for (const entity of [AdminEntity, TeacherEntity, StudentEntity]) {
      const columns = metadata.columns.filter((column) => column.target === entity);
      expect(columns.find((column) => column.propertyName === 'id')?.options).toMatchObject({ name: 'id', type: 'bigint', unsigned: true });
      expect(columns.find((column) => column.propertyName === 'password')?.options.select).toBe(false);
      expect(columns.find((column) => column.propertyName === 'rememberToken')?.options.select).toBe(false);
      expect(columns.find((column) => column.propertyName === 'deletedAt')?.mode).toBe('deleteDate');
    }
    const salary = metadata.columns.find((column) => column.target === TeacherEntity && column.propertyName === 'salary');
    expect(salary?.options).toMatchObject({ type: 'decimal', precision: 8, scale: 2 });
    expect(metadata.columns.find((column) => column.target === TeacherEntity && column.propertyName === 'address')?.options).toMatchObject({ type: 'varchar', length: 255, nullable: true });
    expect(metadata.columns.find((column) => column.target === TeacherEntity && column.propertyName === 'employmentType')?.options).toMatchObject({ nullable: true, default: 'full_time' });
    expect(metadata.columns.find((column) => column.target === StudentEntity && column.propertyName === 'address')?.options).toMatchObject({ type: 'varchar', length: 255, nullable: true });
    expect(metadata.columns.filter((column) => column.target === ModelHasRoleEntity && column.options.primary).map((column) => column.options.name)).toEqual(['role_id', 'model_id', 'model_type']);
    expect(metadata.columns.filter((column) => column.target === ModelHasPermissionEntity && column.options.primary).map((column) => column.options.name)).toEqual(['permission_id', 'model_id', 'model_type']);
  });
});
