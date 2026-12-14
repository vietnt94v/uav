import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Room } from '@uav/shared';
import { type FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ErrorMessage, Loading } from '@/components/States';
import { api } from '@/lib/api';
import { myRoomKey, roomPath, useMyRoom } from '@/lib/rooms';

export function LobbyPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const myRoom = useMyRoom();
  const [code, setCode] = useState('');

  const openRoom = (room: Room) => {
    queryClient.setQueryData(myRoomKey, room);
    navigate(roomPath(room));
  };

  const create = useMutation({
    mutationFn: () => api<Room>('/rooms', { method: 'POST' }),
    onSuccess: openRoom,
  });
  const join = useMutation({
    mutationFn: () => api<Room>('/rooms/join', { method: 'POST', body: { code } }),
    onSuccess: openRoom,
  });

  const onJoin = (e: FormEvent) => {
    e.preventDefault();
    join.mutate();
  };

  if (myRoom.isPending) return <Loading />;
  if (myRoom.error) return <ErrorMessage error={myRoom.error} />;

  const room = myRoom.data;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Lobby</h1>

      {room ? (
        <div className="card flex items-center justify-between">
          <div>
            <p className="font-medium">You are in room {room.code}</p>
            <p className="text-sm text-slate-400">
              {room.members.length}/{room.maxPlayers} players · {room.status}
            </p>
          </div>
          <Link to={roomPath(room)} className="btn">
            Open
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card space-y-3">
            <h2 className="font-medium">Create a room</h2>
            <p className="text-sm text-slate-400">You become the host and get an invite code to share.</p>
            <button className="btn" onClick={() => create.mutate()} disabled={create.isPending}>
              Create room
            </button>
          </div>
          <form onSubmit={onJoin} className="card space-y-3">
            <h2 className="font-medium">Join a room</h2>
            <input
              className="input uppercase"
              placeholder="Invite code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.trim())}
            />
            <button className="btn" disabled={code.length !== 6 || join.isPending}>
              Join
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
