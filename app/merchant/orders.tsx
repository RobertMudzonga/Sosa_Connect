import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { AlarmClock, MapPin, Store, Bike, Car, Truck, KeyRound, RotateCcw, CheckCircle2, PackageCheck } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Pill } from '@/src/components/merchant/ui';
import { Chips } from '@/src/components/console/kit';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useStoreMe, useStoreOrders, useStoreOrderAction, StoreOrder, StoreTab } from '@/src/hooks/useStore';
import { useSellerSummary, useWorkspaceMoney } from '@/src/hooks/useWorkspace';
import { useWorkspaceStore } from '@/src/store/workspace-store';
import { api } from '@/src/services/api';
import { getErrorMessage } from '@/src/utils/format';
import { confirmAction, notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

/** Views over the store queue. "Ready" and "Coming back" share the API's ready tab, split by stage. */
type View_ = 'new' | 'preparing' | 'ready' | 'back' | 'history';
const API_TAB: Record<View_, StoreTab> = { new: 'new', preparing: 'preparing', ready: 'ready', back: 'ready', history: 'history' };
const VEHICLE_ICON = { BIKE: Bike, CAR: Car, BAKKIE: Truck } as const;
const viewFor = (stage: StoreOrder['stage']): View_ =>
  stage === 'NEW' ? 'new' : stage === 'PREPARING' ? 'preparing' : stage === 'READY' ? 'ready' : stage === 'RETURNING' ? 'back' : 'history';

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(h); }, []);
  return now;
}

/** Big countdown strip: blue normally, amber in the last 5 minutes, red once late */
function Countdown({ due, verb, now }: { due: string; verb: string; now: number }) {
  const t = useMarketTheme();
  const left = Math.round((new Date(due).getTime() - now) / 60_000);
  const late = left < 0;
  const soon = !late && left <= 5;
  const color = late ? t.error : soon ? t.warning : t.accent;
  return (
    <View style={[styles.countdown, { borderColor: color }]} accessibilityLabel={late ? `${verb} deadline passed ${-left} minutes ago` : `${left} minutes left to ${verb.toLowerCase()}`}>
      <AlarmClock size={20} color={color} />
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="bold" color={color}>
          {late ? `${-left} min past the ${verb.toLowerCase()} deadline` : `${left} min left to ${verb.toLowerCase()}`}
        </Typography>
        <Typography variant="caption" color={t.textSecondary}>
          {late
            ? verb === 'Accept' ? 'Accept now or it moves to another store.' : 'Pack it now: late packing lowers your on-time score.'
            : `${verb} by ${hhmm(due)}`}
        </Typography>
      </View>
    </View>
  );
}

function jobLine(o: StoreOrder) {
  const job = o.deliveryJob;
  if (!job) return null;
  switch (job.status) {
    case 'AWAITING_STORE': return 'A driver is booked once you mark it ready';
    case 'OPEN': return 'Waiting for a driver to accept';
    case 'CLAIMED': return job.driver ? `${job.driver.name} is on the way${job.driver.vehicleReg ? ` · ${job.driver.vehicleReg}` : ''}` : 'A driver is on the way';
    case 'IN_TRANSIT': return 'Collected by the driver';
    case 'DELIVERED': return 'Delivered';
    case 'RETURNED_TO_STORE': return 'Returned to the store';
    case 'CANCELLED': return 'Cancelled';
    default: return null;
  }
}

/** Plain-language failure with a next step */
function explain(e: unknown) {
  const status = (e as { response?: { status?: number } })?.response?.status;
  const msg = getErrorMessage(e, '');
  if (!(e as { response?: unknown })?.response) return 'No connection. Check your internet and try again; nothing was changed.';
  if (status === 404) return 'This order is no longer at your store: it moved to another store or was cancelled. The list has been refreshed.';
  if (status === 400 || status === 409) return `${msg} The list has been refreshed.`;
  return msg || 'Something went wrong. Try again in a moment.';
}

function OrderCard({ o, showBranch, now, highlight }: { o: StoreOrder; showBranch: boolean; now: number; highlight: boolean }) {
  const t = useMarketTheme();
  const money = useWorkspaceMoney();
  const act = useStoreOrderAction();
  const [pending, setPending] = useState<string | null>(null);
  const VehicleIcon = VEHICLE_ICON[o.vehicleClass ?? 'BIKE'];

  const run = async (action: 'accept' | 'ready' | 'out-of-stock' | 'received-back') => {
    if (action === 'out-of-stock') {
      const ok = await confirmAction('Can’t fill this order?', 'We’ll offer it to another store, or refund the buyer. It counts against your on-time score.', 'Mark out of stock', true);
      if (!ok) return;
    }
    setPending(action);
    try {
      const res = await act.mutateAsync({ id: o.id, action });
      if (action === 'out-of-stock') notify('Order passed on', res.message);
      if (action === 'received-back') notify('Back in stock', res.message);
    } catch (e) {
      notify(action === 'accept' ? 'Couldn’t accept' : 'Couldn’t update the order', explain(e));
    } finally {
      setPending(null);
    }
  };

  const busy = pending !== null;
  const done = ['OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED'].includes(o.stage);

  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: highlight ? t.accent : o.overdue ? t.error : t.border, borderWidth: highlight || o.overdue ? 2 : 1 }, done && styles.compact]}>
      <View style={styles.rowBetween}>
        <View style={styles.flex}>
          <Typography variant={done ? 'bodySm' : 'body'} weight="bold">{o.reference}</Typography>
          <Typography variant="caption" color={t.textSecondary}>
            {[showBranch && o.branch ? o.branch.name : null, o.order.confirmedAt ? `ordered ${hhmm(o.order.confirmedAt)}` : null].filter(Boolean).join(' · ')}
          </Typography>
        </View>
        {o.stage === 'READY' && <Pill label="Ready for pickup" tone="good" />}
        {o.stage === 'RETURNING' && <Pill label="Coming back" tone="warn" />}
        {done && <Pill label={o.stage === 'OUT_FOR_DELIVERY' ? 'With the driver' : o.stage === 'DELIVERED' ? 'Delivered' : 'Cancelled'} tone={o.stage === 'CANCELLED' ? 'bad' : 'good'} />}
      </View>

      {o.stage === 'NEW' && o.acceptBy && <Countdown due={o.acceptBy} verb="Accept" now={now} />}
      {o.stage === 'PREPARING' && o.readyBy && <Countdown due={o.readyBy} verb="Pack" now={now} />}

      {o.reassigned && !done && (
        <View style={styles.inline}>
          <RotateCcw size={12} color={t.textSecondary} />
          <Typography variant="caption" color={t.textSecondary}>Passed on from another store</Typography>
        </View>
      )}

      {!done && (
        <View style={styles.items}>
          {o.items.map((i) => (
            <View key={i.id} style={styles.rowBetween}>
              <Typography variant="bodySm" style={styles.flex}>
                <Typography variant="bodySm" weight="bold">{i.quantity} × </Typography>{i.title}
              </Typography>
              <Typography variant="caption" color={t.textSecondary}>{i.sellerSku ?? i.sku}</Typography>
            </View>
          ))}
        </View>
      )}
      {done && <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{o.items.map((i) => `${i.quantity} × ${i.title}`).join(', ')}</Typography>}

      {!done && (
        <View style={styles.inline}>
          {o.order.deliveryMode === 'PICKUP' ? <Store size={13} color={t.textSecondary} /> : <MapPin size={13} color={t.textSecondary} />}
          <Typography variant="caption" color={t.textSecondary} style={styles.flex}>
            {o.order.deliveryMode === 'PICKUP' ? `Driver takes it to ${o.order.pickupPointName}` : `Driver delivers to ${o.order.recipientFirstName}, ${o.order.area}`}
            {o.distanceKm !== null ? ` · ${o.distanceKm} km` : ''}
          </Typography>
          <VehicleIcon size={14} color={t.textSecondary} />
        </View>
      )}
      {!!o.order.notes && !done && <Typography variant="caption" color={t.textSecondary}>Buyer’s note: {o.order.notes}</Typography>}
      <Typography variant="caption" weight="semibold" color={o.stage === 'CANCELLED' ? t.textSecondary : t.success}>
        {o.stage === 'CANCELLED' ? 'No earnings (cancelled)' : `You earn ${money(o.earningsUsd)}`}
      </Typography>

      {o.stage === 'READY' && o.deliveryJob && (
        <View style={[styles.pinBox, { backgroundColor: t.surfaceVariant }]}>
          {o.deliveryJob.pickupPin ? (
            <>
              <View style={styles.inline}>
                <KeyRound size={14} color={t.textSecondary} />
                <Typography variant="caption" weight="semibold" color={t.textSecondary}>PICKUP PIN</Typography>
              </View>
              <Typography weight="bold" style={styles.pin} accessibilityLabel={`Pickup PIN ${o.deliveryJob.pickupPin.split('').join(' ')}`}>
                {o.deliveryJob.pickupPin}
              </Typography>
              <Typography variant="bodySm" align="center" weight="semibold">Give this PIN to the driver only when they collect.</Typography>
              <Typography variant="caption" color={t.textSecondary} align="center">Check their face and plate match the app first. Never send the PIN by message.</Typography>
            </>
          ) : (
            <Typography variant="bodySm" color={t.textSecondary} align="center">The PIN appears here once a driver is on the way.</Typography>
          )}
          {jobLine(o) && <Typography variant="bodySm" weight="semibold" align="center">{jobLine(o)}</Typography>}
        </View>
      )}
      {done && jobLine(o) && <Typography variant="caption" color={t.textSecondary}>{jobLine(o)}</Typography>}

      {o.stage === 'RETURNING' && (
        <View style={[styles.pinBox, { backgroundColor: t.surfaceVariant }]}>
          <Typography variant="bodySm" weight="semibold" align="center">
            The driver couldn’t deliver ({(o.deliveryJob?.failReason ?? 'other').replace(/_/g, ' ').toLowerCase()}) and is bringing it back.
          </Typography>
          <Typography variant="caption" color={t.textSecondary} align="center">When it arrives, check it’s complete and undamaged, then confirm. The stock goes back on sale.</Typography>
          <Button label="We have it back" onPress={() => run('received-back')} loading={pending === 'received-back'} disabled={busy} style={styles.full} />
        </View>
      )}
      {o.stage === 'NEW' && (
        <View style={styles.actions}>
          <Button label="Accept order" size="lg" icon={<CheckCircle2 size={18} color="#fff" />} onPress={() => run('accept')} loading={pending === 'accept'} disabled={busy} style={styles.full} />
          <Button label="Out of stock" variant="ghost" size="sm" onPress={() => run('out-of-stock')} disabled={busy} />
        </View>
      )}
      {o.stage === 'PREPARING' && (
        <View style={styles.actions}>
          <Button label="Packed · ready for pickup" size="lg" icon={<PackageCheck size={18} color="#fff" />} onPress={() => run('ready')} loading={pending === 'ready'} disabled={busy} style={styles.full} />
          <Button label="Out of stock" variant="ghost" size="sm" onPress={() => run('out-of-stock')} disabled={busy} />
        </View>
      )}
    </View>
  );
}

/** Seller workspace: the live order queue (owner: every branch or the one picked in the header; staff: their branch) */
export default function StoreOrders() {
  const t = useMarketTheme();
  const params = useLocalSearchParams<{ shipment?: string; tab?: string }>();
  const branchId = useWorkspaceStore((s) => s.branchId) ?? undefined;
  const [view, setView] = useState<View_>('new');
  const { data: me, error: meError, refetch: refetchMe } = useStoreMe();
  const { data: summary } = useSellerSummary();
  const { data, isLoading, refetch, isRefetching, error } = useStoreOrders(API_TAB[view], branchId);
  const now = useNow();
  const list = useRef<FlatList<StoreOrder>>(null);

  // A parcel opened from Home or search: jump to its tab
  const target = useQuery({
    queryKey: ['store', 'order', params.shipment],
    enabled: !!params.shipment,
    retry: false,
    queryFn: async () => (await api.get<{ data: StoreOrder }>(`/store/orders/${params.shipment}`)).data.data,
  });
  useEffect(() => { if (target.data) setView(viewFor(target.data.stage)); }, [target.data]);
  useEffect(() => { if (params.tab && ['new', 'preparing', 'ready', 'back', 'history'].includes(params.tab)) setView(params.tab as View_); }, [params.tab]);

  const rows = useMemo(() => {
    const all = data ?? [];
    if (view === 'ready') return all.filter((o) => o.stage !== 'RETURNING');
    if (view === 'back') return all.filter((o) => o.stage === 'RETURNING');
    return all;
  }, [data, view]);

  useEffect(() => {
    if (!params.shipment || !rows.length) return;
    const index = rows.findIndex((o) => o.id === params.shipment);
    if (index > 0) setTimeout(() => list.current?.scrollToIndex({ index, animated: true, viewPosition: 0.1 }), 300);
  }, [params.shipment, rows]);

  if (meError) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <Typography color={t.textSecondary} align="center">{getErrorMessage(meError, 'Couldn’t open your store’s orders.')}</Typography>
        <Button label="Try again" size="sm" variant="outline" onPress={() => refetchMe()} />
      </View>
    );
  }

  const q = summary?.queue;
  const count = (n: number | undefined) => (n ? n : undefined);
  const options: { value: View_; label: string; count?: number }[] = [
    { value: 'new', label: 'New', count: count(q?.new ?? me?.counts.new) },
    { value: 'preparing', label: 'Preparing', count: count(q?.preparing ?? me?.counts.preparing) },
    { value: 'ready', label: 'Ready for driver', count: count(q?.ready) },
    { value: 'back', label: 'Coming back', count: count(q?.returning) },
    { value: 'history', label: 'History' },
  ];
  const multiBranch = (me?.branches.length ?? 0) > 1 && !branchId;
  const empty: Record<View_, string> = {
    new: 'No new orders right now. New orders appear here with a countdown; you’ll also get a notification.',
    preparing: 'Nothing being prepared.',
    ready: 'No parcels waiting for a driver.',
    back: 'No failed deliveries coming back.',
    history: 'No past orders yet.',
  };

  return (
    <FlatList
      ref={list}
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.list}
      data={rows}
      keyExtractor={(o) => o.id}
      ListHeaderComponent={
        <View style={styles.header}>
          <Chips value={view} onChange={setView} options={options} />
          {view === 'new' && (
            <Typography variant="caption" color={t.textSecondary}>Accept quickly: orders not accepted in time go to another store and lower your on-time score.</Typography>
          )}
          {view === 'ready' && <Typography variant="caption" color={t.textSecondary}>Hand over only with the PIN. The driver can’t take the parcel without it.</Typography>}
        </View>
      }
      renderItem={({ item }) => <OrderCard o={item} showBranch={multiBranch} now={now} highlight={item.id === params.shipment} />}
      onScrollToIndexFailed={(e) => setTimeout(() => list.current?.scrollToOffset({ offset: e.averageItemLength * e.index, animated: true }), 200)}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); refetchMe(); }} tintColor={t.accent} />}
      ListEmptyComponent={
        isLoading ? <ActivityIndicator color={t.accent} style={styles.state} /> : error ? (
          <View style={styles.state}>
            <Typography variant="bodySm" color={t.error} align="center">{getErrorMessage(error, 'Couldn’t load orders. Check your connection.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
          </View>
        ) : (
          <Typography variant="bodySm" color={t.textSecondary} align="center" style={styles.state}>{empty[view]}</Typography>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  full: { alignSelf: 'stretch' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  list: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl, width: '100%', maxWidth: 760, alignSelf: 'center' },
  header: { gap: spacing.sm },
  state: { marginTop: spacing.xl, gap: spacing.md, alignItems: 'center', paddingHorizontal: spacing.md },
  card: { borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  compact: { paddingVertical: spacing.sm },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  countdown: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 2, borderRadius: radius.md, padding: spacing.sm, marginVertical: 2 },
  items: { gap: 4, marginVertical: spacing.xs },
  actions: { gap: spacing.xs, marginTop: spacing.sm, alignItems: 'center' },
  pinBox: { borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: 6, marginTop: spacing.xs },
  pin: { fontSize: 44, lineHeight: 52, letterSpacing: 14, fontVariant: ['tabular-nums'] },
});
