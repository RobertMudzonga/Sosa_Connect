import React from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Heart, Star } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { ProductCard } from '@/src/components/common/ProductCard';
import { Price } from '@/src/components/marketplace/Price';
import { SaveProductButton } from '@/src/components/marketplace/SaveProductButton';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useFavouritesStore } from '@/src/store/favourites-store';
import { useSavedProducts } from '@/src/hooks/useBuyer';
import { radius, spacing } from '@/src/theme/spacing';

/** Saved shop products first, then saved food & service listings */
export default function FavouritesScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const services = useFavouritesStore((s) => s.items);
  const { data: products, isLoading } = useSavedProducts();
  const empty = !isLoading && !products?.length && !services.length;

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.list}>
      {isLoading && <ActivityIndicator color={t.accent} />}

      {!!products?.length && (
        <>
          <Typography variant="body" weight="bold">Products</Typography>
          {products.map((p) => (
            <TouchableOpacity
              key={p.id}
              onPress={() => router.push({ pathname: '/catalog/[slug]', params: { slug: p.slug } })}
              style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}
              accessibilityRole="button"
              accessibilityLabel={p.title}
            >
              <View style={[styles.thumb, { backgroundColor: t.surfaceVariant }]}>
                {p.image ? <Image source={{ uri: p.image }} style={styles.fill} contentFit="contain" cachePolicy="disk" /> : null}
              </View>
              <View style={styles.flex}>
                {p.brand && <Typography variant="caption" color={t.textSecondary}>{p.brand}</Typography>}
                <Typography variant="bodySm" weight="semibold" numberOfLines={2}>{p.title}</Typography>
                {p.ratingCount > 0 && (
                  <View style={styles.inline}>
                    <Star size={11} color={t.star} fill={t.star} />
                    <Typography variant="caption" color={t.textSecondary}>{p.ratingAvg.toFixed(1)} ({p.ratingCount})</Typography>
                  </View>
                )}
                {p.inStock && p.price ? <Price price={p.price} size="sm" /> : <Typography variant="caption" color={t.warning}>Out of stock</Typography>}
              </View>
              <SaveProductButton productId={p.id} size={18} />
            </TouchableOpacity>
          ))}
        </>
      )}

      {services.length > 0 && (
        <>
          <Typography variant="body" weight="bold" style={styles.section}>Food & services</Typography>
          {services.map((item) => <ProductCard key={item.id} product={item} />)}
        </>
      )}

      {empty && (
        <View style={styles.empty}>
          <Heart size={40} color={t.textSecondary} />
          <Typography variant="body" color={t.textSecondary} align="center">Tap the heart on any product to save it here.</Typography>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: 60 },
  section: { marginTop: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radius.md, borderWidth: StyleSheet.hairlineWidth },
  thumb: { width: 72, height: 72, borderRadius: radius.sm, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  empty: { alignItems: 'center', gap: spacing.md, marginTop: 80 },
});
