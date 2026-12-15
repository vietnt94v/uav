import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Room, UavModel } from '@uav/shared';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ErrorMessage, Loading } from '@/components/States';
import { api } from '@/lib/api';
import { myRoomKey, useMyRoom, useUavModels } from '@/lib/rooms';
import { useAuthStore } from '@/stores/authStore';
import { toast } from '@/stores/toastStore';

/** Waiting room: polls the room every 2s until the host starts the match. */
export function RoomPage() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const myRoom = useMyRoom(2000);
  const models = useUavModels();

  const setRoom = (room: Room | null) => queryClient.setQueryData(myRoomKey, room);
  const roomId = myRoom.data?.id;

  const join = useMutation({
    mutationFn: () => api<Room>('/rooms/join', { method: 'POST', body: { code } }),
    onSuccess: setRoom,
  });
  const pick = useMutation({
    mutationFn: (modelId: string) => api<Room>(`/rooms/${roomId}/pick`, { method: 'POST', body: { modelId } }),
    onSuccess: setRoom,
  });
  const start = useMutation({
    mutationFn: () => api<Room>(`/rooms/${roomId}/start`, { method: 'POST' }),
    onSuccess: setRoom,
  });
  const leave = useMutation({
    mutationFn: () => api(`/rooms/${roomId}/leave`, { method: 'POST' }),
    onSuccess: () => {
      setRoom(null);
      navigate('/lobby');
    },
  });

  if (myRoom.isPending) return <Loading />;
  if (myRoom.error) return <ErrorMessage error={myRoom.error} />;

  const room = myRoom.data;
  // Opened from an invite link but not in this room yet
  if (!room || room.code !== code.toUpperCase()) {
    return (
      <div className="card mx-auto max-w-sm space-y-3 text-center">
        <p>You are not in room {code.toUpperCase()}.</p>
        <button className="btn" onClick={() => join.mutate()} disabled={join.isPending}>
          Join room
        </button>
      </div>
    );
  }
  if (room.status === 'playing') return <Navigate to={`/play/${room.id}`} replace />;

  const isHost = room.hostId === userId;
  const myUav = room.uavs.find((u) => u.userId === userId);
  const allPicked = room.members.every((m) => m.uavId);
  const bots = room.maxPlayers - room.members.length;
  const modelName = (uavId: string | null) => {
    const uav = room.uavs.find((u) => u.id === uavId);
    return models.data?.find((m) => m.id === uav?.modelId)?.name;
  };

  const copyCode = async () => {
    await navigator.clipboard.writeText(room.code);
    toast('Invite code copied');
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-semibold">Room {room.code}</h1>
        <button className="btn-secondary" onClick={copyCode}>
          Copy code
        </button>
        <button className="btn-secondary ml-auto" onClick={() => leave.mutate()} disabled={leave.isPending}>
          Leave
        </button>
        {isHost && (
          <button className="btn" onClick={() => start.mutate()} disabled={!allPicked || start.isPending}>
            Start
          </button>
        )}
      </div>

      <section className="card">
        <h2 className="mb-3 font-medium">
          Players {room.members.length}/{room.maxPlayers} · {bots} bot{bots === 1 ? '' : 's'}
        </h2>
        <ul className="space-y-2">
          {room.members.map((m) => (
            <li key={m.userId} className="flex justify-between text-sm">
              <span>
                {m.displayName}
                {m.userId === room.hostId && <span className="ml-2 text-amber-400">host</span>}
              </span>
              <span className="text-slate-400">{modelName(m.uavId) ?? 'Picking UAV...'}</span>
            </li>
          ))}
        </ul>
        {isHost && !allPicked && <p className="mt-3 text-sm text-slate-400">Everyone must pick a UAV before start.</p>}
      </section>

      <section>
        <h2 className="mb-3 font-medium">Pick your UAV</h2>
        {models.error && <ErrorMessage error={models.error} />}
        <div className="grid gap-4 md:grid-cols-3">
          {models.data?.map((model) => (
            <ModelCard
              key={model.id}
              model={model}
              selected={myUav?.modelId === model.id}
              disabled={pick.isPending}
              onPick={() => pick.mutate(model.id)}
            />
          ))}
        </div>
      </section>
    </div>
  );
}

interface ModelCardProps {
  model: UavModel;
  selected: boolean;
  disabled: boolean;
  onPick: () => void;
}

function ModelCard({ model, selected, disabled, onPick }: ModelCardProps) {
  return (
    <button
      onClick={onPick}
      disabled={disabled}
      className={`card text-left hover:border-sky-500 ${selected ? 'border-sky-500 ring-1 ring-sky-500' : ''}`}
    >
      <h3 className="font-semibold">{model.name}</h3>
      <dl className="mt-2 space-y-1 text-sm text-slate-300">
        <div className="flex justify-between">
          <dt>Max speed</dt>
          <dd>{model.maxSpeed} m/s</dd>
        </div>
        <div className="flex justify-between">
          <dt>Battery</dt>
          <dd>{Math.round(model.batteryCapacityS / 60)} min hover</dd>
        </div>
        <div className="flex justify-between">
          <dt>Size</dt>
          <dd>
            {model.size.w} × {model.size.d} m
          </dd>
        </div>
      </dl>
    </button>
  );
}
