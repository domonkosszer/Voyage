import test from 'node:test';
import assert from 'node:assert/strict';
import { isAdmin, sameOrigin, requireAdmin, cmsActor, authorizeArticles, canEditArticle, canManageArticles } from '../lib/admin-auth.ts';

const originalFetch = globalThis.fetch;
const originalBackend = process.env.BACKEND_URL;
const originalPublic = process.env.PUBLIC_WEB_URL;
const request = (method = 'POST', headers = {}) => new Request('https://site.example/api/blog/create', {
  method, headers: { host: 'site.example', origin: 'https://site.example', cookie: 'session=test', ...headers },
});

test.after(() => {
  globalThis.fetch = originalFetch;
  if (originalBackend === undefined) delete process.env.BACKEND_URL;
  else process.env.BACKEND_URL = originalBackend;
  if (originalPublic === undefined) delete process.env.PUBLIC_WEB_URL;
  else process.env.PUBLIC_WEB_URL = originalPublic;
});

test('only exact admin authorities are accepted', () => {
  assert.equal(isAdmin({ authorities: [{ authority: 'ROLE_ADMIN' }] }), true);
  assert.equal(isAdmin({ authorities: ['ROLE_ADMIN'] }), true);
  assert.equal(isAdmin({ authorities: ['ROLE_SUPER_ADMIN'] }), true);
  assert.equal(isAdmin({ authorities: [{ authority: 'ROLE_SUPER_ADMIN' }] }), true);
  for (const value of [null, {}, { authorities: ['ROLE_ADMINISTRATOR'] }, { authorities: [{ authority: 'ROLE_ADMINISTRATOR' }] }, { authorities: [{ authority: 'ROLE_USER' }] }]) {
    assert.equal(isAdmin(value), false);
  }
});

test('origin checks ignore spoofed proxy headers and reject missing, null, mismatched or spoofed Host', () => {
  delete process.env.PUBLIC_WEB_URL;
  assert.equal(sameOrigin(request()), true);
  assert.equal(sameOrigin(request('POST', { origin: 'https://attacker.example', 'x-forwarded-host': 'attacker.example' })), false);
  assert.equal(sameOrigin(request('POST', { origin: 'https://attacker.example', forwarded: 'host=attacker.example' })), false);
  assert.equal(sameOrigin(request('POST', { origin: 'null' })), false);
  assert.equal(sameOrigin(request('POST', { origin: '' })), false);
  assert.equal(sameOrigin(request('POST', { host: 'attacker.example', origin: 'https://attacker.example' })), false);
  process.env.PUBLIC_WEB_URL = 'https://site.example';
  assert.equal(sameOrigin(request('POST', { host: 'internal.local' })), true);
  assert.equal(sameOrigin(request('POST', { origin: 'https://attacker.example', host: 'attacker.example' })), false);
  delete process.env.PUBLIC_WEB_URL;
});

test('guard fails closed for missing backend/cookie, backend errors, invalid role and cross-origin requests', async () => {
  delete process.env.BACKEND_URL;
  let calls = 0;
  globalThis.fetch = async () => { calls++; return Response.json({ authorities: [{ authority: 'ROLE_ADMIN' }] }); };
  assert.equal((await requireAdmin(request())).status, 401);
  process.env.BACKEND_URL = 'http://backend.internal';
  assert.equal((await requireAdmin(request('POST', { cookie: '' }))).status, 401);
  assert.equal((await requireAdmin(request('POST', { origin: 'https://evil.example' }))).status, 403);
  assert.equal(calls, 0);
  globalThis.fetch = async () => { throw new Error('offline'); };
  assert.equal((await requireAdmin(request())).status, 401);
  globalThis.fetch = async () => new Response(null, { status: 401 });
  assert.equal((await requireAdmin(request())).status, 401);
  globalThis.fetch = async () => Response.json({ authorities: [{ authority: 'ROLE_USER' }] });
  assert.equal((await requireAdmin(request())).status, 401);
  globalThis.fetch = async () => new Response('not json');
  assert.equal((await requireAdmin(request())).status, 401);
});

test('guard forwards cookie only to /api/me with no-store and permits authenticated GET/POST', async () => {
  process.env.BACKEND_URL = 'http://backend.internal';
  let calls = 0;
  globalThis.fetch = async (url, options) => {
    calls++;
    assert.equal(url.href, 'http://backend.internal/api/me');
    assert.equal(options.headers.cookie, 'session=test');
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'manual');
    return Response.json({ authorities: [{ authority: 'ROLE_ADMIN' }] });
  };
  assert.equal(await requireAdmin(request()), null);
  assert.equal(await requireAdmin(request('GET', { origin: '' })), null);
  assert.equal(calls, 2);
});

test('Spring identities and author ownership are fail-closed', () => {
  for (const role of ['ADMIN', 'SUPER_ADMIN', 'EDITOR', 'AUTHOR', 'VIEWER'])
    assert.deepEqual(cmsActor({ name: 'alice', role, authorities: [`ROLE_${role}`] }), { username: 'alice', role });
  assert.equal(cmsActor({ name: 'alice', authorities: ['ROLE_WORKER'] }), null);
  assert.equal(cmsActor({ name: 'alice', role: 'ADMIN', authorities: ['ROLE_VIEWER'] }), null);
  assert.equal(cmsActor({ authorities: ['ROLE_AUTHOR'] }), null);
  assert.equal(canEditArticle({ role: 'AUTHOR', username: 'alice' }, { meta: { author: 'alice', published: false } }), true);
  for (const meta of [{ published: false }, { author: 'bob', published: false }, { author: 'alice', published: true }])
    assert.equal(canEditArticle({ role: 'AUTHOR', username: 'alice' }, { meta }), false);
  assert.equal(canEditArticle({ role: 'EDITOR', username: 'bob' }, { meta: { published: true } }), true);
  assert.equal(canManageArticles({ role: 'ADMIN', username: 'admin' }), true);
});

test('article guard permits read, denies viewer writes and author management, allows editor/admin publishing', async () => {
  process.env.BACKEND_URL = 'http://backend.internal';
  let role = 'VIEWER';
  globalThis.fetch = async (url, options) => {
    assert.equal(url.href, 'http://backend.internal/api/me');
    assert.equal(options.cache, 'no-store');
    return Response.json({ name: 'alice', role, authorities: [`ROLE_${role}`] });
  };
  assert.ok((await authorizeArticles(request('GET'))).actor);
  assert.equal((await authorizeArticles(request(), 'write')).denied.status, 403);
  role = 'AUTHOR';
  assert.ok((await authorizeArticles(request(), 'write')).actor);
  assert.equal((await authorizeArticles(request('DELETE'), 'manage')).denied.status, 403);
  role = 'EDITOR';
  assert.ok((await authorizeArticles(request('DELETE'), 'manage')).actor);
  role = 'ADMIN';
  assert.ok((await authorizeArticles(request(), 'manage')).actor);
  assert.equal((await authorizeArticles(request('POST', { origin: 'https://evil.example', 'x-forwarded-host': 'site.example' }), 'write')).denied.status, 403);
  assert.equal((await authorizeArticles(request('POST', { cookie: '' }), 'read')).denied.status, 401);
});
