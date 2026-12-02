import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Switch, ActivityIndicator } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { create } from 'zustand';
import { ListChecks, Navigation, History, Wallet, UserRound, CloudOff, CloudCheck, RefreshCw, MapPinOff, X, Star, Gauge } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { AccountMenu } from '@/src/components/layout/AccountMenu';
import { useDriverStatus } from '@/src/hooks/useDriver';
import { useDriverSummary, driverMoney } from '@/src/hooks/useDriverWorkspace';
import { GpsState } from '@/src/hooks/useDriverLocation';
import { useDriverQueue } from '@/src/store/driver-queue';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

/** GPS state from the layout's tracker, readable from any driver screen */
export const useDriverGps = create<{ gps: GpsState; set: (g: GpsState) => void }>((set) => ({
  gps: { status: 'off', accuracyM: null, lastFixAt: null, mode: 'off', message: null },
  set: (gps) => set({ gps }),
}));

export const DRIVER_TABS = [
  { route: '/drive', label: 'Jobs', icon: ListChecks },
  { route: '/drive/trip', label: 'Trip', icon: Navigation },
  { route: '/drive/history', label: 'History', icon: History },
  { route: '/drive/wallet', label: 'Wallet', icon: Wallet },
  { route: '/drive/profile', label: 'Profile', icon: UserRound },
] as const;
export const isDriverTab = (path: string) => DRIVER_TABS.some((t) => t.route === path);

/** Ask for a fresh position (needed to go online) */
export async function currentPosition() {
  const perm = await Location.requestForegroundPermissionsAsync();
  if (perm.status !== 'granted') throw new Error('Allow location access to go online: jobs are matched to you by distance.');
  const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
  return { lat: pos.coords.latitude, lng: pos.coords.longitude };
}

function SyncIndicator({ onDark }: { onDark?: boolean }) {
  const t = useMarketTheme();
  const { steps, points, offline, syncing, flush } = useDriverQueue();
  const waiting = steps.length;
  if (!waiting && !offline) {
    return <View style={styles.inline} accessibilityLabel="All synced"><CloudCheck size={14} color={onDark ? '#fff' : t.success} /><Typography variant="caption" color={onDark ? '#fff' : t.textSecondary}>Synced</Typography></View>;
  }
  return (
    <TouchableOpacity onPress={() => void flush()} style={styles.inline} accessibilityRole="button" accessibilityLabel="Retry sending">
      {syncing ? <ActivityIndicator size="small" color={t.warning} /> : offline ? <CloudOff size={14} color={t.warning} /> : <RefreshCw size={14} color={t.warning} />}
      <Typography variant="caption" weight="bold" color={t.warning}>
        {offline ? 'No signal' : 'Sending'}{waiting ? ` · ${waiting} step${waiting === 1 ? '' : 's'} saved` : points.length ? ` · ${points.length} GPS` : ''}
      </Typography>
    </TouchableOpacity>
  );
}

/** Top status & shift bar: online toggle, money snapshot, SLA & rating, sync */
export function DriverStatusBar() {
  const t = useMarketTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { data } = useDriverSummary();
  const status = useDriverStatus();
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const online = optimistic ?? !!data?.isOnline;
  const onTrip = (data?.capacity.activeJobs ?? 0) > 0;

  const toggle = async (next: boolean) => {
    if (!next && onTrip) {
      notify('Finish your trip first', 'You can go offline once the parcels you hold are delivered or back at the store.');
      return;
    }
    setOptimistic(next);
    try {
      if (next) await status.mutateAsync({ isOnline: true, ...(await currentPosition()) });
      else await status.mutateAsync({ isOnline: false });
    } catch (e) {
      notify(next ? 'Couldn’t go online' : 'Couldn’t go offline', getErrorMessage(e, 'Check your connection and try again.'));
    } finally {
      setOptimistic(null);
    }
  };

  const w = data?.wallet;
  const sla = data?.sla.score;
  return (
    <View style={[styles.bar, { paddingTop: insets.top + spacing.sm, backgroundColor: online ? t.success : t.surface, borderColor: t.border }]}>
      <View style={styles.row}>
        <View style={[styles.shift, { backgroundColor: online ? 'rgba(255,255,255,0.2)' : t.surfaceVariant }]}>
          <Switch value={online} onValueChange={toggle} disabled={status.isPending || !data} accessibilityLabel={online ? 'Online; switch to go offline' : 'Offline; switch to go online'} />
          <Typography variant="body" weight="bold" color={online ? '#fff' : t.text}>{online ? 'Online' : 'Offline'}</Typography>
        </View>
        <View style={styles.flex} />
        <TouchableOpacity onPress={() => router.push('/drive/profile' as never)} style={[styles.pill, { backgroundColor: online ? 'rgba(255,255,255,0.2)' : t.surfaceVariant }]} accessibilityRole="button" accessibilityLabel={`SLA ${sla ?? 'not rated yet'}, rating ${data?.rating.toFixed(1) ?? ''}`}>
          <Gauge size={14} color={online ? '#fff' : t.text} />
          <Typography variant="caption" weight="bold" color={online ? '#fff' : t.text}>{sla != null ? `${sla}%` : '—'}</Typography>
          <Star size={13} color={online ? '#fff' : t.star} fill={online ? '#fff' : t.star} />
          <Typography variant="caption" weight="bold" color={online ? '#fff' : t.text}>{data?.ratingCount ? data.rating.toFixed(1) : 'new'}</Typography>
        </TouchableOpacity>
        <AccountMenu />
      </View>
      <TouchableOpacity onPress={() => router.push('/drive/wallet' as never)} style={[styles.money, { backgroundColor: online ? 'rgba(255,255,255,0.15)' : t.surfaceVariant }]} accessibilityRole="button" accessibilityLabel="Open wallet">
        <Typography variant="caption" color={online ? '#fff' : t.textSecondary}>Free float <Typography variant="caption" weight="bold" color={online ? '#fff' : t.text}>{w ? driverMoney(w.floatUsd) : '—'}</Typography></Typography>
        <Typography variant="caption" color={online ? '#fff' : t.textSecondary}>Locked <Typography variant="caption" weight="bold" color={online ? '#fff' : t.text}>{w ? driverMoney(w.collateralUsd) : '—'}</Typography></Typography>
        <Typography variant="caption" color={online ? '#fff' : t.textSecondary}>Earned <Typography variant="caption" weight="bold" color={online ? '#fff' : t.success}>{w ? driverMoney(w.earningsUsd) : '—'}</Typography></Typography>
      </TouchableOpacity>
      <View style={[styles.row, styles.syncRow]}>
        <SyncIndicator onDark={online} />
        {data && <Typography variant="caption" color={online ? '#fff' : t.textSecondary}>{data.capacity.activeJobs}/{data.capacity.maxActiveJobs} jobs held</Typography>}
      </View>
    </View>
  );
}

/** GPS problems and steps Kuwana refused, shown under the status bar until resolved */
export function DriverBanners() {
  const t = useMarketTheme();
  const gps = useDriverGps((s) => s.gps);
  const { rejected, dismiss } = useDriverQueue();
  return (
    <>
      {!!gps.message && (
        <View style={[styles.banner, { backgroundColor: gps.status === 'weak' ? t.warning : t.error }]} accessibilityRole="alert">
          <MapPinOff size={16} color="#fff" />
          <Typography variant="caption" weight="bold" color="#fff" style={styles.flex}>{gps.message}</Typography>
        </View>
      )}
      {rejected.map((r) => (
        <View key={r.id} style={[styles.banner, { backgroundColor: t.error }]} accessibilityRole="alert">
          <Typography variant="caption" weight="bold" color="#fff" style={styles.flex}>
            {r.step.kind === 'pickup' ? 'Pickup PIN not accepted' : r.step.kind === 'deliver' ? 'Delivery not accepted' : 'A trip step was not accepted'}: {r.message.replace(/\.\s*$/, '')}. Open the trip and try again.
          </Typography>
          <TouchableOpacity onPress={() => dismiss(r.id)} accessibilityLabel="Dismiss" hitSlop={10}><X size={16} color="#fff" /></TouchableOpacity>
        </View>
      ))}
    </>
  );
}

export function DriverTabs() {
  const t = useMarketTheme();
  const router = useRouter();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const { data } = useDriverSummary();
  const active = data?.capacity.activeJobs ?? 0;
  return (
    <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="tablist">
      {DRIVER_TABS.map((tab) => {
        const on = path === tab.route;
        const badge = tab.route === '/drive/trip' ? active : 0;
        return (
          <TouchableOpacity key={tab.route} onPress={() => router.replace(tab.route as never)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={badge ? `${tab.label}, ${badge} active` : tab.label}>
            <View>
              <tab.icon size={24} color={on ? t.accent : t.textSecondary} />
              {badge > 0 && <View style={[styles.badge, { backgroundColor: t.success }]}><Typography variant="caption" weight="bold" color="#fff" style={styles.badgeText}>{badge}</Typography></View>}
            </View>
            <Typography variant="caption" weight={on ? 'bold' : 'semibold'} color={on ? t.accent : t.textSecondary}>{tab.label}</Typography>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  bar: { paddingHorizontal: spacing.md, paddingBottom: spacing.sm, gap: spacing.xs, borderBottomWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  syncRow: { justifyContent: 'space-between' },
  shift: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: 999, paddingVertical: 4, paddingLeft: 4, paddingRight: spacing.md },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, minHeight: 36 },
  money: { flexDirection: 'row', justifyContent: 'space-between', borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6, gap: spacing.sm },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 48 },
  badge: { position: 'absolute', top: -4, right: -10, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontSize: 10, lineHeight: 12 },
});
