import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const root = dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const parity = JSON.parse(await readFile(join(root,'API_PARITY.json'),'utf8'));
if (!Number.isInteger(parity.parity?.total) || parity.parity.total < 1 || parity.parity.total !== parity.entries?.length) throw new Error('Parity total must match a non-empty entries list.');
const ids = new Set(); for (const entry of parity.entries) { for (const field of ['id','kind','method','path','auth','contract','status','verification','evidence','inputs','response','errors','callers','tests','nestTarget']) if (!entry[field]) throw new Error(`Missing ${field} in ${entry.id ?? '<unknown>'}`); if (ids.has(entry.id)) throw new Error(`Duplicate entry id: ${entry.id}`); ids.add(entry.id); const source = await readFile(join(root,entry.evidence.file),'utf8'); const evidenceLine = source.split(/\r?\n/)[entry.evidence.line - 1] ?? ''; if (entry.evidence.snippet && !evidenceLine.includes(entry.evidence.snippet)) throw new Error(`Stale/impossible evidence for ${entry.id}`); if (entry.kind === 'endpoint' && !entry.path.startsWith('/')) throw new Error(`Invalid endpoint path: ${entry.id}`); }
if (!parity.entries.some((e) => e.kind === 'endpoint') || !parity.entries.some((e) => e.kind === 'livewire-candidate') || !parity.entries.some((e) => e.kind === 'non-http')) throw new Error('Missing a required source surface category.');
const moduleRoutes = 'Modules/AdminRoleAuthModule/routes/module_routes.php';
for (const expectedPath of ['/admin/settings/firebase-settings', '/admin/settings/languages', '/admin/settings/file-manager']) {
  if (!parity.entries.some((entry) => entry.path === expectedPath && entry.evidence.file === moduleRoutes)) throw new Error(`Missing or incorrectly scoped module route: ${expectedPath}`);
}
console.log(`API parity inventory valid: ${parity.parity.migrated}/${parity.parity.total}; ${parity.source.runtimeVerification}.`);
