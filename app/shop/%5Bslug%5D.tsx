import React from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, FlatList } from 'react-native';
import { useLocalSearchParams, Stack } from 'expo-router';
import { Image } from 'expo-image';
import { MapPin, Clock, Star, Phone, Share2 } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useSellerPublicProfile, useCatalogSearch } from '@/src/hooks/useCatalog';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

export default function PublicStorePage() {
  const t = useMarketTheme();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: seller, isLoading: sellerLoading, error: sellerError } = useSellerPublicProfile(slug);
  const { data: products, isLoading: productsLoading } = useCatalogSearch(slug ? { seller: slug } : undefined);

  if (sellerLoading) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  if (sellerError || !seller) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <Typography color={t.error} align="center">
          Store not found
        </Typography>
      </View>
    );
  }

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: seller.businessName }} />

      {/* Store Header */}
      <View style={[styles.header, { backgroundColor: t.surfaceVariant }]}>
        <View style={styles.flex}>
          <Typography variant="h1" weight="bold">{seller.businessName}</Typography>
          {seller.description && (
            <Typography variant="bodySm" color={t.textSecondary} style={{ marginTop: spacing.xs }}>
              {seller.description}
            </Typography>
          )}
        </View>
      </View>

      {/* Rating & Stats */}
      <Panel>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <View style={styles.inline}>
              <Star size={16} color={t.accent} fill={t.accent} />
              <Typography variant="h3" weight="bold">{seller.ratingAvg.toFixed(1)}</Typography>
            </View>
            <Typography variant="caption" color={t.textSecondary}>{seller.ratingCount} reviews</Typography>
          </View>
          <View style={styles.stat}>
            <Typography variant="h3" weight="bold" color={t.success}>{seller.slaScore.toFixed(0)}%</Typography>
            <Typography variant="caption" color={t.textSecondary}>On-time delivery</Typography>
          </View>
          <View style={styles.stat}>
            <Typography variant="h3" weight="bold">{seller.branchCount}</Typography>
            <Typography variant="caption" color={t.textSecondary}>Branches</Typography>
          </View>
        </View>
      </Panel>

      {/* Branches */}
      {seller.branches && seller.branches.length > 0 && (
        <Panel title="Locations">
          {seller.branches.map((branch) => (
            <View key={branch.id} style={[styles.branchItem, { borderBottomColor: t.border }]}>
              <View style={styles.inline}>
                <MapPin size={14} color={t.textSecondary} />
                <View style={styles.flex}>
                  <Typography variant="bodySm" weight="bold">{branch.name}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>{branch.address}</Typography>
                </View>
              </View>
              <View style={styles.branchStatus}>
                {branch.isOpenNow ? (
                  <Typography variant="caption" weight="bold" color={t.success}>Open</Typography>
                ) : branch.opensAt ? (
                  <Typography variant="caption" color={t.textSecondary}>
                    Opens {new Date(branch.opensAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
                  </Typography>
                ) : (
                  <Typography variant="caption" color={t.textSecondary}>Closed</Typography>
                )}
              </View>
              {branch.phone && (
                <Typography variant="caption" color={t.accent}>{branch.phone}</Typography>
              )}
            </View>
          ))}
        </Panel>
      )}

      {/* Top Products */}
      {products && products.length > 0 && (
        <Panel title={`Popular products (${products.length})`}>
          <FlatList
            data={products.slice(0, 6)}
            keyExtractor={(p) => p.id}
            scrollEnabled={false}
            renderItem={({ item: product }) => (
              <View key={product.id} style={[styles.productCard, { backgroundColor: t.surfaceVariant }]}>
                {product.image && (
                  <Image source={product.image} style={styles.productImage} />
                )}
                <View style={styles.flex}>
                  <Typography variant="bodySm" weight="bold" numberOfLines={2}>
                    {product.title}
                  </Typography>
                  {product.rating && (
                    <View style={styles.inline}>
                      <Star size={12} color={t.accent} fill={t.accent} />
                      <Typography variant="caption" color={t.textSecondary}>
                        {product.rating.average.toFixed(1)} ({product.rating.count})
                      </Typography>
                    </View>
                  )}
                </View>
                <Typography variant="bodySm" weight="bold">
                  ${product.price.usd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </Typography>
              </View>
            )}
            ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
          />
        </Panel>
      )}

      {/* Reviews Section */}
      {seller.recentReviews && seller.recentReviews.length > 0 && (
        <Panel title="Recent reviews">
          {seller.recentReviews.map((review) => (
            <View key={review.id} style={[styles.reviewCard, { borderBottomColor: t.border }]}>
              <View style={styles.reviewHeader}>
                <View style={styles.flex}>
                  <Typography variant="bodySm" weight="bold">{review.buyerName}</Typography>
                  <View style={styles.inline}>
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={12}
                        color={i < (review.rating ?? 0) ? t.accent : t.border}
                        fill={i < (review.rating ?? 0) ? t.accent : 'transparent'}
                      />
                    ))}
                  </View>
                </View>
                <Typography variant="caption" color={t.textSecondary}>
                  {new Date(review.createdAt).toLocaleDateString()}
                </Typography>
              </View>
              <Typography variant="bodySm" color={t.textSecondary} style={{ marginTop: spacing.xs }}>
                {review.comment}
              </Typography>
            </View>
          ))}
        </Panel>
      )}

      {/* Call to Action */}
      <Panel>
        <Typography variant="bodySm" color={t.textSecondary} align="center" style={{ marginBottom: spacing.md }}>
          Find more items from this seller in the Kuwana catalog.
        </Typography>
        <Button label="Browse all products" />
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  scroll: { paddingBottom: spacing.xxl },
  header: { padding: spacing.lg, gap: spacing.sm },
  flex: { flex: 1 },
  statsRow: { flexDirection: 'row', justifyContent: 'space-around', gap: spacing.md },
  stat: { alignItems: 'center', gap: spacing.xs },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  branchItem: { paddingVertical: spacing.md, borderBottomWidth: 1, gap: spacing.sm },
  branchStatus: { marginLeft: spacing.sm },
  productCard: { flexDirection: 'row', borderRadius: radius.md, padding: spacing.md, gap: spacing.md, alignItems: 'center' },
  productImage: { width: 60, height: 60, borderRadius: radius.md },
  reviewCard: { paddingVertical: spacing.md, borderBottomWidth: 1 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
