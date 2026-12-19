import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const host = '127.0.0.1';
const password = 'securepassword123';
function json(res, status, body) { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); }
async function waitFor(url) { for (let i = 0; i < 100; i++) { try { if ((await fetch(url)).status) return; } catch {} await new Promise(resolve => setTimeout(resolve, 200)); } throw Error('Next did not start'); }
test('account and password routes enforce role, origin, CSRF and sanitize responses', { timeout: 90000 }, async () => {
  const seen = [];
  const spring = http.createServer(async (req, res) => {
    const cookie = req.headers.cookie ?? '';
    const role = cookie.includes('super') ? 'SUPER_ADMIN' : 'ADMIN';
    if (req.url === '/api/me') {
      if (!cookie.includes('super') && !cookie.includes('admin') && !cookie.includes('missing')) return json(res, 401, {});
      return json(res, 200, { name: role === 'SUPER_ADMIN' ? 'boss' : 'admin', authorities: [`ROLE_${role}`], ...(cookie.includes('missing') ? {} : { csrfToken: 'fixture-csrf' }) });
    }
    let body = '';
    for await (const part of req) body += part;
    seen.push({ url: req.url, method: req.method, csrf: req.headers['x-csrf-token'], body });
    if (req.method !== 'GET' && req.headers['x-csrf-token'] !== 'fixture-csrf') return json(res, 403, { detail: 'CSRF denied' });
    if (req.url === '/api/admin/users') {
      if (req.method === 'GET') return json(res, 200, [{ id: 1, username: 'worker', role: 'WORKER', active: true, passwordHash: 'sensitive-hash' }]);
      const data = JSON.parse(body);
      if (data.username === 'taken') return json(res, 409, { detail: 'username exists', passwordHash: 'sensitive-hash' });
      return json(res, 200, { id: 2, username: data.username, role: data.role, active: true, passwordHash: 'sensitive-hash' });
    }
    if (req.url === '/api/admin/users/1' && req.method === 'PATCH') {
      const data = JSON.parse(body);
      if (data.active === false) return json(res, 409, { detail: 'cannot remove last active super admin', secret: 'hidden' });
      return json(res, 200, { id: 1, username: 'worker', role: data.role ?? 'WORKER', active: data.active ?? true, passwordHash: 'sensitive-hash' });
    }
    if (req.url === '/api/admin/users/activity') return json(res, role === 'SUPER_ADMIN' ? 200 : 403, role === 'SUPER_ADMIN' ? [{ id: 1, actorUsername: 'boss', targetUsername: 'worker', action: 'UPDATE', occurredAt: '2026-01-01T00:00:00Z', secret: 'hidden' }] : {});
    if (req.url === '/api/me/password') {
      if (JSON.parse(body).currentPassword !== 'correct') return json(res, 403, { detail: 'current password incorrect' });
      res.writeHead(200); res.end(); return;
    }
    return json(res, 404, {});
  });
  spring.listen(0, host); await once(spring, 'listening');
  const webPort = 33000 + Math.floor(Math.random() * 1000);
  const base = `http://${host}:${webPort}`;
  const web = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', String(webPort), '-H', host], { env: { ...process.env, BACKEND_URL: `http://${host}:${spring.address().port}`, PUBLIC_WEB_URL: base }, stdio: 'ignore' });
  const request = (path, cookie = 'admin', method = 'GET', data, origin = base) => fetch(base + path, { method, headers: { cookie, ...(method !== 'GET' ? { origin, 'content-type': 'application/json' } : {}) }, ...(data ? { body: JSON.stringify(data) } : {}) });
  try {
    await waitFor(base + '/login');
    let res = await request('/api/session/users'); assert.equal(res.status, 200); assert.deepEqual(await res.json(), [{ id: 1, username: 'worker', role: 'WORKER', active: true }]);
    res = await request('/api/session/users', 'admin', 'POST', { username: 'hi', password, role: 'ADMIN' }); assert.equal(res.status, 403);
    res = await request('/api/session/users', 'admin', 'POST', { username: 'hi', password, role: 'SUPER_ADMIN' }); assert.equal(res.status, 403);
    res = await request('/api/session/users', 'admin', 'POST', { username: 'hi', password: 'short', role: 'EDITOR' }); assert.equal(res.status, 400);
    res = await request('/api/session/users', 'admin', 'POST', { username: 'hi', password, role: 'EDITOR' }, 'http://evil.example'); assert.equal(res.status, 403);
    res = await request('/api/session/users', 'missing', 'POST', { username: 'hi', password, role: 'EDITOR' }); assert.equal(res.status, 503);
    res = await request('/api/session/users', 'admin', 'POST', { username: 'taken', password, role: 'EDITOR' }); assert.equal(res.status, 409); assert.match((await res.json()).error, /already exists/);
    res = await request('/api/session/users', 'admin', 'POST', { username: 'editor', password, role: 'EDITOR' }); assert.equal(res.status, 200); assert.deepEqual(await res.json(), { id: 2, username: 'editor', role: 'EDITOR', active: true });
    res = await request('/api/session/users/1', 'admin', 'PATCH', { role: 'ADMIN' }); assert.equal(res.status, 403);
    res = await request('/api/session/users/1', 'admin', 'PATCH', { role: 'VIEWER' }); assert.equal(res.status, 200); assert.equal((await res.text()).includes('sensitive-hash'), false);
    res = await request('/api/session/users/1', 'super', 'PATCH', { active: false }); assert.equal(res.status, 409); const conflict = await res.text(); assert.match(conflict, /last active Super Admin/); assert.equal(conflict.includes('hidden'), false);
    res = await request('/api/session/users/activity', 'admin'); assert.equal(res.status, 403);
    res = await request('/api/session/users/activity', 'super'); assert.equal(res.status, 200); assert.equal((await res.text()).includes('hidden'), false);
    res = await request('/api/session/users', 'super', 'POST', { username: 'newadmin', password, role: 'ADMIN' }); assert.equal(res.status, 200);
    res = await request('/api/session/password', 'admin', 'POST', { currentPassword: 'correct', newPassword: 'short' }); assert.equal(res.status, 400);
    res = await request('/api/session/password', 'admin', 'POST', { currentPassword: 'wrong', newPassword: password }); assert.equal(res.status, 403); assert.match((await res.json()).error, /Current password/);
    res = await request('/api/session/password', 'admin', 'POST', { currentPassword: 'correct', newPassword: password }); assert.equal(res.status, 200); assert.deepEqual(await res.json(), { ok: true });
    res = await request('/admin/settings', 'admin'); assert.equal(res.status, 200); const settingsHtml = await res.text(); assert.match(settingsHtml, /Change password/); assert.match(settingsHtml, /minLength="12"/);
    res = await request('/admin/accounts', 'admin'); assert.equal(res.status, 200); const adminHtml = await res.text(); assert.match(adminHtml, /Create account/); assert.equal(adminHtml.includes('<option value="SUPER_ADMIN"'), false); assert.equal(adminHtml.includes('<option value="ADMIN"'), false);
    res = await request('/admin/accounts', 'super'); assert.equal(res.status, 200); assert.match(await res.text(), /<option value="SUPER_ADMIN"/);
    assert.ok(seen.filter(x => ['POST', 'PATCH'].includes(x.method)).every(x => x.csrf === 'fixture-csrf'));
    assert.equal(seen.some(x => x.body.includes('"role":"SUPER_ADMIN"')), false);
  } finally { web.kill(); spring.close(); }
});
