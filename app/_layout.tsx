import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { LogBox } from "react-native";
import { GlobalAlert } from "../src/components/GlobalAlert";
import { initDatabase } from "../src/db/database";
import { useWorkoutStore } from "../src/store/useWorkoutStore";
import { useAlertStore } from "../src/store/useAlertStore";
import { useAuthStore } from "../src/store/useAuthStore";
import { useUserStore } from "../src/store/useUserStore";
import { CloudSyncService } from "../src/services/cloudSyncService";
import { askWhichDataToKeep } from "../src/services/accountDataPrompt";
import { useFonts } from "expo-font";
import { SpaceGrotesk_500Medium } from "@expo-google-fonts/space-grotesk/500Medium";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk/700Bold";
import { useTheme } from "../src/store/useTheme";

import { registerWidgetTaskHandler } from 'react-native-android-widget';
import { widgetTaskHandler } from '../src/widgets/WidgetTaskHandler';

registerWidgetTaskHandler(widgetTaskHandler);

import { useWorkoutNotification } from "../src/hooks/useWorkoutNotification";
import { init as initDailyReminders } from "../src/services/DailyReminderService";
// Ignore specific warnings that are irrelevant to our Local Notification implementation
LogBox.ignoreLogs([
  "expo-notifications: Android Push notifications",
  "The 'expo-notifications' functionality"
]);

SplashScreen.preventAutoHideAsync().catch(() => { });

export default function RootLayout() {
  const loadUser = useUserStore((s) => s.loadUser);
  const loadAuthState = useAuthStore((s) => s.loadAuthState);
  const [isReady, setIsReady] = useState(false);
  const [fontsLoaded, fontError] = useFonts({ SpaceGrotesk_500Medium, SpaceGrotesk_700Bold });
  const { colors } = useTheme();

  useWorkoutNotification();

  useEffect(() => {
    async function init() {
      try {
        console.log('=== App Initialization Started ===');

        await loadAuthState();
        console.log('Auth state loaded');

        await initDatabase();
        console.log('Database initialized');

        const account = await CloudSyncService.prepareAccount({ alreadySignedIn: true });

        await loadUser();
        console.log('User loaded');
        await useWorkoutStore.getState().restoreActiveWorkout();
        if (account === 'ask') askWhichDataToKeep();

        // Schedule daily reminders (runs once per day, no-ops if already done)
        initDailyReminders().catch(() => {});

        console.log('=== App Initialization Completed ===');
      } catch (e) {
        console.error("=== Initialization failed ===", e);
        useAlertStore.getState().showAlert('Initialization Error', 'Failed to start the app. Please restart.');
      } finally {
        setIsReady(true);
        await SplashScreen.hideAsync().catch(() => { });
      }
    }
    init();
  }, []);

  // Wait for the heading font too (a load error just falls back to the system font).
  if (!isReady || (!fontsLoaded && !fontError)) {
    return null;
  }

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background.primary } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="auth/login" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="programs" />
        <Stack.Screen name="notes" />
      </Stack>
      <GlobalAlert />
    </>
  );
}

