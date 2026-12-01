import React, { useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { BadgeCheck } from 'lucide-react-native';
import { Typography } from '../common/Typography';
import { useMarketTheme } from './useMarketTheme';
import { Stars } from './Stars';
import { useProductReviews } from '../../hooks/useReviews';
import { radius, spacing } from '../../theme/spacing';

/** Reviews on the product page: average, star breakdown and the latest reviews from verified buyers */
export function ProductReviewsSection({ productId }: { productId: string }) {
  const t = useMarketTheme();
  const { data } = useProductReviews(productId);
  const [showAll, setShowAll] = useState(false);
  if (!data) return null;
  const withText = data.reviews.filter((r) => r.comment);
  const shown = showAll ? withText : withText.slice(0, 3);
  const max = Math.max(1, ...data.breakdown.map((b) => b.count));

  return (
    <View style={styles.section}>
      <Typography variant="body" weight="bold">Reviews</Typography>
      {data.ratingCount === 0 ? (
        <Typography variant="bodySm" color={t.textSecondary}>No reviews yet. Buyers can rate this product after it’s delivered.</Typography>
      ) : (
        <>
          <View style={styles.summary}>
            <View style={styles.score}>
              <Typography variant="h2" weight="bold">{data.ratingAvg.toFixed(1)}</Typography>
              <Stars value={data.ratingAvg} />
              <Typography variant="caption" color={t.textSecondary}>{data.ratingCount} rating{data.ratingCount === 1 ? '' : 's'}</Typography>
            </View>
            <View style={styles.bars}>
              {data.breakdown.map((b) => (
                <View key={b.stars} style={styles.barRow}>
                  <Typography variant="caption" color={t.textSecondary} style={styles.barLabel}>{b.stars}</Typography>
                  <View style={[styles.track, { backgroundColor: t.surfaceVariant }]}>
                    <View style={[styles.fill, { width: `${(b.count / max) * 100}%`, backgroundColor: t.star }]} />
                  </View>
                  <Typography variant="caption" color={t.textSecondary} style={styles.barCount}>{b.count}</Typography>
                </View>
              ))}
            </View>
          </View>
          {shown.map((r) => (
            <View key={r.id} style={[styles.review, { borderColor: t.border }]}>
              <View style={styles.inline}>
                <Stars value={r.rating} size={12} />
                <Typography variant="caption" weight="semibold">{r.author}</Typography>
                {r.verifiedPurchase && (
                  <View style={styles.inline}>
                    <BadgeCheck size={12} color={t.success} />
                    <Typography variant="caption" color={t.success}>Verified purchase</Typography>
                  </View>
                )}
              </View>
              <Typography variant="bodySm">{r.comment}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{new Date(r.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })}</Typography>
            </View>
          ))}
          {withText.length > 3 && (
            <TouchableOpacity onPress={() => setShowAll((s) => !s)}>
              <Typography variant="bodySm" weight="semibold" color={t.accent}>{showAll ? 'Show fewer' : `Show all ${withText.length} reviews`}</Typography>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.sm, paddingHorizontal: spacing.lg, marginTop: spacing.lg },
  summary: { flexDirection: 'row', gap: spacing.lg, alignItems: 'center' },
  score: { alignItems: 'center', gap: 2 },
  bars: { flex: 1, gap: 3 },
  barRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  barLabel: { width: 10, textAlign: 'right' },
  barCount: { width: 28 },
  track: { flex: 1, height: 6, borderRadius: radius.full, overflow: 'hidden' },
  fill: { height: 6, borderRadius: radius.full },
  review: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, gap: 2 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
});
