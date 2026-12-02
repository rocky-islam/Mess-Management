/**
 * MessMate Local Storage & Offline Cache
 * Persistent local persistence layer using AsyncStorage.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import AsyncStorage from '@react-native-async-storage/async-storage';

const PREFIX = '@messmate:';

export const storage = {
  async get<T>(key: string, defaultValue?: T): Promise<T | null> {
    try {
      const val = await AsyncStorage.getItem(`${PREFIX}${key}`);
      if (val === null) return defaultValue ?? null;
      return JSON.parse(val) as T;
    } catch {
      return defaultValue ?? null;
    }
  },

  async set<T>(key: string, value: T): Promise<void> {
    try {
      await AsyncStorage.setItem(`${PREFIX}${key}`, JSON.stringify(value));
    } catch {
      // storage write failure handled gracefully
    }
  },

  async remove(key: string): Promise<void> {
    try {
      await AsyncStorage.removeItem(`${PREFIX}${key}`);
    } catch {
      // ignore
    }
  },

  async clearAll(): Promise<void> {
    try {
      const keys = await AsyncStorage.getAllKeys();
      const messMateKeys = keys.filter((k) => k.startsWith(PREFIX));
      for (const k of messMateKeys) {
        await AsyncStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
  },
};
