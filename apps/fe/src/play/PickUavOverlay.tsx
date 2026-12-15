import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { Room } from '@uav/shared';
import { ModelCard } from '@/components/ModelCard';
import { api } from '@/lib/api';
import { myRoomKey, useUavModels } from '@/lib/rooms';

/** For players who joined after the match started: they take over a free bot UAV. */
export function PickUavOverlay({ roomId, onLeave }: { roomId: string; onLeave: () => void }) {
  const queryClient = useQueryClient();
  const models = useUavModels();
  const pick = useMutation({
    mutationFn: (modelId: string) => api<Room>(`/rooms/${roomId}/pick`, { method: 'POST', body: { modelId } }),
    onSuccess: (room) => queryClient.setQueryData(myRoomKey, room),
  });

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60">
      <div className="card w-full max-w-3xl space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-semibold">Pick a UAV to join the match</h2>
          <button className="btn-secondary" onClick={onLeave}>
            Leave
          </button>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {models.data?.map((model) => (
            <ModelCard
              key={model.id}
              model={model}
              selected={false}
              disabled={pick.isPending}
              onPick={() => pick.mutate(model.id)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
