import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity, TextInput, Switch, RefreshControl, ActivityIndicator } from 'react-native';
import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Minus, Plus, Pencil, Trophy, PackageOpen, ImageOff } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Pill } from '@/src/components/merchant/ui';
import { Chips, SearchBox } from '@/src/components/console/kit';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useSellerSummary, useWorkspaceMoney } from '@/src/hooks/useWorkspace';
import { useSellerCatalog, useSetStock, useSetOfferActive, useSetPrice, CatalogFilter, CatalogItem } from '@/src/hooks/workspace/catalog';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const FILTERS: { value: CatalogFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'out', label: 'Out of stock' },
  { value: 'low', label: 'Running low' },
  { value: 'paused', label: 'Paused' },
  { value: 'winning', label: 'Winning' },
  { value: 'losing', label: 'Not winning' },
];
const LEVEL = {
  OK: { label: 'In stock', tone: 'good' },
  LOW: { label: 'Running low', tone: 'warn' },
  OUT: { label: 'Out of stock', tone: 'bad' },
  PAUSED: { label: 'Paused', tone: undefined },
} as const;

const fail = (title: string) => (e: unknown) => notify(title, getErrorMessage(e, 'Check your connection and try again. Nothing was changed.'));

function StockStepper({ item }: { item: CatalogItem }) {
  const t = useMarketTheme();
  const setStock = useSetStock();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const save = () => {
    const n = Number(draft);
    setEditing(false);
    if (!Number.isInteger(n) || n < 0 || n > 1_000_000) {
      if (draft.trim()) notify('Not a valid count', 'Enter a whole number, 0 or more.');
      return;
    }
    if (n !== item.stockQty) setStock.mutateAsync({ id: item.id, stockQty: n }).catch(fail('Stock not updated'));
  };
  const step = (delta: number) => setStock.mutateAsync({ id: item.id, delta }).catch(fail('Stock not updated'));

  return (
    <View style={styles.stepper}>
      <TouchableOpacity onPress={() => step(-1)} disabled={item.stockQty <= 0} style={[styles.stepBtn, { borderColor: t.border, opacity: item.stockQty <= 0 ? 0.4 : 1 }]} accessibilityRole="button" accessibilityLabel={`Remove one from ${item.product.title}`}>
        <Minus size={18} color={t.text} />
      </TouchableOpacity>
      {editing ? (
        <TextInput
          autoFocus value={draft} onChangeText={setDraft} onBlur={save} onSubmitEditing={save} keyboardType="number-pad" selectTextOnFocus
          style={[styles.qtyInput, { borderColor: t.accent, color: t.text }]} accessibilityLabel={`Exact stock for ${item.product.title}`}
        />
      ) : (
        <TouchableOpacity onPress={() => { setDraft(String(item.stockQty)); setEditing(true); }} style={styles.qty} accessibilityRole="button" accessibilityLabel={`${item.stockQty} in stock; tap to type a number`}>
          <Typography variant="h3" weight="bold">{item.stockQty}</Typography>
          <Typography variant="caption" color={t.textSecondary}>in stock</Typography>
        </TouchableOpacity>
      )}
      <TouchableOpacity onPress={() => step(1)} style={[styles.stepBtn, { borderColor: t.border }]} accessibilityRole="button" accessibilityLabel={`Add one to ${item.product.title}`}>
        <Plus size={18} color={t.text} />
      </TouchableOpacity>
    </View>
  );
}

function PriceEditor({ item, onDone }: { item: CatalogItem; onDone: () => void }) {
  const t = useMarketTheme();
  const setPrice = useSetPrice();
  const [draft, setDraft] = useState(item.priceUsd.toFixed(2));
  const save = () => {
    const n = Math.round(Number(draft.replace(/[^0-9.]/g, '')) * 100) / 100;
    if (!Number.isFinite(n) || n <= 0) return notify('Not a valid price', 'Enter the price in US dollars, for example 24.99.');
    onDone();
    if (n !== item.priceUsd) setPrice.mutateAsync({ id: item.id, priceUsd: n }).then(() => notify('Price updated', `Buyers now see $${n.toFixed(2)}.`)).catch(fail('Price not changed'));
  };
  return (
    <View style={styles.priceEdit}>
      <Typography variant="bodySm" weight="bold">$</Typography>
      <TextInput autoFocus value={draft} onChangeText={setDraft} onSubmitEditing={save} keyboardType="decimal-pad" selectTextOnFocus
        style={[styles.priceInput, { borderColor: t.accent, color: t.text }]} accessibilityLabel={`New price for ${item.product.title} in US dollars`} />
      <Button label="Save" size="sm" onPress={save} />
      <Button label="Cancel" size="sm" variant="ghost" onPress={onDone} />
    </View>
  );
}

function OfferRow({ item, isOwner, highlight }: { item: CatalogItem; isOwner: boolean; highlight: boolean }) {
  const t = useMarketTheme();
  const money = useWorkspaceMoney();
  const setActive = useSetOfferActive();
  const setPrice = useSetPrice();
  const [editingPrice, setEditingPrice] = useState(false);
  const bb = item.buyBox;
  const lvl = LEVEL[item.stockLevel];
  const canMatch = isOwner && item.isActive && item.stockQty > 0 && !bb.winning && bb.cheapestOtherUsd !== null && bb.cheapestOtherUsd < item.priceUsd;
  const struggling = item.isActive && !bb.winning;

  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: highlight ? t.accent : t.border, borderWidth: highlight ? 2 : StyleSheet.hairlineWidth }]}>
      <View style={styles.top}>
        <View style={[styles.thumb, { backgroundColor: t.surfaceVariant }]}>
          {item.product.image ? <Image source={{ uri: item.product.image }} style={styles.fill} contentFit="contain" cachePolicy="disk" /> : <ImageOff size={20} color={t.textSecondary} />}
        </View>
        <View style={styles.flex}>
          <Typography variant="bodySm" weight="semibold" numberOfLines={2}>{item.product.title}</Typography>
          <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>
            {[item.branch?.name, item.sellerSku ?? item.product.sku].filter(Boolean).join(' · ')}{item.branch?.isPaused ? ' · branch closed' : ''}
          </Typography>
          {editingPrice ? <PriceEditor item={item} onDone={() => setEditingPrice(false)} /> : (
            <TouchableOpacity disabled={!isOwner} onPress={() => setEditingPrice(true)} style={styles.priceRow} accessibilityRole={isOwner ? 'button' : undefined} accessibilityLabel={isOwner ? `Price ${money(item.priceUsd)}; tap to change` : undefined}>
              <Typography variant="body" weight="bold">{money(item.priceUsd)}</Typography>
              {item.listPriceUsd && item.listPriceUsd > item.priceUsd && <Typography variant="caption" color={t.textSecondary} style={styles.strike}>{money(item.listPriceUsd)}</Typography>}
              {isOwner && <Pencil size={14} color={t.accent} />}
            </TouchableOpacity>
          )}
        </View>
      </View>

      <View style={styles.pills}>
        <Pill label={lvl.label} tone={lvl.tone} />
        {item.isActive && item.stockQty > 0 && (bb.winning
          ? <Pill label="Winning the Buy Box" tone="good" />
          : <Pill label={bb.rank ? `Not winning · #${bb.rank} of ${bb.competitors + 1}` : 'Not winning'} tone="warn" />)}
      </View>

      <View style={[styles.advice, { backgroundColor: struggling ? t.surfaceVariant : 'transparent' }]}>
        {bb.winning && <Trophy size={14} color={t.success} />}
        <Typography variant={struggling ? 'bodySm' : 'caption'} weight={struggling ? 'semibold' : undefined} color={struggling ? t.text : t.textSecondary} style={styles.flex}>{bb.advice}</Typography>
      </View>
      {canMatch && (
        <Button
          label={`Match ${money(bb.cheapestOtherUsd!)}`} size="sm" variant="outline" loading={setPrice.isPending}
          onPress={() => setPrice.mutateAsync({ id: item.id, priceUsd: bb.cheapestOtherUsd! }).then(() => notify('Price matched', 'You now share the lowest price; speed and distance decide the rest.')).catch(fail('Price not changed'))}
        />
      )}

      <View style={[styles.controls, { borderColor: t.border }]}>
        <StockStepper item={item} />
        <View style={styles.saleToggle}>
          <Typography variant="caption" weight="bold" color={item.isActive ? t.success : t.textSecondary}>{item.isActive ? 'On sale' : 'Paused'}</Typography>
          <Switch
            value={item.isActive}
            onValueChange={(v) => { setActive.mutateAsync({ id: item.id, isActive: v }).catch(fail(v ? 'Not put back on sale' : 'Not paused')); }}
            accessibilityLabel={`${item.product.title} is ${item.isActive ? 'on sale' : 'paused'}; switch to ${item.isActive ? 'pause' : 'sell'} it`}
          />
        </View>
      </View>
    </View>
  );
}

/** Seller workspace: products, stock per branch and Buy Box position, with one-tap updates */
export default function CatalogScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ filter?: string; offer?: string }>();
  const initial = FILTERS.some((f) => f.value === params.filter) ? (params.filter as CatalogFilter) : 'all';
  const [filter, setFilter] = useState<CatalogFilter>(initial);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const list = useRef<FlatList<CatalogItem>>(null);
  useEffect(() => { if (params.filter && FILTERS.some((f) => f.value === params.filter)) setFilter(params.filter as CatalogFilter); }, [params.filter]);
  useEffect(() => { const h = setTimeout(() => setDebounced(q.trim()), 300); return () => clearTimeout(h); }, [q]);
  // A search result for one offer: show everything so it's in the list
  useEffect(() => { if (params.offer) { setFilter('all'); setQ(''); } }, [params.offer]);

  const { data: summary } = useSellerSummary();
  const isOwner = !!summary?.store.isOwner;
  const { data, isLoading, error, refetch, isRefetching } = useSellerCatalog(filter, debounced);
  const items = useMemo(() => data?.items ?? [], [data]);

  useEffect(() => {
    if (!params.offer || !items.length) return;
    const index = items.findIndex((i) => i.id === params.offer);
    if (index > 0) setTimeout(() => list.current?.scrollToIndex({ index, animated: true, viewPosition: 0.1 }), 300);
  }, [params.offer, items]);

  const header = (
    <View style={styles.header}>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search your products or SKU" />
      <Chips value={filter} onChange={setFilter} options={FILTERS} />
      {summary && (
        <Typography variant="caption" color={t.textSecondary}>
          {summary.stock.active} on sale · {summary.stock.out} out of stock · {summary.stock.winning} winning the Buy Box. Changes apply to new orders straight away.
        </Typography>
      )}
      {isOwner && (
        <View style={styles.row}>
          <View style={styles.flex}><Button label="Add a product" size="sm" icon={<Plus size={14} color="#fff" />} onPress={() => router.push('/merchant/new-offer')} /></View>
          <View style={styles.flex}><Button label="Request a product" size="sm" variant="outline" icon={<PackageOpen size={14} color={t.accent} />} onPress={() => router.push('/merchant/request-product')} /></View>
        </View>
      )}
    </View>
  );

  return (
    <FlatList
      ref={list}
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(i) => i.id}
      ListHeaderComponent={header}
      renderItem={({ item }) => <OfferRow item={item} isOwner={isOwner} highlight={item.id === params.offer} />}
      onScrollToIndexFailed={(e) => setTimeout(() => list.current?.scrollToOffset({ offset: e.averageItemLength * e.index, animated: true }), 200)}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        isLoading ? <ActivityIndicator color={t.accent} style={styles.state} /> : error ? (
          <View style={styles.state}>
            <Typography variant="bodySm" color={t.error} align="center">{getErrorMessage(error, 'Couldn’t load your products. Check your connection.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
          </View>
        ) : (
          <Typography variant="bodySm" color={t.textSecondary} align="center" style={styles.state}>
            {debounced ? `Nothing matches “${debounced}”.` : filter === 'all' ? 'You haven’t listed any products yet.' : 'Nothing in this list right now.'}
          </Typography>
        )
      }
    />
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  list: { padding: spacing.md, gap: spacing.sm, paddingBottom: spacing.xxl, width: '100%', maxWidth: 760, alignSelf: 'center' },
  header: { gap: spacing.sm, marginBottom: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.sm },
  state: { marginTop: spacing.xl, gap: spacing.md, alignItems: 'center' },
  card: { borderRadius: radius.lg, padding: spacing.md, gap: spacing.sm },
  top: { flexDirection: 'row', gap: spacing.md },
  thumb: { width: 64, height: 64, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 32 },
  strike: { textDecorationLine: 'line-through' },
  priceEdit: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 },
  priceInput: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: spacing.sm, height: 40, minWidth: 88, fontSize: 15 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  advice: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderRadius: radius.sm, padding: spacing.xs },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  stepBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  qty: { minWidth: 64, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  qtyInput: { width: 72, height: 44, borderWidth: 2, borderRadius: radius.sm, textAlign: 'center', fontSize: 18, fontWeight: '700' },
  saleToggle: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, minHeight: 44 },
});
