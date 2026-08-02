import { readFile, writeFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, sep } from 'node:path';

const root = dirname(fileURLToPath(new URL('../package.json', import.meta.url)));
const existingParity = JSON.parse((await readFile(join(root, 'API_PARITY.json'), 'utf8')).replace(/^\uFEFF/, ''));
const runtimeInput = process.argv[2];
const runtimeRoutes = runtimeInput ? JSON.parse((await readFile(runtimeInput, 'utf8')).replace(/^\uFEFF/, '')) : existingParity.runtimeRoutes;
if (!Array.isArray(runtimeRoutes) || runtimeRoutes.length === 0) throw new Error('Pass a captured runtime route JSON path on first generation.');
const entries = [];
const pending = { inputs: 'pending-runtime-verification', response: 'pending-runtime-verification', errors: 'pending-runtime-verification', callers: 'pending-runtime-verification', tests: 'pending-runtime-verification', nestTarget: 'pending-migration' };
const clean = (path) => `/${path.replace(/^\/+|\/+$/g, '').replace(/\/+/g, '/')}`.replace(/\/$/, '') || '/';
const add = (entry) => entries.push({ status: 'not-started', verification: 'static-source-unverified', ...pending, ...entry });
const resourceActions = { index: [['GET','']], create: [['GET','/create']], store: [['POST','']], show: [['GET','/{id}']], edit: [['GET','/{id}/edit']], update: [['PUT','/{id}'],['PATCH','/{id}']], destroy: [['DELETE','/{id}']] };
const parseList = (text) => [...text.matchAll(/'([^']+)'/g)].map((match) => match[1]);

async function parseRoutes(relativeFile, mounts) {
  const content = await readFile(join(root, relativeFile), 'utf8'); const lines = content.split(/\r?\n/); const groups = [];
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index]; const trim = line.trim(); if (trim.startsWith('//')) continue;
    const prefix = trim.match(/Route::prefix\('([^']+)'\)->group\(function/);
    // Preserve nesting for every group form. A generic middleware/feature group
    // carries no path segment, but its close must not pop an enclosing prefix.
    if (/->group\(function/.test(trim) || /Route::group\(.*function\s*\(/.test(trim)) { groups.push(prefix?.[1] ?? null); continue; }
    if (trim === '});' && groups.length) { groups.pop(); continue; }
    const evidence = { file: relativeFile, line: index + 1, snippet: trim };
    const resource = trim.match(/Route::(api)?resource\('([^']+)'/); const modifier = trim.match(/->(only|except)\((\[[^)]*\])\)/);
    if (resource) {
      const api = Boolean(resource[1]); const name = resource[2]; let actions = Object.keys(resourceActions);
      if (api) actions = actions.filter((action) => !['create','edit'].includes(action));
      const selected = parseList(modifier?.[2] ?? ''); if (modifier?.[1] === 'only') actions = actions.filter((action) => selected.includes(action));
      if (modifier?.[1] === 'except') actions = actions.filter((action) => !selected.includes(action));
      for (const mount of mounts) for (const action of actions) for (const [method, suffix] of resourceActions[action]) add({ id: `${mount.prefix}:${method}:${clean([mount.prefix,...groups.filter(Boolean),name + suffix].join('/'))}`, kind: 'endpoint', method, path: clean([mount.prefix,...groups.filter(Boolean),name + suffix].join('/')), auth: mount.auth, contract: `Laravel ${api ? 'apiResource' : 'resource'}:${action}`, evidence });
      continue;
    }
    const route = trim.match(/Route::(get|post|put|patch|delete)\('([^']+)'/i);
    if (route) for (const mount of mounts) { const method = route[1].toUpperCase(); const path = clean([mount.prefix,...groups.filter(Boolean),route[2]].join('/')); add({ id: `${mount.prefix}:${method}:${path}`, kind: 'endpoint', method, path, auth: mount.auth, contract: 'Laravel route declaration', evidence }); }
  }
}

await parseRoutes('routes/public_routes.php', [{ prefix: '/admin', auth: 'session:admin' }, { prefix: '/teacher', auth: 'session:teacher' }, { prefix: '/student', auth: 'session:student' }]);
await parseRoutes('Modules/AdminRoleAuthModule/routes/module_routes.php', [{ prefix: '/admin', auth: 'session:admin' }, { prefix: '/teacher', auth: 'session:teacher' }, { prefix: '/student', auth: 'session:student' }]);
await parseRoutes('Modules/AdminRoleAuthModule/routes/admin_auth.php', [{ prefix: '/admin', auth: 'admin session lifecycle' }]);
await parseRoutes('Modules/AdminRoleAuthModule/routes/api.php', [{ prefix: '/api', auth: 'sanctum' }]);
await parseRoutes('routes/web.php', [{ prefix: '/', auth: 'public' }]);

async function livewire(directory) { let children; try { children = await readdir(directory, { withFileTypes: true }); } catch { return; } for (const child of children) { const file = join(directory, child.name); if (child.isDirectory()) await livewire(file); else if (child.name.endsWith('.php')) { const content = await readFile(file, 'utf8'); const rel = relative(root, file).split(sep).join('/'); for (const match of content.matchAll(/public\s+function\s+(\w+)\s*\(/g)) { const line = content.slice(0, match.index).split(/\r?\n/).length; add({ id: `livewire:${rel}:${match[1]}`, kind: 'livewire-candidate', method: 'LIVEWIRE', path: `${rel}#${match[1]}`, auth: 'unverified candidate', contract: 'public component method; callable route evidence pending', evidence: { file: rel, line, snippet: match[0] } }); } } } }
await livewire(join(root, 'app', 'Livewire'));
for (const [id, file] of [['command:app:create-sessions','app/Console/Commands/CreateSessions.php'],['command:app:create-teacher-payments','app/Console/Commands/CreateTeacherPayments.php'],['command:app:create-student-payments','app/Console/Commands/CreateStudentPayments.php'],['command:students:promote','app/Console/Commands/PromoteStudentsToNextClass.php'],['event:new-message-notification','app/Events/NewMessageNotification.php'],['integration:echo-pusher','resources/js/echo.js'],['export:students-grades','app/Exports/StudentsGradesExport.php'],['import:students','app/Imports/StudentImport.php'],['import:exam-grades','app/Imports/ExamGradesImport.php']]) { const text = await readFile(join(root,file),'utf8'); add({ id, kind:'non-http', method:'N/A', path:id, auth:'configuration/command policy', contract:'source-derived non-HTTP surface', evidence:{ file,line:1,snippet:text.split(/\r?\n/)[0] } }); }
const unique = new Set(); for (const entry of entries) { if (unique.has(entry.id)) throw new Error(`Duplicate derived entry: ${entry.id}`); unique.add(entry.id); }
const output = { version: 4, generatedAt: new Date().toISOString(), source: { framework:'Laravel 11 / Livewire 3', runtimeVerification:'verified by target-only artisan route:list --json with SQLite in-memory process overrides' }, parity:{ migrated:0, runtimeHttpTotal:runtimeRoutes.length, staticCandidateTotal:entries.length, verifiedTotal:runtimeRoutes.length, note:'Runtime HTTP routes are verified; Livewire candidates and non-HTTP surfaces remain contract-pending.' }, runtimeRoutes, entries };
await writeFile(join(root,'API_PARITY.json'), `${JSON.stringify(output,null,2)}\n`); console.log(`Generated ${entries.length} source-derived parity entries.`);
