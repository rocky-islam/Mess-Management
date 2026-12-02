/**
 * MessMate Notification Sound & Tone Engine
 * Supports custom sound tone selection, Web Audio API synthesis,
 * Expo Haptics vibration, and user-configured tone preferences.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';
import { storage } from '../offline/storage';

export type NotificationSoundType =
  | 'bell'
  | 'chime'
  | 'gong'
  | 'cheerful'
  | 'vibrate_only'
  | 'mute';

export interface SoundOption {
  id: NotificationSoundType;
  title: string;
  description: string;
  icon: string;
}

export const SOUND_OPTIONS: SoundOption[] = [
  {
    id: 'bell',
    title: 'ডিফল্ট মেস বেল (Default Bell)',
    description: 'পরিষ্কার ও স্পষ্ট ২-টোন নোটিফিকেশন বেল',
    icon: 'notifications',
  },
  {
    id: 'chime',
    title: 'মৃদু সুর (Soft Melodic Chime)',
    description: 'মনোরম ও শান্ত ৩-নোট মেলোডি',
    icon: 'musical-notes',
  },
  {
    id: 'gong',
    title: 'জরুরি সংকেত (Urgent Gong)',
    description: 'গুরুত্বপূর্ণ পরিবর্তনের জন্য গভীর অ্যালার্ট',
    icon: 'alert-circle',
  },
  {
    id: 'cheerful',
    title: 'আনন্দদায়ক সুর (Cheerful Chime)',
    description: 'খুশির বার্তা ও দ্রুত আপডেটের সুর',
    icon: 'sparkles',
  },
  {
    id: 'vibrate_only',
    title: 'শুধুমাত্র ভাইব্রেশন (Vibrate Only)',
    description: 'কোনো শব্দ হবে না, শুধু ফোনে মৃদু কম্পন হবে',
    icon: 'phone-portrait-outline',
  },
  {
    id: 'mute',
    title: 'সম্পূর্ণ নীরব (Silent / Mute)',
    description: 'কোনো শব্দ বা ভাইব্রেশন হবে না',
    icon: 'volume-mute-outline',
  },
];

const STORAGE_KEY = 'notification_sound_preference';

/**
 * Gets currently saved sound preference.
 */
export async function getNotificationSoundPreference(): Promise<NotificationSoundType> {
  const saved = await storage.get<NotificationSoundType>(STORAGE_KEY);
  return saved || 'bell';
}

/**
 * Sets user's notification sound preference.
 */
export async function setNotificationSoundPreference(sound: NotificationSoundType): Promise<void> {
  await storage.set(STORAGE_KEY, sound);
}

/**
 * Plays a synthesized audio tone using the Web Audio API (Web & Mobile runtime)
 * or triggers native Haptics.
 */
export async function playTone(soundType: NotificationSoundType): Promise<void> {
  if (soundType === 'mute') return;

  // 1. Trigger Haptic Vibration on devices
  try {
    if (soundType === 'vibrate_only') {
      await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
      return;
    } else {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  } catch {
    // Haptics not available in some browser environments
  }

  // 2. Synthesize audio tone using Web Audio API
  try {
    if (typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const now = ctx.currentTime;

      if (soundType === 'bell') {
        // Bell: 880Hz (A5) then 1320Hz (E6)
        playFrequencyTone(ctx, 880, now, 0.15, 'sine');
        playFrequencyTone(ctx, 1320, now + 0.12, 0.25, 'sine');
      } else if (soundType === 'chime') {
        // Melodic Chime: C5 (523Hz), E5 (659Hz), G5 (784Hz)
        playFrequencyTone(ctx, 523.25, now, 0.12, 'sine');
        playFrequencyTone(ctx, 659.25, now + 0.1, 0.14, 'sine');
        playFrequencyTone(ctx, 783.99, now + 0.22, 0.28, 'sine');
      } else if (soundType === 'gong') {
        // Urgent Gong: 350Hz -> 220Hz saw/triangle
        playFrequencyTone(ctx, 350, now, 0.35, 'triangle');
        playFrequencyTone(ctx, 220, now + 0.08, 0.45, 'sine');
      } else if (soundType === 'cheerful') {
        // Cheerful: G5 (784Hz) -> A5 (880Hz) -> C6 (1046Hz)
        playFrequencyTone(ctx, 783.99, now, 0.1, 'triangle');
        playFrequencyTone(ctx, 880, now + 0.09, 0.12, 'sine');
        playFrequencyTone(ctx, 1046.5, now + 0.19, 0.25, 'sine');
      }
    }
  } catch {
    // Audio synthesis fallback
  }
}

function playFrequencyTone(
  ctx: AudioContext,
  freq: number,
  startTime: number,
  duration: number,
  type: OscillatorType
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  // Envelope: smooth attack and decay
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.exponentialRampToValueAtTime(0.3, startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);

  osc.start(startTime);
  osc.stop(startTime + duration + 0.05);
}

/**
 * Universal helper that fetches user's preference and plays the appropriate notification sound.
 */
export async function playNotificationAlertSound(): Promise<void> {
  const pref = await getNotificationSoundPreference();
  await playTone(pref);
}
