/**
 * MessMate Root Application Layout
 * Application Developer: Md Rocky Islam (https://mdrockyislam.vercel.app)
 */

import React, { useEffect } from 'react';
import { LogBox } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';

LogBox.ignoreLogs([
  "The action 'GO_BACK' was not handled by any navigator",
  "Is there any screen to go back to?",
  /The action 'GO_BACK'/,
]);

// Suppress unhandled GO_BACK dev warnings on Web & Mobile
if (__DEV__ && typeof console !== 'undefined') {
  const originalError = console.error;
  console.error = (...args: any[]) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes("The action 'GO_BACK' was not handled")
    ) {
      return;
    }
    originalError(...args);
  };
  const originalWarn = console.warn;
  console.warn = (...args: any[]) => {
    if (
      typeof args[0] === 'string' &&
      args[0].includes("The action 'GO_BACK' was not handled")
    ) {
      return;
    }
    originalWarn(...args);
  };
}
import { StatusBar } from 'expo-status-bar';
import * as Updates from 'expo-updates';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useThemeStore } from '../stores/theme-store';
import { useAuthStore } from '../stores/auth-store';
import { useMessStore } from '../stores/mess-store';
import { useI18nStore } from '../stores/i18n-store';
import { useNotificationStore } from '../stores/notification-store';
import { Toast } from '../components/ui/Toast';

const queryClient = new QueryClient();

function AuthGuard() {
  const segments = useSegments();
  const router = useRouter();
  const { isAuthenticated, isLoading } = useAuthStore();

  useEffect(() => {
    if (isLoading) return;
    const segs = segments as string[];
    // Public routes accessible during login / onboarding:
    // modals/auth AND modals/qr-scan!
    const isPublicAuthRoute =
      segs.length >= 2 &&
      segs[0] === 'modals' &&
      (segs[1] === 'auth' || segs[1] === 'qr-scan');

    if (!isAuthenticated && !isPublicAuthRoute) {
      router.replace('/modals/auth');
    } else if (isAuthenticated && isPublicAuthRoute && segs[1] === 'auth') {
      router.replace('/(tabs)');
    }
  }, [isAuthenticated, isLoading, segments]);

  return null;
}

export default function RootLayout() {
  const { mode, colors, initializeTheme } = useThemeStore();
  const { initializeAuth, user } = useAuthStore();
  const { initializeMess } = useMessStore();
  const { initializeI18n } = useI18nStore();
  const { initializeNotifications, subscribeToNotifications } = useNotificationStore();

  useEffect(() => {
    if (user?.id) {
      const unsub = subscribeToNotifications(user.id);
      return () => unsub?.();
    }
  }, [user?.id]);

  useEffect(() => {
    initializeTheme();
    initializeAuth();
    initializeMess();
    initializeI18n();
    initializeNotifications();

    // Background OTA update check on launch (Production / Standalone APK only)
    async function checkAutoUpdates() {
      try {
        if (__DEV__) return;
        const update = await Updates.checkForUpdateAsync();
        if (update.isAvailable) {
          await Updates.fetchUpdateAsync();
          // Alert user or reload to apply immediately
          Updates.reloadAsync().catch(() => {});
        }
      } catch {
        // Ignore offline or network glitches quietly
      }
    }
    checkAutoUpdates();
  }, []);

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
        <AuthGuard />
        <Stack
          screenOptions={{
            headerShown: false,
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="modals/override-meal"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/add-expense"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/add-deposit"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/smart-debt"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/qr-invite"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/qr-scan"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/ai-assistant"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/receipt-scanner"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/reports-export"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/about-developer"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/notifications"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/members-management"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/mess-settings"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/auth"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/add-guest-meal"
            options={{ presentation: 'modal', headerShown: false }}
          />
          <Stack.Screen
            name="modals/member-profile"
            options={{ presentation: 'modal', headerShown: false }}
          />
        </Stack>
        <Toast />
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}
