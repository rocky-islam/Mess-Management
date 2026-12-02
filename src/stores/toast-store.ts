/**
 * MessMate Toast Notification Store
 * Provides floating instant feedback for every user action.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { create } from 'zustand';

export type ToastType = 'success' | 'error' | 'info' | 'warning';

export interface ToastMessage {
  id: string;
  message: string;
  type: ToastType;
  duration?: number;
}

interface ToastState {
  currentToast: ToastMessage | null;
  showToast: (message: string, type?: ToastType, duration?: number) => void;
  hideToast: () => void;
}

export const useToastStore = create<ToastState>((set) => ({
  currentToast: null,

  showToast: (message, type = 'success', duration = 3000) => {
    const id = `toast_${Date.now()}`;
    set({ currentToast: { id, message, type, duration } });

    setTimeout(() => {
      set((state) => (state.currentToast?.id === id ? { currentToast: null } : state));
    }, duration);
  },

  hideToast: () => set({ currentToast: null }),
}));

export const showToast = (message: string, type?: ToastType, duration?: number) => {
  useToastStore.getState().showToast(message, type, duration);
};
