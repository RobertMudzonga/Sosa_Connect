import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { Banknote, Lock, Wallet as WalletIcon } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Field, Panel, Pill, Tabs, parseAmount } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useDriverWallet, useDriverWithdraw, useFloatDeposit } from '@/src/hooks/useDriver';
import { useDriverSummary, driverMoney } from '@/src/hooks/useDriverWorkspace';
import { useAuthStore } from '@/src/store/auth-store';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const ENTRY_LABEL: Record<string, string> = {
  FLOAT_DEPOSIT: 'Float top-up',
  FLOAT_WITHDRAWAL: 'Float withdrawn',
  COLLATERAL_LOCK: 'Locked for a parcel',
  COLLATERAL_RELEASE: 'Unlocked after the parcel',
  COD_OFFSET: 'Cash you kept (taken from float)',
  DELIVERY_EARNING: 'Delivery fee earned',
  EARNINGS_WITHDRAWAL: 'Earnings withdrawn',
  PENALTY: 'Penalty',
  ADJUSTMENT: 'Adjustment by Kuwana',
};
const ZW = /^\+2637\d{8}$/;
const MIN_WITHDRAW = 1;

function Bucket({ icon: Icon, label, usd, zwg, color, explain, use }: { icon: typeof Lock; label: string; usd: number; zwg: number | null; color: string; explain: string; use: string }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.bucket, { borderColor: color, backgroundColor: t.surface }]}>
      <View style={styles.row}>
        <Icon size={20} color={color} />
        <Typography variant="body" weight="bold" style={styles.flex}>{label}</Typography>
        <Typography variant="h2" weight="bold" color={color}>{driverMoney(usd)}</Typography>
      </View>
      {zwg ? <Typography variant="caption" color={t.textSecondary} align="right">≈ ZiG {(usd * zwg).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography> : null}
      <Typography variant="bodySm">{explain}</Typography>
      <Typography variant="caption" color={t.textSecondary}>{use}</Typography>
    </View>
  );
}

/** Driver wallet: earnings, free float and locked collateral kept clearly apart; top up, withdraw, history */
export default function DriverWalletScreen() {
  const t = useMarketTheme();
  const user = useAuthStore((s) => s.user);
  const { data: w, isLoading, error, refetch, isRefetching } = useDriverWallet();
  const { data: summary } = useDriverSummary();
  const deposit = useFloatDeposit();
  const withdraw = useDriverWithdraw();
  const [mode, setMode] = useState<'TOPUP' | 'WITHDRAW'>('TOPUP');
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<'ECOCASH' | 'INNBUCKS'>('ECOCASH');
  const [bucket, setBucket] = useState<'EARNINGS' | 'FLOAT'>('EARNINGS');
  const [phone, setPhone] = useState(user?.phone ?? '+263');
  const zwg = summary?.wallet.zwgPerUsd ?? null;

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!w) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <Typography color={t.textSecondary} align="center">{getErrorMessage(error, 'Couldn’t load your wallet. Check your connection.')}</Typography>
        <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
      </View>
    );
  }

  const value = parseAmount(amount);
  const max = mode === 'WITHDRAW' ? (bucket === 'EARNINGS' ? w.withdrawableEarningsUsd : w.availableFloatUsd) : 10_000;
  const missing = !value ? 'Enter an amount'
    : mode === 'WITHDRAW' && value < MIN_WITHDRAW ? `The smallest withdrawal is ${driverMoney(MIN_WITHDRAW)}`
    : value > max ? (mode === 'WITHDRAW' ? `You can withdraw up to ${driverMoney(max)}` : 'That’s more than one top-up allows')
    : !ZW.test(phone) ? 'Enter the mobile number (+2637…)' : null;

  const submit = async () => {
    try {
      if (mode === 'TOPUP') {
        const res = await deposit.mutateAsync({ amountUsd: value!, method, phone });
        notify(res.status === 'PAID' ? 'Float topped up' : 'Approve on your phone', res.instructions ?? 'Your float goes up once the payment clears.');
      } else {
        await withdraw.mutateAsync({ bucket, amountUsd: value!, method, phone });
        notify('Withdrawal requested', 'Kuwana sends it to your mobile money, usually the same day. You’ll see the reference here once it’s paid.');
      }
      setAmount('');
    } catch (e) {
      notify('Not done', getErrorMessage(e, 'Check your connection and try again.'));
    }
  };

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      <View style={styles.inner}>
        <Bucket icon={Banknote} label="Withdrawable earnings" usd={w.withdrawableEarningsUsd} zwg={zwg} color={t.success}
          explain="Delivery fees you’ve earned. This money is yours."
          use="Withdraw it to EcoCash or InnBucks whenever you like." />
        <Bucket icon={WalletIcon} label="Free float" usd={w.availableFloatUsd} zwg={zwg} color={t.accent}
          explain="Your refundable deposit. It covers the parcels you claim."
          use="To claim a job you need free float worth the parcel. Cash jobs need float to cover the cash you’ll keep." />
        <Bucket icon={Lock} label="Locked collateral" usd={w.lockedFloatUsd} zwg={zwg} color={t.warning}
          explain="Held for parcels you’re carrying right now."
          use="Released back to your free float when you deliver, or when the store confirms a return." />

        <Panel>
          <Tabs value={mode} onChange={setMode} options={[{ value: 'TOPUP', label: 'Top up float' }, { value: 'WITHDRAW', label: 'Withdraw' }]} />
          {mode === 'TOPUP' && <Typography variant="caption" color={t.textSecondary}>More float lets you take bigger and cash jobs. You can also top up with cash at a Kuwana agent.</Typography>}
          {mode === 'WITHDRAW' && (
            <>
              <Tabs value={bucket} onChange={setBucket} options={[{ value: 'EARNINGS', label: `Earnings · ${driverMoney(w.withdrawableEarningsUsd)}` }, { value: 'FLOAT', label: `Free float · ${driverMoney(w.availableFloatUsd)}` }]} />
              <Typography variant="caption" color={t.textSecondary}>Locked collateral can’t be withdrawn until your parcels are delivered or returned.</Typography>
            </>
          )}
          <Field label="Amount (USD)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" />
          <Tabs value={method} onChange={setMethod} options={[{ value: 'ECOCASH', label: 'EcoCash' }, { value: 'INNBUCKS', label: 'InnBucks' }]} />
          <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
          {missing && <Typography variant="caption" color={t.textSecondary}>{missing}</Typography>}
          <Button label={mode === 'TOPUP' ? 'Top up' : 'Request withdrawal'} size="lg" onPress={submit} loading={deposit.isPending || withdraw.isPending} disabled={!!missing} />
        </Panel>

        <Panel title="Payouts">
          {w.withdrawals.length === 0 && <Typography variant="bodySm" color={t.textSecondary}>No withdrawals yet.</Typography>}
          {w.withdrawals.map((x) => (
            <View key={x.id} style={[styles.line, { borderColor: t.border }]}>
              <View style={styles.flex}>
                <Typography variant="bodySm" weight="semibold">{driverMoney(x.amountUsd)} {x.bucket === 'FLOAT' ? 'float' : 'earnings'} · {x.method === 'INNBUCKS' ? 'InnBucks' : 'EcoCash'}</Typography>
                <Typography variant="caption" color={t.textSecondary}>
                  {formatDateTime(x.createdAt)}
                  {x.status === 'PAID' && x.externalRef ? ` · reference ${x.externalRef}` : ''}
                  {x.status === 'REJECTED' ? ` · ${x.note ?? 'not paid'}; the money is back in your ${x.bucket === 'FLOAT' ? 'float' : 'earnings'}` : ''}
                  {x.status === 'REQUESTED' ? ' · waiting for Kuwana to send it' : ''}
                </Typography>
              </View>
              <Pill label={x.status === 'PAID' ? 'Paid' : x.status === 'REJECTED' ? 'Not paid' : 'Requested'} tone={x.status === 'PAID' ? 'good' : x.status === 'REJECTED' ? 'bad' : 'warn'} />
            </View>
          ))}
        </Panel>

        <Panel title="Transactions">
          {w.entries.length === 0 && <Typography variant="bodySm" color={t.textSecondary}>Nothing yet. Top up your float to start taking jobs.</Typography>}
          {w.entries.map((e) => {
            const parts = [
              { k: 'Earnings', v: e.earningsDeltaUsd },
              { k: 'Free float', v: e.availableDeltaUsd },
              { k: 'Locked', v: e.lockedDeltaUsd },
            ].filter((p) => p.v !== 0);
            return (
              <View key={e.id} style={[styles.line, { borderColor: t.border }]}>
                <View style={styles.flex}>
                  <Typography variant="bodySm" weight="semibold">{ENTRY_LABEL[e.type] ?? e.type}{e.jobReference ? ` · ${e.jobReference}` : ''}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>{formatDateTime(e.createdAt)}{e.memo && !e.jobReference ? ` · ${e.memo}` : ''}</Typography>
                </View>
                <View style={styles.amounts}>
                  {parts.map((p) => (
                    <Typography key={p.k} variant="caption" weight="bold" color={p.v > 0 ? (p.k === 'Locked' ? t.warning : t.success) : t.text}>
                      {p.v > 0 ? '+' : '−'}{driverMoney(Math.abs(p.v))} {p.k.toLowerCase()}
                    </Typography>
                  ))}
                </View>
              </View>
            );
          })}
        </Panel>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  scroll: { padding: spacing.md, paddingBottom: spacing.xxl },
  inner: { gap: spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bucket: { borderWidth: 2, borderRadius: radius.lg, padding: spacing.md, gap: 4 },
  line: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, minHeight: 48 },
  amounts: { alignItems: 'flex-end', gap: 2 },
});
