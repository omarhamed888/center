/**
 * Slice 1 smoke: Reference Data + Settings Nest APIs
 * Usage: node apps/web/scripts/slice-settings-smoke.mjs [apiBase]
 */
const apiBase = (process.argv[2] || 'http://127.0.0.1:3001/api/v1').replace(/\/$/, '');
const identifier = process.env.SMOKE_USER || 'superadmin';
const password = process.env.SMOKE_PASS || 'nest-php-laravel-fixture';

const SETTINGS_LIST = [
  'settings/departments',
  'settings/types',
  'settings/academic-years',
  'settings/study-classes',
  'settings/subjects',
  'settings/classrooms',
  'settings/behaviors',
  'settings/homework-statuses',
  'settings/payment-statuses',
  'settings/expense-types',
  'settings/grades',
  'settings/daily-studies',
  'settings/subject-grades',
  'settings/total-grades',
  'settings/languages',
  'settings/general',
];

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = { Accept: 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${apiBase}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = text;
  }
  return { status: res.status, json };
}

let failed = 0;

async function main() {
  const login = await request('/auth/login', {
    method: 'POST',
    body: { identifier, password },
  });
  if (login.status !== 201 && login.status !== 200) {
    console.error('login failed', login.status, login.json);
    process.exit(1);
  }
  const token = login.json?.token;
  if (!token) {
    console.error('login missing token');
    process.exit(1);
  }
  console.log('login OK');

  for (const path of SETTINGS_LIST) {
    const res = await request(`/${path}`, { token });
    const ok = res.status === 200;
    console.log(`${ok ? 'OK' : 'FAIL'} GET /${path} -> ${res.status}`);
    if (!ok) failed += 1;
  }

  const created = await request('/settings/departments', {
    method: 'POST',
    token,
    body: { name: `slice1-${Date.now()}` },
  });
  if (created.status !== 201 && created.status !== 200) {
    console.error('FAIL create department', created.status, created.json);
    failed += 1;
  } else {
    const id = created.json?.id;
    console.log(`OK POST settings/departments id=${id}`);
    const updated = await request(`/settings/departments/${id}`, {
      method: 'PUT',
      token,
      body: { locale: 'ar', name: `${created.json.name}-edit` },
    });
    console.log(`${updated.status === 200 ? 'OK' : 'FAIL'} PUT settings/departments/${id} -> ${updated.status}`);
    if (updated.status !== 200) failed += 1;
    const deleted = await request(`/settings/departments/${id}`, { method: 'DELETE', token });
    console.log(`${deleted.status === 204 ? 'OK' : 'FAIL'} DELETE settings/departments/${id} -> ${deleted.status}`);
    if (deleted.status !== 204) failed += 1;
  }

  const roles = await request('/authorization/roles/1', { token });
  const cellId = roles.json?.cells?.find((c) => c.permission_key?.includes('settings.departments:view'))?.id;
  if (cellId) {
    const decision = await request('/authorization/commands/set-role-decision', {
      method: 'POST',
      token,
      body: { role_id: '1', resource_action_id: String(cellId), effect: 'allow' },
    });
    const authOk = decision.status === 200 || decision.status === 201;
    console.log(`${authOk ? 'OK' : 'FAIL'} set-role-decision (auth cell) -> ${decision.status}`);
    if (!authOk) failed += 1;
  } else {
    console.log('SKIP set-role-decision (no settings.departments:view cell on role 1)');
  }

  if (failed > 0) {
    console.error(`slice-settings-smoke: ${failed} failure(s)`);
    process.exit(1);
  }
  console.log('slice-settings-smoke: all passed');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
