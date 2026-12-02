/**
 * MessMate Realtime Notification Store (Zustand)
 * Manages in-app notifications and unread badge status.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { create } from 'zustand';
import { NotificationItem } from '../domain/types';
import { storage } from '../offline/storage';
import { supabase, isLiveSupabaseConfigured } from '../database/supabase';
import { isValidUUID } from '../utils/uuid';
import { playNotificationAlertSound } from '../utils/sound';

interface NotificationState {
  notifications: NotificationItem[];
  unreadCount: number;
  addNotification: (notification: NotificationItem) => void;
  broadcastToMess: (notification: Omit<NotificationItem, 'recipient_id' | 'id'>, memberIds: string[]) => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  initializeNotifications: () => Promise<void>;
  subscribeToNotifications: (userId: string) => () => void;
}

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [];

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: INITIAL_NOTIFICATIONS,
  unreadCount: 0,

  addNotification: (notification) => {
    const updated = [notification, ...get().notifications.filter((n) => n.id !== notification.id)];
    set({
      notifications: updated,
      unreadCount: updated.filter((n) => !n.is_read).length,
    });
    storage.set('notifications', updated).catch(() => {});
  },

  broadcastToMess: (notification, memberIds) => {
    const targetIds = memberIds && memberIds.length > 0 ? memberIds : ['all_members'];
    const newNotifs: NotificationItem[] = targetIds.map((memId, idx) => ({
      ...notification,
      id: `notif_bc_${Date.now()}_${idx}`,
      recipient_id: memId,
    }));
    const updated = [...newNotifs, ...get().notifications];
    set({
      notifications: updated,
      unreadCount: updated.filter((n) => !n.is_read).length,
    });
    storage.set('notifications', updated).catch(() => {});
  },

  markAsRead: async (id) => {
    const updated = get().notifications.map((n) => (n.id === id ? { ...n, is_read: true } : n));
    set({
      notifications: updated,
      unreadCount: updated.filter((n) => !n.is_read).length,
    });
    await storage.set('notifications', updated);
    if (isLiveSupabaseConfigured && isValidUUID(id)) {
      Promise.resolve(supabase.from('notifications').update({ is_read: true }).eq('id', id)).catch(() => {});
    }
  },

  markAllAsRead: async () => {
    const updated = get().notifications.map((n) => ({ ...n, is_read: true }));
    set({
      notifications: updated,
      unreadCount: 0,
    });
    await storage.set('notifications', updated);
    if (isLiveSupabaseConfigured) {
      const { useAuthStore } = await import('./auth-store');
      const user = useAuthStore.getState().user;
      if (user && isValidUUID(user.id)) {
        Promise.resolve(supabase.from('notifications').update({ is_read: true }).eq('recipient_id', user.id)).catch(() => {});
      }
    }
  },

  subscribeToNotifications: (userId: string) => {
    if (!isLiveSupabaseConfigured || !isValidUUID(userId)) return () => {};

    const channel = supabase
      .channel(`notifs_${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${userId}`,
        },
        (payload: any) => {
          if (payload.new) {
            get().addNotification(payload.new as NotificationItem);
            playNotificationAlertSound().catch(() => {});
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  },

  initializeNotifications: async () => {
    const cached = await storage.get<NotificationItem[]>('notifications');
    if (cached) {
      set({
        notifications: cached,
        unreadCount: cached.filter((n) => !n.is_read).length,
      });
    }

    if (isLiveSupabaseConfigured) {
      try {
        const { useAuthStore } = await import('./auth-store');
        const user = useAuthStore.getState().user;
        if (user && isValidUUID(user.id)) {
          const { data, error } = await supabase
            .from('notifications')
            .select('*')
            .eq('recipient_id', user.id)
            .order('created_at', { ascending: false })
            .limit(50);

          if (!error && data) {
            set({
              notifications: data as NotificationItem[],
              unreadCount: data.filter((n: any) => !n.is_read).length,
            });
            await storage.set('notifications', data);
          }
        }
      } catch {
        // fallback
      }
    }
  },
}));
