import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setupTestApi, type TestApi } from './helpers.ts';

describe('users', () => {
  let api: TestApi;
  before(async () => {
    api = await setupTestApi();
  });
  after(() => api.close());

  it('tìm user, xem theo id, đổi displayName', async () => {
    const me = await api.register('bob_1');

    const list = await api.request('GET', '/users?q=bob');
    assert.equal(list.status, 200);
    assert.equal(list.body[0].username, 'bob_1');

    const one = await api.request('GET', `/users/${me.userId}`);
    assert.equal(one.status, 200);

    const bad = await api.request('GET', '/users/khong-phai-uuid');
    assert.equal(bad.status, 400);

    const noAuth = await api.request('PATCH', '/me', { body: { displayName: 'Bob' } });
    assert.equal(noAuth.status, 401);

    const upd = await api.request('PATCH', '/me', { token: me.token, body: { displayName: 'Bob mới' } });
    assert.equal(upd.status, 200);
    assert.equal(upd.body.displayName, 'Bob mới');
  });
});
