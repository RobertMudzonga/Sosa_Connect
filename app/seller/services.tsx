import React, { useMemo, useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, Switch, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import { Minus, Pencil, Plus } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Pill } from '@/src/components/merchant/ui';
import { Chips, SearchBox } from '@/src/components/console/kit';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useMyProvider } from '@/src/hooks/useProviders';
import { useServices, useUpdateService, Service } from '@/src/hooks/useServices';
import { useQueryClient } from '@tanstack/react-query';
import { formatMoney, getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

type Filter = 'all' | 'on' | 'off' | 'low';
const LOW = 5;

const sold = (s: Service) => typeof s.stock === 'number' && s.stock <= 0;
const onSale = (s: Service) => s.isAvailable !== false && !sold(s);

/** One item: one-tap availability, stock +/-, edit */
function ItemRow({ item }: { item: Service }) {
  const t = useMarketTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const update = useUpdateService();
  const [available, setAvailable] = useState<boolean | null>(null);
  const [stock, setStock] = useState<number | null>(null);
  const isAvailable = available ?? item.isAvailable !== false;
  const stockNow = stock ?? item.stock ?? null;
  const tracked = typeof item.stock === 'number';

  const save = (patch: Partial<Service>, undo: () => void) =>
    update.mutateAsync({ id: item.id, ...patch } as never)
      .then(() => qc.invalidateQueries({ queryKey: ['workspace'] }))
      .catch((e) => { undo(); notify('Not saved', getErrorMessage(e, 'Check your connection and try again.')); });

  const toggle = (v: boolean) => { setAvailable(v); save({ isAvailable: v }, () => setAvailable(null)); };
  const bump = (d: number) => {
    const next = Math.max(0, (stockNow ?? 0) + d);
    setStock(next);
    save({ stock: next }, () => setStock(null));
  };

  const status = !isAvailable ? <Pill label="Switched off" tone="bad" />
    : tracked && (stockNow ?? 0) <= 0 ? <Pill label="Sold out" tone="bad" />
    : tracked && (stockNow ?? 0) <= LOW ? <Pill label="Running low" tone="warn" />
    : <Pill label="On sale" tone="good" />;

  return (
    <View style={[styles.row, { backgroundColor: t.surface, borderColor: t.border }]}>
      <View style={[styles.thumb, { backgroundColor: t.surfaceVariant }]}>
        {item.imageUrl ? <Image source={{ uri: item.imageUrl }} style={styles.fill} contentFit="cover" cachePolicy="disk" /> : null}
      </View>
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="semibold" numberOfLines={2}>{item.title}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{formatMoney(item.price, item.currency)}{item.unit ? ` / ${item.unit}` : ''}{item.section ? ` · ${item.section}` : ''}</Typography>
        <View style={styles.inline}>
          {status}
          {tracked && (
            <View style={styles.stepper}>
              <TouchableOpacity onPress={() => bump(-1)} style={[styles.stepBtn, { borderColor: t.border }]} accessibilityLabel={`One less ${item.title} in stock`} disabled={(stockNow ?? 0) <= 0}>
                <Minus size={16} color={t.text} />
              </TouchableOpacity>
              <Typography variant="bodySm" weight="bold" style={styles.stockNum}>{stockNow}</Typography>
              <TouchableOpacity onPress={() => bump(1)} style={[styles.stepBtn, { borderColor: t.border }]} accessibilityLabel={`One more ${item.title} in stock`}>
                <Plus size={16} color={t.text} />
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
      <View style={styles.side}>
        <Switch value={isAvailable} onValueChange={toggle} accessibilityLabel={`${item.title} ${isAvailable ? 'available' : 'switched off'}; switch to change`} />
        <TouchableOpacity onPress={() => router.push(`/seller/product/${item.id}`)} style={styles.edit} accessibilityLabel={`Edit ${item.title}`} accessibilityRole="button">
          <Pencil size={16} color={t.accent} />
          <Typography variant="caption" weight="semibold" color={t.accent}>Edit</Typography>
        </TouchableOpacity>
      </View>
    </View>
  );
}

/** The provider's menu / service list */
export default function ProviderServicesScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data: provider, isLoading: loadingProvider, error: providerError } = useMyProvider();
  const { data, isLoading, error, refetch, isRefetching } = useServices({ providerId: provider?.id }, { enabled: !!provider });
  const [filter, setFilter] = useState<Filter>('all');
  const [q, setQ] = useState('');

  const items = useMemo(() => (data ?? [])
    .filter((s) => (filter === 'on' ? onSale(s) : filter === 'off' ? !onSale(s) : filter === 'low' ? typeof s.stock === 'number' && s.stock <= LOW : true))
    .filter((s) => !q.trim() || s.title.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (a.section ?? '').localeCompare(b.section ?? '') || a.title.localeCompare(b.title)), [data, filter, q]);

  const all = data ?? [];
  const loading = loadingProvider || (isLoading && !!provider);
  const err = providerError ?? error;

  return (
    <View style={[styles.container, { backgroundColor: t.background }]}>
      <FlatList
        data={items}
        keyExtractor={(s) => s.id}
        renderItem={({ item }) => <ItemRow item={item} />}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.inline}>
              <Typography variant="h3" weight="bold" style={styles.flex}>Items & services</Typography>
              <Button label="Add" size="sm" icon={<Plus size={14} color="#fff" />} onPress={() => router.push('/seller/product/new')} />
            </View>
            <Typography variant="caption" color={t.textSecondary}>Switch an item off when you run out; it comes back with one tap. Buyers only see items that are on.</Typography>
            <SearchBox value={q} onChangeText={setQ} placeholder="Find an item" />
            <Chips value={filter} onChange={setFilter} options={[
              { value: 'all', label: 'All', count: all.length },
              { value: 'on', label: 'On sale', count: all.filter(onSale).length },
              { value: 'off', label: 'Off or sold out', count: all.filter((s) => !onSale(s)).length },
              { value: 'low', label: 'Low stock', count: all.filter((s) => typeof s.stock === 'number' && s.stock <= LOW).length },
            ]} />
          </View>
        }
        ListEmptyComponent={
          loading ? <ActivityIndicator color={t.accent} style={styles.empty} />
            : err ? (
              <View style={styles.empty}>
                <Typography align="center" color={t.textSecondary}>{getErrorMessage(err, 'Couldn’t load your items. Check your connection.')}</Typography>
                <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
              </View>
            ) : (
              <View style={styles.empty}>
                <Typography align="center" color={t.textSecondary}>{all.length ? 'Nothing matches.' : 'You haven’t listed anything yet. Buyers can’t order until you add at least one item.'}</Typography>
                {!all.length && <Button label="Add your first item" onPress={() => router.push('/seller/product/new')} />}
              </View>
            )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  container: { flex: 1 },
  list: { padding: spacing.md, paddingBottom: 40, gap: spacing.sm, width: '100%', maxWidth: 760, alignSelf: 'center' },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.sm },
  thumb: { width: 56, height: 56, borderRadius: radius.sm, overflow: 'hidden' },
  side: { alignItems: 'center', gap: 4 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 4 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stockNum: { minWidth: 24, textAlign: 'center' },
  empty: { marginTop: 40, gap: spacing.md, alignItems: 'center', paddingHorizontal: spacing.lg },
});
