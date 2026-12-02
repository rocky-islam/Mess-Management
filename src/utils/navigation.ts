/**
 * MessMate Safe Navigation Helper
 * Handles graceful dismissal of modals on both Web (deep links/refreshed page) and Native.
 * Prevents "The action 'GO_BACK' was not handled by any navigator" warnings.
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import { router } from 'expo-router';
import { Platform } from 'react-native';

export function safeBack(fallbackRoute: string = '/(tabs)') {
  // 1. On Web:
  // On web browsers (especially when refreshing a modal or navigating directly to /modals/...),
  // calling router.dismiss() or router.back() triggers:
  // "The action 'GO_BACK' was not handled by any navigator."
  // Because web treats URLs as individual pages, replacing the URL with the fallback route
  // is always safe, fast, and never throws a GO_BACK warning.
  if (Platform.OS === 'web') {
    try {
      router.replace(fallbackRoute as any);
      return;
    } catch {
      if (typeof window !== 'undefined' && window.location) {
        window.location.href = fallbackRoute;
        return;
      }
    }
  }

  // 2. On Native (iOS / Android):
  // Check if we can dismiss or go back in the native navigator stack
  try {
    if (typeof (router as any).canDismiss === 'function' && (router as any).canDismiss()) {
      (router as any).dismiss();
      return;
    }
  } catch {
    // Ignore and fallback
  }

  try {
    if (router.canGoBack()) {
      router.back();
      return;
    }
  } catch {
    // Ignore and fallback
  }

  // 3. Fallback to replace
  try {
    router.replace(fallbackRoute as any);
  } catch {
    // If all else fails
  }
}
