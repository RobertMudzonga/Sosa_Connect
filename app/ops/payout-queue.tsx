import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl, Platform } from 'react-native';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useQuery } from '@tanstack/react-query';
import { Download, Send } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Field, Panel, Pill, StatTile, Tabs, usd } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useOpsAction } from '@/src/hooks/useOps';
import { api } from '@/src/services/api';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { spacing } from '@/src/theme/spacing';

type Kind = 'SELLER' | 'DRIVER' | 'BUYER';
interface Row {
  kind: Kind; id: string; reference: string; payee: string; phone: string | null; amountUsd: number; amount: number;
  currency: 'USD' | 'ZWG'; method: string; destination: string; status: string; createdAt: string; onHold: boolean; canSend: boolean;
}
interface Queue { provider: { name: string; connected: boolean }; totals: { allUsd: number; sellerUsd: number; driverUsd: number; buyerUsd: number }; rows: Row[] }

const KIND_LABEL: Record<Kind, string> = { SELLER: 'Store', DRIVER: 'Driver', BUYER: 'Buyer' };
const post = (url: string, body: unknown) => api.post(url, body).then((r) => r.data.data);

function PayoutCard({ r, providerConnected }: { r: Row; providerConnected: boolean }) {
  const t = useMarketTheme();
  const [ref, setRef] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [note, setNote] = useState('');
  const paid = useOpsAction(() => post(`/control/disbursements/${r.id}/paid`, { kind: r.kind, externalRef: ref.trim() }));
  const reject = useOpsAction(() => post(`/control/disbursements/${r.id}/reject`, { kind: r.kind, note: note.trim() }));
  const send = useOpsAction(() => post(`/control/disbursements/${r.id}/send`, { kind: r.kind }));
  const fail = (title: string) => (e: unknown) => notify(title, getErrorMessage(e));
  const amount = r.currency === 'USD' ? usd(r.amount) : `ZiG ${r.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}`;

  return (
    <Panel title={`${r.payee} · ${amount}`} right={<Pill label={KIND_LABEL[r.kind]} tone="info" />}>
      <Typography variant="bodySm">{r.method} · {r.destination}</Typography>
      <Typography variant="caption" color={t.textSecondary}>
        {r.reference} · requested {formatDateTime(r.createdAt)}{r.currency === 'ZWG' ? ` · ${usd(r.amountUsd)}` : ''}{r.status === 'APPROVED' ? ' · approved' : ''}
      </Typography>
      {r.onHold ? (
        <Typography variant="bodySm" color={t.warning}>This store’s payouts are on hold. Lift the hold in Store verification first.</Typography>
      ) : rejecting ? (
        <>
          <Field label="Why it can’t be paid" value={note} onChangeText={setNote} placeholder="e.g. Number not registered for EcoCash" />
          <View style={styles.inline}>
            <Button label="Back" size="sm" variant="ghost" onPress={() => setRejecting(false)} />
            <Button label="Reject and return the money" size="sm" variant="danger" disabled={note.trim().length < 3} loading={reject.isPending}
              onPress={() => reject.mutateAsync(undefined).catch(fail('Not rejected'))} />
          </View>
        </>
      ) : (
        <>
          {providerConnected && r.canSend && (
            <Button label="Send now" size="sm" icon={<Send size={14} color="#fff" />} loading={send.isPending}
              onPress={() => send.mutateAsync(undefined).catch(fail('Not sent'))} />
          )}
          <View style={styles.inline}>
            <View style={styles.flex}><Field label="Paid? Enter the reference" value={ref} onChangeText={setRef} placeholder="Bank or EcoCash reference" /></View>
            <Button label="Paid" size="sm" variant="outline" disabled={ref.trim().length < 3} loading={paid.isPending}
              onPress={() => paid.mutateAsync(undefined).then(() => notify('Recorded as paid', `${r.payee} gets an SMS with the reference.`)).catch(fail('Not recorded'))} />
          </View>
          <Button label="Can’t pay this" size="sm" variant="ghost" onPress={() => setRejecting(true)} />
        </>
      )}
    </Panel>
  );
}

/** Admin: everything Kuwana owes out, in one queue */
export default function PayoutQueueScreen() {
  const t = useMarketTheme();
  const [kind, setKind] = useState<'ALL' | Kind>('ALL');
  const { data, isLoading, error, refetch, isRefetching } = useQuery({
    queryKey: ['ops', 'disbursements'],
    queryFn: async () => (await api.get<{ data: Queue }>('/control/disbursements')).data.data,
  });

  const exportCsv = async () => {
    try {
      const res = await api.get<string>('/control/disbursements.csv', { responseType: 'text' as never });
      const csv = res.data;
      if (Platform.OS === 'web') {
        const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `kuwana-payouts-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
      } else {
        // On a phone: write it to a file and open the share sheet (email, Drive, WhatsApp…)
        const file = new File(Paths.cache, `kuwana-payouts-${new Date().toISOString().slice(0, 10)}.csv`);
        file.create({ overwrite: true });
        file.write(csv);
        await Sharing.shareAsync(file.uri, { mimeType: 'text/csv', dialogTitle: 'Payouts CSV' });
      }
    } catch (e) {
      notify('Export failed', getErrorMessage(e));
    }
  };

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!data) return <View style={[styles.center, { backgroundColor: t.background }]}><Typography color={t.error}>{getErrorMessage(error)}</Typography></View>;
  const rows = data.rows.filter((r) => kind === 'ALL' || r.kind === kind);

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      <View style={styles.tiles}>
        <StatTile label="To pay" value={usd(data.totals.allUsd)} hint={`${data.rows.length} payout${data.rows.length === 1 ? '' : 's'}`} />
        <StatTile label="Stores" value={usd(data.totals.sellerUsd)} />
      </View>
      <View style={styles.tiles}>
        <StatTile label="Drivers" value={usd(data.totals.driverUsd)} />
        <StatTile label="Buyers" value={usd(data.totals.buyerUsd)} />
      </View>

      <Panel>
        <Typography variant="bodySm" color={t.textSecondary}>
          {data.provider.connected
            ? `Payouts can be sent through ${data.provider.name}.`
            : 'No payout provider is connected yet. Pay in bulk from your bank or EcoCash portal using the CSV, then record each reference here.'}
        </Typography>
        <Button label="Export CSV for bulk payment" variant="outline" size="sm" icon={<Download size={14} color={t.accent} />} onPress={exportCsv} disabled={!data.rows.length} />
      </Panel>

      <Tabs value={kind} onChange={setKind} options={[{ value: 'ALL', label: 'All' }, { value: 'SELLER', label: 'Stores' }, { value: 'DRIVER', label: 'Drivers' }, { value: 'BUYER', label: 'Buyers' }]} />
      {rows.length === 0
        ? <Typography variant="bodySm" color={t.textSecondary}>Nothing waiting to be paid.</Typography>
        : rows.map((r) => <PayoutCard key={`${r.kind}:${r.id}`} r={r} providerConnected={data.provider.connected} />)}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  scroll: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  inline: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, flexWrap: 'wrap' },
});
