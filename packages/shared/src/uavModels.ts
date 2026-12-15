import type { UavModel, UavModelId } from './types.ts';

/** The 3 initial UAV models. The BE seeds the `uav_models` table from here. */
export const UAV_MODELS: Record<UavModelId, UavModel> = {
  scout: {
    id: 'scout',
    name: 'Scout',
    meshKey: 'scout',
    size: { w: 0.6, h: 0.2, d: 0.6 },
    colliderRadius: 0.4,
    maxSpeed: 55,
    maxClimbRate: 7,
    yawRate: 2.6,
    acceleration: 35,
    batteryCapacityS: 240,
    drainHover: 100 / 240,
    drainMove: 0.25,
    radarRadius: 120,
  },
  standard: {
    id: 'standard',
    name: 'Standard',
    meshKey: 'standard',
    size: { w: 1, h: 0.3, d: 1 },
    colliderRadius: 0.6,
    maxSpeed: 40,
    maxClimbRate: 5,
    yawRate: 2,
    acceleration: 22.5,
    batteryCapacityS: 360,
    drainHover: 100 / 360,
    drainMove: 0.15,
    radarRadius: 150,
  },
  heavy: {
    id: 'heavy',
    name: 'Heavy',
    meshKey: 'heavy',
    size: { w: 1.8, h: 0.5, d: 1.8 },
    colliderRadius: 1.1,
    maxSpeed: 27.5,
    maxClimbRate: 3.5,
    yawRate: 1.3,
    acceleration: 12.5,
    batteryCapacityS: 540,
    drainHover: 100 / 540,
    drainMove: 0.1,
    radarRadius: 200,
  },
};

export const UAV_MODEL_LIST: UavModel[] = Object.values(UAV_MODELS);
