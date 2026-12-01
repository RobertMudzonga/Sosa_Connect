import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertTriangle, BellRing, ChevronRight } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, StatTile, Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { Page, PageHeader, Chips, Split, useMoney, ago, useWide } from '@/src/components/console/kit';
import { BarChart, LineChart, SplitBar, methodColor, METHOD_LABEL, SERIES } from '@/src/components/console/charts';
import { FleetMap } from '@/src/components/console/FleetMap';
import { useOverview, useFleetMap, Exception } from '@/src/hooks/useConsole';
import { useOpsAction } from '@/src/hooks/useOps';
import { useConsoleStore } from '@/src/store/console-store';
import { api } from '@/src/services/api';
import { notify } from '@/src/utils/notify';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

const RANGES = [{ value: '1', label: 'Today' }, { value: '7', label: '7 days' }, { value: '14', label: '14 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }];
const KIND: Record<string, string> = {
  ACCEPT_TIMEOUT: 'Store acceptance', NOT_PACKED: 'Not packed', NO_DRIVER: 'Unassigned', STALLED_PICKUP: 'Stalled pickup', DELIVERY_LATE: 'Late delivery',
  RETURN_LATE: 'Return late', FAILED_DELIVERY: 'Failed delivery', REFUND_PENDING: 'Refund', PAYMENT_STUCK: 'Payment',
};
const SEV = { high: 'bad', medium: 'warn', low: 'info' } as const;

function ExceptionRow({ e }: { e: Exception }) {
  const t = useMarketTheme();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const nudge = useOpsAction(() => api.post(`/console/sla/${e.shipmentId}/nudge`));
  return (
    <TouchableOpacity onPress={() => e.orderId && openOrder(e.orderId)} style={[styles.exception, { borderColor: t.border }]} accessibilityRole="button">
      <View style={styles.exHead}>
        <Pill label={KIND[e.kind] ?? e.kind} tone={SEV[e.severity]} />
        <Typography variant="caption" color={t.textSecondary}>{ago(e.minutes)}{e.kind === 'REFUND_PENDING' || e.kind === 'PAYMENT_STUCK' || e.kind === 'FAILED_DELIVERY' ? ' waiting' : ' late'}</Typography>
      </View>
      <Typography variant="bodySm" weight="semibold" numberOfLines={1}>{e.title}</Typography>
      {!!e.detail && <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{e.detail}</Typography>}
      {e.kind === 'ACCEPT_TIMEOUT' && e.shipmentId && (
        <View style={styles.exActions}>
          <Button label="Nudge store" size="sm" variant="outline" icon={<BellRing size={14} color={t.accent} />} loading={nudge.isPending}
            onPress={() => nudge.mutateAsync(undefined).then(() => notify('Store reminded', 'The owner and branch staff got a push.')).catch((err) => notify('Not sent', getErrorMessage(err)))} />
          <Button label="Reassign or cancel" size="sm" variant="ghost" onPress={() => e.orderId && openOrder(e.orderId)} />
        </View>
      )}
    </TouchableOpacity>
  );
}

/** Command centre: KPIs, live map + exception queue, trends */
export default function ConsoleOverview() {
  const t = useMarketTheme();
  const router = useRouter();
  const wide = useWide();
  const money = useMoney();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const [days, setDays] = useState('7');
  const { data, isLoading, error, refetch, isRefetching } = useOverview(Number(days));
  const map = useFleetMap();
  const k = data?.kpis;
  const go = (r: string) => router.push(r as never);
  const range = days === '1' ? 'today' : `last ${days} days`;

  return (
    <Page refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); map.refetch(); }} tintColor={t.accent} />}>
      <PageHeader
        title="Command centre"
        subtitle={data ? `Updated ${formatDateTime(data.generatedAt)} · refreshes every minute` : isLoading ? 'Loading…' : getErrorMessage(error)}
        right={<Chips value={days} onChange={setDays} options={RANGES} />}
      />

      <View style={styles.kpis}>
        <StatTile label="Orders today" value={k?.ordersToday ?? '—'} hint={k ? `${k.ordersRange} ${range}` : undefined} onPress={() => go('/console/orders')} />
        <StatTile label="Order volume today" value={k ? money(k.gmvTodayUsd) : '—'} hint={k ? `${money(k.gmvRangeUsd)} ${range}` : undefined} onPress={() => go('/console/payments')} />
        <StatTile label="Deliveries in transit" value={k?.inTransit ?? '—'} hint={data ? `${data.live.waitingForDriver} waiting for a driver` : undefined} onPress={() => go('/console/logistics')} />
        <StatTile label="Pending approvals" value={k?.pendingApprovals ?? '—'} tone={k?.pendingApprovals ? 'warn' : undefined}
          hint={k ? `${k.approvals.stores} stores · ${k.approvals.drivers} drivers · ${k.approvals.productRequests} products` : undefined} onPress={() => go('/console/providers')} />
        <StatTile label="SLA breaches now" value={k?.slaBreaches ?? '—'} tone={k?.slaBreaches ? 'bad' : 'good'} hint={k ? `${k.openDisputes} open returns` : undefined} onPress={() => go('/console/orders?tab=sla')} />
      </View>

      <Split ratio={[3, 2]}>
        <Panel title="Live map" right={<Button label="Full map" size="sm" variant="ghost" onPress={() => go('/console/logistics')} />}>
          <FleetMap data={map.data} height={wide ? 420 : 300} onOpenOrder={openOrder} />
        </Panel>
        <Panel title={`Needs action (${data?.exceptions.length ?? 0})`} right={data?.exceptions.some((e) => e.severity === 'high') ? <AlertTriangle size={18} color={t.error} /> : undefined}>
          {!data ? null : data.exceptions.length === 0 ? (
            <Typography variant="bodySm" color={t.textSecondary}>Nothing stuck: no late parcels, failed deliveries, unpaid refunds or stuck payments.</Typography>
          ) : (
            <View style={styles.exList}>
              {data.exceptions.slice(0, 12).map((e) => <ExceptionRow key={`${e.kind}:${e.id}`} e={e} />)}
              {data.exceptions.length > 12 && (
                <TouchableOpacity onPress={() => go('/console/orders?tab=sla')} style={styles.more}>
                  <Typography variant="bodySm" weight="semibold" color={t.accent}>See all {data.exceptions.length}</Typography>
                  <ChevronRight size={16} color={t.accent} />
                </TouchableOpacity>
              )}
            </View>
          )}
        </Panel>
      </Split>

      {data && (
        <>
          <View style={[styles.grid, wide && styles.gridWide]}>
            <Panel title="Orders per day" style={styles.cell}>
              <BarChart data={data.trends.daily.map((d) => ({ label: d.day, value: d.orders }))} format={(v) => `${v} order${v === 1 ? '' : 's'}`} />
            </Panel>
            <Panel title="Order volume per day" style={styles.cell}>
              <BarChart data={data.trends.daily.map((d) => ({ label: d.day, value: d.gmvUsd }))} format={(v) => money(v)} color={SERIES[0]} />
            </Panel>
          </View>
          <View style={[styles.grid, wide && styles.gridWide]}>
            <Panel title="Fulfilment speed (order to door, average)" style={styles.cell}>
              <LineChart data={data.trends.daily.map((d) => ({ label: d.day, value: d.avgFulfilMinutes }))} format={(v) => `${Math.round(v)} min`} />
            </Panel>
            <Panel title={`Payment methods, ${range}`} style={styles.cell}>
              <SplitBar
                format={(v) => money(v)}
                items={data.trends.paymentSplit.map((p) => ({ key: p.method, label: METHOD_LABEL[p.method] ?? p.method, value: p.gmvUsd, extra: `${p.orders} orders`, color: methodColor(p.method) }))}
              />
            </Panel>
          </View>
        </>
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  exList: { gap: spacing.xs },
  exception: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.sm, gap: 2 },
  exHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  exActions: { flexDirection: 'row', gap: spacing.xs, marginTop: 4, flexWrap: 'wrap' },
  more: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 6 },
  grid: { gap: spacing.md },
  gridWide: { flexDirection: 'row' },
  cell: { flex: 1, minWidth: 0 },
});
