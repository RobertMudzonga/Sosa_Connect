import { Stack, usePathname } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspaceHeader, WorkspaceTabs, isTabRoute } from '@/src/components/workspace/WorkspaceChrome';
import { useSellerSummary } from '@/src/hooks/useWorkspace';

/**
 * Seller workspace (store owners and branch staff). The five main sections share a header
 * (store, branch, search, bell, currency) and bottom tabs; detail screens use a normal stack header.
 * Access is checked by the API (owning a seller profile, or staff of a branch), not by role.
 */
export default function MerchantLayout() {
  const t = useMarketTheme();
  const path = usePathname();
  const tabbed = isTabRoute('seller', path) && path !== '/merchant/onboarding';
  const { data } = useSellerSummary(tabbed);
  const badges = data ? { '/merchant/orders': data.queue.new + data.queue.overdue, '/merchant/catalog': data.stock.out } : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: t.background }}>
      {tabbed && <WorkspaceHeader kind="seller" />}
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
        <Stack.Screen name="catalog" options={{ headerShown: false, title: 'Catalog' }} />
        <Stack.Screen name="earnings" options={{ headerShown: false, title: 'Earnings' }} />
        <Stack.Screen name="account" options={{ headerShown: false, title: 'Account' }} />
        <Stack.Screen name="onboarding" options={{ title: 'Sell on Kuwana' }} />
        <Stack.Screen name="offers" options={{ title: 'My offers' }} />
        <Stack.Screen name="new-offer" options={{ title: 'Add a product' }} />
        <Stack.Screen name="request-product" options={{ title: 'Request a product' }} />
        <Stack.Screen name="requests" options={{ title: 'Product requests' }} />
        <Stack.Screen name="shipments" options={{ title: 'Orders to ship' }} />
        <Stack.Screen name="inbound" options={{ title: 'Send stock to a hub' }} />
        <Stack.Screen name="payouts" options={{ title: 'Payouts' }} />
        <Stack.Screen name="branches" options={{ title: 'Store branches' }} />
        <Stack.Screen name="branch" options={{ title: 'Branch' }} />
        <Stack.Screen name="staff" options={{ title: 'Branch staff' }} />
        <Stack.Screen name="reviews" options={{ title: 'Reviews & performance' }} />
      </Stack>
      {tabbed && <WorkspaceTabs kind="seller" badges={badges} />}
    </View>
  );
}
