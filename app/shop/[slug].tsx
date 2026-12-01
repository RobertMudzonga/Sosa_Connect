import React from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, useWindowDimensions } from 'react-native';
import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { BadgeCheck, MapPin, Star } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Price } from '@/src/components/marketplace/Price';
import { Stars } from '@/src/components/marketplace/Stars';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useStorePage, useStoreProducts, StoreProduct } from '@/src/hooks/useBuyer';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

/** Public store page: who they are, where they deliver from, what buyers say, and what they sell */
export default function StorePageScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: store, isLoading, error } = useStorePage(slug);
  const products = useStoreProducts(slug);
  const items = products.data?.pages.flatMap((p) => p.items) ?? [];
  const cols = width >= 700 ? 3 : 2;
  const cardWidth = (Math.min(width, 900) - spacing.lg * 2 - spacing.sm * (cols - 1)) / cols;

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!store) return <View style={[styles.center, { backgroundColor: t.background }]}><Typography color={t.textSecondary}>{getErrorMessage(error, 'Store not found')}</Typography></View>;

  const header = (
    <View style={styles.header}>
      <View style={styles.identity}>
        <View style={[styles.logo, { backgroundColor: t.surfaceVariant, borderColor: t.border }]}>
          {store.logoUrl
            ? <Image source={{ uri: store.logoUrl }} style={styles.logoImg} contentFit="cover" />
            : <Typography variant="h2" weight="bold" color={t.accent}>{store.businessName.charAt(0)}</Typography>}
        </View>
        <View style={styles.flex}>
          <Typography variant="h3" weight="bold">{store.businessName}</Typography>
          <View style={styles.inline}>
            {store.ratingCount > 0 ? (
              <>
                <Star size={13} color={t.star} fill={t.star} />
                <Typography variant="bodySm" weight="semibold">{store.ratingAvg.toFixed(1)}</Typography>
                <Typography variant="bodySm" color={t.textSecondary}>({store.ratingCount} rating{store.ratingCount === 1 ? '' : 's'})</Typography>
              </>
            ) : <Typography variant="bodySm" color={t.textSecondary}>New on Kuwana</Typography>}
          </View>
          {(store.isRegisteredBusiness || store.isFirstParty) && (
            <View style={styles.inline}>
              <BadgeCheck size={13} color={t.success} />
              <Typography variant="caption" color={t.success}>{store.isFirstParty ? 'Sold by Kuwana' : 'Registered business'}</Typography>
            </View>
          )}
        </View>
      </View>
      {!!store.description && <Typography variant="bodySm" color={t.textSecondary}>{store.description}</Typography>}

      {store.branches.length > 0 && (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Typography variant="bodySm" weight="bold">Delivers from</Typography>
          {store.branches.map((b) => (
            <View key={b.id} style={styles.inline}>
              <MapPin size={13} color={t.textSecondary} />
              <Typography variant="bodySm" style={styles.flex}>{b.name}{b.area ? ` · ${b.area}` : ''}</Typography>
              {b.isPaused && <Typography variant="caption" color={t.warning}>Paused</Typography>}
            </View>
          ))}
        </View>
      )}

      {store.reviews.length > 0 && (
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Typography variant="bodySm" weight="bold">What buyers say</Typography>
          {store.reviews.map((r) => (
            <View key={r.id} style={styles.review}>
              <View style={styles.inline}>
                <Stars value={r.rating} size={11} />
                <Typography variant="caption" weight="semibold">{r.author}</Typography>
              </View>
              <Typography variant="bodySm">{r.comment}</Typography>
            </View>
          ))}
        </View>
      )}

      <Typography variant="body" weight="bold">{products.data?.pages[0]?.total ?? store.activeOffers} products</Typography>
    </View>
  );

  return (
    <View style={[styles.flex, { backgroundColor: t.background }]}>
      <Stack.Screen options={{ title: store.businessName }} />
      <FlatList
        key={cols}
        data={items}
        numColumns={cols}
        keyExtractor={(p) => p.offerId}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        columnWrapperStyle={cols > 1 ? styles.columns : undefined}
        onEndReached={() => products.hasNextPage && !products.isFetchingNextPage && products.fetchNextPage()}
        onEndReachedThreshold={0.5}
        renderItem={({ item }) => <ProductTile p={item} width={cardWidth} onPress={() => router.push({ pathname: '/catalog/[slug]', params: { slug: item.slug } })} />}
        ListEmptyComponent={products.isLoading ? <ActivityIndicator color={t.accent} /> : <Typography variant="bodySm" color={t.textSecondary}>Nothing in stock right now.</Typography>}
        ListFooterComponent={products.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : null}
      />
    </View>
  );
}

function ProductTile({ p, width, onPress }: { p: StoreProduct; width: number; onPress: () => void }) {
  const t = useMarketTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.tile, { width, backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="button" accessibilityLabel={p.title}>
      <View style={[styles.tileImage, { backgroundColor: t.surfaceVariant }]}>
        {p.image ? <Image source={{ uri: p.image }} style={styles.fill} contentFit="contain" cachePolicy="disk" /> : null}
      </View>
      <View style={styles.tileBody}>
        {p.brand && <Typography variant="caption" color={t.textSecondary}>{p.brand}</Typography>}
        <Typography variant="bodySm" weight="semibold" numberOfLines={2}>{p.title}</Typography>
        {p.ratingCount > 0 && (
          <View style={styles.inline}>
            <Star size={11} color={t.star} fill={t.star} />
            <Typography variant="caption" color={t.textSecondary}>{p.ratingAvg.toFixed(1)} ({p.ratingCount})</Typography>
          </View>
        )}
        <Price price={p.price} listPrice={p.listPrice} size="sm" />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl, maxWidth: 900, width: '100%', alignSelf: 'center' },
  columns: { gap: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  identity: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  logo: { width: 64, height: 64, borderRadius: radius.lg, borderWidth: 1, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  logoImg: { width: 64, height: 64 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  card: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.md, gap: 6 },
  review: { gap: 2, paddingTop: 4 },
  tile: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, overflow: 'hidden' },
  tileImage: { height: 130 },
  fill: { width: '100%', height: '100%' },
  tileBody: { padding: spacing.sm, gap: 2 },
});
