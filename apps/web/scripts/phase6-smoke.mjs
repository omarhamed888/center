/**
 * Phase 6 smoke: login → me → check-cells → sample gated routes.
 * Usage: node apps/web/scripts/phase6-smoke.mjs [apiBase]
 * Default apiBase: http://127.0.0.1:3001/api/v1
 */
const apiBase = (process.argv[2] || 'http://127.0.0.1:3001/api/v1').replace(/\/$/, '');
const identifier = process.env.SMOKE_USER || 'superadmin';
const password = process.env.SMOKE_PASS || 'nest-php-laravel-fixture';

async function req(path, { method = 'GET', token, body } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

const sampleCells = [
  { resourceKey: 'authorization.system', actionKey: 'view' },
  { resourceKey: 'people.students', actionKey: 'view' },
  { resourceKey: 'financials.expenses', actionKey: 'view' },
  { resourceKey: 'reports.track-financials', actionKey: 'view' },
];

async function main() {
  console.log(`API ${apiBase}`);
  const login = await req('/auth/login', {
    method: 'POST',
    body: { identifier, password, remember: false },
  });
  assert(login.status === 201 || login.status === 200, `login failed: ${login.status}`);
  const token = login.json?.token;
  assert(token, 'missing token');
  console.log('OK login', login.json.principal);

  const me = await req('/auth/me', { token });
  assert(me.status === 200, `me failed: ${me.status}`);
  console.log('OK me', me.json.principal);

  const cells = await req('/authorization/check-cells', {
    method: 'POST',
    token,
    body: { cells: sampleCells },
  });
  assert(cells.status === 200 || cells.status === 201, `check-cells failed: ${cells.status} ${JSON.stringify(cells.json)}`);
  assert(Array.isArray(cells.json?.results), 'check-cells missing results');
  console.log(
    'OK check-cells',
    cells.json.results.map((r) => `${r.resourceKey}:${r.allowed}`).join(', '),
  );

  const probes = [
    '/dashboard/metrics',
    '/people/students?limit=5',
    '/reports/track-financials?page=1&per_page=5',
    '/sheets/expenses?page=1&per_page=5',
  ];
  for (const path of probes) {
    const r = await req(path, { token });
    assert(r.status === 200, `probe ${path} → ${r.status}`);
    console.log('OK', path, r.status);
  }

  console.log('Phase 6 smoke passed.');
}

main().catch((err) => {
  console.error('Phase 6 smoke FAILED:', err.message || err);
  process.exit(1);
});
