import React, { useState } from 'react';
import { View, StyleSheet, ActivityIndicator, RefreshControl, ScrollView, TouchableOpacity } from 'react-native';
import { Star, ChevronLeft, ChevronRight } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, StatTile } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useSellerSummary } from '@/src/hooks/useWorkspace';
import { useSellerReviews } from '@/src/hooks/workspace/account';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

function Stars({ value, size = 14 }: { value: number; size?: number }) {
  const t = useMarketTheme();
  return (
    <View style={styles.stars} accessibilityLabel={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} size={size} color={t.star} fill={n <= value ? t.star : 'transparent'} />)}
    </View>
  );
}

/** What buyers say about the store, next to the numbers that drive it */
export default function SellerReviewsScreen() {
  const t = useMarketTheme();
  const [page, setPage] = useState(1);
  const { data, isLoading, error, refetch, isRefetching } = useSellerReviews(page);
  const health = useSellerSummary().data?.health;
  const max = Math.max(1, ...(data?.distribution.map((d) => d.count) ?? [1]));
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  const d30 = health?.last30Days;
  const offered = d30 ? d30.accepted + d30.timedOut : 0;

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.page} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      <View style={styles.inner}>
        {health && (
          <>
            <View style={styles.tiles}>
              <StatTile label="Rating" value={health.ratingCount ? `${health.rating.toFixed(1)} ★` : '—'} hint={health.ratingCount ? `${health.ratingCount} reviews in total` : 'no reviews yet'} />
              <StatTile label="Last 30 days" value={health.rating30d !== null ? `${health.rating30d.toFixed(1)} ★` : '—'} hint={`${health.reviews30d} review${health.reviews30d === 1 ? '' : 's'}`} />
            </View>
            <View style={styles.tiles}>
              <StatTile label="On-time score" value={`${Math.round(health.slaScore)}%`} tone={health.slaScore >= 90 ? 'good' : health.slaScore >= 75 ? 'warn' : 'bad'} />
              <StatTile label="Accepted in time" value={offered ? `${Math.round((d30!.accepted / offered) * 100)}%` : '—'} hint={d30 ? `${d30.timedOut} missed · ${d30.outOfStock} out of stock (30 days)` : undefined} tone={d30?.timedOut ? 'warn' : undefined} />
            </View>
            <Typography variant="caption" color={t.textSecondary}>
              Accepting and packing on time and keeping stock counts right help keep ratings up. Switch your branch off when you can’t take orders.
            </Typography>
          </>
        )}

        {isLoading ? <ActivityIndicator color={t.accent} /> : !data ? (
          <Panel>
            <Typography variant="bodySm" color={t.error}>{getErrorMessage(error, 'Couldn’t load reviews.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
          </Panel>
        ) : (
          <>
            <Panel title="How buyers rate you">
              {data.distribution.map((d) => (
                <View key={d.stars} style={styles.bar}>
                  <Typography variant="caption" style={styles.barLabel}>{d.stars} ★</Typography>
                  <View style={[styles.track, { backgroundColor: t.surfaceVariant }]}>
                    <View style={[styles.fillBar, { width: `${(d.count / max) * 100}%`, backgroundColor: d.stars >= 4 ? t.success : d.stars === 3 ? t.warning : t.error }]} />
                  </View>
                  <Typography variant="caption" color={t.textSecondary} style={styles.barCount}>{d.count}</Typography>
                </View>
              ))}
            </Panel>

            <Panel title={`Reviews (${data.total})`}>
              {data.items.length === 0 ? (
                <Typography variant="bodySm" color={t.textSecondary}>No reviews yet. Buyers are asked to rate you after each delivery.</Typography>
              ) : data.items.map((r) => (
                <View key={r.id} style={[styles.review, { borderColor: t.border }]}>
                  <View style={styles.reviewHead}>
                    <Stars value={r.rating} />
                    <Typography variant="caption" color={t.textSecondary}>{formatDateTime(r.at)}</Typography>
                  </View>
                  {r.comment ? <Typography variant="bodySm">“{r.comment}”</Typography> : <Typography variant="caption" color={t.textSecondary}>No comment</Typography>}
                  <Typography variant="caption" color={t.textSecondary}>{[r.branch, r.parcel ? `parcel ${r.parcel}` : null].filter(Boolean).join(' · ')}</Typography>
                </View>
              ))}
              {pages > 1 && (
                <View style={styles.pager}>
                  <TouchableOpacity disabled={page <= 1} onPress={() => setPage(page - 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page <= 1 ? 0.4 : 1 }]} accessibilityLabel="Newer reviews"><ChevronLeft size={18} color={t.text} /></TouchableOpacity>
                  <Typography variant="caption" color={t.textSecondary}>Page {page} of {pages}</Typography>
                  <TouchableOpacity disabled={page >= pages} onPress={() => setPage(page + 1)} style={[styles.pageBtn, { borderColor: t.border, opacity: page >= pages ? 0.4 : 1 }]} accessibilityLabel="Older reviews"><ChevronRight size={18} color={t.text} /></TouchableOpacity>
                </View>
              )}
            </Panel>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.md, paddingBottom: spacing.xxl },
  inner: { gap: spacing.md, width: '100%', maxWidth: 760, alignSelf: 'center' },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  stars: { flexDirection: 'row', gap: 2 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  barLabel: { width: 28 },
  barCount: { width: 28, textAlign: 'right' },
  track: { flex: 1, height: 10, borderRadius: 5, overflow: 'hidden' },
  fillBar: { height: 10, borderRadius: 5 },
  review: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, gap: 4 },
  reviewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.md, paddingTop: spacing.sm },
  pageBtn: { borderWidth: 1, borderRadius: radius.md, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
