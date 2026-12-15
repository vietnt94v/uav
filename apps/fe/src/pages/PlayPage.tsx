import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Room } from '@uav/shared';
import { Suspense, lazy, useEffect } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router';
import { ErrorMessage, Loading } from '@/components/States';
import { api } from '@/lib/api';
import { myRoomKey, useMyRoom } from '@/lib/rooms';
import { EndScreen } from '@/play/EndScreen';
import { Hud } from '@/play/Hud';
import { KeyLegend } from '@/play/KeyLegend';
import { Minimap } from '@/play/Minimap';
import { PickUav } from '@/play/PickUav';
import { usePlayStore } from '@/play/playStore';
import { useMockFlight } from '@/play/useMockFlight';
import { useAuthStore } from '@/stores/authStore';

// Three.js is large, load the 3D view only when the page is opened
const PlayView = lazy(() => import('@/play/PlayView').then((m) => ({ default: m.PlayView })));

/** Play screen. For now the UAVs are moved by a mock simulation. */
export function PlayPage() {
  const { roomId } = useParams();
  const userId = useAuthStore((s) => s.user?.id);
  const myRoom = useMyRoom();
  const room = myRoom.data;
  const uavs = usePlayStore((s) => s.uavs);
  const init = usePlayStore((s) => s.init);
  const me = uavs.find((u) => u.isMe);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const leave = useMutation({
    mutationFn: () => api(`/rooms/${roomId}/leave`, { method: 'POST' }),
    onSuccess: () => {
      queryClient.setQueryData(myRoomKey, null);
      navigate('/lobby');
    },
  });

  const pick = useMutation({
    mutationFn: (modelId: string) => api<Room>(`/rooms/${roomId}/pick`, { method: 'POST', body: { modelId } }),
    onSuccess: (room) => queryClient.setQueryData(myRoomKey, room),
  });

  useEffect(() => {
    if (room) init(room, userId);
  }, [room, userId, init]);
  useMockFlight();

  if (myRoom.isPending) return <Loading />;
  if (myRoom.error) return <ErrorMessage error={myRoom.error} />;
  if (!room || room.id !== roomId) return <Navigate to="/lobby" replace />;

  return (
    <div className="relative h-full bg-slate-950">
      <Suspense fallback={<Loading />}>
        <PlayView />
      </Suspense>
      <div className="absolute left-4 right-4 top-4">{me && <Hud uav={me} />}</div>
      <div className="absolute bottom-4 left-4 space-y-2">
        <KeyLegend />
        <button className="btn-secondary w-full" onClick={() => leave.mutate()} disabled={leave.isPending}>
          Leave match
        </button>
      </div>
      <div className="absolute bottom-4 right-4">
        <Minimap uavs={uavs} />
      </div>
      {/* Joined after the start: pick a UAV (a player who left keeps the fallen one) */}
      {!room.uavs.some((u) => u.userId === userId) && (
        <PickUav onPick={pick.mutate} onLeave={() => leave.mutate()} disabled={pick.isPending} />
      )}
      {me && ['crashed', 'battery_dead', 'fallen'].includes(me.status) && <EndScreen uav={me} onLeave={() => leave.mutate()} />}
    </div>
  );
}
