import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { authorizationEntities } from './persistence/authorization.entities';

describe('authorization architecture', () => {
  it('declares every kernel table as an explicit TypeORM entity', () => expect(authorizationEntities).toHaveLength(18));

  it('exposes only the default-off read-only runtime check surface', () => {
    const appModule = readFileSync(resolve(__dirname, '../app.module.ts'), 'utf8');
    const authorizationModule = readFileSync(resolve(__dirname, 'authorization.module.ts'), 'utf8');
    const authModule = readFileSync(resolve(__dirname, '../auth/auth.module.ts'), 'utf8');
    expect(appModule).toContain('AuthorizationModule.register');
    expect(appModule).toContain("process.env.NEST_RUNTIME_AUTHORIZATION_ENABLED === 'true'");
    expect(authorizationModule).toContain('AuthorizationCheckController');
    expect(authorizationModule).toMatch(/exports:\s*enabled \? \[AuthorizationKernelService\] : \[\]/);
    expect(authorizationModule).not.toMatch(/exports:[\s\S]*AuthorizationTransactionService/);
    expect(authorizationModule).not.toMatch(/exports:[\s\S]*AuthorizationAuditWriter/);
    expect(authModule).toMatch(/exports:\s*enabled \? \[AuthSessionGuard\] : \[\]/);
    expect(authModule).not.toMatch(/exports:[\s\S]*AuthService/);
  });

  it('allows exactly one check controller and no authorization guards', () => {
    const walk = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(resolve(directory, entry.name)) : [entry.name]);
    expect(walk(__dirname).filter((name) => /\.(controller|guard)\.ts$/.test(name)).sort())
      .toEqual(['authorization-check.controller.ts']);
  });

  it('never treats legacy mapping provenance as a resolver input', () => {
    const repository = readFileSync(resolve(__dirname, 'persistence/authorization-snapshot.repository.ts'), 'utf8');
    expect(repository).not.toContain('authz_legacy_');
  });
});
