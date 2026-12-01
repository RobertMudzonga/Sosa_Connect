import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Field, Panel, Pill, Tabs, parseAmount, usd } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useWallet } from '@/src/hooks/useMarket';
import { useRequestWithdrawal, useWalletWithdrawals } from '@/src/hooks/useBuyer';
import { useAuthStore } from '@/src/store/auth-store';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { normalizeZwPhone } from '@/src/utils/phone';
import { spacing } from '@/src/theme/spacing';

const METHODS = [
  { value: 'ECOCASH', label: 'EcoCash' },
  { value: 'ONEMONEY', label: 'OneMoney' },
  { value: 'INNBUCKS', label: 'InnBucks' },
];
const STATUS: Record<string, { label: string; tone: 'good' | 'warn' | 'bad' }> = {
  REQUESTED: { label: 'Being paid', tone: 'warn' },
  PAID: { label: 'Paid', tone: 'good' },
  REJECTED: { label: 'Returned to wallet', tone: 'bad' },
};

/** Store credit: balance, cash out to mobile money, history */
export default function WalletScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const { data: wallet, isLoading, refetch, isRefetching } = useWallet();
  const { data: withdrawals } = useWalletWithdrawals();
  const request = useRequestWithdrawal();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState('ECOCASH');
  const [phone, setPhone] = useState(user?.phone ?? '');

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  const balance = wallet?.balance.usd ?? 0;
  const pending = withdrawals?.some((w) => w.status === 'REQUESTED');
  const value = parseAmount(amount);
  const amountError = amount && (!value || value < 1) ? 'At least $1' : value && value > balance ? `At most ${usd(balance)}` : null;

  const submit = () => {
    const normalized = normalizeZwPhone(phone);
    if (!normalized) { notify('Check the number', 'Enter a Zimbabwean mobile number, e.g. 0771 234 567.'); return; }
    request.mutateAsync({ amountUsd: value!, method, phone: normalized })
      .then((w) => { setAmount(''); notify('Withdrawal requested', `We’ll send ${usd(w.amountUsd)} to ${w.phone}, usually within 2 working days.`); })
      .catch((e) => notify('Not requested', getErrorMessage(e)));
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
    >
      <Panel>
        <Typography variant="caption" color={t.textSecondary}>Kuwana wallet</Typography>
        <Typography variant="h1" weight="bold">{usd(balance)}</Typography>
        <Typography variant="caption" color={t.textSecondary}>Refunds land here. Spend it at checkout, or cash it out.</Typography>
      </Panel>

      {balance >= 1 && (
        <Panel title="Withdraw to mobile money">
          {!user?.phoneVerified ? (
            <>
              <Typography variant="bodySm" color={t.textSecondary}>Verify your phone number first, so we know the money goes to you.</Typography>
              <Button label="Verify phone" variant="outline" onPress={() => router.push('/verify-phone')} />
            </>
          ) : pending ? (
            <Typography variant="bodySm" color={t.textSecondary}>You have a withdrawal being paid. You can request another once it’s done.</Typography>
          ) : (
            <>
              <Tabs value={method} onChange={setMethod} options={METHODS} />
              <Field label="Amount (USD)" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder={`Up to ${usd(balance)}`} hint={amountError ?? undefined} />
              <Field label="Mobile number" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="0771 234 567" />
              <Button label="Request withdrawal" disabled={!value || !!amountError} loading={request.isPending} onPress={submit} />
              <Typography variant="caption" color={t.textSecondary}>Paid by Kuwana finance, usually within 2 working days. You’ll get an SMS with the reference.</Typography>
            </>
          )}
        </Panel>
      )}

      {!!withdrawals?.length && (
        <Panel title="Withdrawals">
          {withdrawals.map((w) => (
            <View key={w.id} style={[styles.row, { borderTopColor: t.border }]}>
              <View style={styles.flex}>
                <Typography variant="bodySm" weight="semibold">{usd(w.amountUsd)} to {w.method} {w.phone}</Typography>
                <Typography variant="caption" color={t.textSecondary}>
                  {w.reference} · {formatDateTime(w.createdAt)}{w.externalRef ? ` · ref ${w.externalRef}` : ''}{w.note ? ` · ${w.note}` : ''}
                </Typography>
              </View>
              <Pill label={STATUS[w.status].label} tone={STATUS[w.status].tone} />
            </View>
          ))}
        </Panel>
      )}

      <Panel title="History">
        {!wallet?.history.length ? (
          <Typography variant="bodySm" color={t.textSecondary}>No wallet activity yet.</Typography>
        ) : wallet.history.map((h) => (
          <View key={h.id} style={[styles.row, { borderTopColor: t.border }]}>
            <View style={styles.flex}>
              <Typography variant="bodySm">{h.memo ?? (h.type === 'WALLET_CREDIT' ? 'Credit' : 'Spent')}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{formatDateTime(h.createdAt)}</Typography>
            </View>
            <Typography variant="bodySm" weight="bold" color={h.amount.usd >= 0 ? t.success : t.text}>
              {h.amount.usd >= 0 ? '+' : '−'}{usd(Math.abs(h.amount.usd))}
            </Typography>
          </View>
        ))}
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
});
