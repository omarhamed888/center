import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('authorization resolver architecture', () => {
  it('remains a pure domain function without framework, ORM, cache, configuration, clock, or logger dependencies', () => {
    const source = readFileSync(resolve(__dirname, 'authorization-resolver.ts'), 'utf8');
    expect(source).not.toMatch(/from ['"](?:@nestjs\/|typeorm|.*cache|.*config|.*logger)/);
    for (const forbidden of ['Date.now', 'new Date', 'console.']) expect(source).not.toContain(forbidden);
  });
});
