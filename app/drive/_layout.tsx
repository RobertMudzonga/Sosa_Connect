import { Stack, usePathname } from 'expo-router';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { AccountMenu } from '@/src/components/layout/AccountMenu';
import { DriverStatusBar, DriverBanners, DriverTabs, isDriverTab, useDriverGps } from '@/src/components/drive/DriverChrome';
import { useDriverSummary } from '@/src/hooks/useDriverWorkspace';
import { useDriverLocation } from '@/src/hooks/useDriverLocation';
import { useDriverQueue } from '@/src/store/driver-queue';

/**
 * Gig driver app. Approved drivers get the status & shift bar on top and five tabs (Jobs, Trip,
 * History, Wallet, Profile); applicants just see the normal header. GPS runs here so it keeps going
 * across tabs: high-frequency on a trip, low-power when idle, off when offline.
 */
const HeaderAccount = () => <AccountMenu />;

export default function DriveLayout() {
  const t = useMarketTheme();
  const path = usePathname();
  const { data: summary } = useDriverSummary();
  const approved = !!summary;
  const tabbed = approved && isDriverTab(path);
  const gps = useDriverLocation({ online: !!summary?.isOnline, onTrip: (summary?.capacity.activeJobs ?? 0) > 0 });
  const setGps = useDriverGps((s) => s.set);
  useEffect(() => { setGps(gps); }, [gps, setGps]);
  // Anything saved while offline last time goes out as soon as the app opens
  useEffect(() => { void useDriverQueue.getState().flush(); }, []);

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {tabbed && <DriverStatusBar />}
      {approved && <DriverBanners />}
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.background },
          headerTintColor: t.accent,
          headerTitleStyle: { fontWeight: 'bold', color: t.text },
          headerShadowVisible: false,
          headerRight: HeaderAccount,
        }}
      >
        <Stack.Screen name="index" options={{ title: 'Drive with Kuwana', headerShown: !approved }} />
        <Stack.Screen name="trip" options={{ headerShown: false }} />
        <Stack.Screen name="history" options={{ headerShown: false }} />
        <Stack.Screen name="wallet" options={{ headerShown: false }} />
        <Stack.Screen name="profile" options={{ headerShown: false }} />
        <Stack.Screen name="apply" options={{ title: 'Become a driver' }} />
        <Stack.Screen name="job/[id]" options={{ title: 'Delivery' }} />
      </Stack>
      {tabbed && <DriverTabs />}
    </View>
  );
}
