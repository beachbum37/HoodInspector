import * as LocalAuthentication from 'expo-local-authentication';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { ActivityIndicator, AppState, View } from 'react-native';

import { Body, Button, Logo, Title } from '@/components/ui';
import { StoreProvider, useStore } from '@/lib/store';
import { colors, fonts } from '@/lib/theme';
import { useNotificationRouting } from '@/lib/useNotificationRouting';

function LockGate({ children }: { children: React.ReactNode }) {
  const { ready, settings } = useStore();
  const [unlocked, setUnlocked] = useState(false);

  const unlock = async () => {
    const r = await LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Hood Inspector' });
    if (r.success) setUnlocked(true);
  };

  // Prompt automatically on launch and on return from background; the button retries.
  useEffect(() => {
    if (!ready || !settings.biometricLock || unlocked) return;
    let cancelled = false;
    LocalAuthentication.authenticateAsync({ promptMessage: 'Unlock Hood Inspector' }).then((r) => {
      if (!cancelled && r.success) setUnlocked(true);
    });
    return () => { cancelled = true; };
  }, [ready, settings.biometricLock, unlocked]);

  // Re-lock when the app goes to the background.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'background') setUnlocked(false);
    });
    return () => sub.remove();
  }, []);

  if (!ready) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }
  if (settings.biometricLock && !unlocked) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 32 }}>
        <Logo size={72} />
        <Title>Hood Inspector</Title>
        <Body muted>Your mileage record is locked.</Body>
        <Button title="Unlock" onPress={unlock} style={{ alignSelf: 'stretch' }} />
      </View>
    );
  }
  return <>{children}</>;
}

function AppStack() {
  useNotificationRouting();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.primaryText,
        headerTitleStyle: { fontFamily: fonts.serif, color: colors.primary, fontWeight: '700' },
        contentStyle: { backgroundColor: colors.bg },
      }}
    >
      <Stack.Screen name="index" options={{ headerShown: false }} />
      <Stack.Screen name="add" options={{ title: 'Add a vehicle', presentation: 'modal' }} />
      <Stack.Screen name="vehicle/[id]/index" options={{ title: 'Mileage history' }} />
      <Stack.Screen name="vehicle/[id]/planner" options={{ title: 'Maintenance planner' }} />
      <Stack.Screen name="vehicle/[id]/reading" options={{ title: 'Log mileage', presentation: 'modal' }} />
      <Stack.Screen name="vehicle/[id]/tires" options={{ title: 'Add tires', presentation: 'modal' }} />
      <Stack.Screen name="vehicle/[id]/profile" options={{ title: 'About your vehicle', presentation: 'modal' }} />
      <Stack.Screen name="vehicle/[id]/service" options={{ title: 'Done earlier', presentation: 'modal' }} />
      <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <StoreProvider>
      <StatusBar style="light" />
      <LockGate>
        <AppStack />
      </LockGate>
    </StoreProvider>
  );
}
