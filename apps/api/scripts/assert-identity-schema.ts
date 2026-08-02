import 'reflect-metadata';
import { createConnection } from 'mysql2/promise';
import { getMetadataArgsStorage } from 'typeorm';
import type { ColumnMetadataArgs } from 'typeorm/metadata-args/ColumnMetadataArgs';
import { identityEntities } from '../src/identity/identity-persistence.module';

type DatabaseColumn = {
  table_name: string; column_name: string; column_type: string; is_nullable: 'YES' | 'NO'; column_default: string | null; collation_name: string | null;
};
type PrimaryColumn = { table_name: string; column_name: string; ordinal_position: number };

const required = ['NEST_DB_HOST', 'NEST_DB_PORT', 'NEST_DB_DATABASE', 'NEST_DB_USERNAME', 'NEST_DB_PASSWORD'] as const;
if (process.env.IDENTITY_SCHEMA_CHECK !== 'true') throw new Error('Set IDENTITY_SCHEMA_CHECK=true to permit this read-only schema assertion.');
if (required.some((key) => !process.env[key])) throw new Error(`Missing required connection values: ${required.filter((key) => !process.env[key]).join(', ')}`);
if (process.env.NEST_DB_HOST !== '127.0.0.1' || process.env.NEST_DB_PORT !== '33307' || process.env.NEST_DB_DATABASE !== 'courses_nestjs_dev') {
  throw new Error('Schema assertion is restricted to 127.0.0.1:33307/courses_nestjs_dev.');
}

function expectedColumnType(column: ColumnMetadataArgs): string {
  const options = column.options as Record<string, unknown>;
  const type = String(options.type);
  if (type === 'bigint') return `bigint${options.unsigned ? ' unsigned' : ''}`;
  if (type === 'varchar') return `varchar(${options.length ?? 255})`;
  if (type === 'decimal') return `decimal(${options.precision},${options.scale})`;
  if (type === 'tinyint') return `tinyint(${options.width ?? 1})`;
  return type;
}

function expectedDefault(column: ColumnMetadataArgs): string | null {
  const value = (column.options as Record<string, unknown>).default;
  if (value === undefined || value === null) return null;
  const resolved = typeof value === 'function' ? value() : String(value);
  return String(resolved).replace(/^'(.*)'$/, '$1');
}

function assertEqual(label: string, expected: unknown, actual: unknown): void {
  if (expected !== actual) throw new Error(`${label}: expected ${String(expected)}, received ${String(actual)}`);
}

async function main(): Promise<void> {
  const storage = getMetadataArgsStorage();
  const mappedTables = identityEntities.map((entity) => {
    const table = storage.tables.find((candidate) => candidate.target === entity);
    if (!table || typeof table.name !== 'string') throw new Error(`Missing entity table metadata for ${entity.name}.`);
    return { entity, tableName: table.name };
  });
  const tableNames = mappedTables.map(({ tableName }) => tableName);
  const placeholders = tableNames.map(() => '?').join(',');
  const connection = await createConnection({ host: process.env.NEST_DB_HOST, port: Number(process.env.NEST_DB_PORT), user: process.env.NEST_DB_USERNAME, password: process.env.NEST_DB_PASSWORD, database: process.env.NEST_DB_DATABASE, connectTimeout: 3000 });
  try {
    const [columnRows] = await connection.query(`SELECT table_name AS table_name, column_name AS column_name, column_type AS column_type, is_nullable AS is_nullable, column_default AS column_default, collation_name AS collation_name FROM information_schema.columns WHERE table_schema = DATABASE() AND table_name IN (${placeholders}) ORDER BY table_name, ordinal_position`, tableNames);
    const [primaryRows] = await connection.query(`SELECT kcu.table_name AS table_name, kcu.column_name AS column_name, kcu.ordinal_position AS ordinal_position FROM information_schema.table_constraints tc JOIN information_schema.key_column_usage kcu ON tc.constraint_schema = kcu.constraint_schema AND tc.table_name = kcu.table_name AND tc.constraint_name = kcu.constraint_name WHERE tc.constraint_schema = DATABASE() AND tc.constraint_type = 'PRIMARY KEY' AND tc.table_name IN (${placeholders}) ORDER BY kcu.table_name, kcu.ordinal_position`, tableNames);
    const columns = columnRows as DatabaseColumn[];
    const primaryColumns = primaryRows as PrimaryColumn[];

    for (const { entity, tableName } of mappedTables) {
      const expectedColumns = storage.columns.filter((column) => column.target === entity);
      const actualColumns = columns.filter((column) => column.table_name === tableName);
      assertEqual(`${tableName} column set`, expectedColumns.map((column) => String(column.options.name)).sort().join(','), actualColumns.map((column) => column.column_name).sort().join(','));
      for (const expected of expectedColumns) {
        const name = String(expected.options.name);
        const actual = actualColumns.find((column) => column.column_name === name);
        if (!actual) throw new Error(`${tableName}.${name}: missing database column.`);
        assertEqual(`${tableName}.${name} type`, expectedColumnType(expected), actual.column_type);
        assertEqual(`${tableName}.${name} nullable`, expected.options.nullable === true ? 'YES' : 'NO', actual.is_nullable);
        assertEqual(`${tableName}.${name} default`, expectedDefault(expected), actual.column_default);
        const collation = (expected.options as Record<string, unknown>).collation ?? null;
        assertEqual(`${tableName}.${name} collation`, collation, actual.collation_name);
      }
      const expectedPrimary = expectedColumns.filter((column) => column.options.primary === true).map((column) => String(column.options.name));
      const actualPrimary = primaryColumns.filter((column) => column.table_name === tableName).map((column) => column.column_name);
      assertEqual(`${tableName} primary key order`, expectedPrimary.join(','), actualPrimary.join(','));
    }
    console.log(`Identity schema assertion passed for ${tableNames.length} read-only mapped tables.`);
  } finally {
    await connection.end();
  }
}

void main();
