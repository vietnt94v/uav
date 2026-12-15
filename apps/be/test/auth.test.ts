import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setupTestApi, type TestApi } from './helpers.ts';

describe('auth', () => {
  let api: TestApi;
  before(async () => {
    api = await setupTestApi();
  });
  after(() => api.close());

  it('registers, logs in, reads /me', async () => {
    const reg = await api.request('POST', '/auth/register', {
      body: { username: 'Alice', password: 'secret123', displayName: 'Alice A' },
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.body.user.displayName, 'Alice A');
    assert.ok(reg.body.accessToken && reg.body.refreshToken);
    assert.equal(reg.body.user.password_hash, undefined);

    const login = await api.request('POST', '/auth/login', { body: { username: 'alice', password: 'secret123' } });
    assert.equal(login.status, 200);

    const me = await api.request('GET', '/me', { token: login.body.accessToken });
    assert.equal(me.status, 200);
    assert.equal(me.body.username, 'Alice');
  });

  it('duplicate username (case-insensitive) returns 409', async () => {
    const res = await api.request('POST', '/auth/register', { body: { username: 'ALICE', password: 'secret123' } });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'USERNAME_TAKEN');
  });

  it('invalid data returns 400 with details', async () => {
    const res = await api.request('POST', '/auth/register', { body: { username: 'a!', password: '1' } });
    assert.equal(res.status, 400);
    assert.equal(res.body.error.code, 'VALIDATION_ERROR');
    assert.ok(res.body.error.details.length >= 2);
  });

  it('wrong password returns 401', async () => {
    const res = await api.request('POST', '/auth/login', { body: { username: 'alice', password: 'wrong-pass' } });
    assert.equal(res.status, 401);
  });

  it('missing or invalid token returns 401', async () => {
    assert.equal((await api.request('GET', '/me')).status, 401);
    assert.equal((await api.request('GET', '/me', { token: 'abc' })).status, 401);
  });

  it('refresh rotates tokens, reusing an old token is rejected, logout revokes', async () => {
    const { refreshToken } = await api.register('bob');
    const r1 = await api.request('POST', '/auth/refresh', { body: { refreshToken } });
    assert.equal(r1.status, 200);
    assert.ok(r1.body.accessToken);
    assert.notEqual(r1.body.refreshToken, refreshToken);

    const reuse = await api.request('POST', '/auth/refresh', { body: { refreshToken } });
    assert.equal(reuse.status, 401);

    assert.equal((await api.request('POST', '/auth/logout', { body: { refreshToken: r1.body.refreshToken } })).status, 204);
    const afterLogout = await api.request('POST', '/auth/refresh', { body: { refreshToken: r1.body.refreshToken } });
    assert.equal(afterLogout.status, 401);
  });

  it('too many login attempts return 429, other endpoints keep their own count', async () => {
    let status = 0;
    for (let i = 0; i < 25 && status !== 429; i++) {
      status = (await api.request('POST', '/auth/login', { body: { username: 'alice', password: 'wrong' } })).status;
    }
    assert.equal(status, 429);
    const reg = await api.request('POST', '/auth/register', { body: { username: 'carol', password: 'secret123' } });
    assert.equal(reg.status, 201);
  });
});
