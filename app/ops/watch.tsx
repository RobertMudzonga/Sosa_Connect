import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Field, Panel, Pill, usd } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useOpsAction } from '@/src/hooks/useOps';
import { controlApi, useWatch, MoneyCheck } from '@/src/hooks/useControl';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { spacing } from '@/src/theme/spacing';

const TONE = { high: 'bad', medium: 'warn', low: 'info' } as const;
/** Where to act on each check */
const GO: Partial<Record<string, { label: string; route: string }>> = {
  'payouts-waiting': { label: 'Open the payout queue', route: '/ops/payout-queue' },
  'withdrawals-waiting': { label: 'Open the payout queue', route: '/ops/payout-queue' },
};

function RefundPaid({ id }: { id: string }) {
  const [ref, setRef] = useState('');
  const mark = useOpsAction(() => controlApi.markRefundPaid(id, ref.trim()));
  return (
    <View style={styles.inline}>
      <View style={styles.flex}><Field label="Payment reference" value={ref} onChangeText={setRef} placeholder="e.g. EcoCash MP2412…" /></View>
      <Button
        label="Paid" size="sm" variant="outline" disabled={ref.trim().length < 3} loading={mark.isPending}
        onPress={() => mark.mutateAsync(undefined).then(() => notify('Refund recorded', '')).catch((e) => notify('Not saved', getErrorMessage(e)))}
      />
    </View>
  );
}

function CheckCard({ c }: { c: MoneyCheck }) {
  const t = useMarketTheme();
  const router = useRouter();
  const go = GO[c.key];
  return (
    <Panel title={c.label} right={<Pill label={`${c.count}${c.amountUsd ? ` · ${usd(c.amountUsd)}` : ''}`} tone={TONE[c.severity]} />}>
      <Typography variant="caption" color={t.textSecondary}>{c.hint}</Typography>
      {c.items.map((i) => (
        <View key={i.id} style={[styles.item, { borderTopColor: t.border }]}>
          <Typography variant="bodySm" weight="semibold">{i.title}</Typography>
          <Typography variant="caption" color={t.textSecondary}>{i.detail}</Typography>
          {i.action === 'MARK_REFUND_PAID' && <RefundPaid id={i.id} />}
        </View>
      ))}
      {go && <Button label={go.label} size="sm" variant="ghost" onPress={() => router.push(go.route as never)} />}
    </Panel>
  );
}

/** Admin: what the background watch has flagged, and the money reconciliation */
export default function WatchScreen() {
  const t = useMarketTheme();
  const { data, isLoading, error, refetch, isRefetching } = useWatch();
  const run = useOpsAction(() => controlApi.runWatch());

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!data) return <View style={[styles.center, { backgroundColor: t.background }]}><Typography color={t.error}>{getErrorMessage(error)}</Typography></View>;

  const failing = data.money.checks.filter((c) => c.count > 0);
  const passing = data.money.checks.filter((c) => c.count === 0);

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
    >
      <View style={styles.inline}>
        <Typography variant="caption" color={t.textSecondary} style={styles.flex}>
          Checked {formatDateTime(data.money.generatedAt)}. Parcels every 2 minutes, money daily.
        </Typography>
        <Button
          label="Run checks now" size="sm" variant="outline" loading={run.isPending}
          onPress={() => run.mutateAsync(undefined).catch((e) => notify('Checks failed', getErrorMessage(e)))}
        />
      </View>

      <Typography variant="body" weight="bold">Open alerts ({data.alerts.length})</Typography>
      {data.alerts.length === 0 ? (
        <Typography variant="bodySm" color={t.textSecondary}>Nothing stuck right now.</Typography>
      ) : data.alerts.map((a) => (
        <Panel key={a.id}>
          <View style={styles.inline}>
            <Pill label={a.kind === 'DELIVERY' ? 'Parcel' : 'Money'} tone={a.kind === 'DELIVERY' ? 'warn' : 'bad'} />
            <Typography variant="caption" color={t.textSecondary}>{formatDateTime(a.createdAt)}</Typography>
          </View>
          <Typography variant="bodySm">{a.message}</Typography>
        </Panel>
      ))}

      <Typography variant="body" weight="bold" style={styles.section}>Money checks</Typography>
      {failing.map((c) => <CheckCard key={c.key} c={c} />)}
      {passing.length > 0 && (
        <Panel>
          {passing.map((c) => (
            <View key={c.key} style={styles.inline}>
              <CheckCircle2 size={16} color={t.success} />
              <Typography variant="bodySm" color={t.textSecondary} style={styles.flex}>{c.label}: all clear</Typography>
            </View>
          ))}
        </Panel>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  scroll: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  item: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, gap: 2 },
  section: { marginTop: spacing.md },
});
