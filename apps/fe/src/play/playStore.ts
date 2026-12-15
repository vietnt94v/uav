import { type Room, UAV_MODELS, cityFoothill } from '@uav/shared';
import { create } from 'zustand';
import { type Input, type SimUav, stepBot, stepPlayer } from '@/play/mockSim';

const map = cityFoothill;

interface PlayState {
  uavs: SimUav[];
  /** Create the UAVs from the room data returned by the BE */
  init: (room: Room, userId: string | undefined) => void;
  tick: (input: Input, dt: number) => void;
}

export const usePlayStore = create<PlayState>()((set) => ({
  uavs: [],
  init: (room, userId) =>
    set({
      uavs: room.uavs.map((u) => ({
        id: u.id,
        code: u.code,
        isMe: u.userId === userId,
        model: UAV_MODELS[u.modelId],
        ...u.position,
        yaw: u.yaw,
        speed: 0,
        battery: u.battery,
        status: u.controller === 'bot' ? 'flying' : u.status, // keeps 'fallen' for players who left
        crashReason: null,
        routeId: u.routeId,
        waypoint: 1,
      })),
    }),
  tick: (input, dt) =>
    set((s) => ({ uavs: s.uavs.map((u) => (u.isMe ? stepPlayer(map, u, input, dt) : stepBot(map, u, dt))) })),
}));

export const useMyUav = () => usePlayStore((s) => s.uavs.find((u) => u.isMe));
