import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Download } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill, StatTile } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { Page, PageHeader, Chips, DataTable, Pager, SearchBox, ToolLinks, useMoney, label, Column } from '@/src/components/console/kit';
import { METHOD_LABEL } from '@/src/components/console/charts';
import { usePaymentsHealth, useSellerLedger, useWallets, useRefunds, GatewayRow, PaymentRow, SellerLedgerRow, WalletEntry, RefundRow } from '@/src/hooks/console/finance';
import { useConsoleStore } from '@/src/store/console-store';
import { api } from '@/src/services/api';
import { notify } from '@/src/utils/notify';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { spacing } from '@/src/theme/spacing';

type Tab = 'gateways' | 'ledgers' | 'wallets' | 'refunds';
const TABS: { value: Tab; label: string }[] = [
  { value: 'gateways', label: 'Gateways' }, { value: 'ledgers', label: 'Store ledgers' }, { value: 'wallets', label: 'Buyer wallets' }, { value: 'refunds', label: 'Refunds' },
];
const RANGES = [{ value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: '90', label: '90 days' }];
const GATEWAY: Record<string, string> = { STRIPE: 'Stripe', PAYNOW: 'Paynow', MANUAL: 'Manual', MOCK: 'Mock (test)' };
const DESTINATION: Record<string, string> = { WALLET: 'Kuwana wallet', ORIGINAL: 'Original payment', ORIGINAL_METHOD: 'Original payment', MANUAL: 'Paid by hand' };

/** Order reference that opens the order slide-over */
function OrderLink({ id, reference }: { id: string | null; reference: string | null }) {
  const t = useMarketTheme();
  const openOrder = useConsoleStore((s) => s.openOrder);
  if (!reference) return <Typography variant="bodySm" color={t.textSecondary}>—</Typography>;
  if (!id) return <Typography variant="bodySm">{reference}</Typography>;
  return (
    <TouchableOpacity onPress={() => openOrder(id)} accessibilityRole="link">
      <Typography variant="bodySm" weight="semibold" color={t.accent}>{reference}</Typography>
    </TouchableOpacity>
  );
}

function Gateways() {
  const t = useMarketTheme();
  const money = useMoney();
  const [days, setDays] = useState('30');
  const { data, isLoading, error, refetch, isRefetching } = usePaymentsHealth(Number(days));
  const zig = (v: number) => `ZiG ${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const amount = (p: PaymentRow) => (p.currency === 'ZWG' ? zig(p.amount) : money(p.amount));

  const gatewayCols: Column<GatewayRow>[] = [
    { key: 'g', label: 'Gateway', flex: 1.4, render: (g) => (
      <View>
        <Typography variant="bodySm" weight="semibold">{GATEWAY[g.gateway] ?? g.gateway}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{METHOD_LABEL[g.method] ?? label(g.method)}</Typography>
      </View>
    ) },
    { key: 'n', label: 'Payments', align: 'right', render: (g) => `${g.total}` },
    { key: 'ok', label: 'Succeeded', align: 'right', render: (g) => `${g.succeeded}` },
    { key: 'f', label: 'Failed', align: 'right', render: (g) => <Typography variant="bodySm" align="right" color={g.failed ? t.error : undefined}>{g.failed}</Typography> },
    { key: 'p', label: 'Pending', align: 'right', render: (g) => <Typography variant="bodySm" align="right" color={g.pending ? t.warning : undefined}>{g.pending}</Typography> },
    { key: 'r', label: 'Success rate', render: (g) => g.successPct === null ? <Typography variant="bodySm" color={t.textSecondary}>—</Typography>
      : <Pill label={`${g.successPct}%`} tone={g.successPct >= 95 ? 'good' : g.successPct >= 80 ? 'warn' : 'bad'} /> },
    { key: 'm', label: 'Taken', flex: 1.3, align: 'right', render: (g) => (
      <View>
        <Typography variant="bodySm" align="right">{money(g.usd)}</Typography>
        {g.zwg > 0 && <Typography variant="caption" align="right" color={t.textSecondary}>+ {zig(g.zwg)}</Typography>}
      </View>
    ) },
    { key: 'l', label: 'Last success', flex: 1.3, wideOnly: true, render: (g) => (g.lastSuccessAt ? formatDateTime(g.lastSuccessAt) : 'None in this period') },
  ];
  const paymentCols = (showCode: boolean): Column<PaymentRow>[] => [
    { key: 'when', label: 'Started', flex: 1.2, render: (p) => formatDateTime(p.createdAt) },
    { key: 'g', label: 'Gateway', render: (p) => `${GATEWAY[p.gateway] ?? p.gateway} · ${METHOD_LABEL[p.method] ?? label(p.method)}` },
    { key: 'a', label: 'Amount', align: 'right', render: (p) => amount(p) },
    { key: 'o', label: 'Order', render: (p) => p.purpose === 'MARKET_ORDER' ? <OrderLink id={p.orderId} reference={p.orderRef ?? 'Open order'} /> : label(p.purpose) },
    ...(showCode ? [{ key: 'c', label: 'Reason', flex: 1.2, render: (p: PaymentRow) => p.failureCode ?? 'Not given' }] : [{ key: 's', label: 'Status', render: (p: PaymentRow) => label(p.status) }]),
    { key: 'ref', label: 'Gateway ref', wideOnly: true, render: (p) => p.gatewayRef ?? '—' },
  ];
  const codTotal = data?.cod.reduce((s, c) => s + c.count, 0) ?? 0;

  return (
    <>
      <View style={styles.row}>
        <Chips value={days} onChange={setDays} options={RANGES} />
        <Button label="Refresh" size="sm" variant="ghost" loading={isRefetching} onPress={() => refetch()} />
      </View>
      <Panel title="Gateway health">
        <Typography variant="caption" color={t.textSecondary}>
          Success rate counts finished payments only (succeeded vs failed). “Mock (test)” payments only happen in test and demo set-ups, never with real money.
        </Typography>
        <DataTable columns={gatewayCols} rows={data?.gateways} rowKey={(g) => `${g.gateway}:${g.method}`} loading={isLoading} error={error} empty="No payments in this period." />
      </Panel>
      <Panel title={`Stuck for over 30 minutes (${data?.stuck.length ?? 0})`} right={data?.stuck.length ? <Pill label="Check the gateway" tone="warn" /> : undefined}>
        <Typography variant="caption" color={t.textSecondary}>Still pending at the gateway. The background check asks Paynow every 2 minutes; orders that are never paid expire and release their stock.</Typography>
        <DataTable columns={paymentCols(false)} rows={data?.stuck} rowKey={(p) => p.id} loading={isLoading} empty="Nothing stuck." />
      </Panel>
      <Panel title={`Recent failures (${data?.failures.length ?? 0})`}>
        <DataTable columns={paymentCols(true)} rows={data?.failures} rowKey={(p) => p.id} loading={isLoading} empty="No failed payments in this period." />
      </Panel>
      <Panel title="Cash on delivery remittances">
        {!data ? null : codTotal === 0 ? (
          <Typography variant="bodySm" color={t.textSecondary}>No cash collected by drivers yet.</Typography>
        ) : data.cod.map((c) => (
          <View key={`${c.status}:${c.currency}`} style={styles.line}>
            <Typography variant="bodySm" style={styles.flex}>{label(c.status)} · {c.count} parcel{c.count === 1 ? '' : 's'}</Typography>
            <Typography variant="bodySm" weight="semibold">{c.currency === 'ZWG' ? zig(c.amount) : money(c.amount)}</Typography>
          </View>
        ))}
      </Panel>
    </>
  );
}

async function downloadStatement(row: SellerLedgerRow, days: number) {
  try {
    const res = await api.get<string>(`/console/ledger/sellers/${row.id}/statement.csv`, { params: { days }, responseType: 'text' as never });
    const name = `kuwana-statement-${row.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`;
    if (Platform.OS === 'web') {
      const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = name;
      a.click();
      URL.revokeObjectURL(url);
    } else {
      const file = new File(Paths.cache, name);
      file.create({ overwrite: true });
      file.write(res.data);
      await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: `${row.name} statement` });
    }
  } catch (e) {
    notify('Statement not downloaded', getErrorMessage(e));
  }
}

function Ledgers() {
  const t = useMarketTheme();
  const money = useMoney();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [days, setDays] = useState('30');
  useEffect(() => { const h = setTimeout(() => setDebounced(q), 300); return () => clearTimeout(h); }, [q]);
  const { data, isLoading, error } = useSellerLedger(debounced);
  const off = data?.filter((r) => !r.reconciled).length ?? 0;

  const cols: Column<SellerLedgerRow>[] = [
    { key: 'n', label: 'Store', flex: 1.6, render: (r) => (
      <View style={styles.cellGap}>
        <Typography variant="bodySm" weight="semibold">{r.name}</Typography>
        <View style={styles.pills}>
          {r.firstParty && <Pill label="Kuwana Retail" tone="info" />}
          {r.onHold && <Pill label="Payouts held" tone="bad" />}
          {r.reconciled ? <Pill label="Reconciled" tone="good" /> : <Pill label={`Off by ${money(Math.abs(r.payoutDifferenceUsd))}`} tone="bad" />}
        </View>
        {r.onHold && !!r.holdReason && <Typography variant="caption" color={t.textSecondary}>{r.holdReason}</Typography>}
      </View>
    ) },
    { key: 's', label: 'Sales', align: 'right', render: (r) => money(r.salesUsd) },
    { key: 'c', label: 'Commission + fees', align: 'right', render: (r) => money(r.commissionUsd + r.feesUsd) },
    { key: 'net', label: 'Net earned', align: 'right', render: (r) => money(r.netUsd) },
    { key: 'paid', label: 'Paid out', align: 'right', render: (r) => (
      <View>
        <Typography variant="bodySm" align="right">{money(r.paidOutUsd)}</Typography>
        {r.inPayoutUsd > 0 && <Typography variant="caption" align="right" color={t.warning}>{money(r.inPayoutUsd)} in payout</Typography>}
      </View>
    ) },
    { key: 'a', label: 'Available', align: 'right', render: (r) => <Typography variant="bodySm" align="right" weight="semibold">{money(r.availableUsd)}</Typography> },
    { key: 'p', label: 'In escrow', align: 'right', render: (r) => (
      <View>
        <Typography variant="bodySm" align="right">{money(r.pendingUsd)}</Typography>
        {r.heldUsd > 0 && <Typography variant="caption" align="right" color={t.error}>{money(r.heldUsd)} held</Typography>}
      </View>
    ) },
    { key: 'l', label: 'Last payout', wideOnly: true, render: (r) => (r.lastPayout ? `${money(r.lastPayout.amountUsd)} · ${label(r.lastPayout.status)} · ${formatDateTime(r.lastPayout.at)}` : 'None yet') },
    { key: 'x', label: 'Statement', render: (r) => (
      <Button label="CSV" size="sm" variant="outline" icon={<Download size={14} color={t.accent} />} onPress={() => downloadStatement(r, Number(days))} />
    ) },
  ];

  return (
    <>
      <View style={styles.row}>
        <SearchBox value={q} onChangeText={setQ} placeholder="Find a store" style={styles.search} />
        <Chips value={days} onChange={setDays} options={[{ value: '30', label: 'Statement: 30 days' }, { value: '90', label: '90 days' }, { value: '365', label: '1 year' }]} />
      </View>
      <Panel title="Store balances" right={off ? <Pill label={`${off} not reconciled`} tone="bad" /> : data?.length ? <Pill label="All reconciled" tone="good" /> : undefined}>
        <Typography variant="caption" color={t.textSecondary}>
          Worked out from the ledger. Available can be paid out now; escrow is earned but waiting for delivery plus the dispute window; held is frozen by an admin.
          “Reconciled” means the payouts recorded in the ledger match the payouts table.
        </Typography>
        <DataTable columns={cols} rows={data} rowKey={(r) => r.id} loading={isLoading} error={error} empty={debounced ? 'No store matches.' : 'No store has sales yet.'} />
      </Panel>
    </>
  );
}

function Wallets() {
  const t = useMarketTheme();
  const money = useMoney();
  const [days, setDays] = useState('30');
  const [page, setPage] = useState(1);
  const { data, isLoading, error } = useWallets(Number(days), page);
  const cols: Column<WalletEntry>[] = [
    { key: 'w', label: 'When', flex: 1.1, render: (e) => formatDateTime(e.at) },
    { key: 'u', label: 'Buyer', render: (e) => e.user?.name ?? '—' },
    { key: 't', label: 'Type', render: (e) => label(e.type) },
    { key: 'a', label: 'Amount', align: 'right', render: (e) => (
      <Typography variant="bodySm" align="right" weight="semibold" color={e.deltaUsd >= 0 ? t.success : t.error}>{e.deltaUsd >= 0 ? '+' : '−'}{money(Math.abs(e.deltaUsd))}</Typography>
    ) },
    { key: 'o', label: 'Order', render: (e) => <OrderLink id={e.orderId} reference={e.orderRef} /> },
    { key: 'm', label: 'Note', flex: 2, render: (e) => e.memo ?? '—' },
  ];
  return (
    <>
      <Chips value={days} onChange={(d) => { setDays(d); setPage(1); }} options={RANGES} />
      <View style={styles.tiles}>
        <StatTile label="Credit issued" value={data ? money(data.totals.issuedUsd) : '—'} hint={`refunds and late payments, last ${days} days`} />
        <StatTile label="Credit used" value={data ? money(data.totals.usedUsd) : '—'} hint="spent or withdrawn" />
        <StatTile label="Owed to buyers now" value={data ? money(data.totals.outstandingUsd) : '—'} tone={data?.totals.outstandingUsd ? 'warn' : undefined} hint={data ? `${data.totals.holders} buyer${data.totals.holders === 1 ? '' : 's'} with a balance` : undefined} />
      </View>
      <Panel title="Wallet movements">
        <DataTable columns={cols} rows={data?.items} rowKey={(e) => e.id} loading={isLoading} error={error} empty="No wallet movements in this period." />
        {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </Panel>
    </>
  );
}

function Refunds() {
  const t = useMarketTheme();
  const router = useRouter();
  const money = useMoney();
  const [days, setDays] = useState('30');
  const { data, isLoading, error } = useRefunds(Number(days));
  const owed = data?.filter((r) => r.manual && !r.manualPaid && r.status === 'REFUNDED') ?? [];
  const cols: Column<RefundRow>[] = [
    { key: 'r', label: 'Return', render: (r) => (
      <View>
        <Typography variant="bodySm" weight="semibold">{r.reference}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{formatDateTime(r.createdAt)}</Typography>
      </View>
    ) },
    { key: 'o', label: 'Order', render: (r) => <OrderLink id={r.orderId} reference={r.orderRef} /> },
    { key: 'b', label: 'Buyer', render: (r) => r.buyer },
    { key: 'why', label: 'Reason', render: (r) => label(r.reason) },
    { key: 's', label: 'Status', render: (r) => <Pill label={label(r.status)} tone={r.status === 'REFUNDED' ? 'good' : r.status === 'REJECTED' || r.status === 'CANCELLED' ? undefined : 'warn'} /> },
    { key: 'a', label: 'Refund', align: 'right', render: (r) => (r.refundUsd === null ? '—' : money(r.refundUsd)) },
    { key: 'd', label: 'Paid to', flex: 1.3, render: (r) => (
      <View style={styles.cellGap}>
        <Typography variant="bodySm">{r.manual ? 'By hand' : DESTINATION[r.destination] ?? label(r.destination)}</Typography>
        {r.manual && r.status === 'REFUNDED' && (r.manualPaid
          ? <Typography variant="caption" color={t.success}>Paid · {r.manualRef}</Typography>
          : <Pill label="Still to pay" tone="bad" />)}
      </View>
    ) },
  ];
  return (
    <>
      <View style={styles.row}>
        <Chips value={days} onChange={setDays} options={RANGES} />
        <Button label={owed.length ? `Record manual refunds (${owed.length})` : 'Record manual refunds'} size="sm" variant={owed.length ? 'primary' : 'outline'} onPress={() => router.push('/ops/watch')} />
      </View>
      <Panel title="Returns and refunds">
        <Typography variant="caption" color={t.textSecondary}>
          Open returns plus everything settled in this period. Refunds to the Kuwana wallet are instant; refunds that can’t go back automatically must be paid by hand and recorded on the Alerts & money checks screen.
        </Typography>
        <DataTable columns={cols} rows={data} rowKey={(r) => r.id} loading={isLoading} error={error} empty="No returns or refunds in this period." />
      </Panel>
    </>
  );
}

/** Payments & ledger: gateway health, store ledgers, buyer store credit and refunds */
export default function ConsolePayments() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = (TABS.some((x) => x.value === params.tab) ? params.tab : 'gateways') as Tab;
  const setTab = (v: Tab) => router.setParams({ tab: v });

  return (
    <Page>
      <PageHeader title="Payments & ledger" subtitle="Where the money is: gateways, store balances, buyer credit and refunds" />
      <Chips value={tab} onChange={setTab} options={TABS} />
      {tab === 'gateways' && <Gateways />}
      {tab === 'ledgers' && <Ledgers />}
      {tab === 'wallets' && <Wallets />}
      {tab === 'refunds' && <Refunds />}
      <Panel title="Money tools">
        <ToolLinks tools={[
          { label: 'Payout queue', hint: 'Pay stores, drivers and buyer withdrawals; CSV for bulk payment', route: '/ops/payout-queue' },
          { label: 'Seller payouts', hint: 'Approve store payout requests and see their history', route: '/ops/payouts' },
          { label: 'Disputes', hint: 'Settle returns with one-tap refunds; freeze store earnings', route: '/ops/disputes' },
          { label: 'Cash-up', hint: 'Count drivers’ cash-on-delivery takings', route: '/ops/cod' },
          { label: 'Alerts & money checks', hint: 'Daily reconciliation and refunds to pay by hand', route: '/ops/watch' },
        ]} />
      </Panel>
    </Page>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  search: { flexGrow: 1, flexBasis: 240 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap', justifyContent: 'space-between' },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cellGap: { gap: 2 },
});
