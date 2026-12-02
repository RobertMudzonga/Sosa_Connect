import React, { useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { CheckCircle2, XCircle, ChevronDown, ChevronUp, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useDriverTrips, driverMoney, TripRow } from '@/src/hooks/useDriverWorkspace';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

type Filter = 'all' | 'delivered' | 'returned';
const FILTERS: { value: Filter; label: string }[] = [{ value: 'all', label: 'All' }, { value: 'delivered', label: 'Delivered' }, { value: 'returned', label: 'Returned' }];
const FAIL: Record<string, string> = { NOT_HOME: 'nobody home', REFUSED: 'refused by the buyer', WRONG_ADDRESS: 'address couldn’t be found', OTHER: 'couldn’t deliver' };
const VEHICLE: Record<string, string> = { BIKE: 'bike', CAR: 'car', BAKKIE: 'bakkie' };

function Tick({ ok, label }: { ok: boolean | null; label: string }) {
  const t = useMarketTheme();
  if (ok === null) return null;
  const Icon = ok ? CheckCircle2 : XCircle;
  return (
    <View style={styles.inline}>
      <Icon size={14} color={ok ? t.success : t.error} />
      <Typography variant="caption" color={ok ? t.success : t.error}>{label} {ok ? 'on time' : 'late'}</Typography>
    </View>
  );
}

function Line({ label, value, bold, color }: { label: string; value: string; bold?: boolean; color?: string }) {
  const t = useMarketTheme();
  return (
    <View style={styles.bline}>
      <Typography variant="bodySm" color={bold ? t.text : t.textSecondary} weight={bold ? 'bold' : 'regular'} style={styles.flex}>{label}</Typography>
      <Typography variant="bodySm" weight={bold ? 'bold' : 'semibold'} color={color}>{value}</Typography>
    </View>
  );
}

function TripCard({ trip, zwg }: { trip: TripRow; zwg: number | null }) {
  const t = useMarketTheme();
  const [open, setOpen] = useState(false);
  const b = trip.breakdown;
  const when = trip.deliveredAt ?? trip.returnedAt ?? trip.failedAt ?? trip.claimedAt;
  const returned = trip.outcome === 'RETURNED';
  const signed = (n: number) => `${n > 0 ? '+' : n < 0 ? '−' : ''}${driverMoney(Math.abs(n))}`;
  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
      <TouchableOpacity onPress={() => setOpen(!open)} style={styles.cardHead} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Trip ${trip.reference}, earned ${driverMoney(b.earnedUsd)}. ${open ? 'Hide' : 'Show'} breakdown`}>
        <View style={styles.flex}>
          <View style={styles.inline}>
            <Pill label={returned ? (trip.status === 'RETURNING' ? 'Returning' : 'Returned') : 'Delivered'} tone={returned ? 'warn' : 'good'} />
            {trip.cash && <Pill label="Cash" tone="info" />}
            <Typography variant="caption" color={t.textSecondary}>{when ? formatDateTime(when) : ''}</Typography>
          </View>
          <Typography variant="body" weight="bold" numberOfLines={1}>{trip.store}</Typography>
          <Typography variant="bodySm" color={t.textSecondary} numberOfLines={1}>→ {trip.area || 'customer'} · {trip.km.toFixed(1)} km{trip.minutes != null ? ` · ${trip.minutes} min` : ''}</Typography>
          {returned && trip.failReason && <Typography variant="caption" color={t.warning}>Not delivered: {FAIL[trip.failReason] ?? trip.failReason.toLowerCase()}</Typography>}
          <View style={styles.ticks}>
            <Tick ok={trip.onTime.pickup} label="Pickup" />
            <Tick ok={trip.onTime.delivery} label="Delivery" />
          </View>
        </View>
        <View style={styles.earned}>
          <Typography variant="h3" weight="bold" color={b.earnedUsd > 0 ? t.success : t.text}>{driverMoney(b.earnedUsd)}</Typography>
          <Typography variant="caption" color={t.textSecondary}>earned</Typography>
          {open ? <ChevronUp size={18} color={t.textSecondary} /> : <ChevronDown size={18} color={t.textSecondary} />}
        </View>
      </TouchableOpacity>

      {open && (
        <View style={[styles.breakdown, { borderColor: t.border, backgroundColor: t.surfaceVariant }]}>
          <Line label={`Trip fee (${trip.km.toFixed(1)} km by ${VEHICLE[trip.vehicle] ?? trip.vehicle.toLowerCase()})`} value={driverMoney(b.tripFeeUsd)} />
          <Line label={returned ? 'Collateral locked → released when the store confirmed the return' : 'Collateral locked → released on delivery'} value={driverMoney(b.collateralUsd)} />
          {b.cashCollectedUsd > 0 && <Line label="Cash collected from the buyer (you kept it; the same amount came off your float)" value={driverMoney(b.cashCollectedUsd)} />}
          <Line label="Change to your free float" value={signed(b.floatChangeUsd)} color={b.floatChangeUsd < 0 ? t.text : t.success} />
          <Line label="Net earned (credited to your earnings)" value={driverMoney(b.earnedUsd)} bold color={t.success} />
          {zwg ? <Typography variant="caption" color={t.textSecondary} align="right">≈ ZiG {(b.earnedUsd * zwg).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</Typography> : null}
          <Typography variant="caption" weight="bold" color={t.textSecondary} style={styles.movesTitle}>WALLET MOVEMENTS</Typography>
          {b.entries.length === 0 && <Typography variant="caption" color={t.textSecondary}>No money moved for this trip yet.</Typography>}
          {b.entries.map((e, i) => {
            const moves = [
              e.earningsUsd ? `${signed(e.earningsUsd)} earnings` : null,
              e.floatUsd ? `${signed(e.floatUsd)} free float` : null,
              e.collateralUsd ? `${signed(e.collateralUsd)} locked` : null,
            ].filter(Boolean).join(' · ');
            return (
              <View key={`${e.at}-${i}`} style={[styles.move, { borderColor: t.border }]}>
                <View style={styles.flex}>
                  <Typography variant="caption" weight="semibold">{e.label}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>{formatDateTime(e.at)}</Typography>
                </View>
                <Typography variant="caption" weight="bold">{moves || '—'}</Typography>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

/** Completed deliveries and returns, with what each one paid */
export default function DriverHistoryScreen() {
  const t = useMarketTheme();
  const [filter, setFilter] = useState<Filter>('all');
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch, isRefetching } = useDriverTrips(filter, page);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const header = (
    <View style={styles.header}>
      <View style={styles.chips} accessibilityRole="tablist">
        {FILTERS.map((f) => {
          const on = filter === f.value;
          return (
            <TouchableOpacity key={f.value} onPress={() => { setFilter(f.value); setPage(1); }} style={[styles.chip, { backgroundColor: on ? t.primary : t.surface, borderColor: on ? t.primary : t.border }]} accessibilityRole="tab" accessibilityState={{ selected: on }}>
              <Typography variant="bodySm" weight="bold" color={on ? '#fff' : t.text}>{f.label}</Typography>
            </TouchableOpacity>
          );
        })}
      </View>
      {data && data.total > 0 && <Typography variant="caption" color={t.textSecondary}>{data.total} trip{data.total === 1 ? '' : 's'}. Tap a trip for its money breakdown.</Typography>}
    </View>
  );

  return (
    <FlatList
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.list}
      data={data?.items ?? []}
      keyExtractor={(trip) => trip.id}
      ListHeaderComponent={header}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
      renderItem={({ item }) => <TripCard trip={item} zwg={data?.zwgPerUsd ?? null} />}
      ListEmptyComponent={
        isLoading ? <ActivityIndicator color={t.accent} /> : error && !data ? (
          <View style={styles.empty}>
            <Typography color={t.textSecondary} align="center">{getErrorMessage(error, 'Couldn’t load your trips. Check your connection.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
          </View>
        ) : (
          <View style={styles.empty}>
            <Typography variant="body" weight="bold" align="center">No trips yet</Typography>
            <Typography color={t.textSecondary} align="center">{filter === 'returned' ? 'Parcels you couldn’t deliver and took back to the store show here.' : 'Go online and claim a job. Finished deliveries show here with what you earned.'}</Typography>
          </View>
        )
      }
      ListFooterComponent={pages > 1 ? (
        <View style={styles.pager}>
          <TouchableOpacity disabled={page <= 1} onPress={() => setPage(page - 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page <= 1 ? 0.4 : 1 }]} accessibilityLabel="Previous page"><ChevronLeft size={20} color={t.text} /></TouchableOpacity>
          <Typography variant="bodySm" color={t.textSecondary}>Page {page} of {pages}</Typography>
          <TouchableOpacity disabled={page >= pages} onPress={() => setPage(page + 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page >= pages ? 0.4 : 1 }]} accessibilityLabel="Next page"><ChevronRight size={20} color={t.text} /></TouchableOpacity>
        </View>
      ) : null}
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  list: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  chips: { flexDirection: 'row', gap: spacing.sm },
  chip: { borderWidth: 1, borderRadius: 999, paddingHorizontal: spacing.md, minHeight: 44, justifyContent: 'center' },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, overflow: 'hidden' },
  cardHead: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, minHeight: 48 },
  ticks: { flexDirection: 'row', gap: spacing.md, marginTop: 2 },
  earned: { alignItems: 'flex-end', gap: 2 },
  breakdown: { borderTopWidth: StyleSheet.hairlineWidth, padding: spacing.md, gap: 6 },
  bline: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  movesTitle: { marginTop: spacing.sm },
  move: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  empty: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.xl, paddingHorizontal: spacing.lg },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingVertical: spacing.md },
  pageBtn: { borderWidth: 1, borderRadius: radius.md, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
