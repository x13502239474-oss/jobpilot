import { create } from 'zustand';

export interface ToastItem {
  id: string;
  text: string;
  tone: 'info' | 'ok' | 'error';
}

interface UIState {
  sheetStack: string[];
  openSheet: (id: string) => void;
  closeSheet: (id: string) => void;
  closeTop: () => void;
  toasts: ToastItem[];
  toast: (text: string, tone?: ToastItem['tone']) => void;
  dismiss: (id: string) => void;
  online: boolean;
  setOnline: (v: boolean) => void;
}

let seq = 0;

export const useUI = create<UIState>((set, get) => ({
  sheetStack: [],
  openSheet: (id) => set((s) => ({ sheetStack: s.sheetStack.includes(id) ? s.sheetStack : [...s.sheetStack, id] })),
  closeSheet: (id) => set((s) => ({ sheetStack: s.sheetStack.filter((x) => x !== id) })),
  closeTop: () => set((s) => ({ sheetStack: s.sheetStack.slice(0, -1) })),
  toasts: [],
  toast: (text, tone = 'info') => {
    const id = `t${++seq}`;
    set((s) => ({ toasts: [...s.toasts, { id, text, tone }] }));
    setTimeout(() => get().dismiss(id), tone === 'error' ? 4200 : 2600);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
  online: typeof navigator === 'undefined' ? true : navigator.onLine,
  setOnline: (v) => set({ online: v }),
}));

export const toast = (text: string, tone: ToastItem['tone'] = 'info') => useUI.getState().toast(text, tone);
