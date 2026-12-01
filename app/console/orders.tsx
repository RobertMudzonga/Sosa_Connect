import React, { useEffect, useState } from 'react';
import { View, StyleSheet, RefreshControl } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Typography } from '@/src/components/common/Typography';
import { Panel, Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { Page, PageHeader, Chips, SearchBox, DataTable, Pager, ToolLinks, useMoney, useWide, label, ago, Column } from '@/src/components/console/kit';
import { ParcelActions, RiskPill } from '@/src/components/console/OrderDrawer';
import { METHOD_LABEL } from '@/src/components/console/charts';
import { useFleetMap } from '@/src/hooks/useConsole';
import { useConsoleOrders, useAcceptQueue, useFailedDeliveries, OrderRow, AcceptRow, FailedRow } from '@/src/hooks/console/orders';
import { useConsoleStore } from '@/src/store/console-store';
import { formatDateTime } from '@/src/utils/format';
import { spacing } from '@/src/theme/spacing';

type Tab = 'all' | 'sla' | 'failed';
const STATUS = [
  { value: '', label: 'Any status' }, { value: 'PENDING_PAYMENT', label: 'Awaiting payment' }, { value: 'AWAITING_DEPOSIT', label: 'Awaiting deposit' },
  { value: 'AWAITING_COD_OTP', label: 'Awaiting SMS code' }, { value: 'CONFIRMED', label: 'In progress' }, { value: 'COMPLETED', label: 'Completed' }, { value: 'CANCELLED', label: 'Cancelled' },
];
const PAYMENT = [
  { value: '', label: 'Any payment' }, { value: 'PREPAID', label: 'Prepaid' }, { value: 'COD', label: 'Cash on delivery' },
  ...['ECOCASH', 'ONEMONEY', 'CARD', 'INNBUCKS', 'ZIMSWITCH', 'WALLET'].map((m) => ({ value: m, label: METHOD_LABEL[m] ?? m })),
];
const RISK = [{ value: '', label: 'Any SLA' }, { value: 'BREACHED', label: 'Breached' }, { value: 'AT_RISK', label: 'At risk' }, { value: 'ANY', label: 'Breached or at risk' }];
/** Delivery-job and parcel stages in plain words */
const STAGE: Record<string, string> = {
  AWAITING_STORE: 'At the store', OPEN: 'Waiting for a driver', CLAIMED: 'Driver going to the store', IN_TRANSIT: 'On the road',
  RETURNING: 'Coming back to the store', RETURNED_TO_STORE: 'Back at the store', PROCESSING: 'Store preparing', PACKED: 'Packed',
  DISPATCHED: 'Dispatched', OUT_FOR_DELIVERY: 'Out for delivery', READY_FOR_COLLECTION: 'Ready to collect',
};
const FAILED_DAYS = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }];
const FAIL_STAGE: Record<string, { text: string; tone: 'bad' | 'warn' | 'good' | 'info' }> = {
  RETURNING: { text: 'Coming back to the store', tone: 'warn' },
  RETURNED_TO_STORE: { text: 'Back at the store', tone: 'good' },
};

function AllOrders({ initialRisk }: { initialRisk: string }) {
  const t = useMarketTheme();
  const money = useMoney();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const cities = useFleetMap().data?.cities ?? [];
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [payment, setPayment] = useState('');
  const [cityId, setCityId] = useState('');
  const [suburb, setSuburb] = useState('');
  const [risk, setRisk] = useState(initialRisk);
  const [page, setPage] = useState(1);
  useEffect(() => { const h = setTimeout(() => { setDebounced(q.trim()); setPage(1); }, 350); return () => clearTimeout(h); }, [q]);
  useEffect(() => setPage(1), [status, payment, cityId, suburb, risk]);
  const { data, isLoading, error, refetch, isRefetching } = useConsoleOrders({ q: debounced, status, payment, cityId, suburb: suburb.trim(), risk, page });

  const columns: Column<OrderRow>[] = [
    { key: 'ref', label: 'Order', flex: 1.1, render: (o) => (
      <View>
        <Typography variant="bodySm" weight="bold">{o.reference}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{o.parcels} parcel{o.parcels === 1 ? '' : 's'}{o.mode === 'PICKUP' ? ' · pickup' : ''}</Typography>
      </View>
    ) },
    { key: 'placed', label: 'Placed', flex: 1, render: (o) => formatDateTime(o.createdAt) },
    { key: 'buyer', label: 'Buyer', flex: 1, render: (o) => o.buyer },
    { key: 'where', label: 'Where', flex: 1, render: (o) => [o.suburb, o.city].filter(Boolean).join(', ') },
    { key: 'stores', label: 'Stores', flex: 1.4, wideOnly: false, render: (o) => o.stores.join('; ') },
    { key: 'pay', label: 'Payment', flex: 1.1, render: (o) => (
      <View>
        <Typography variant="bodySm">{METHOD_LABEL[o.paymentMethod] ?? o.paymentMethod}</Typography>
        <Typography variant="caption" color={o.paymentStatus === 'PAID' ? t.success : o.paymentStatus === 'FAILED' ? t.error : t.textSecondary}>{label(o.paymentStatus)}</Typography>
      </View>
    ) },
    { key: 'total', label: 'Total', flex: 1.2, align: 'right', render: (o) => money(o.totalUsd, { currency: o.paymentCurrency, amount: o.paymentCurrency === 'ZWG' ? o.totalZwg : o.totalUsd }) },
    { key: 'stage', label: 'Stage', flex: 1.1, render: (o) => (
      <View style={styles.cellWrap}>
        <Typography variant="bodySm">{o.status === 'CONFIRMED' && o.stage ? STAGE[o.stage] ?? label(o.stage) : label(o.status)}</Typography>
        <RiskPill risk={o.risk} />
      </View>
    ) },
  ];

  return (
    <>
      <View style={styles.filters}>
        <SearchBox value={q} onChangeText={setQ} placeholder="Order or parcel ref, buyer name, phone or email" style={styles.grow} />
        <SearchBox value={suburb} onChangeText={setSuburb} placeholder="Suburb" style={styles.suburb} />
      </View>
      <Chips value={status} onChange={setStatus} options={STATUS} />
      <Chips value={payment} onChange={setPayment} options={PAYMENT} />
      <Chips value={cityId} onChange={setCityId} options={[{ value: '', label: 'Any town' }, ...cities.map((c) => ({ value: c.id, label: c.name }))]} />
      <Chips value={risk} onChange={setRisk} options={RISK} />
      <DataTable columns={columns} rows={data?.items} rowKey={(o) => o.id} onRowPress={(o) => openOrder(o.id)} loading={isLoading} error={error}
        empty={debounced || status || payment || cityId || suburb || risk ? 'No orders match these filters.' : 'No orders yet.'} />
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      {isRefetching && <Typography variant="caption" color={t.textSecondary}>Refreshing…</Typography>}
      <RefreshHook refetch={refetch} />
    </>
  );
}

/** Lets the page's pull-to-refresh reach the active tab */
let refreshActive: (() => void) | null = null;
function RefreshHook({ refetch }: { refetch: () => void }) {
  useEffect(() => { refreshActive = refetch; return () => { if (refreshActive === refetch) refreshActive = null; }; }, [refetch]);
  return null;
}

function AcceptSla() {
  const t = useMarketTheme();
  const money = useMoney();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const { data, isLoading, error, refetch } = useAcceptQueue();
  const late = data?.items.filter((i) => i.risk === 'BREACHED').length ?? 0;
  const soon = data?.items.filter((i) => i.risk === 'AT_RISK').length ?? 0;
  const columns: Column<AcceptRow>[] = [
    { key: 'parcel', label: 'Parcel', flex: 1, render: (r) => (
      <View>
        <Typography variant="bodySm" weight="bold">{r.reference}</Typography>
        <Typography variant="caption" color={t.textSecondary}>Order {r.orderRef} · {money(r.totalUsd)}</Typography>
      </View>
    ) },
    { key: 'store', label: 'Store', flex: 1.4, render: (r) => `${r.store}${r.phone ? ` · ${r.phone}` : ''}` },
    { key: 'deadline', label: 'Accept by', flex: 1.1, render: (r) => (
      <View style={styles.cellWrap}>
        <Typography variant="bodySm" color={r.risk === 'BREACHED' ? t.error : r.risk === 'AT_RISK' ? t.warning : t.text}>
          {r.minutesLeft === null ? 'No deadline' : r.minutesLeft < 0 ? `${ago(-r.minutesLeft)} late` : `${r.minutesLeft} min left`}
        </Typography>
        {r.reassignCount > 0 && <Pill label={`Moved ${r.reassignCount}×`} tone="info" />}
      </View>
    ) },
    { key: 'actions', label: 'Actions', flex: 2.2, render: (r) => <ParcelActions shipmentId={r.id} nudge reassign cancel /> },
  ];
  return (
    <>
      <RefreshHook refetch={refetch} />
      <Panel>
        <Typography variant="bodySm" color={t.textSecondary}>
          Paid parcels waiting for a store to accept. Stores have {data?.slaMinutes ?? 15} minutes; after that the parcel moves to the next store automatically, then is refunded. Nudge, move or cancel here.
        </Typography>
        {data && (
          <View style={styles.cellWrap}>
            <Pill label={`${data.items.length} waiting`} tone="info" />
            {late > 0 && <Pill label={`${late} breached`} tone="bad" />}
            {soon > 0 && <Pill label={`${soon} at risk`} tone="warn" />}
          </View>
        )}
      </Panel>
      <DataTable columns={columns} rows={data?.items} rowKey={(r) => r.id} onRowPress={(r) => openOrder(r.orderId)} loading={isLoading} error={error}
        empty="No parcels waiting for a store. Every paid parcel has been accepted." />
    </>
  );
}

function FailedDeliveries() {
  const t = useMarketTheme();
  const money = useMoney();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const [days, setDays] = useState('30');
  const { data, isLoading, error, refetch } = useFailedDeliveries(Number(days));
  const out = data?.filter((r) => !r.returnedAt).length ?? 0;
  const columns: Column<FailedRow>[] = [
    { key: 'parcel', label: 'Parcel', flex: 1, render: (r) => (
      <View>
        <Typography variant="bodySm" weight="bold">{r.parcel}</Typography>
        <Typography variant="caption" color={t.textSecondary}>Order {r.orderRef}</Typography>
      </View>
    ) },
    { key: 'failed', label: 'Failed', flex: 1.3, render: (r) => (
      <View>
        <Typography variant="bodySm">{r.failedAt ? formatDateTime(r.failedAt) : '—'}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{label(r.reason)}{r.note ? ` · ${r.note}` : ''}</Typography>
      </View>
    ) },
    { key: 'stage', label: 'Now', flex: 1.2, render: (r) => {
      const s = FAIL_STAGE[r.status] ?? { text: label(r.status), tone: 'info' as const };
      return (
        <View style={styles.cellWrap}>
          <Pill label={s.text} tone={s.tone} />
          {r.hoursOut !== null && <Typography variant="caption" color={r.hoursOut > 2 ? t.error : t.textSecondary}>{r.hoursOut} h out</Typography>}
          {r.returnedAt && <Typography variant="caption" color={t.textSecondary}>{formatDateTime(r.returnedAt)}</Typography>}
        </View>
      );
    } },
    { key: 'store', label: 'Store', flex: 1.3, render: (r) => r.store },
    { key: 'driver', label: 'Driver', flex: 1, render: (r) => r.driver },
    { key: 'value', label: 'Value', flex: 1, align: 'right', render: (r) => `${money(r.parcelValueUsd)}${r.codAmountUsd ? ` · cash ${money(r.codAmountUsd)}` : ''}` },
  ];
  return (
    <>
      <RefreshHook refetch={refetch} />
      <View style={styles.filters}>
        <Typography variant="bodySm" color={t.textSecondary} style={styles.grow}>
          Deliveries that failed at the door, until the parcel is confirmed back at the store (stock and balances are fixed then).{out ? ` ${out} still out.` : ''}
        </Typography>
        <Chips value={days} onChange={setDays} options={FAILED_DAYS} />
      </View>
      <DataTable columns={columns} rows={data} rowKey={(r) => r.id} onRowPress={(r) => openOrder(r.orderId)} loading={isLoading} error={error}
        empty={`No failed deliveries in the last ${days} days.`} />
    </>
  );
}

/** Orders & fulfilment: order explorer, store acceptance SLA, failed deliveries */
export default function ConsoleOrders() {
  const t = useMarketTheme();
  const wide = useWide();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; risk?: string }>();
  const tab: Tab = params.tab === 'sla' || params.tab === 'failed' ? params.tab : 'all';
  const sla = useAcceptQueue().data;
  const breached = sla?.items.filter((i) => i.risk).length ?? 0;
  const setTab = (v: Tab) => router.setParams({ tab: v === 'all' ? undefined : v, risk: undefined } as never);

  return (
    <Page refreshControl={<RefreshControl refreshing={false} onRefresh={() => refreshActive?.()} tintColor={t.accent} />}>
      <PageHeader title="Orders & fulfilment" subtitle="Every marketplace order, the store acceptance clock, and deliveries that failed." />
      <Chips value={tab} onChange={setTab} options={[
        { value: 'all', label: 'All orders' },
        { value: 'sla', label: breached ? `Store acceptance · ${breached} late or close` : 'Store acceptance', count: breached ? undefined : sla?.items.length },
        { value: 'failed', label: 'Failed deliveries' },
      ]} />
      {tab === 'all' && <AllOrders key={params.risk ?? ''} initialRisk={params.risk ?? ''} />}
      {tab === 'sla' && <AcceptSla />}
      {tab === 'failed' && <FailedDeliveries />}
      <View style={wide ? styles.toolsWide : undefined}>
        <Typography variant="body" weight="bold" style={styles.toolsTitle}>More tools</Typography>
        <ToolLinks tools={[
          { label: 'Live dispatch', hint: 'Every late parcel at any step, with move, re-offer and cancel', route: '/ops/dispatch' },
          { label: 'Disputes', hint: 'Settle returns with refunds; freeze store earnings', route: '/ops/disputes' },
          { label: 'Returns', hint: 'Receive and inspect returned items', route: '/ops/returns' },
          { label: 'Alerts & money checks', hint: 'Stuck parcels, refunds to pay by hand, wallet checks', route: '/ops/watch' },
        ]} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' },
  grow: { flex: 1, minWidth: 220 },
  suburb: { width: 180 },
  cellWrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 4 },
  toolsWide: { maxWidth: 720 },
  toolsTitle: { marginBottom: spacing.xs },
});
