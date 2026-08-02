import { QueryRunner } from 'typeorm';
import { authorizationTableNames, CreateAuthorizationKernel1720000000000 } from './1720000000000-create-authorization-kernel';

describe('authorization kernel migration', () => {
  it('creates exactly the declared 18 tables and inserts the fail-closed singleton', async () => {
    const query = jest.fn().mockResolvedValue(undefined);
    await new CreateAuthorizationKernel1720000000000().up({ query } as unknown as QueryRunner);
    const statements = query.mock.calls.map(([sql]) => String(sql));
    const createdTables = statements.filter((sql) => sql.startsWith('CREATE TABLE ')).map((sql) => sql.match(/^CREATE TABLE ([a-z0-9_]+)/)?.[1]);
    expect(createdTables).toEqual([...authorizationTableNames]);
    expect(statements).toContainEqual(expect.stringContaining("VALUES (1,'uninitialized',1,1,1,UTC_TIMESTAMP(3))"));
    expect(statements.filter((sql) => sql.startsWith('CREATE TRIGGER '))).toHaveLength(10);
  });

  it('drops triggers first and all 18 tables in reverse dependency order', async () => {
    const query = jest.fn().mockResolvedValue(undefined);
    await new CreateAuthorizationKernel1720000000000().down({ query } as unknown as QueryRunner);
    const statements = query.mock.calls.map(([sql]) => String(sql));
    expect(statements.slice(0, 10).every((sql) => sql.startsWith('DROP TRIGGER IF EXISTS'))).toBe(true);
    expect(statements.slice(10)).toEqual([...authorizationTableNames].reverse().map((table) => `DROP TABLE IF EXISTS \`${table}\``));
  });
});
