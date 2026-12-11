import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { seedDemo } from '../scripts/seed-lib.ts';
import { setupTestApi, type TestApi } from './helpers.ts';

describe('flights', () => {
  let api: TestApi;
  let token: string;
  before(async () => {
    api = await setupTestApi();
    await seedDemo(api.db); // pilot1 có 3 chuyến bay mẫu
    const login = await api.request('POST', '/auth/login', { body: { username: 'pilot1', password: '123456' } });
    token = login.body.accessToken;
  });
  after(() => api.close());

  it('danh sách có phân trang, mới nhất lên trước', async () => {
    const res = await api.request('GET', '/me/flights?limit=2', { token });
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 3);
    assert.equal(res.body.items.length, 2);
    assert.ok(new Date(res.body.items[0].startedAt) > new Date(res.body.items[1].startedAt));
    assert.ok(res.body.items[0].pathPreview.length > 0);
  });

  it('chi tiết, đường bay và thống kê', async () => {
    const list = await api.request('GET', '/me/flights', { token });
    const id = list.body.items[0].id;
    const detail = await api.request('GET', `/flights/${id}`, { token });
    assert.equal(detail.status, 200);
    assert.ok(detail.body.distanceM > 0);

    const path = await api.request('GET', `/flights/${id}/path`, { token });
    assert.ok(path.body.points.length > 10);
    const ts = path.body.points.map((p: { t: number }) => p.t);
    assert.deepEqual(ts, [...ts].sort((a, b) => a - b));

    const stats = await api.request('GET', '/me/stats', { token });
    assert.equal(stats.body.flights, 3);
    assert.equal(stats.body.crashes, 1);
  });

  it('không xem được chuyến bay của người khác', async () => {
    const other = await api.register('stranger');
    const list = await api.request('GET', '/me/flights', { token });
    const res = await api.request('GET', `/flights/${list.body.items[0].id}`, { token: other.token });
    assert.equal(res.status, 404);
    const mine = await api.request('GET', '/me/flights', { token: other.token });
    assert.equal(mine.body.total, 0);
  });
});
