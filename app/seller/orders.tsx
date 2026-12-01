import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, FlatList, RefreshControl, Vibration, Linking, ActivityIndicator } from 'react-native';
import * as Haptics from 'expo-haptics';
import { AlarmClock, Phone } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Pill } from '@/src/components/merchant/ui';
import { Chips } from '@/src/components/console/kit';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useOrders, useUpdateOrderStatus, Order, OrderStatus } from '@/src/hooks/useOrders';
import { formatAddress } from '@/src/hooks/useAddresses';
import { ORDER_STATUS_LABELS, PAYMENT_METHOD_LABELS } from '@/src/utils/orderStatus';
import { formatMoney, formatDateTime, getErrorMessage } from '@/src/utils/format';
import { confirmAction, notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

type Tab = 'new' | 'kitchen' | 'ready' | 'out' | 'done';

const TAB_STATUSES: Record<Tab, OrderStatus[]> = {
  new: ['PLACED'],
  kitchen: ['ACCEPTED', 'PREPARING'],
  ready: ['READY'],
  out: ['OUT_FOR_DELIVERY'],
  done: ['DELIVERED', 'COLLECTED', 'CANCELLED', 'REJECTED', 'REFUNDED'],
};

/** The next step a provider can take for an order, if any */
const getNextAction = (order: Order): { label: string; status: OrderStatus; hint?: string } | null => {
  switch (order.status) {
    case 'ACCEPTED': return { label: 'Start preparing', status: 'PREPARING' };
    case 'PREPARING': return { label: 'Mark ready', status: 'READY', hint: order.fulfilment === 'COLLECTION' ? 'The customer is told to come and collect.' : 'A driver is asked to collect it.' };
    case 'READY':
      return order.fulfilment === 'COLLECTION'
        ? { label: 'Customer collected it', status: 'COLLECTED' }
        // No platform driver assigned yet: the provider can send it with their own rider
        : order.driver ? null : { label: 'Send with my own rider', status: 'OUT_FOR_DELIVERY' };
    case 'OUT_FOR_DELIVERY':
      return order.driver ? null : { label: 'Mark delivered', status: 'DELIVERED' };
    default: return null;
  }
};

/** Plain-language versions of the errors a status change can hit */
function friendlyError(e: unknown) {
  const msg = getErrorMessage(e, '');
  if (!msg || /network|timeout/i.test(msg)) return 'We couldn’t reach Kuwana. Check your connection and try again; nothing was changed.';
  if (/transition|cannot|invalid status/i.test(msg)) return 'This order has already moved on (maybe the customer cancelled). Pull down to refresh.';
  return msg;
}

/** 7m, 3h, 2d */
const waitLabel = (m: number) => (m < 60 ? `${m}m` : m < 48 * 60 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`);

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(h); }, []);
  return now;
}

function OrderCard({ order, onStatus, busy }: { order: Order; onStatus: (o: Order, s: OrderStatus, reason?: string) => void; busy: boolean }) {
  const t = useMarketTheme();
  const now = useNow();
  const next = getNextAction(order);
  const waiting = Math.max(0, Math.round((now - new Date(order.createdAt).getTime()) / 60000));
  const isNew = order.status === 'PLACED';
  const urgency = waiting > 10 ? t.error : waiting > 5 ? t.warning : t.accent;
  const tone = ['CANCELLED', 'REJECTED', 'REFUNDED'].includes(order.status) ? 'bad' : ['DELIVERED', 'COLLECTED'].includes(order.status) ? 'good' : 'info';

  const decline = async () => {
    const ok = await confirmAction('Decline this order?', 'The customer is told straight away and refunded in full.', 'Decline', true);
    if (ok) onStatus(order, 'REJECTED', 'Declined by seller');
  };

  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: isNew ? urgency : t.border, borderWidth: isNew ? 2 : StyleSheet.hairlineWidth }]}>
      <View style={styles.cardHeader}>
        <View style={styles.flex}>
          <Typography variant="body" weight="bold">#{order.reference} · {order.fulfilment === 'DELIVERY' ? 'Delivery' : 'Collection'}</Typography>
          <Typography variant="caption" color={t.textSecondary}>
            {formatDateTime(order.createdAt)}{order.scheduledFor ? ` · for ${formatDateTime(order.scheduledFor)}` : ' · as soon as possible'}
          </Typography>
        </View>
        {isNew ? (
          <View style={styles.wait}>
            <AlarmClock size={16} color={urgency} />
            <Typography variant="bodySm" weight="bold" color={urgency}>{waitLabel(waiting)} waiting</Typography>
          </View>
        ) : <Pill label={ORDER_STATUS_LABELS[order.status]} tone={tone} />}
      </View>

      {order.items.map((item) => (
        <View key={item.id} style={styles.itemRow}>
          <Typography variant="body" weight="bold">{item.quantity}×</Typography>
          <View style={styles.flex}>
            <Typography variant="body">{item.title}</Typography>
            {item.options.length > 0 && <Typography variant="caption" color={t.textSecondary}>{item.options.map((o) => o.name).join(', ')}</Typography>}
            {!!item.notes && <Typography variant="caption" color={t.warning}>“{item.notes}”</Typography>}
          </View>
        </View>
      ))}
      {!!order.notes && <Typography variant="bodySm" color={t.warning}>Note: {order.notes}</Typography>}

      <View style={[styles.meta, { borderColor: t.border }]}>
        <Typography variant="caption" color={t.textSecondary}>
          {order.buyer?.fullName ?? 'Customer'}{order.fulfilment === 'DELIVERY' && order.address ? ` · ${formatAddress(order.address)}` : ''}
        </Typography>
        <Typography variant="caption" color={t.textSecondary}>
          {PAYMENT_METHOD_LABELS[order.paymentMethod]} · {order.paymentStatus === 'PAID' ? 'paid' : order.paymentStatus.toLowerCase()} · {formatMoney(order.subtotal, order.currency)}
        </Typography>
        {order.driver && <Typography variant="caption" color={t.textSecondary}>Driver: {order.driver.fullName}</Typography>}
        {next?.hint && <Typography variant="caption" color={t.textSecondary}>{next.hint}</Typography>}
      </View>

      <View style={styles.actions}>
        {!!order.buyer?.phone && (
          <Button label="Call" variant="ghost" size="sm" icon={<Phone size={14} color={t.accent} />} onPress={() => Linking.openURL(`tel:${order.buyer!.phone}`)} />
        )}
        {isNew && (
          <>
            <View style={styles.flex}><Button label="Decline" variant="outline" onPress={decline} disabled={busy} /></View>
            <View style={styles.flex}><Button label="Accept" onPress={() => onStatus(order, 'ACCEPTED')} loading={busy} /></View>
          </>
        )}
        {next && <View style={styles.flex}><Button label={next.label} onPress={() => onStatus(order, next.status)} loading={busy} /></View>}
      </View>
    </View>
  );
}

/** Provider orders: new orders first with how long they've waited, then each stage with one big next step */
export default function SellerOrdersScreen() {
  const t = useMarketTheme();
  const [tab, setTab] = useState<Tab>('new');
  const [busyId, setBusyId] = useState<string | null>(null);
  const { data: orders, isLoading, error, refetch, isRefetching } = useOrders({ as: 'seller' }, { refetchInterval: 15000 });
  const updateStatus = useUpdateOrderStatus();

  const count = (k: Tab) => (orders ?? []).filter((o) => TAB_STATUSES[k].includes(o.status)).length;
  const newCount = count('new');

  // Buzz when a new order arrives while this screen is open
  const previousNewCount = useRef<number | null>(null);
  useEffect(() => {
    if (!orders) return;
    if (previousNewCount.current !== null && newCount > previousNewCount.current) {
      Vibration.vibrate([0, 400, 200, 400]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
    }
    previousNewCount.current = newCount;
  }, [orders, newCount]);

  const setStatus = async (order: Order, status: OrderStatus, reason?: string) => {
    setBusyId(order.id);
    try {
      await updateStatus.mutateAsync({ id: order.id, status, reason });
    } catch (e) {
      notify('Order not updated', friendlyError(e));
    } finally {
      setBusyId(null);
    }
  };

  const filtered = (orders ?? [])
    .filter((o) => TAB_STATUSES[tab].includes(o.status))
    // Oldest first while there is work to do; newest first in Done
    .sort((a, b) => (tab === 'done' ? -1 : 1) * (new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()));

  const EMPTY: Record<Tab, string> = {
    new: 'No new orders. They appear here automatically, and your phone buzzes while this screen is open.',
    kitchen: 'Nothing being prepared.',
    ready: 'Nothing waiting for collection.',
    out: 'Nothing out for delivery.',
    done: 'No finished orders yet.',
  };

  return (
    <View style={[styles.container, { backgroundColor: t.background }]}>
      <View style={styles.tabs}>
        <Chips value={tab} onChange={setTab} options={[
          { value: 'new', label: 'New', count: newCount },
          { value: 'kitchen', label: 'Preparing', count: count('kitchen') },
          { value: 'ready', label: 'Ready', count: count('ready') },
          { value: 'out', label: 'On the way', count: count('out') },
          { value: 'done', label: 'Done' },
        ]} />
      </View>
      <FlatList
        data={filtered}
        keyExtractor={(o) => o.id}
        renderItem={({ item }) => <OrderCard order={item} onStatus={setStatus} busy={busyId === item.id} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
        ListEmptyComponent={
          isLoading ? <ActivityIndicator color={t.accent} style={styles.empty} />
            : error && !orders ? (
              <View style={styles.empty}>
                <Typography align="center" color={t.textSecondary}>{friendlyError(error)}</Typography>
                <Button label="Try again" variant="outline" size="sm" onPress={() => refetch()} />
              </View>
            ) : <Typography align="center" color={t.textSecondary} style={styles.empty}>{EMPTY[tab]}</Typography>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  container: { flex: 1 },
  tabs: { paddingHorizontal: spacing.md, paddingTop: spacing.md, paddingBottom: spacing.xs },
  list: { padding: spacing.md, paddingBottom: 40, gap: spacing.md, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card: { borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  cardHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, marginBottom: spacing.xs },
  wait: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  itemRow: { flexDirection: 'row', gap: spacing.sm },
  meta: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: spacing.xs, paddingTop: spacing.sm, gap: 2 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm },
  empty: { marginTop: 60, gap: spacing.md, alignItems: 'center', paddingHorizontal: spacing.lg },
});
