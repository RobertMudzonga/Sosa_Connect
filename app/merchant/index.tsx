import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator, RefreshControl, Switch } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { AlarmClock, CheckCircle2, Circle, ChevronRight, ShieldAlert, Star, Plus, PackageOpen, TrendingUp } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, StatTile, Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspacePage } from '@/src/components/workspace/WorkspaceChrome';
import { useMySellerProfile } from '@/src/hooks/useMerchant';
import { useSellerSummary, useWorkspaceAction, useWorkspaceMoney, SellerSummary } from '@/src/hooks/useWorkspace';
import { useAuthStore } from '@/src/store/auth-store';
import { api } from '@/src/services/api';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const KYC_COPY: Record<string, { title: string; body: string; tone: 'warn' | 'bad' }> = {
  PENDING: { title: 'Kuwana is checking your store', body: 'Finish the steps below. Your products go live as soon as you are approved.', tone: 'warn' },
  REJECTED: { title: 'Action needed: verification not approved', body: 'Fix the items below, then contact seller support so we can look again.', tone: 'bad' },
  SUSPENDED: { title: 'Your store is suspended', body: 'Buyers can’t see your products. Contact seller support to resolve it.', tone: 'bad' },
};

/** Ticks every 30 s so countdowns stay honest between refreshes */
function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(h); }, []);
  return now;
}

function UrgentOrder({ u }: { u: SellerSummary['urgent'][number] }) {
  const t = useMarketTheme();
  const router = useRouter();
  const now = useNow();
  const left = u.dueAt ? Math.round((new Date(u.dueAt).getTime() - now) / 60000) : u.minutesLeft;
  const late = left !== null && left < 0;
  const soon = left !== null && left >= 0 && left <= 5;
  const color = late ? t.error : soon ? t.warning : t.accent;
  const verb = u.stage === 'NEW' ? 'Accept' : 'Pack';
  return (
    <TouchableOpacity
      onPress={() => router.push({ pathname: '/merchant/orders', params: { shipment: u.shipmentId } } as never)}
      style={[styles.urgent, { borderColor: color, backgroundColor: t.surface }]}
      accessibilityRole="button"
      accessibilityLabel={`${verb} parcel ${u.reference}, ${left === null ? 'no deadline' : late ? `${-left} minutes late` : `${left} minutes left`}`}
    >
      <AlarmClock size={22} color={color} />
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="bold">{verb} {u.reference}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{[u.branch, u.items ? `${u.items} item${u.items === 1 ? '' : 's'}` : null].filter(Boolean).join(' · ')}</Typography>
      </View>
      <View style={styles.countdown}>
        <Typography variant="h3" weight="bold" color={color}>{left === null ? '—' : late ? `${-left}m late` : `${left}m`}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{late ? 'past deadline' : 'left'}</Typography>
      </View>
    </TouchableOpacity>
  );
}

function BranchRow({ b }: { b: SellerSummary['branches'][number] }) {
  const t = useMarketTheme();
  const toggle = useWorkspaceAction((isPaused: boolean) => api.post(`/workspace/seller/branches/${b.id}/open`, { isPaused }));
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const paused = optimistic ?? b.isPaused;
  return (
    <View style={[styles.branch, { borderColor: t.border }]}>
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="semibold">{b.name}</Typography>
        <Typography variant="caption" color={t.textSecondary}>
          {!b.isActive ? 'Closed by Kuwana' : paused ? 'Closed for now: buyers can’t order' : b.openNow ? `Open · ${b.todayHours}` : `Outside opening hours · ${b.todayHours}`}
        </Typography>
      </View>
      {b.isActive && (
        <View style={styles.toggle}>
          <Typography variant="caption" weight="bold" color={paused ? t.textSecondary : t.success}>{paused ? 'Closed' : 'Open'}</Typography>
          <Switch
            value={!paused}
            disabled={toggle.isPending}
            onValueChange={(open) => {
              setOptimistic(!open);
              toggle.mutateAsync(!open).then(() => setOptimistic(null)).catch((e) => { setOptimistic(null); notify('Not changed', getErrorMessage(e, 'Check your connection and try again.')); });
            }}
            accessibilityLabel={`${b.name} is ${paused ? 'closed' : 'open'}; switch to ${paused ? 'open' : 'close'} it`}
          />
        </View>
      )}
    </View>
  );
}

/** Seller workspace home: what needs doing now, then today's numbers and health */
export default function MerchantHome() {
  const t = useMarketTheme();
  const router = useRouter();
  const staff = useAuthStore((s) => s.user?.role) === 'STORE_STAFF';
  const profile = useMySellerProfile();
  const { data, isLoading, error, refetch, isRefetching } = useSellerSummary(staff || !!profile.data);
  const money = useWorkspaceMoney();

  if (!staff && profile.isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!staff && profile.data === null) return <Redirect href="/merchant/onboarding" />;
  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        {isLoading ? <ActivityIndicator color={t.accent} /> : (
          <>
            <Typography color={t.textSecondary} align="center">{getErrorMessage(error, 'Couldn’t load your store. Check your connection.')}</Typography>
            <Button label="Try again" variant="outline" size="sm" onPress={() => refetch()} />
          </>
        )}
      </View>
    );
  }

  const kyc = data.store.kycStatus !== 'APPROVED' ? KYC_COPY[data.store.kycStatus] : null;
  const stepsLeft = data.kycSteps.filter((s) => !s.done);
  const q = data.queue;
  const go = (pathname: string, params?: Record<string, string>) => router.push((params ? { pathname, params } : pathname) as never);

  return (
    <WorkspacePage refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      {(kyc || (data.store.isOwner && stepsLeft.length > 0)) && (
        <Panel style={{ borderColor: kyc?.tone === 'bad' ? t.error : t.warning, borderWidth: 1 }}>
          <View style={styles.row}>
            <ShieldAlert size={20} color={kyc?.tone === 'bad' ? t.error : t.warning} />
            <Typography variant="body" weight="bold" style={styles.flex}>{kyc?.title ?? 'Finish setting up your store'}</Typography>
          </View>
          <Typography variant="bodySm" color={t.textSecondary}>{kyc?.body ?? 'A few things are still missing.'}</Typography>
          {!!data.store.rejectionNote && <Typography variant="bodySm" color={t.error}>Kuwana’s note: {data.store.rejectionNote}</Typography>}
          {data.kycSteps.map((s) => (
            <View key={s.key} style={styles.row}>
              {s.done ? <CheckCircle2 size={18} color={t.success} /> : <Circle size={18} color={t.textSecondary} />}
              <Typography variant="bodySm" color={s.done ? t.textSecondary : t.text} style={s.done ? styles.done : undefined}>{s.label}</Typography>
            </View>
          ))}
          {data.store.isOwner && <Button label="Open account settings" size="sm" variant="outline" onPress={() => go('/merchant/account')} />}
        </Panel>
      )}

      {data.store.payoutHold && data.store.isOwner && (
        <Panel style={{ borderColor: t.error, borderWidth: 1 }}>
          <Typography variant="bodySm" weight="bold" color={t.error}>Payouts are on hold</Typography>
          <Typography variant="caption" color={t.textSecondary}>{data.store.payoutHold.reason ?? 'Kuwana is reviewing your account.'} Orders still come in and your earnings are kept safe.</Typography>
        </Panel>
      )}

      {data.urgent.length > 0 ? (
        <View style={styles.section}>
          <View style={styles.row}>
            <Typography variant="body" weight="bold" style={styles.flex}>Do now</Typography>
            {q.overdue > 0 && <Pill label={`${q.overdue} late`} tone="bad" />}
          </View>
          {data.urgent.map((u) => <UrgentOrder key={u.shipmentId} u={u} />)}
        </View>
      ) : (
        <Panel>
          <View style={styles.row}>
            <CheckCircle2 size={20} color={t.success} />
            <Typography variant="bodySm" style={styles.flex}>Nothing to accept or pack right now. New orders appear here with a countdown.</Typography>
          </View>
        </Panel>
      )}

      <TouchableOpacity onPress={() => go('/merchant/orders')} style={[styles.pipeline, { backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="button" accessibilityLabel="Open orders">
        {([['New', q.new, q.new ? t.error : t.text], ['Preparing', q.preparing, t.text], ['Waiting for driver', q.ready, t.text], ['Coming back', q.returning, q.returning ? t.warning : t.text]] as const).map(([lbl, n, c]) => (
          <View key={lbl} style={styles.stage}>
            <Typography variant="h3" weight="bold" color={c}>{n}</Typography>
            <Typography variant="caption" color={t.textSecondary} align="center">{lbl}</Typography>
          </View>
        ))}
        <ChevronRight size={18} color={t.textSecondary} />
      </TouchableOpacity>

      <View style={styles.tiles}>
        <StatTile label="Orders today" value={data.today.orders} hint={`${data.today.units} item${data.today.units === 1 ? '' : 's'}`} />
        <StatTile label="You earn today" value={money(data.today.earningsUsd)} hint={`from ${money(data.today.salesUsd)} sales`} tone="good" />
      </View>
      {data.balances && (
        <View style={styles.tiles}>
          <StatTile label="Ready to withdraw" value={money(data.balances.availableUsd)} onPress={() => go('/merchant/earnings')} />
          <StatTile label="In escrow" value={money(data.balances.pendingUsd)} hint={data.balances.heldUsd ? `${money(data.balances.heldUsd)} held by Kuwana` : 'released after delivery'} onPress={() => go('/merchant/earnings')} />
        </View>
      )}

      <Panel title={data.branches.length === 1 ? 'Your branch' : 'Branches'}>
        {data.branches.length === 0
          ? <Button label="Add your first branch" size="sm" onPress={() => go('/merchant/branches')} />
          : data.branches.map((b) => <BranchRow key={b.id} b={b} />)}
      </Panel>

      <Panel title="Stock & Buy Box" right={<Button label="Catalog" size="sm" variant="ghost" onPress={() => go('/merchant/catalog')} />}>
        <View style={styles.tiles}>
          <StatTile label="Out of stock" value={data.stock.out} tone={data.stock.out ? 'bad' : undefined} onPress={() => go('/merchant/catalog', { filter: 'out' })} />
          <StatTile label="Running low" value={data.stock.low} tone={data.stock.low ? 'warn' : undefined} onPress={() => go('/merchant/catalog', { filter: 'low' })} />
        </View>
        <View style={styles.tiles}>
          <StatTile label="Winning the Buy Box" value={data.stock.winning} tone="good" onPress={() => go('/merchant/catalog', { filter: 'winning' })} />
          <StatTile label="Not winning" value={data.stock.losing} hint="tap to see why" onPress={() => go('/merchant/catalog', { filter: 'losing' })} />
        </View>
        {data.stock.listed === 0 && <Typography variant="bodySm" color={t.textSecondary}>You haven’t listed anything yet.</Typography>}
      </Panel>

      <Panel title="How you’re doing" right={<TrendingUp size={18} color={t.accent} />}>
        <View style={styles.tiles}>
          <StatTile label="On-time score" value={`${Math.round(data.health.slaScore)}%`} tone={data.health.slaScore >= 90 ? 'good' : data.health.slaScore >= 75 ? 'warn' : 'bad'} hint={`${data.health.last30Days.timedOut} missed in 30 days`} />
          <StatTile label="Rating" value={data.health.ratingCount ? `${data.health.rating.toFixed(1)} ★` : '—'} hint={data.health.ratingCount ? `${data.health.ratingCount} reviews` : 'no reviews yet'} />
        </View>
        {data.recentReviews.map((r) => (
          <View key={r.id} style={[styles.review, { borderColor: t.border }]}>
            <View style={styles.row}>
              {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} color={t.star} fill={n <= r.storeRating ? t.star : 'transparent'} />)}
            </View>
            {!!r.comment && <Typography variant="caption">“{r.comment}”</Typography>}
          </View>
        ))}
        <View style={styles.row}>
          <Button label="All reviews" size="sm" variant="ghost" onPress={() => go('/merchant/reviews')} />
          <Button label="Detailed analytics" size="sm" variant="ghost" onPress={() => go('/merchant/analytics')} />
        </View>
      </Panel>

      {data.store.isOwner && (
        <View style={styles.row}>
          <View style={styles.flex}><Button label="Add a product" icon={<Plus size={16} color="#fff" />} onPress={() => go('/merchant/new-offer')} /></View>
          <View style={styles.flex}><Button label="Request a product" variant="outline" icon={<PackageOpen size={16} color={t.accent} />} onPress={() => go('/merchant/request-product')} /></View>
        </View>
      )}
    </WorkspacePage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  done: { textDecorationLine: 'line-through' },
  section: { gap: spacing.sm },
  urgent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 2, borderRadius: radius.lg, padding: spacing.md },
  countdown: { alignItems: 'flex-end' },
  pipeline: { flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  stage: { flex: 1, alignItems: 'center' },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  branch: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  review: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.xs, gap: 2 },
});
