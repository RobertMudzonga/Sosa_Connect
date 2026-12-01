import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, TextInput, ActivityIndicator, ScrollView, Modal, Pressable } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronDown, Search, X, Home, ClipboardList, Tag, Wallet, Settings2, UtensilsCrossed, Check, ShoppingBag, WifiOff } from 'lucide-react-native';
import { useQueryClient, useIsFetching } from '@tanstack/react-query';
import { Typography } from '@/src/components/common/Typography';
import { InboxBell } from '@/src/components/layout/InboxBell';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useMarketStore } from '@/src/store/market-store';
import { useWorkspaceStore } from '@/src/store/workspace-store';
import { useAuthStore } from '@/src/store/auth-store';
import { useSellerSearch, useSellerSummary, useProviderSummary, WorkspaceSearchResult } from '@/src/hooks/useWorkspace';
import { radius, spacing } from '@/src/theme/spacing';

/**
 * Shared chrome for the seller and provider workspaces: a header with business/branch context,
 * quick search, the notification bell and currency/status; bottom tabs for the main sections.
 */

export type WorkspaceKind = 'seller' | 'provider';

export const SELLER_TABS = [
  { route: '/merchant', label: 'Home', icon: Home },
  { route: '/merchant/orders', label: 'Orders', icon: ClipboardList },
  { route: '/merchant/catalog', label: 'Catalog', icon: Tag },
  { route: '/merchant/earnings', label: 'Earnings', icon: Wallet, ownerOnly: true },
  { route: '/merchant/account', label: 'Account', icon: Settings2 },
] as const;

export const PROVIDER_TABS = [
  { route: '/seller', label: 'Home', icon: Home },
  { route: '/seller/orders', label: 'Orders', icon: ClipboardList },
  { route: '/seller/services', label: 'Services', icon: UtensilsCrossed },
  { route: '/seller/earnings', label: 'Earnings', icon: Wallet },
  { route: '/seller/settings', label: 'Profile', icon: Settings2 },
] as const;

export const isTabRoute = (kind: WorkspaceKind, path: string) => (kind === 'seller' ? SELLER_TABS : PROVIDER_TABS).some((t) => t.route === path);

const STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' }> = {
  APPROVED: { label: 'Live', tone: 'good' }, PENDING: { label: 'Being verified', tone: 'warn' }, REJECTED: { label: 'Action needed', tone: 'bad' }, SUSPENDED: { label: 'Suspended', tone: 'bad' },
};

function StatusDot({ status, open }: { status: string | undefined; open?: boolean }) {
  const t = useMarketTheme();
  const s = status ? STATUS[status] : undefined;
  if (!s) return null;
  const closed = s.tone === 'good' && open === false;
  const color = closed ? t.textSecondary : s.tone === 'good' ? t.success : s.tone === 'warn' ? t.warning : t.error;
  return (
    <View style={[styles.status, { borderColor: color }]}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Typography variant="caption" weight="bold" color={color}>{closed ? 'Closed' : s.label}</Typography>
    </View>
  );
}

function CurrencyToggle() {
  const t = useMarketTheme();
  const { currency, toggleCurrency } = useMarketStore();
  return (
    <TouchableOpacity onPress={toggleCurrency} style={[styles.currency, { borderColor: t.border }]} accessibilityRole="button" accessibilityLabel={`Showing ${currency === 'USD' ? 'US dollars' : 'ZiG'}; tap to switch`}>
      <Typography variant="caption" weight="bold">{currency === 'USD' ? 'USD' : 'ZiG'}</Typography>
    </TouchableOpacity>
  );
}

/** Owner: pick a branch (or all). Staff: just their branch name. */
function BranchPicker() {
  const t = useMarketTheme();
  const { data } = useSellerSummary();
  const { branchId, setBranchId } = useWorkspaceStore();
  const [open, setOpen] = useState(false);
  const branches = data?.branches ?? [];
  const current = branches.find((b) => b.id === branchId);
  const canPick = !!data?.store.isOwner && branches.length > 1;
  const label = current ? current.name : branches.length === 1 ? branches[0].name : 'All branches';
  return (
    <>
      <TouchableOpacity disabled={!canPick} onPress={() => setOpen(true)} style={styles.context} accessibilityRole="button" accessibilityLabel={`Branch: ${label}`}>
        <Typography variant="body" weight="bold" numberOfLines={1}>{data?.store.name ?? 'My store'}</Typography>
        <View style={styles.inline}>
          <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{label}</Typography>
          {canPick && <ChevronDown size={14} color={t.textSecondary} />}
        </View>
      </TouchableOpacity>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <View style={[styles.sheet, { backgroundColor: t.surface }]}>
            <Typography variant="body" weight="bold">Show</Typography>
            {[{ id: null as string | null, name: 'All branches', area: `${branches.length} branches` }, ...branches].map((b) => (
              <TouchableOpacity key={b.id ?? 'all'} onPress={() => { setBranchId(b.id); setOpen(false); }} style={[styles.option, { borderColor: t.border }]}>
                <View style={styles.flex}>
                  <Typography variant="bodySm" weight="semibold">{b.name}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>{b.area}</Typography>
                </View>
                {branchId === b.id && <Check size={18} color={t.accent} />}
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>
    </>
  );
}

function QuickSearch({ onClose }: { onClose: () => void }) {
  const t = useMarketTheme();
  const router = useRouter();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => { const h = setTimeout(() => setDebounced(q), 250); return () => clearTimeout(h); }, [q]);
  const { data, isFetching } = useSellerSearch(debounced);
  const pick = (r: WorkspaceSearchResult) => {
    onClose();
    if (r.type === 'product') router.push({ pathname: '/merchant/catalog', params: { offer: r.id } } as never);
    else router.push({ pathname: '/merchant/orders', params: { shipment: r.id } } as never);
  };
  return (
    <View style={styles.searchArea}>
      <View style={[styles.search, { backgroundColor: t.surfaceVariant }]}>
        <Search size={16} color={t.textSecondary} />
        <TextInput autoFocus value={q} onChangeText={setQ} placeholder="Order or parcel ref, product, or a 4-digit pickup PIN" placeholderTextColor={t.textSecondary}
          style={[styles.searchInput, { color: t.text }]} autoCapitalize="none" accessibilityLabel="Search orders, products or PINs" />
        {isFetching && <ActivityIndicator size="small" color={t.accent} />}
        <TouchableOpacity onPress={onClose} accessibilityLabel="Close search"><X size={18} color={t.textSecondary} /></TouchableOpacity>
      </View>
      {debounced.trim().length >= 2 && (
        <View style={[styles.results, { backgroundColor: t.surface, borderColor: t.border }]}>
          {!data?.results.length
            ? <Typography variant="bodySm" color={t.textSecondary} style={styles.pad}>{isFetching ? 'Searching…' : 'Nothing matches. PINs only match parcels waiting at your counter.'}</Typography>
            : data.results.map((r) => (
              <TouchableOpacity key={`${r.type}:${r.id}`} onPress={() => pick(r)} style={[styles.result, { borderColor: t.border }]}>
                <Typography variant="bodySm" weight="semibold" numberOfLines={1}>{r.title}</Typography>
                <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{r.subtitle}</Typography>
              </TouchableOpacity>
            ))}
        </View>
      )}
    </View>
  );
}

/** A thin bar when requests are failing (offline or server down), with a retry */
function ConnectionBanner() {
  const t = useMarketTheme();
  const qc = useQueryClient();
  const fetching = useIsFetching();
  const [failing, setFailing] = useState(false);
  useEffect(() => {
    const check = () => setFailing(qc.getQueryCache().getAll().some((q) => q.state.status === 'error' && (q.state.error as { response?: unknown })?.response === undefined && q.queryKey[0] === 'workspace'));
    check();
    // Cache events can fire while another component renders; update on the next tick instead
    let pending: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = qc.getQueryCache().subscribe(() => {
      if (pending) return;
      pending = setTimeout(() => { pending = null; check(); }, 0);
    });
    return () => { unsubscribe(); if (pending) clearTimeout(pending); };
  }, [qc, fetching]);
  if (!failing) return null;
  return (
    <TouchableOpacity onPress={() => qc.refetchQueries({ queryKey: ['workspace'] })} style={[styles.banner, { backgroundColor: t.warning }]} accessibilityRole="button">
      <WifiOff size={14} color="#fff" />
      <Typography variant="caption" weight="bold" color="#fff">Can’t reach Kuwana. Showing the last data we had. Tap to retry.</Typography>
    </TouchableOpacity>
  );
}

export function WorkspaceHeader({ kind }: { kind: WorkspaceKind }) {
  const t = useMarketTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [searching, setSearching] = useState(false);
  const seller = useSellerSummary(kind === 'seller');
  const provider = useProviderSummary(kind === 'provider');
  const openNow = kind === 'seller'
    ? (seller.data?.branches.some((b) => b.openNow) ?? undefined)
    : provider.data?.provider.isOpen;
  const status = kind === 'seller' ? seller.data?.store.kycStatus : provider.data?.provider.approvalStatus;

  return (
    <View style={[styles.header, { paddingTop: insets.top + spacing.sm, backgroundColor: t.surface, borderColor: t.border }]}>
      {searching && kind === 'seller' ? <QuickSearch onClose={() => setSearching(false)} /> : (
        <View style={styles.row}>
          {kind === 'seller' ? <BranchPicker /> : (
            <View style={styles.context}>
              <Typography variant="body" weight="bold" numberOfLines={1}>{provider.data?.provider.name ?? 'My business'}</Typography>
              <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{provider.data ? `${provider.data.provider.category.charAt(0)}${provider.data.provider.category.slice(1).toLowerCase()} · ${provider.data.provider.city ?? 'no town set'}` : ' '}</Typography>
            </View>
          )}
          <StatusDot status={status} open={openNow} />
          {kind === 'seller' && (
            <TouchableOpacity onPress={() => setSearching(true)} style={[styles.iconBtn, { borderColor: t.border }]} accessibilityLabel="Search orders, products or PINs" accessibilityRole="button">
              <Search size={18} color={t.ink} />
            </TouchableOpacity>
          )}
          <CurrencyToggle />
          <InboxBell />
          <TouchableOpacity onPress={() => router.push('/(tabs)')} style={[styles.iconBtn, { borderColor: t.border }]} accessibilityLabel="Open the shop" accessibilityRole="link">
            <ShoppingBag size={18} color={t.ink} />
          </TouchableOpacity>
        </View>
      )}
      <ConnectionBanner />
    </View>
  );
}

export function WorkspaceTabs({ kind, badges }: { kind: WorkspaceKind; badges?: Partial<Record<string, number>> }) {
  const t = useMarketTheme();
  const router = useRouter();
  const path = usePathname();
  const insets = useSafeAreaInsets();
  const isOwner = useAuthStore((s) => s.user?.role) !== 'STORE_STAFF';
  const tabs = (kind === 'seller' ? SELLER_TABS : PROVIDER_TABS).filter((tab) => !('ownerOnly' in tab && tab.ownerOnly) || isOwner);
  return (
    <View style={[styles.tabs, { paddingBottom: Math.max(insets.bottom, 8), backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="tablist">
      {tabs.map((tab) => {
        const active = path === tab.route;
        const badge = badges?.[tab.route];
        return (
          <TouchableOpacity key={tab.route} onPress={() => router.replace(tab.route as never)} style={styles.tab} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={badge ? `${tab.label}, ${badge} need action` : tab.label}>
            <View>
              <tab.icon size={22} color={active ? t.accent : t.textSecondary} />
              {!!badge && (
                <View style={[styles.badge, { backgroundColor: t.error }]}>
                  <Typography variant="caption" weight="bold" color="#fff" style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Typography>
                </View>
              )}
            </View>
            <Typography variant="caption" weight={active ? 'bold' : 'semibold'} color={active ? t.accent : t.textSecondary}>{tab.label}</Typography>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

/** Scrollable page body for workspace tabs */
export function WorkspacePage({ children, refreshControl }: { children: React.ReactNode; refreshControl?: React.ReactElement }) {
  const t = useMarketTheme();
  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.page} refreshControl={refreshControl as never}>
      <View style={styles.pageInner}>{children}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  header: { borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.md, paddingBottom: spacing.sm, zIndex: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  context: { flex: 1, minWidth: 0 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  dot: { width: 7, height: 7, borderRadius: 4 },
  iconBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  currency: { height: 36, minWidth: 44, paddingHorizontal: 8, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  searchArea: { zIndex: 20 },
  search: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, paddingHorizontal: spacing.sm, height: 40 },
  searchInput: { flex: 1, fontSize: 14, height: 40, minWidth: 0 },
  results: { position: 'absolute', top: 44, left: 0, right: 0, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, overflow: 'hidden', elevation: 6, shadowColor: '#0f172a', shadowOpacity: 0.12, shadowRadius: 12 },
  result: { padding: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  pad: { padding: spacing.md },
  banner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing.sm, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.4)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, gap: spacing.xs, paddingBottom: spacing.xxl },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  tabs: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  tab: { flex: 1, alignItems: 'center', gap: 2, minHeight: 44 },
  badge: { position: 'absolute', top: -4, right: -10, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { fontSize: 10, lineHeight: 12 },
  page: { padding: spacing.md, paddingBottom: spacing.xxl },
  pageInner: { gap: spacing.md, width: '100%', maxWidth: 760, alignSelf: 'center' },
});
