import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, RefreshControl } from 'react-native';
import { Star } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { Pager } from '@/src/components/console/kit';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useProviderReviews } from '@/src/hooks/workspace/provider';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

/** What buyers said: rating spread and every review */
export default function ProviderReviewsScreen() {
  const t = useMarketTheme();
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch, isRefetching } = useProviderReviews(page);

  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        {isLoading ? <ActivityIndicator color={t.accent} /> : (
          <>
            <Typography color={t.textSecondary} align="center">{getErrorMessage(error, 'Couldn’t load reviews. Check your connection.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
          </>
        )}
      </View>
    );
  }

  const max = Math.max(1, ...data.distribution.map((d) => d.count));
  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      <Panel>
        <View style={styles.summary}>
          <View style={styles.big}>
            <Typography variant="h1" weight="bold">{data.reviewCount ? data.rating.toFixed(1) : '—'}</Typography>
            <View style={styles.row}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} color={t.star} fill={n <= Math.round(data.rating) ? t.star : 'transparent'} />)}</View>
            <Typography variant="caption" color={t.textSecondary}>{data.reviewCount} rating{data.reviewCount === 1 ? '' : 's'}</Typography>
          </View>
          <View style={styles.flex}>
            {data.distribution.map((d) => (
              <View key={d.stars} style={styles.bar} accessibilityLabel={`${d.stars} stars: ${d.count}`}>
                <Typography variant="caption" style={styles.barLabel}>{d.stars}★</Typography>
                <View style={[styles.track, { backgroundColor: t.surfaceVariant }]}>
                  <View style={[styles.fill, { width: `${(d.count / max) * 100}%`, backgroundColor: d.stars >= 4 ? t.success : d.stars === 3 ? t.warning : t.error }]} />
                </View>
                <Typography variant="caption" color={t.textSecondary} style={styles.barCount}>{d.count}</Typography>
              </View>
            ))}
          </View>
        </View>
        {data.reviewCount > data.total && (
          <Typography variant="caption" color={t.textSecondary}>Your rating includes {data.reviewCount - data.total} older ratings from before written reviews were collected.</Typography>
        )}
      </Panel>

      {data.items.length === 0 ? (
        <Typography color={t.textSecondary} align="center">No written reviews yet. Buyers can review you after an order is delivered or collected.</Typography>
      ) : data.items.map((r) => (
        <Panel key={r.id}>
          <View style={styles.row}>
            {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={14} color={t.star} fill={n <= r.rating ? t.star : 'transparent'} />)}
            <Typography variant="caption" color={t.textSecondary} style={styles.flex}> {r.buyer} · #{r.orderRef}</Typography>
            <Typography variant="caption" color={t.textSecondary}>{formatDateTime(r.at)}</Typography>
          </View>
          {r.comment ? <Typography variant="bodySm">“{r.comment}”</Typography> : <Typography variant="caption" color={t.textSecondary}>No comment</Typography>}
        </Panel>
      ))}
      <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  scroll: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl, width: '100%', maxWidth: 760, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  summary: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  big: { alignItems: 'center', gap: 2 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginVertical: 2 },
  barLabel: { width: 24 },
  track: { flex: 1, height: 8, borderRadius: radius.sm, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: radius.sm },
  barCount: { width: 28, textAlign: 'right' },
});
