import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { UAV_MODEL_LIST, cityFoothill } from '@uav/shared';
import { setupTestApi, type TestApi } from './helpers.ts';

describe('catalog', () => {
  let api: TestApi;
  before(async () => {
    api = await setupTestApi();
  });
  after(() => api.close());

  it('GET /uav-models returns the UAV models from packages/shared', async () => {
    const res = await api.request('GET', '/uav-models');
    assert.equal(res.status, 200);
    assert.equal(res.body.length, UAV_MODEL_LIST.length);
    const scout = res.body.find((m: { id: string }) => m.id === 'scout');
    assert.equal(scout.maxSpeed, 22);
    assert.equal(scout.meshKey, 'scout');
  });

  it('GET /maps/:id returns the full MapData', async () => {
    const res = await api.request('GET', '/maps/city-foothill');
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.bounds, cityFoothill.bounds);
    assert.equal(res.body.buildings.length, cityFoothill.buildings.length);
    assert.equal(res.body.routes.length, cityFoothill.routes.length);
  });

  it('unknown map returns 404', async () => {
    assert.equal((await api.request('GET', '/maps/nope')).status, 404);
  });

  it('unknown API returns 404 ROUTE_NOT_FOUND', async () => {
    const res = await api.request('GET', '/abc');
    assert.equal(res.status, 404);
    assert.equal(res.body.error.code, 'ROUTE_NOT_FOUND');
  });
});
