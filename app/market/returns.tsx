import React from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { Undo2 } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Pill, usd } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useMyReturns } from '@/src/hooks/useBuyer';
import { RETURN_REASON_LABEL, ReturnRequest } from '@/src/hooks/useOps';
import { formatDateTime } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

const STATUS: Record<ReturnRequest['status'], { label: string; tone: 'good' | 'warn' | 'bad' | 'info'; next?: string }> = {
  APPROVED: { label: 'Approved', tone: 'info', next: 'Hand the item in, or wait for collection' },
  DROPPED_OFF: { label: 'Handed in', tone: 'info', next: 'On its way to be checked' },
  RECEIVED: { label: 'Being checked', tone: 'warn', next: 'We’re inspecting the item' },
  REFUNDED: { label: 'Refunded', tone: 'good' },
  REJECTED: { label: 'Declined', tone: 'bad' },
  CANCELLED: { label: 'Cancelled', tone: 'bad' },
};

/** The buyer's returns, newest first */
export default function MyReturnsScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data, isLoading, refetch, isRefetching } = useMyReturns();

  return (
    <View style={[styles.flex, { backgroundColor: t.background }]}>
      <Stack.Screen options={{ title: 'My returns' }} />
      <FlatList
        data={data ?? []}
        keyExtractor={(r) => r.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
        renderItem={({ item: r }) => {
          const s = STATUS[r.status];
          return (
            <TouchableOpacity
              onPress={() => router.push({ pathname: '/market/orders/[id]', params: { id: r.order.id } })}
              style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}
              accessibilityRole="button"
            >
              <View style={styles.rowBetween}>
                <Typography variant="bodySm" weight="bold">{r.reference} · order {r.order.reference}</Typography>
                <Pill label={s.label} tone={s.tone} />
              </View>
              <Typography variant="bodySm">{r.items.map((i) => `${i.quantity} × ${i.title}`).join(', ')}</Typography>
              <Typography variant="caption" color={t.textSecondary}>
                {RETURN_REASON_LABEL[r.reason]} · {formatDateTime(r.createdAt)}
              </Typography>
              {s.next && <Typography variant="caption" color={t.textSecondary}>{s.next}{r.pickupPoint && r.status === 'APPROVED' ? ` at ${r.pickupPoint.name}` : ''}</Typography>}
              {r.status === 'REFUNDED' && r.refundUsd != null && (
                <Typography variant="caption" color={t.success}>
                  {usd(r.refundUsd)} refunded {r.refundDestination === 'WALLET' ? 'to your Kuwana wallet' : r.refundManual ? 'to your payment method (sent by our finance team)' : 'to your payment method'}
                </Typography>
              )}
              {!!r.inspectionNote && r.status === 'REJECTED' && <Typography variant="caption" color={t.textSecondary}>“{r.inspectionNote}”</Typography>}
            </TouchableOpacity>
          );
        }}
        ListEmptyComponent={
          isLoading ? <ActivityIndicator color={t.accent} style={styles.empty} /> : (
            <View style={styles.empty}>
              <Undo2 size={36} color={t.textSecondary} />
              <Typography variant="body" weight="semibold">No returns</Typography>
              <Typography variant="bodySm" color={t.textSecondary} align="center">To return something, open the order it came in.</Typography>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, gap: 4 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  empty: { alignItems: 'center', gap: spacing.sm, marginTop: 80 },
});
