import { readFile } from 'node:fs/promises';

const parity = JSON.parse(await readFile(new URL('../API_PARITY.json', import.meta.url), 'utf8'));
if (!Number.isInteger(parity.parity?.total) || parity.parity.total < 1 || !Array.isArray(parity.entries) || parity.parity.total !== parity.entries.length) throw new Error('Parity total must be a positive numeric count equal to entries length.');
for (const entry of parity.entries) for (const field of ['id','kind','method','path','auth','contract','status','verification','evidence']) if (!entry[field]) throw new Error(`Parity entry ${entry.id ?? '<unknown>'} lacks ${field}.`);
if (!parity.entries.some((entry) => entry.kind === 'endpoint') || !parity.entries.some((entry) => entry.kind === 'livewire-action') || !parity.entries.some((entry) => entry.kind === 'non-http')) throw new Error('Parity inventory must include endpoint, Livewire, and non-HTTP surfaces.');
if (!parity.entries.some((entry) => entry.id === 'command:students:promote') || !parity.entries.some((entry) => entry.id === 'integration:echo-pusher')) throw new Error('Required command/integration evidence is missing.');
console.log(`API parity inventory valid: ${parity.parity.migrated}/${parity.parity.total} migrated; ${parity.source.runtimeVerification}.`);
