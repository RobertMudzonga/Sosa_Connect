import { Redirect, Stack, usePathname } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspaceHeader, WorkspaceTabs, isTabRoute } from '@/src/components/workspace/WorkspaceChrome';
import { useProviderSummary } from '@/src/hooks/useWorkspace';
import { useAuthStore } from '@/src/store/auth-store';

/**
 * Food & service provider workspace. The five main sections share a header (business, status,
 * bell, currency) and bottom tabs; detail screens (item editor, reviews) use a normal stack header.
 */
export default function SellerLayout() {
  const t = useMarketTheme();
  const path = usePathname();
  const role = useAuthStore((s) => s.user?.role);
  const allowed = role === 'PROVIDER' || role === 'ADMIN';
  const tabbed = allowed && isTabRoute('provider', path);
  const { data } = useProviderSummary(tabbed && role === 'PROVIDER');

  // Store management is for providers (and admins helping them) only
  if (!allowed) return <Redirect href="/(tabs)" />;

  const badges = data ? { '/seller/orders': data.queue.new, '/seller/services': data.services.unavailable } : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {tabbed && <WorkspaceHeader kind="provider" />}
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: t.background },
          headerTintColor: t.accent,
          headerTitleStyle: { fontWeight: 'bold', color: t.text },
          headerShadowVisible: false,
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false, title: 'Home' }} />
        <Stack.Screen name="orders" options={{ headerShown: false, title: 'Orders' }} />
        <Stack.Screen name="services" options={{ headerShown: false, title: 'Services' }} />
        <Stack.Screen name="earnings" options={{ headerShown: false, title: 'Earnings' }} />
        <Stack.Screen name="settings" options={{ headerShown: false, title: 'Profile' }} />
        <Stack.Screen name="reviews" options={{ title: 'Reviews' }} />
        <Stack.Screen name="product/[id]" options={{ title: 'Item' }} />
      </Stack>
      {tabbed && <WorkspaceTabs kind="provider" badges={badges} />}
    </View>
  );
}
