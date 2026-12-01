import { Stack } from 'expo-router';
import React from 'react';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { AccountMenu } from '@/src/components/layout/AccountMenu';

/** Gig driver app: drive with Kuwana */
export default function DriveLayout() {
  const t = useMarketTheme();
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: t.background },
        headerTintColor: t.accent,
        headerTitleStyle: { fontWeight: 'bold', color: t.text },
        headerShadowVisible: false,
        // Drivers don't see the shop tabs, so account actions (incl. sign out) live in the header
        headerRight: () => <AccountMenu />,
      }}
    >
      <Stack.Screen name="index" options={{ title: 'Drive with Kuwana' }} />
      <Stack.Screen name="apply" options={{ title: 'Become a driver' }} />
      <Stack.Screen name="wallet" options={{ title: 'Float & earnings' }} />
      <Stack.Screen name="job/[id]" options={{ title: 'Delivery' }} />
    </Stack>
  );
}
