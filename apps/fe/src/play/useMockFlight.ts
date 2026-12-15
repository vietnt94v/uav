import { useEffect } from 'react';
import type { Input } from '@/play/mockSim';
import { usePlayStore } from '@/play/playStore';

const TICK_MS = 50; // 20 Hz, same rate the BE engine will use

/** Key → [axis, value]. W/S forward/back, A/D turn, Q/E strafe, Space/Shift up/down. */
const KEYS: Record<string, [keyof Input, number]> = {
  KeyW: ['forward', 1],
  KeyS: ['forward', -1],
  KeyA: ['turn', 1],
  KeyD: ['turn', -1],
  KeyQ: ['strafe', -1],
  KeyE: ['strafe', 1],
  Space: ['climb', 1],
  ShiftLeft: ['climb', -1],
};

/** Reads the keyboard and runs the mock simulation while the Play page is open. */
export function useMockFlight() {
  useEffect(() => {
    const pressed = new Set<string>();
    const onDown = (e: KeyboardEvent) => {
      if (!KEYS[e.code]) return;
      e.preventDefault(); // stop Space from scrolling the page
      pressed.add(e.code);
    };
    const onUp = (e: KeyboardEvent) => pressed.delete(e.code);
    const onBlur = () => pressed.clear();

    const timer = setInterval(() => {
      const input: Input = { forward: 0, strafe: 0, turn: 0, climb: 0 };
      for (const code of pressed) {
        const [axis, value] = KEYS[code]!;
        input[axis] += value;
      }
      usePlayStore.getState().tick(input, TICK_MS / 1000);
    }, TICK_MS);

    window.addEventListener('keydown', onDown);
    window.addEventListener('keyup', onUp);
    window.addEventListener('blur', onBlur);
    return () => {
      clearInterval(timer);
      window.removeEventListener('keydown', onDown);
      window.removeEventListener('keyup', onUp);
      window.removeEventListener('blur', onBlur);
    };
  }, []);
}
