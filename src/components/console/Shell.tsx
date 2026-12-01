import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ScrollView, Modal, Pressable, TextInput, ActivityIndicator } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import {
  LayoutDashboard, PackageSearch, Truck, Store, Users, Wallet, Settings2, Menu, Search, X, LogOut, ShoppingBag, Wrench, ChevronDown,
} from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useConsoleStore } from '@/src/store/console-store';
import { useAuthStore } from '@/src/store/auth-store';
import { useConsoleMe, useConsoleSearch, useHealth, ConsoleMe, SearchResult } from '@/src/hooks/useConsole';
import { api } from '@/src/services/api';
import { unregisterFromPush } from '@/src/services/notifications';
import { useCartStore } from '@/src/store/cart-store';
import { useFavouritesStore } from '@/src/store/favourites-store';
import { useWide } from './kit';
import { radius, spacing } from '@/src/theme/spacing';

export const NAV = [
  { route: '/console', label: 'Overview', hint: 'Command centre', icon: LayoutDashboard },
  { route: '/console/orders', label: 'Orders & Fulfilment', hint: 'Orders, SLAs, failed deliveries', icon: PackageSearch },
  { route: '/console/logistics', label: 'Logistics & Drivers', hint: 'Live map, drivers, wallets', icon: Truck },
  { route: '/console/providers', label: 'Providers & Catalog', hint: 'Approvals, branches, Buy Box', icon: Store },
  { route: '/console/users', label: 'Users & Emergency', hint: 'Buyers, emergency numbers', icon: Users },
  { route: '/console/payments', label: 'Payments & Ledger', hint: 'Gateways, ledgers, refunds', icon: Wallet },
  { route: '/console/system', label: 'System & Settings', hint: 'Rules, rates, audit, team', icon: Settings2 },
] as const;

/** Role badge from admin scopes */
export function roleLabel(me: ConsoleMe | undefined) {
  if (!me) return 'Admin';
  if (me.can.superAdmin) return 'Super admin';
  if (me.can.readOnly) return 'Support · read-only';
  return me.scopes.filter((s) => s !== 'SUPPORT').map((s) => s.charAt(0) + s.slice(1).toLowerCase()).join(' + ');
}

export function NavRail({ onNavigate }: { onNavigate?: () => void }) {
  const t = useMarketTheme();
  const router = useRouter();
  const path = usePathname();
  const go = (r: string) => { onNavigate?.(); router.push(r as never); };
  return (
    <View style={[styles.rail, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={styles.brand}>
        <View style={[styles.logo, { backgroundColor: t.primary }]}><Typography weight="bold" color="#fff">K</Typography></View>
        <View>
          <Typography variant="body" weight="bold">Kuwana</Typography>
          <Typography variant="caption" color={t.textSecondary}>Admin console</Typography>
        </View>
      </View>
      <ScrollView contentContainerStyle={styles.navList}>
        {NAV.map((n) => {
          const active = n.route === '/console' ? path === '/console' : path.startsWith(n.route);
          return (
            <TouchableOpacity key={n.route} onPress={() => go(n.route)} accessibilityRole="link" accessibilityState={{ selected: active }}
              style={[styles.navItem, active && { backgroundColor: t.surfaceVariant }]}>
              <n.icon size={18} color={active ? t.primary : t.textSecondary} />
              <View style={styles.flex}>
                <Typography variant="bodySm" weight={active ? 'bold' : 'semibold'} color={active ? t.primary : t.text}>{n.label}</Typography>
                <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{n.hint}</Typography>
              </View>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <View style={[styles.navFoot, { borderColor: t.border }]}>
        <TouchableOpacity onPress={() => go('/ops')} style={styles.navItem} accessibilityRole="link">
          <Wrench size={16} color={t.textSecondary} /><Typography variant="caption" weight="semibold" color={t.textSecondary}>All ops tools</Typography>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => go('/(tabs)')} style={styles.navItem} accessibilityRole="link">
          <ShoppingBag size={16} color={t.textSecondary} /><Typography variant="caption" weight="semibold" color={t.textSecondary}>Open the shop</Typography>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const TYPE_LABEL: Record<string, string> = { order: 'Order', parcel: 'Parcel', job: 'Job', user: 'Person', store: 'Store', driver: 'Driver', payment: 'Payment', payout: 'Payout', withdrawal: 'Withdrawal', return: 'Return' };

function GlobalSearch() {
  const t = useMarketTheme();
  const router = useRouter();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [focused, setFocused] = useState(false);
  useEffect(() => { const h = setTimeout(() => setDebounced(q), 250); return () => clearTimeout(h); }, [q]);
  const { data, isFetching } = useConsoleSearch(debounced);
  const show = focused && debounced.trim().length >= 2;

  const pick = (r: SearchResult) => {
    setQ(''); setFocused(false);
    if (r.orderId) return openOrder(r.orderId);
    const routes: Record<string, string> = {
      user: `/console/users?q=${encodeURIComponent(r.title)}`, store: `/console/providers?q=${encodeURIComponent(r.title)}`,
      driver: `/console/logistics?driver=${r.id}`, payout: '/ops/payout-queue', withdrawal: '/ops/payout-queue', payment: '/console/payments',
    };
    router.push((routes[r.type] ?? '/console') as never);
  };

  return (
    <View style={styles.searchWrap}>
      <View style={[styles.search, { backgroundColor: t.surfaceVariant, borderColor: focused ? t.primary : 'transparent' }]}>
        <Search size={16} color={t.textSecondary} />
        <TextInput
          value={q} onChangeText={setQ} onFocus={() => setFocused(true)} onBlur={() => setTimeout(() => setFocused(false), 200)}
          placeholder="Search orders, parcels, jobs, people, stores, drivers, payment refs…"
          placeholderTextColor={t.textSecondary} style={[styles.searchInput, { color: t.text }]} autoCapitalize="none" accessibilityLabel="Search everything"
        />
        {isFetching && <ActivityIndicator size="small" color={t.accent} />}
        {!!q && <TouchableOpacity onPress={() => setQ('')} accessibilityLabel="Clear search"><X size={16} color={t.textSecondary} /></TouchableOpacity>}
      </View>
      {show && (
        <View style={[styles.results, { backgroundColor: t.surface, borderColor: t.border }]}>
          {!data?.results.length ? (
            <Typography variant="bodySm" color={t.textSecondary} style={styles.resultEmpty}>{isFetching ? 'Searching…' : 'No matches.'}</Typography>
          ) : data.results.slice(0, 12).map((r) => (
            <TouchableOpacity key={`${r.type}:${r.id}`} onPress={() => pick(r)} style={[styles.result, { borderColor: t.border }]}>
              <View style={[styles.typeTag, { backgroundColor: t.surfaceVariant }]}><Typography variant="caption" weight="bold" color={t.textSecondary}>{TYPE_LABEL[r.type] ?? r.type}</Typography></View>
              <View style={styles.flex}>
                <Typography variant="bodySm" weight="semibold" numberOfLines={1}>{r.title}</Typography>
                <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{r.subtitle}</Typography>
              </View>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </View>
  );
}

function CurrencySwitch({ compact }: { compact?: boolean }) {
  const t = useMarketTheme();
  const { currency, setCurrency } = useConsoleStore();
  const rate = useHealth().data?.rate;
  return (
    <View style={styles.inline}>
      <View style={[styles.segment, { backgroundColor: t.surfaceVariant }]}>
        {(['USD', 'ZWG'] as const).map((c) => (
          <TouchableOpacity key={c} onPress={() => setCurrency(c)} style={[styles.segBtn, currency === c && { backgroundColor: t.surface }]} accessibilityRole="button" accessibilityState={{ selected: currency === c }}>
            <Typography variant="caption" weight="bold" color={currency === c ? t.text : t.textSecondary}>{c === 'USD' ? 'USD' : 'ZiG'}</Typography>
          </TouchableOpacity>
        ))}
      </View>
      {rate && !compact && <Typography variant="caption" color={t.textSecondary}>1 USD = {rate.zwgPerUsd.toFixed(2)} ZiG</Typography>}
    </View>
  );
}

function HealthPill() {
  const t = useMarketTheme();
  const { data, isError } = useHealth();
  const [open, setOpen] = useState(false);
  const ok = !isError && data?.ok;
  const color = isError ? t.error : !data ? t.textSecondary : ok ? t.success : t.warning;
  const env = data ? (data.environment === 'production' ? (data.demoMode ? 'Demo' : 'Live') : data.environment === 'development' ? 'Dev' : data.environment) : '…';
  return (
    <View>
      <TouchableOpacity onPress={() => setOpen(!open)} style={[styles.pill, { borderColor: color }]} accessibilityRole="button" accessibilityLabel={`System ${ok ? 'healthy' : 'has problems'}`}>
        <View style={[styles.dot, { backgroundColor: color }]} />
        <Typography variant="caption" weight="bold" color={color}>{env} · {isError ? 'API down' : ok ? 'Healthy' : data ? 'Degraded' : 'Checking'}</Typography>
      </TouchableOpacity>
      {open && data && (
        <View style={[styles.popover, { backgroundColor: t.surface, borderColor: t.border }]}>
          {[
            ['API', data.api.ok, `up ${Math.round(data.api.uptimeSeconds / 60)} min`],
            ['Database', data.db.ok, data.db.ms != null ? `${data.db.ms} ms` : 'not responding'],
            ['Redis', data.redis.ok, data.redis.used ? (data.redis.ms != null ? `${data.redis.ms} ms` : 'not responding') : 'not used (in-process jobs)'],
          ].map(([k, good, v]) => (
            <View key={String(k)} style={styles.inline}>
              <View style={[styles.dot, { backgroundColor: good ? t.success : t.error }]} />
              <Typography variant="caption" weight="semibold" style={styles.healthKey}>{k}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{String(v)}</Typography>
            </View>
          ))}
          {data.rate && <Typography variant="caption" color={t.textSecondary}>Rate: 1 USD = {data.rate.zwgPerUsd.toFixed(2)} ZiG</Typography>}
          <Typography variant="caption" color={t.textSecondary}>Background jobs: {data.jobs}{data.demoMode ? ' · demo payments on' : ''}</Typography>
        </View>
      )}
    </View>
  );
}

function ProfileMenu() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data: me } = useConsoleMe();
  const [open, setOpen] = useState(false);
  const wide = useWide();
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const signOut = async () => {
    setOpen(false);
    await unregisterFromPush();
    const { refreshToken } = useAuthStore.getState();
    if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    useCartStore.getState().clearCart?.();
    useFavouritesStore.getState().setItems([]);
    clearAuth();
    router.replace('/(auth)/login');
  };
  const initials = (me?.name ?? 'A').split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
  return (
    <View>
      <TouchableOpacity onPress={() => setOpen(!open)} style={styles.inline} accessibilityRole="button" accessibilityLabel="Account menu">
        <View style={[styles.avatar, { backgroundColor: t.primary }]}><Typography variant="caption" weight="bold" color="#fff">{initials}</Typography></View>
        {wide && (
          <View>
            <Typography variant="caption" weight="bold" numberOfLines={1}>{me?.name ?? 'Admin'}</Typography>
            <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{roleLabel(me)}</Typography>
          </View>
        )}
        <ChevronDown size={14} color={t.textSecondary} />
      </TouchableOpacity>
      {open && (
        <View style={[styles.popover, styles.profilePop, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Typography variant="bodySm" weight="bold">{me?.name}</Typography>
          <Typography variant="caption" color={t.textSecondary}>{me?.email}</Typography>
          <View style={[styles.badge, { backgroundColor: t.surfaceVariant }]}><Typography variant="caption" weight="bold">{roleLabel(me)}</Typography></View>
          {me?.can.readOnly && <Typography variant="caption" color={t.textSecondary}>You can view everything but not change it.</Typography>}
          <TouchableOpacity onPress={() => { setOpen(false); router.push('/(tabs)'); }} style={styles.menuItem}><ShoppingBag size={16} color={t.text} /><Typography variant="bodySm">Open the shop</Typography></TouchableOpacity>
          <TouchableOpacity onPress={() => { setOpen(false); router.push('/console/system?tab=team' as never); }} style={styles.menuItem}><Users size={16} color={t.text} /><Typography variant="bodySm">Admin team</Typography></TouchableOpacity>
          <TouchableOpacity onPress={signOut} style={styles.menuItem}><LogOut size={16} color={t.error} /><Typography variant="bodySm" color={t.error}>Sign out</Typography></TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export function TopBar() {
  const t = useMarketTheme();
  const wide = useWide();
  const setNavOpen = useConsoleStore((s) => s.setNavOpen);
  return (
    <View style={[styles.top, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={styles.topRow}>
        {!wide && <TouchableOpacity onPress={() => setNavOpen(true)} accessibilityLabel="Open menu" style={styles.iconBtn}><Menu size={22} color={t.text} /></TouchableOpacity>}
        {wide ? <GlobalSearch /> : <View style={styles.flex}><Typography variant="body" weight="bold">Kuwana admin</Typography></View>}
        {wide && <CurrencySwitch />}
        <HealthPill />
        <ProfileMenu />
      </View>
      {!wide && (
        <View style={styles.topRow}>
          <GlobalSearch />
          <CurrencySwitch compact />
        </View>
      )}
    </View>
  );
}

/** Phone: the rail as a drawer */
export function NavDrawer() {
  const { navOpen, setNavOpen } = useConsoleStore();
  return (
    <Modal visible={navOpen} transparent animationType="fade" onRequestClose={() => setNavOpen(false)}>
      <View style={styles.drawerOverlay}>
        <View style={styles.drawer}><NavRail onNavigate={() => setNavOpen(false)} /></View>
        <Pressable style={styles.flex} onPress={() => setNavOpen(false)} accessibilityLabel="Close menu" />
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  rail: { width: 248, borderRightWidth: StyleSheet.hairlineWidth, height: '100%' },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md },
  logo: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  navList: { paddingHorizontal: spacing.sm, gap: 2 },
  navItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radius.md },
  navFoot: { borderTopWidth: StyleSheet.hairlineWidth, padding: spacing.sm, marginTop: 'auto' },
  top: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, gap: spacing.sm, zIndex: 10 },
  topRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconBtn: { padding: 2 },
  searchWrap: { flex: 1, minWidth: 0, zIndex: 20 },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, paddingHorizontal: spacing.sm, height: 38, borderWidth: 1 },
  searchInput: { flex: 1, fontSize: 14, height: 38, minWidth: 0 },
  results: { position: 'absolute', top: 42, left: 0, right: 0, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, maxHeight: 420, overflow: 'hidden', shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 12, elevation: 6 },
  result: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  resultEmpty: { padding: spacing.md },
  typeTag: { borderRadius: radius.sm, paddingHorizontal: 6, paddingVertical: 2, minWidth: 64, alignItems: 'center' },
  segment: { flexDirection: 'row', borderRadius: radius.md, padding: 2 },
  segBtn: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  popover: { position: 'absolute', top: 34, right: 0, width: 260, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, gap: 6, shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 12, elevation: 6 },
  profilePop: { width: 240 },
  healthKey: { width: 64 },
  avatar: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  badge: { alignSelf: 'flex-start', borderRadius: radius.sm, paddingHorizontal: 8, paddingVertical: 2 },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6 },
  drawerOverlay: { flex: 1, flexDirection: 'row', backgroundColor: 'rgba(15,23,42,0.35)' },
  drawer: { width: 280, height: '100%' },
});
