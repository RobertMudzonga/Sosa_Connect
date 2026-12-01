import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, ActivityIndicator, RefreshControl, Platform, TextInput, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Download, Lock, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, StatTile } from '@/src/components/merchant/ui';
import { Chips } from '@/src/components/console/kit';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspacePage } from '@/src/components/workspace/WorkspaceChrome';
import { useSellerSummary, useWorkspaceMoney } from '@/src/hooks/useWorkspace';
import { useSellerLedger, fetchLedgerCsv, LedgerFilters, LedgerKind, LedgerEntry } from '@/src/hooks/workspace/account';
import { useWorkspaceStore } from '@/src/store/workspace-store';
import { useAuthStore } from '@/src/store/auth-store';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

type Period = 'today' | '7' | '30' | 'month' | 'custom';
const PERIODS: { value: Period; label: string }[] = [
  { value: 'today', label: 'Today' }, { value: '7', label: '7 days' }, { value: '30', label: '30 days' }, { value: 'month', label: 'This month' }, { value: 'custom', label: 'Pick dates' },
];
const KINDS: { value: 'ALL' | LedgerKind; label: string }[] = [
  { value: 'ALL', label: 'Everything' }, { value: 'SALES', label: 'Sales' }, { value: 'REFUNDS', label: 'Refunds' }, { value: 'PAYOUTS', label: 'Payouts' }, { value: 'FEES', label: 'Fees' }, { value: 'ADJUSTMENTS', label: 'Adjustments' },
];
const CURRENCIES: { value: 'ALL' | 'USD' | 'ZWG'; label: string }[] = [
  { value: 'ALL', label: 'Any currency' }, { value: 'USD', label: 'Paid in USD' }, { value: 'ZWG', label: 'Paid in ZiG' },
];

const ymd = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const validDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T00:00:00`).getTime());

/** Start and end (ISO) for a period, in the phone's local day. Ends at the end of today so the range (and the query) stays the same between renders. */
function range(period: Period, customFrom: string, customTo: string): { from: string; to: string } | null {
  const now = new Date();
  const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  if (period === 'custom') {
    if (!validDate(customFrom) || !validDate(customTo)) return null;
    const from = new Date(`${customFrom}T00:00:00`);
    const to = new Date(`${customTo}T23:59:59.999`);
    return from <= to ? { from: from.toISOString(), to: to.toISOString() } : null;
  }
  const from = period === 'today' ? startOfDay(now)
    : period === 'month' ? new Date(now.getFullYear(), now.getMonth(), 1)
    : new Date(startOfDay(now).getTime() - (Number(period) - 1) * 86_400_000);
  const endOfToday = new Date(startOfDay(now).getTime() + 86_400_000 - 1);
  return { from: from.toISOString(), to: endOfToday.toISOString() };
}

function EntryRow({ e }: { e: LedgerEntry }) {
  const t = useMarketTheme();
  const money = useWorkspaceMoney();
  const negative = e.netUsd < 0;
  const paid = e.currency === 'ZWG' ? `ZiG ${Math.abs(e.grossTx).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} paid` : null;
  return (
    <View style={[styles.entry, { borderColor: t.border }]}>
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="semibold">{e.label}{e.orderRef ? ` · ${e.orderRef}` : ''}</Typography>
        <Typography variant="caption" color={t.textSecondary}>
          {[formatDateTime(e.at), e.branch, paid].filter(Boolean).join(' · ')}
        </Typography>
        {!!e.memo && <Typography variant="caption" color={t.textSecondary} numberOfLines={2}>{e.memo}</Typography>}
      </View>
      <View style={styles.amounts}>
        <Typography variant="bodySm" weight="bold" color={negative ? t.error : t.success}>{negative ? '' : '+'}{money(e.netUsd)}</Typography>
        {e.feesUsd !== 0 && <Typography variant="caption" color={t.textSecondary}>fees {money(e.feesUsd)}</Typography>}
        {e.grossUsd !== e.netUsd && <Typography variant="caption" color={t.textSecondary}>of {money(e.grossUsd)}</Typography>}
      </View>
    </View>
  );
}

/** Seller workspace: balances and the full ledger (owners only) */
export default function EarningsScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const money = useWorkspaceMoney();
  const staff = useAuthStore((s) => s.user?.role) === 'STORE_STAFF';
  const summary = useSellerSummary(!staff);
  const headerBranch = useWorkspaceStore((s) => s.branchId);

  const [period, setPeriod] = useState<Period>('30');
  const [customFrom, setCustomFrom] = useState(ymd(new Date(Date.now() - 6 * 86_400_000)));
  const [customTo, setCustomTo] = useState(ymd(new Date()));
  const [branchId, setBranchId] = useState<string>(headerBranch ?? 'ALL');
  const [currency, setCurrency] = useState<'ALL' | 'USD' | 'ZWG'>('ALL');
  const [kind, setKind] = useState<'ALL' | LedgerKind>('ALL');
  const [page, setPage] = useState(1);
  const [downloading, setDownloading] = useState(false);

  // Follow the branch picked in the header
  useEffect(() => { setBranchId(headerBranch ?? 'ALL'); }, [headerBranch]);
  const r = useMemo(() => range(period, customFrom, customTo), [period, customFrom, customTo]);
  const filters: LedgerFilters | null = useMemo(() => (r ? {
    from: r.from, to: r.to, page,
    branchId: branchId === 'ALL' ? null : branchId,
    currency: currency === 'ALL' ? null : currency,
    type: kind === 'ALL' ? null : kind,
  } : null), [r, page, branchId, currency, kind]);
  useEffect(() => { setPage(1); }, [period, customFrom, customTo, branchId, currency, kind]);
  const ledger = useSellerLedger(filters ?? { from: '', to: '', page: 1 }, !staff && !!filters);

  if (staff) {
    return (
      <WorkspacePage>
        <Panel>
          <View style={styles.row}>
            <Lock size={20} color={t.textSecondary} />
            <Typography variant="bodySm" style={styles.flex}>Only the store owner sees earnings and payouts.</Typography>
          </View>
        </Panel>
      </WorkspacePage>
    );
  }

  const b = summary.data?.balances;
  const branches = summary.data?.branches ?? [];
  const L = ledger.data;
  const pages = L ? Math.max(1, Math.ceil(L.total / L.pageSize)) : 1;

  const downloadCsv = async () => {
    if (!filters) return;
    setDownloading(true);
    try {
      const csv = await fetchLedgerCsv(filters);
      const name = `kuwana-earnings-${filters.from.slice(0, 10)}-to-${filters.to.slice(0, 10)}.csv`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        const file = new File(Paths.cache, name);
        file.create({ overwrite: true });
        file.write(csv);
        await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Earnings CSV' });
      }
    } catch (e) {
      notify('Download failed', getErrorMessage(e, 'Check your connection and try again.'));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <WorkspacePage refreshControl={<RefreshControl refreshing={ledger.isRefetching || summary.isRefetching} onRefresh={() => { ledger.refetch(); summary.refetch(); }} tintColor={t.accent} />}>
      {summary.data?.store.payoutHold && (
        <Panel style={{ borderColor: t.error, borderWidth: 1 }}>
          <Typography variant="bodySm" weight="bold" color={t.error}>Payouts are on hold</Typography>
          <Typography variant="caption" color={t.textSecondary}>{summary.data.store.payoutHold.reason ?? 'Kuwana is reviewing your account.'} Your earnings stay safe in your balance.</Typography>
        </Panel>
      )}
      {!b ? (
        summary.isLoading ? <ActivityIndicator color={t.accent} /> : (
          <Panel>
            <Typography variant="bodySm" color={t.error}>{getErrorMessage(summary.error, 'Couldn’t load your balances.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => summary.refetch()} />
          </Panel>
        )
      ) : (
        <>
          <View style={styles.tiles}>
            <StatTile label="Ready to withdraw" value={money(b.availableUsd)} tone="good" />
            <StatTile label="In escrow" value={money(b.pendingUsd)} hint="released after delivery" />
          </View>
          <View style={styles.tiles}>
            <StatTile label="Held by Kuwana" value={money(b.heldUsd)} tone={b.heldUsd ? 'warn' : undefined} hint={b.heldUsd ? 'on orders under review' : 'nothing held'} />
            <StatTile label="Payout on its way" value={money(b.inPayoutUsd)} />
          </View>
          <Button label="Request a payout" onPress={() => router.push('/merchant/payouts')} />
        </>
      )}

      <View style={styles.section}>
        <Typography variant="body" weight="bold">Every transaction</Typography>
        <Chips value={period} onChange={setPeriod} options={PERIODS} />
        {period === 'custom' && (
          <View style={styles.row}>
            <View style={styles.flex}>
              <Typography variant="caption" color={t.textSecondary}>From (YYYY-MM-DD)</Typography>
              <TextInput value={customFrom} onChangeText={setCustomFrom} style={[styles.date, { color: t.text, borderColor: validDate(customFrom) ? t.border : t.error }]} accessibilityLabel="From date" autoCapitalize="none" />
            </View>
            <View style={styles.flex}>
              <Typography variant="caption" color={t.textSecondary}>To (YYYY-MM-DD)</Typography>
              <TextInput value={customTo} onChangeText={setCustomTo} style={[styles.date, { color: t.text, borderColor: validDate(customTo) ? t.border : t.error }]} accessibilityLabel="To date" autoCapitalize="none" />
            </View>
          </View>
        )}
        {period === 'custom' && !r && <Typography variant="caption" color={t.error}>Enter two dates like 2026-11-01, with the first one not after the second.</Typography>}
        {branches.length > 1 && (
          <Chips value={branchId} onChange={setBranchId} options={[{ value: 'ALL', label: 'All branches' }, ...branches.map((x) => ({ value: x.id, label: x.name }))]} />
        )}
        <Chips value={kind} onChange={setKind} options={KINDS} />
        <Chips value={currency} onChange={setCurrency} options={CURRENCIES} />
      </View>

      {L && (
        <Panel>
          <View style={styles.tiles}>
            <View style={styles.total}><Typography variant="caption" color={t.textSecondary}>Sales value</Typography><Typography variant="body" weight="bold">{money(L.totals.grossUsd)}</Typography></View>
            <View style={styles.total}><Typography variant="caption" color={t.textSecondary}>Fees</Typography><Typography variant="body" weight="bold">{money(L.totals.feesUsd)}</Typography></View>
            <View style={styles.total}><Typography variant="caption" color={t.textSecondary}>You keep</Typography><Typography variant="body" weight="bold" color={L.totals.netUsd < 0 ? t.error : t.success}>{money(L.totals.netUsd)}</Typography></View>
          </View>
          <Typography variant="caption" color={t.textSecondary}>{L.total} entr{L.total === 1 ? 'y' : 'ies'} between {formatDateTime(L.from)} and {formatDateTime(L.to)}.</Typography>
          <Button label="Download as spreadsheet (CSV)" size="sm" variant="outline" loading={downloading} disabled={!L.total} icon={<Download size={14} color={t.accent} />} onPress={downloadCsv} />
        </Panel>
      )}

      {!filters ? null : ledger.isLoading ? <ActivityIndicator color={t.accent} /> : ledger.error && !L ? (
        <Panel>
          <Typography variant="bodySm" color={t.error}>{getErrorMessage(ledger.error, 'Couldn’t load your transactions.')}</Typography>
          <Button label="Try again" size="sm" variant="outline" onPress={() => ledger.refetch()} />
        </Panel>
      ) : L && L.items.length === 0 ? (
        <Typography variant="bodySm" color={t.textSecondary}>No transactions match. Try a longer period or “Everything”.</Typography>
      ) : L ? (
        <Panel>
          {L.items.map((e) => <EntryRow key={e.id} e={e} />)}
          {pages > 1 && (
            <View style={styles.pager}>
              <TouchableOpacity disabled={page <= 1} onPress={() => setPage(page - 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page <= 1 ? 0.4 : 1 }]} accessibilityLabel="Newer entries">
                <ChevronLeft size={18} color={t.text} />
              </TouchableOpacity>
              <Typography variant="caption" color={t.textSecondary}>Page {page} of {pages}</Typography>
              <TouchableOpacity disabled={page >= pages} onPress={() => setPage(page + 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page >= pages ? 0.4 : 1 }]} accessibilityLabel="Older entries">
                <ChevronRight size={18} color={t.text} />
              </TouchableOpacity>
            </View>
          )}
        </Panel>
      ) : null}
    </WorkspacePage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  section: { gap: spacing.sm },
  date: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.sm, height: 44, fontSize: 15 },
  total: { flex: 1, gap: 2 },
  entry: { flexDirection: 'row', gap: spacing.sm, paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth },
  amounts: { alignItems: 'flex-end' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingTop: spacing.sm },
  pageBtn: { borderWidth: 1, borderRadius: radius.md, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
