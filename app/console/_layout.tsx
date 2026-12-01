import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Redirect, Slot } from 'expo-router';
import { useAuthStore } from '@/src/store/auth-store';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { NavRail, NavDrawer, TopBar } from '@/src/components/console/Shell';
import { useWide } from '@/src/components/console/kit';
import { OrderDrawer } from '@/src/components/console/OrderDrawer';

/** Admin console shell: left rail (drawer on phones), top utility bar, page, and the order slide-over */
export default function ConsoleLayout() {
  const t = useMarketTheme();
  const wide = useWide();
  const role = useAuthStore((s) => s.user?.role);
  if (role !== 'ADMIN') return <Redirect href="/(tabs)" />;
  return (
    <View style={[styles.root, { backgroundColor: t.background }]}>
      {wide && <NavRail />}
      <View style={styles.main}>
        <TopBar />
        <View style={styles.flex}><Slot /></View>
      </View>
      {!wide && <NavDrawer />}
      <OrderDrawer />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, flexDirection: 'row' },
  main: { flex: 1, minWidth: 0 },
  flex: { flex: 1 },
});
