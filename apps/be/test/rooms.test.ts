import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { setupTestApi, type TestApi } from './helpers.ts';

describe('rooms', () => {
  let api: TestApi;
  before(async () => {
    api = await setupTestApi();
  });
  after(() => api.close());

  it('luồng đầy đủ: tạo, vào bằng mã, chọn UAV, bắt đầu, tìm UAV', async () => {
    const host = await api.register('host1');
    const guest = await api.register('guest1');

    const created = await api.request('POST', '/rooms', { token: host.token, body: {} });
    assert.equal(created.status, 201);
    const room = created.body;
    assert.match(room.code, /^[A-Z2-9]{6}$/);
    assert.equal(room.status, 'waiting');
    assert.equal(room.uavs.length, 5);
    assert.ok(room.uavs.every((u: { controller: string }) => u.controller === 'bot'));

    // Mã mời không phân biệt hoa thường
    const joined = await api.request('POST', '/rooms/join', { token: guest.token, body: { code: room.code.toLowerCase() } });
    assert.equal(joined.status, 200);
    assert.equal(joined.body.members.length, 2);

    // Chưa ai chọn UAV thì không start được
    const early = await api.request('POST', `/rooms/${room.id}/start`, { token: host.token });
    assert.equal(early.status, 409);
    assert.equal(early.body.error.code, 'NOT_ALL_PICKED');

    const p1 = await api.request('POST', `/rooms/${room.id}/pick`, { token: host.token, body: { modelId: 'scout' } });
    assert.equal(p1.status, 200);
    const p2 = await api.request('POST', `/rooms/${room.id}/pick`, { token: guest.token, body: { modelId: 'heavy' } });
    const players = p2.body.uavs.filter((u: { controller: string }) => u.controller === 'player');
    assert.equal(players.length, 2);
    assert.equal(p2.body.uavs.length, 5); // số bot = 5 - số người chơi

    // Đổi loại UAV khi phòng còn chờ
    const change = await api.request('POST', `/rooms/${room.id}/pick`, { token: guest.token, body: { modelId: 'standard' } });
    const guestUav = change.body.uavs.find((u: { userId: string }) => u.userId === guest.userId);
    assert.equal(guestUav.modelId, 'standard');

    // Chỉ chủ phòng được start
    assert.equal((await api.request('POST', `/rooms/${room.id}/start`, { token: guest.token })).status, 403);
    const started = await api.request('POST', `/rooms/${room.id}/start`, { token: host.token });
    assert.equal(started.status, 200);
    assert.equal(started.body.status, 'playing');

    const found = await api.request('GET', `/rooms/${room.id}/uavs/${guestUav.code.toLowerCase()}`, { token: host.token });
    assert.equal(found.status, 200);
    assert.equal(found.body.id, guestUav.id);

    // Đã start thì không đổi UAV được
    const late = await api.request('POST', `/rooms/${room.id}/pick`, { token: guest.token, body: { modelId: 'scout' } });
    assert.equal(late.status, 409);

    // Rời phòng khi đang chơi: UAV rơi tại chỗ
    assert.equal((await api.request('POST', `/rooms/${room.id}/leave`, { token: guest.token })).status, 204);
    const after = await api.request('GET', `/rooms/${room.id}`, { token: host.token });
    assert.equal(after.body.uavs.find((u: { id: string }) => u.id === guestUav.id).status, 'fallen');
    assert.equal(after.body.members.length, 1);
  });

  it('phòng tối đa 5 người', async () => {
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

  it('không vào 2 phòng cùng lúc; rời phòng đang chờ thì UAV trả lại cho bot và chuyển chủ phòng', async () => {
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

    // Người cuối rời thì phòng kết thúc
    await api.request('POST', `/rooms/${roomA.id}/leave`, { token: b.token });
    const { rows } = await api.db.query('SELECT status FROM rooms WHERE id = $1', [roomA.id]);
    assert.equal(rows[0].status, 'finished');
  });

  it('người ngoài không xem được phòng; chỉ chủ phòng được hủy', async () => {
    const host = await api.register('host3');
    const other = await api.register('other3');
    const room = (await api.request('POST', '/rooms', { token: host.token, body: {} })).body;
    assert.equal((await api.request('GET', `/rooms/${room.id}`, { token: other.token })).status, 403);
    await api.request('POST', '/rooms/join', { token: other.token, body: { code: room.code } });
    assert.equal((await api.request('DELETE', `/rooms/${room.id}`, { token: other.token })).status, 403);
    assert.equal((await api.request('GET', '/rooms/not-a-uuid', { token: host.token })).status, 400);
  });
});
