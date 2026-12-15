import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setupTestApi, type TestApi } from './helpers.ts';

describe('rooms', () => {
  let api: TestApi;
  before(async () => {
    api = await setupTestApi();
  });
  after(() => api.close());

  it('full flow: create, join by code, pick UAV, start, find UAV', async () => {
    const host = await api.register('host1');
    const guest = await api.register('guest1');

    const created = await api.request('POST', '/rooms', { token: host.token, body: {} });
    assert.equal(created.status, 201);
    const room = created.body;
    assert.match(room.code, /^[A-Z2-9]{6}$/);
    assert.equal(room.status, 'waiting');
    assert.equal(room.uavs.length, 5);
    assert.ok(room.uavs.every((u: { controller: string }) => u.controller === 'bot'));

    // Invite code is case-insensitive
    const joined = await api.request('POST', '/rooms/join', { token: guest.token, body: { code: room.code.toLowerCase() } });
    assert.equal(joined.status, 200);
    assert.equal(joined.body.members.length, 2);

    // Cannot start before anyone picks a UAV
    const early = await api.request('POST', `/rooms/${room.id}/start`, { token: host.token });
    assert.equal(early.status, 409);
    assert.equal(early.body.error.code, 'NOT_ALL_PICKED');

    const p1 = await api.request('POST', `/rooms/${room.id}/pick`, { token: host.token, body: { modelId: 'scout' } });
    assert.equal(p1.status, 200);
    const p2 = await api.request('POST', `/rooms/${room.id}/pick`, { token: guest.token, body: { modelId: 'heavy' } });
    const players = p2.body.uavs.filter((u: { controller: string }) => u.controller === 'player');
    assert.equal(players.length, 2);
    assert.equal(p2.body.uavs.length, 5); // bots = 5 - players

    // Change UAV model while the room is waiting
    const change = await api.request('POST', `/rooms/${room.id}/pick`, { token: guest.token, body: { modelId: 'standard' } });
    const guestUav = change.body.uavs.find((u: { userId: string }) => u.userId === guest.userId);
    assert.equal(guestUav.modelId, 'standard');

    // Only the host can start
    assert.equal((await api.request('POST', `/rooms/${room.id}/start`, { token: guest.token })).status, 403);
    const started = await api.request('POST', `/rooms/${room.id}/start`, { token: host.token });
    assert.equal(started.status, 200);
    assert.equal(started.body.status, 'playing');

    const found = await api.request('GET', `/rooms/${room.id}/uavs/${guestUav.code.toLowerCase()}`, { token: host.token });
    assert.equal(found.status, 200);
    assert.equal(found.body.id, guestUav.id);

    // Cannot change UAV after start
    const late = await api.request('POST', `/rooms/${room.id}/pick`, { token: guest.token, body: { modelId: 'scout' } });
    assert.equal(late.status, 409);

    // Leaving during a match: the UAV falls in place
    assert.equal((await api.request('POST', `/rooms/${room.id}/leave`, { token: guest.token })).status, 204);
    const after = await api.request('GET', `/rooms/${room.id}`, { token: host.token });
    assert.equal(after.body.uavs.find((u: { id: string }) => u.id === guestUav.id).status, 'fallen');
    assert.equal(after.body.members.length, 1);

    // Coming back does not give a second UAV: leaving counts as elimination
    assert.equal((await api.request('POST', '/rooms/join', { token: guest.token, body: { code: room.code } })).status, 200);
    const again = await api.request('POST', `/rooms/${room.id}/pick`, { token: guest.token, body: { modelId: 'scout' } });
    assert.equal(again.status, 409);
    assert.equal(again.body.error.code, 'ELIMINATED');

    // A new player can join mid-match and take over a bot
    const lateComer = await api.register('late1');
    await api.request('POST', '/rooms/join', { token: lateComer.token, body: { code: room.code } });
    const latePick = await api.request('POST', `/rooms/${room.id}/pick`, { token: lateComer.token, body: { modelId: 'heavy' } });
    assert.equal(latePick.status, 200);
    assert.ok(latePick.body.uavs.some((u: { userId: string }) => u.userId === lateComer.userId));
  });

  it('room holds at most 5 players', async () => {
    const host = await api.register('host2');
    const room = (await api.request('POST', '/rooms', { token: host.token, body: {} })).body;
    for (let i = 0; i < 4; i++) {
      const u = await api.register(`full${i}`);
      assert.equal((await api.request('POST', '/rooms/join', { token: u.token, body: { code: room.code } })).status, 200);
    }
    const sixth = await api.register('full5');
    const res = await api.request('POST', '/rooms/join', { token: sixth.token, body: { code: room.code } });
    assert.equal(res.status, 409);
    assert.equal(res.body.error.code, 'ROOM_FULL');
  });

  it('cannot join 2 rooms at once; leaving a waiting room returns the UAV to bots and transfers host', async () => {
    const a = await api.register('roomA');
    const b = await api.register('roomB');
    const roomA = (await api.request('POST', '/rooms', { token: a.token, body: {} })).body;
    const roomB = (await api.request('POST', '/rooms', { token: b.token, body: {} })).body;

    const dup = await api.request('POST', '/rooms/join', { token: b.token, body: { code: roomA.code } });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, 'ALREADY_IN_ROOM');

    assert.equal((await api.request('DELETE', `/rooms/${roomB.id}`, { token: b.token })).status, 204);
    await api.request('POST', '/rooms/join', { token: b.token, body: { code: roomA.code } });
    await api.request('POST', `/rooms/${roomA.id}/pick`, { token: a.token, body: { modelId: 'scout' } });

    assert.equal((await api.request('POST', `/rooms/${roomA.id}/leave`, { token: a.token })).status, 204);
    const detail = (await api.request('GET', `/rooms/${roomA.id}`, { token: b.token })).body;
    assert.equal(detail.hostId, b.userId);
    assert.ok(detail.uavs.every((u: { controller: string }) => u.controller === 'bot'));

    const mine = await api.request('GET', '/me/room', { token: a.token });
    assert.equal(mine.body, null);

    // Room finishes when the last player leaves
    await api.request('POST', `/rooms/${roomA.id}/leave`, { token: b.token });
    const { rows } = await api.db.query('SELECT status FROM rooms WHERE id = $1', [roomA.id]);
    assert.equal(rows[0].status, 'finished');
  });

  it('outsiders cannot view the room; only the host can delete it', async () => {
    const host = await api.register('host3');
    const other = await api.register('other3');
    const room = (await api.request('POST', '/rooms', { token: host.token, body: {} })).body;
    assert.equal((await api.request('GET', `/rooms/${room.id}`, { token: other.token })).status, 403);
    await api.request('POST', '/rooms/join', { token: other.token, body: { code: room.code } });
    assert.equal((await api.request('DELETE', `/rooms/${room.id}`, { token: other.token })).status, 403);
    assert.equal((await api.request('GET', '/rooms/not-a-uuid', { token: host.token })).status, 400);
  });
});
