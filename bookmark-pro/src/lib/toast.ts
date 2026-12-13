import { create } from 'zustand';

interface ToastState {
  message: string | null;
  undoable: boolean;
  show: (message: string, undoable?: boolean) => void;
  hide: () => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useToast = create<ToastState>((set) => ({
  message: null,
  undoable: false,
  show: (message, undoable = true) => {
    clearTimeout(timer);
    set({ message, undoable });
    timer = setTimeout(() => set({ message: null }), 6000);
  },
  hide: () => set({ message: null }),
}));
