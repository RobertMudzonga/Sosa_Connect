import React, { useState } from 'react';
import { View, StyleSheet, RefreshControl, ActivityIndicator, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Download } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill, StatTile } from '@/src/components/merchant/ui';
import { Chips, Pager } from '@/src/components/console/kit';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspacePage } from '@/src/components/workspace/WorkspaceChrome';
import { useWorkspaceMoney } from '@/src/hooks/useWorkspace';
import { useProviderEarnings, fetchProviderEarningsCsv, EarningsPeriod } from '@/src/hooks/workspace/provider';
import { ORDER_STATUS_LABELS } from '@/src/utils/orderStatus';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const PERIODS: { value: EarningsPeriod; label: string }[] = [
  { value: 'today', label: 'Today' }, { value: '7d', label: '7 days' }, { value: '30d', label: '30 days' }, { value: 'month', label: 'This month' },
];

/** Provider earnings: what buyers paid, Kuwana's commission, and what the provider keeps, per order */
export default function ProviderEarningsScreen() {
  const t = useMarketTheme();
  const money = useWorkspaceMoney();
  const [period, setPeriod] = useState<EarningsPeriod>('7d');
  const [page, setPage] = useState(1);
  const [exporting, setExporting] = useState(false);
  const { data, isLoading, error, refetch, isRefetching } = useProviderEarnings(period, page);

  const pick = (p: EarningsPeriod) => { setPeriod(p); setPage(1); };

  const exportCsv = async () => {
    setExporting(true);
    try {
      const csv = await fetchProviderEarningsCsv(period);
      const name = `kuwana-earnings-${period}-${new Date().toISOString().slice(0, 10)}.csv`;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = name;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        // On a phone: write it to a file and open the share sheet (email, Drive, WhatsApp…)
        const file = new File(Paths.cache, name);
        file.create({ overwrite: true });
        file.write(csv);
        await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Earnings CSV' });
      }
    } catch (e) {
      notify('Download failed', getErrorMessage(e, 'Check your connection and try again.'));
    } finally {
      setExporting(false);
    }
  };

  const tot = data?.totals;
  return (
    <WorkspacePage refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      <View style={styles.inline}>
        <Typography variant="h3" weight="bold" style={styles.flex}>Earnings</Typography>
        <Button label="CSV" size="sm" variant="outline" icon={<Download size={14} color={t.accent} />} loading={exporting} disabled={!data?.total} onPress={exportCsv} />
      </View>
      <Chips value={period} onChange={pick} options={PERIODS} />

      {!data ? (
        isLoading ? <ActivityIndicator color={t.accent} /> : (
          <Panel>
            <Typography color={t.textSecondary}>{getErrorMessage(error, 'Couldn’t load your earnings. Check your connection.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
          </Panel>
        )
      ) : (
        <>
          <View style={styles.tiles}>
            <StatTile label="You keep" value={money(tot!.netUsd)} tone="good" hint={`${tot!.orders} paid order${tot!.orders === 1 ? '' : 's'}`} />
            <StatTile label="Sales" value={money(tot!.salesUsd)} hint="what buyers paid for items" />
          </View>
          <View style={styles.tiles}>
            <StatTile label="Kuwana commission" value={money(tot!.commissionUsd)} hint={tot!.salesUsd ? `${Math.round((tot!.commissionUsd / tot!.salesUsd) * 100)}% of sales` : undefined} />
            <StatTile label="Delivery fees" value={money(tot!.deliveryFeesUsd)} hint="paid by buyers, not part of your share" />
          </View>
          <Typography variant="caption" color={t.textSecondary}>
            Only accepted orders count. Declined, cancelled and refunded orders are listed but add nothing.
          </Typography>

          <Panel title="Orders">
            {data.items.length === 0 ? (
              <Typography variant="bodySm" color={t.textSecondary}>No orders in this period.</Typography>
            ) : data.items.map((r) => (
              <View key={r.id} style={[styles.line, { borderColor: t.border }]}>
                <View style={styles.flex}>
                  <Typography variant="bodySm" weight="semibold">#{r.ref}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>
                    {formatDateTime(r.at)} · {ORDER_STATUS_LABELS[r.status as keyof typeof ORDER_STATUS_LABELS] ?? r.status} · {r.paymentStatus === 'PAID' ? 'paid' : r.paymentStatus.toLowerCase()}
                  </Typography>
                  {r.counts && <Typography variant="caption" color={t.textSecondary}>{money(r.salesUsd)} sales − {money(r.commissionUsd)} commission</Typography>}
                </View>
                {r.counts
                  ? <Typography variant="bodySm" weight="bold" color={t.success}>{money(r.netUsd)}</Typography>
                  : <Pill label="Not counted" />}
              </View>
            ))}
            <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
          </Panel>
        </>
      )}
    </WorkspacePage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, borderRadius: radius.xs },
});
