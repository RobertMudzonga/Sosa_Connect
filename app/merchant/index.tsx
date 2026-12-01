import React from ‘react’;
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from ‘react-native’;
import { useRouter, Redirect } from ‘expo-router’;
import { Tag, Truck, Warehouse, Wallet, ChevronRight, ShieldAlert, FilePlus2, Store, ClipboardList, Users, TrendingUp, AlertCircle, Boxes, MessageSquare } from ‘lucide-react-native’;
import { Typography } from ‘@/src/components/common/Typography’;
import { Button } from ‘@/src/components/common/Button’;
import { Panel, StatTile, UrgencyCard, MetricCard } from ‘@/src/components/merchant/ui’;
import { useMarketTheme } from ‘@/src/components/marketplace/useMarketTheme’;
import { useMySellerProfile, useMerchantDashboard, useMyBranches } from ‘@/src/hooks/useMerchant’;
import { useMarketSettings } from ‘@/src/hooks/useOps’;
import { useStoreMe, useStorePerformance, useStoreAnalytics } from ‘@/src/hooks/useStore’;
import { useAuthStore } from ‘@/src/store/auth-store’;
import { useMarketStore } from ‘@/src/store/market-store’;
import { formatPrice, getErrorMessage } from ‘@/src/utils/format’;
import { radius, spacing } from ‘@/src/theme/spacing’;

const KYC_COPY = {
  PENDING: { title: ‘Your account is being verified’, body: ‘You can set up offers now. They go live once Kuwana approves your documents.’ },
  REJECTED: { title: ‘Verification was not approved’, body: ‘Update your details and contact seller support.’ },
  SUSPENDED: { title: ‘Your account is suspended’, body: ‘Your offers are hidden from buyers. Contact seller support.’ },
} as const;

export default function MerchantHome() {
  const t = useMarketTheme();
  const router = useRouter();
  const currency = useMarketStore((s) => s.currency);
  const role = useAuthStore((s) => s.user?.role);
  const profile = useMySellerProfile();
  const { data, isLoading, error, refetch, isRefetching } = useMerchantDashboard(!!profile.data);
  const { data: branches } = useMyBranches(!!profile.data);
  const { data: settings } = useMarketSettings();
  const { data: store } = useStoreMe(!!profile.data);
  const { data: perf } = useStorePerformance(!!profile.data);
  const { data: analytics } = useStoreAnalytics(!!profile.data);

  // Branch staff work only from the order queue
  if (role === ‘STORE_STAFF’) return <Redirect href="/merchant/orders" />;

  if (profile.isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (profile.data === null) return <Redirect href="/merchant/onboarding" />;
  if (isLoading || !data) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        {error ? <Typography color={t.textSecondary}>{getErrorMessage(error)}</Typography> : <ActivityIndicator color={t.accent} />}
      </View>
    );
  }

  const kyc = data.seller.kycStatus !== ‘APPROVED’ ? KYC_COPY[data.seller.kycStatus] : null;
  const newOrders = store?.counts.new ?? 0;
  const ordersToAction = newOrders + (store?.counts.preparing ?? 0);

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
    >
      {/* Header Section */}
      <View>
        <Typography variant="h2" weight="bold">{data.seller.businessName}</Typography>
        <Typography variant="caption" color={t.textSecondary}>
          {data.seller.plan === ‘PRO’ ? ‘Pro merchant’ : ‘Starter merchant’}
        </Typography>
      </View>

      {/* KYC Alert */}
      {kyc && (
        <View style={[styles.alert, { borderColor: t.warning, backgroundColor: t.surface }]}>
          <ShieldAlert size={18} color={t.warning} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="bold">{kyc.title}</Typography>
            <Typography variant="caption" color={t.textSecondary}>{kyc.body}</Typography>
          </View>
        </View>
      )}

      {/* URGENT ACTION SECTION: To Accept & Pack */}
      {ordersToAction > 0 && (
        <UrgencyCard
          title={newOrders > 0 ? ‘🔴 New orders waiting’ : ‘Orders to pack’}
          value={ordersToAction}
          action="Take action"
          tone={newOrders > 0 ? ‘bad’ : ‘warn’}
          onPress={() => router.push(‘/merchant/orders’)}
        />
      )}

      {/* Performance Health Snapshot (if analytics available) */}
      {analytics && (
        <Panel title="Your Performance">
          <View style={styles.performanceGrid}>
            <MetricCard label="On-time score" value={`${analytics.slaScore.current.toFixed(0)}%`} color={analytics.slaScore.current >= 80 ? ‘success’ : ‘warning’} />
            <MetricCard label="Acceptance rate" value={`${analytics.acceptanceRate.current.toFixed(0)}%`} />
            <MetricCard label="Avg packing" value={`${analytics.avgPackingTime.current.toFixed(0)}`} unit=" min" />
            {analytics.customerRating.count > 0 && (
              <MetricCard label="Rating" value={`${analytics.customerRating.current.toFixed(1)}★`} />
            )}
          </View>
          <TouchableOpacity onPress={() => router.push(‘/merchant/analytics’)} style={[styles.seeMore, { borderTopColor: t.border }]}>
            <Typography variant="caption" weight="semibold" color={t.accent}>See detailed analytics</Typography>
            <ChevronRight size={14} color={t.accent} />
          </TouchableOpacity>
        </Panel>
      )}

      {/* Financial Overview */}
      <View style={styles.tiles}>
        <StatTile label="Ready to withdraw" value={formatPrice(data.balances.available, currency)} tone="good" onPress={() => router.push(‘/merchant/payouts’)} />
        <StatTile label="Escrow hold" value={formatPrice(data.balances.pending, currency)} hint={`${data.balances.holdHours}h after delivery`} />
      </View>

      {/* Stock & Inventory Alerts */}
      {(data.offers.outOfStock > 0 || data.offers.lowStock > 0) && (
        <View style={[styles.alert, { borderColor: t.error, backgroundColor: t.surface }]}>
          <AlertCircle size={18} color={t.error} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="bold">Inventory alerts</Typography>
            <Typography variant="caption" color={t.textSecondary}>
              {data.offers.outOfStock} sold out · {data.offers.lowStock} low stock
            </Typography>
          </View>
        </View>
      )}

      {/* Key Metrics */}
      <View style={styles.tiles}>
        <StatTile label="30-day sales" value={formatPrice(data.last30Days.sales, currency)} />
        <StatTile label="Units sold" value={data.last30Days.units} />
      </View>

      {/* Quick Links */}
      <Panel title="Quick Actions">
        <View style={styles.linksList}>
          <QuickLink icon={ClipboardList} label="Store orders" value={ordersToAction} onPress={() => router.push(‘/merchant/orders’)} />
          <QuickLink icon={Tag} label="Manage offers" value={data.offers.active} onPress={() => router.push(‘/merchant/offers’)} />
          <QuickLink icon={Store} label="Store branches" value={branches?.length ?? 0} onPress={() => router.push(‘/merchant/branches’)} />
          <QuickLink icon={Wallet} label="Earnings" value={formatPrice(data.balances.available, currency)} onPress={() => router.push(‘/merchant/payouts’)} />
        </View>
      </Panel>

      {/* Additional Navigation */}
      <View style={styles.moreLinks}>
        {data.tasks.inboundOpen && settings?.hubsEnabled && (
          <TouchableOpacity style={[styles.moreLink, { backgroundColor: t.surface, borderColor: t.border }]} onPress={() => router.push(‘/merchant/inbound’)}>
            <Warehouse size={16} color={t.accent} />
            <View style={styles.flex}>
              <Typography variant="bodySm" weight="semibold">Hub storage</Typography>
              <Typography variant="caption" color={t.textSecondary}>{data.tasks.inboundOpen} open notices</Typography>
            </View>
            <ChevronRight size={16} color={t.textSecondary} />
          </TouchableOpacity>
        )}
        {data.requests.readyToList > 0 && (
          <TouchableOpacity style={[styles.moreLink, { backgroundColor: t.surface, borderColor: t.border }]} onPress={() => router.push(‘/merchant/requests’)}>
            <FilePlus2 size={16} color={t.accent} />
            <View style={styles.flex}>
              <Typography variant="bodySm" weight="semibold">Ready to list</Typography>
              <Typography variant="caption" color={t.textSecondary}>{data.requests.readyToList} products approved</Typography>
            </View>
            <ChevronRight size={16} color={t.textSecondary} />
          </TouchableOpacity>
        )}
        <TouchableOpacity style={[styles.moreLink, { backgroundColor: t.surface, borderColor: t.border }]} onPress={() => router.push(‘/merchant/inventory’)}>
          <Boxes size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Inventory</Typography>
            <Typography variant="caption" color={t.textSecondary}>Stock management & alerts</Typography>
          </View>
          <ChevronRight size={16} color={t.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.moreLink, { backgroundColor: t.surface, borderColor: t.border }]} onPress={() => router.push(‘/merchant/branches-manager’)}>
          <Store size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Branch management</Typography>
            <Typography variant="caption" color={t.textSecondary}>Hours, status, locations</Typography>
          </View>
          <ChevronRight size={16} color={t.textSecondary} />
        </TouchableOpacity>
        <TouchableOpacity style={[styles.moreLink, { backgroundColor: t.surface, borderColor: t.border }]} onPress={() => router.push(‘/merchant/support’)}>
          <MessageSquare size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold">Support & Help</Typography>
            <Typography variant="caption" color={t.textSecondary}>FAQ, tickets, resources</Typography>
          </View>
          <ChevronRight size={16} color={t.textSecondary} />
        </TouchableOpacity>
      </View>

      <Button label="Add a product" onPress={() => router.push(‘/merchant/new-offer’)} />
    </ScrollView>
  );
}

function QuickLink({ icon: Icon, label, value, onPress }: { icon: typeof Tag; label: string; value: string | number; onPress: () => void }) {
  const t = useMarketTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.quickLink, { backgroundColor: t.surfaceVariant }]}>
      <Icon size={16} color={t.accent} />
      <View style={styles.flex}>
        <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
        <Typography variant="bodySm" weight="bold">{value}</Typography>
      </View>
      <ChevronRight size={16} color={t.textSecondary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: ‘center’, alignItems: ‘center’, padding: spacing.lg },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  alert: { flexDirection: ‘row’, gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  tiles: { flexDirection: ‘row’, gap: spacing.sm, flexWrap: ‘wrap’ },
  performanceGrid: { gap: spacing.sm },
  seeMore: { paddingTop: spacing.md, borderTopWidth: 1, flexDirection: ‘row’, justifyContent: ‘center’, alignItems: ‘center’, gap: spacing.xs },
  linksList: { gap: spacing.sm },
  quickLink: { flexDirection: ‘row’, alignItems: ‘center’, gap: spacing.md, borderRadius: radius.md, padding: spacing.md },
  moreLinks: { gap: spacing.sm },
  moreLink: { flexDirection: ‘row’, alignItems: ‘center’, gap: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md },
});

