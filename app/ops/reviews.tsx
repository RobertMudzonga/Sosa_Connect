import React, { useState } from 'react';
import { View, StyleSheet, FlatList, ActivityIndicator, RefreshControl } from 'react-native';
import { useInfiniteQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill, Tabs } from '@/src/components/merchant/ui';
import { Stars } from '@/src/components/marketplace/Stars';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useOpsAction } from '@/src/hooks/useOps';
import { api } from '@/src/services/api';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { spacing } from '@/src/theme/spacing';

type ReviewType = 'product' | 'store';
type Filter = 'all' | 'low' | 'hidden';
interface ReviewRow {
  id: string; type: ReviewType; rating: number; driverRating?: number | null; driver?: string | null; comment: string | null;
  isHidden: boolean; createdAt: string; subject: string; subjectSlug: string | null; author: string;
}

function ReviewCard({ r }: { r: ReviewRow }) {
  const t = useMarketTheme();
  const router = useRouter();
  const toggle = useOpsAction(() => api.patch(r.type === 'product' ? `/catalog/admin/reviews/${r.id}` : `/catalog/admin/store-reviews/${r.id}`, { hidden: !r.isHidden }));
  const open = () => {
    if (!r.subjectSlug) return;
    if (r.type === 'product') router.push({ pathname: '/catalog/[slug]', params: { slug: r.subjectSlug } });
    else router.push({ pathname: '/shop/[slug]', params: { slug: r.subjectSlug } });
  };
  return (
    <Panel title={r.subject} right={r.isHidden ? <Pill label="Hidden" tone="bad" /> : r.rating <= 2 ? <Pill label="Low" tone="warn" /> : undefined}>
      <View style={styles.inline}>
        <Stars value={r.rating} size={13} />
        {r.driverRating != null && (
          <>
            <Typography variant="caption" color={t.textSecondary}> · driver {r.driver ?? ''}</Typography>
            <Stars value={r.driverRating} size={13} />
          </>
        )}
      </View>
      {r.comment ? <Typography variant="bodySm">“{r.comment}”</Typography> : <Typography variant="caption" color={t.textSecondary}>No comment</Typography>}
      <Typography variant="caption" color={t.textSecondary}>{r.author} · {formatDateTime(r.createdAt)}</Typography>
      <View style={styles.inline}>
        <Button label={r.isHidden ? 'Show again' : 'Hide'} size="sm" variant={r.isHidden ? 'outline' : 'danger'} loading={toggle.isPending}
          onPress={() => toggle.mutateAsync(undefined).catch((e) => notify('Not changed', getErrorMessage(e)))} />
        {r.subjectSlug && <Button label={r.type === 'product' ? 'Open product' : 'Open store'} size="sm" variant="ghost" onPress={open} />}
      </View>
    </Panel>
  );
}

/** Admin: browse product and store reviews; hide abusive ones (averages follow) */
export default function ReviewsAdminScreen() {
  const t = useMarketTheme();
  const [type, setType] = useState<ReviewType>('product');
  const [filter, setFilter] = useState<Filter>('all');
  const q = useInfiniteQuery({
    queryKey: ['ops', 'reviews', type, filter],
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => (await api.get<{ data: { total: number; items: ReviewRow[] } }>('/catalog/admin/reviews', { params: { type, filter, page: pageParam } })).data.data,
    getNextPageParam: (last, pages) => (pages.reduce((n, p) => n + p.items.length, 0) < last.total ? pages.length + 1 : undefined),
  });
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <FlatList
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(r) => r.id}
      refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={q.refetch} tintColor={t.accent} />}
      onEndReached={() => q.hasNextPage && !q.isFetchingNextPage && q.fetchNextPage()}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={
        <View style={styles.header}>
          <Tabs value={type} onChange={setType} options={[{ value: 'product', label: 'Products' }, { value: 'store', label: 'Stores & drivers' }]} />
          <Tabs value={filter} onChange={setFilter} options={[{ value: 'all', label: 'All' }, { value: 'low', label: '1–2 stars' }, { value: 'hidden', label: 'Hidden' }]} />
          {q.data && <Typography variant="caption" color={t.textSecondary}>{q.data.pages[0].total} review{q.data.pages[0].total === 1 ? '' : 's'}</Typography>}
        </View>
      }
      renderItem={({ item }) => <ReviewCard r={item} />}
      ListEmptyComponent={q.isLoading ? <ActivityIndicator color={t.accent} /> : <Typography variant="bodySm" color={t.textSecondary}>No reviews here.</Typography>}
      ListFooterComponent={q.isFetchingNextPage ? <ActivityIndicator color={t.accent} /> : null}
    />
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.lg, gap: spacing.sm, paddingBottom: spacing.xxl },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
});
