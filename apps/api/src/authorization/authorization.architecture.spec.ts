import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { authorizationEntities } from './persistence/authorization.entities';

describe('Phase 5A authorization architecture', () => {
  it('declares every kernel table as an explicit TypeORM entity', () => expect(authorizationEntities).toHaveLength(18));

  it('stays disconnected from the runtime composition root and exposes no controllers', () => {
    const appModule = readFileSync(resolve(__dirname, '../app.module.ts'), 'utf8');
    const authorizationModule = readFileSync(resolve(__dirname, 'authorization.module.ts'), 'utf8');
    expect(appModule).not.toContain('AuthorizationModule');
    expect(authorizationModule).not.toMatch(/controllers\s*:/);
    expect(authorizationModule).toMatch(/exports:\s*\[AuthorizationKernelService\]/);
    expect(authorizationModule).not.toMatch(/exports:[\s\S]*AuthorizationTransactionService/);
  });

  it('adds no HTTP controllers or guards in the authorization tree', () => {
    const walk = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap((entry) =>
      entry.isDirectory() ? walk(resolve(directory, entry.name)) : [entry.name]);
    expect(walk(__dirname).filter((name) => /\.(controller|guard)\.ts$/.test(name))).toEqual([]);
  });

  it('never treats legacy mapping provenance as a resolver input', () => {
    const repository = readFileSync(resolve(__dirname, 'persistence/authorization-snapshot.repository.ts'), 'utf8');
    expect(repository).not.toContain('authz_legacy_');
  });
});
