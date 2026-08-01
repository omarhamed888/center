import { readFile } from 'node:fs/promises';

const parity = JSON.parse(await readFile(new URL('../API_PARITY.json', import.meta.url), 'utf8'));
if (!Array.isArray(parity.legacySurface) || parity.legacySurface.length === 0) {
  throw new Error('API_PARITY.json must retain a non-empty legacy surface inventory.');
}
if (parity.parity.migrated > 0 && parity.parity.total === null) {
  throw new Error('Set a verified total before reporting migrated legacy endpoints.');
}
console.log(`API parity inventory valid: ${parity.parity.migrated}/${parity.parity.total ?? 'pending verification'} migrated.`);
