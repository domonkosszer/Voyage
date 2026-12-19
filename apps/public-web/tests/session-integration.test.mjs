import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

const host = '127.0.0.1';
function serve(handler) { const server = http.createServer(handler); server.listen(0, host); return server; }
async function waitFor(url) { for (let i = 0; i < 90; i++) { try { const r = await fetch(url); if (r.status) return; } catch {} await new Promise(resolve => setTimeout(resolve, 300)); } throw new Error('Next server did not become ready'); }
test('session proxy: same-origin, Spring cookie, authorization, account allowlist and logout', { timeout: 90000 }, async () => {
  const spring = serve(async (req, res) => {
    if (req.url === '/login' && req.method === 'POST') { let body = ''; for await (const chunk of req) body += chunk; if (body.includes('username=admin') && body.includes('password=secret')) { res.writeHead(302, { location: 'http://evil.example/redirect', 'set-cookie': 'JSESSIONID=fixture-token; Path=/; HttpOnly' }); res.end(); return; } res.writeHead(302, { location: '/login?error' }); res.end(); return; }
    if (req.url === '/api/me') { if (req.headers.cookie?.includes('JSESSIONID=fixture-token')) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ name: 'Test admin', authorities: ['ROLE_ADMIN'], csrfToken: 'csrf-fixture' })); return; } res.writeHead(401); res.end(); return; }
    if (req.url === '/api/admin/users') { if (req.method === 'POST' && req.headers['x-csrf-token'] !== 'csrf-fixture') { res.writeHead(403); res.end(); return; } res.setHeader('content-type', 'application/json'); res.end(req.method === 'POST' ? JSON.stringify({ id: 2, username: 'member', role: 'WORKER', active: true, passwordHash: 'must-not-leak' }) : JSON.stringify([{ id: 1, username: 'admin', role: 'ADMIN', active: true, passwordHash: 'must-not-leak' }])); return; }
    if (req.url === '/logout') { res.writeHead(302, { location: 'http://localhost:3000/login' }); res.end(); return; }
    res.writeHead(404); res.end();
  });
  await once(spring, 'listening');
  const port = spring.address().port;
  const webPort = 31000 + Math.floor(Math.random() * 1000);
  const web = spawn('node', ['node_modules/next/dist/bin/next', 'start', '-p', String(webPort), '-H', host], { env: { ...process.env, BACKEND_URL: `http://${host}:${port}`, PUBLIC_WEB_URL: `http://${host}:${webPort}` }, stdio: 'ignore' });
  const base = `http://${host}:${webPort}`;
  const login = (username, password, origin = base) => fetch(base + '/api/session/login', { method: 'POST', headers: { origin, 'content-type': 'application/json' }, body: JSON.stringify({ username, password }), redirect: 'manual' });
  try {
    await waitFor(base + '/login');
    let res = await login('admin', 'secret', 'http://evil.example'); assert.equal(res.status, 403);
    res = await login('admin', 'wrong'); assert.equal(res.status, 401);
    res = await login('admin', 'secret'); assert.equal(res.status, 200); assert.equal(res.headers.get('location'), null);
    const cookie = res.headers.get('set-cookie'); assert.match(cookie, /JSESSIONID=fixture-token/); assert.match(cookie, /HttpOnly/i);
    res = await fetch(base + '/api/session/users'); assert.equal(res.status, 401);
    res = await fetch(base + '/api/session/users', { headers: { cookie } }); assert.equal(res.status, 200); assert.equal((await res.text()).includes('must-not-leak'), false);
    res = await fetch(base + '/api/session/users', { method: 'POST', headers: { cookie, origin: base, 'content-type': 'application/json' }, body: JSON.stringify({ username: 'member', password: 'newpassword123', role: 'WORKER' }) }); assert.equal(res.status, 200);
    res = await fetch(base + '/api/session/logout', { method: 'POST', headers: { cookie, origin: base }, redirect: 'manual' }); assert.equal(res.status, 200); assert.equal(res.headers.get('location'), null); assert.match(res.headers.get('set-cookie'), /Max-Age=0/);
    res = await fetch(base + '/admin', { redirect: 'manual' }); assert.equal(res.status, 307); assert.equal(res.headers.get('location'), '/login');
  } finally { web.kill(); spring.close(); }
});
