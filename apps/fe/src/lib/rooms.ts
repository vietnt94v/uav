import { useQuery } from '@tanstack/react-query';
import type { Room, UavModel } from '@uav/shared';
import { api } from '@/lib/api';

export const myRoomKey = ['me', 'room'];

/** The room I am in (null if none). A user can only be in one room at a time. */
export function useMyRoom(pollMs?: number) {
  return useQuery({
    queryKey: myRoomKey,
    queryFn: () => api<Room | null>('/me/room'),
    refetchInterval: pollMs,
  });
}

export function useUavModels() {
  return useQuery({
    queryKey: ['uav-models'],
    queryFn: () => api<UavModel[]>('/uav-models'),
    staleTime: Infinity,
  });
}

/** Waiting rooms open the waiting page, started rooms open the play page. */
export const roomPath = (room: Room) => (room.status === 'playing' ? `/play/${room.id}` : `/rooms/${room.code}`);
