import { create } from 'zustand';

interface Toast {
  id: number;
  message: string;
  kind: 'info' | 'error';
}

interface ToastState {
  toasts: Toast[];
  show: (message: string, kind?: Toast['kind']) => void;
}

let nextId = 1;

export const useToastStore = create<ToastState>()((set) => ({
  toasts: [],
  show: (message, kind = 'info') => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts, { id, message, kind }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })), 3000);
  },
}));

/** Short helper usable outside components, e.g. in mutation callbacks. */
export const toast = (message: string, kind?: Toast['kind']) => useToastStore.getState().show(message, kind);
