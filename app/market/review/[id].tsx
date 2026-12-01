import React, { useEffect, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TextInput } from 'react-native';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { StarInput, Stars, starLabel } from '@/src/components/marketplace/Stars';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useOrderReviews, useSubmitReviews, ReviewableParcel } from '@/src/hooks/useReviews';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

interface Draft { store: number; driver: number; comment: string; items: Record<string, { rating: number; comment: string }> }

/** Rate a delivered order: the store, the driver and each product, per parcel */
export default function ReviewOrderScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: parcels, isLoading, error } = useOrderReviews(id);
  const submit = useSubmitReviews(id);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});

  useEffect(() => {
    if (!parcels) return;
    setDrafts((d) => {
      const next = { ...d };
      for (const p of parcels.filter((x) => x.canReview)) {
        next[p.shipmentId] ??= { store: 0, driver: 0, comment: '', items: Object.fromEntries(p.items.map((i) => [i.orderItemId, { rating: 0, comment: '' }])) };
      }
      return next;
    });
  }, [parcels]);

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!parcels) return <View style={[styles.center, { backgroundColor: t.background }]}><Typography color={t.error}>{getErrorMessage(error)}</Typography></View>;

  const open = parcels.filter((p) => p.canReview);
  const set = (sid: string, patch: Partial<Draft>) => setDrafts((d) => ({ ...d, [sid]: { ...d[sid], ...patch } }));
  const setItem = (sid: string, itemId: string, patch: Partial<{ rating: number; comment: string }>) =>
    setDrafts((d) => ({ ...d, [sid]: { ...d[sid], items: { ...d[sid].items, [itemId]: { ...d[sid].items[itemId], ...patch } } } }));

  const ready = open.filter((p) => drafts[p.shipmentId]?.store > 0);
  const send = () => {
    const body = {
      shipments: ready.map((p) => {
        const d = drafts[p.shipmentId];
        return {
          shipmentId: p.shipmentId,
          storeRating: d.store,
          ...(p.driver && d.driver ? { driverRating: d.driver } : {}),
          ...(d.comment.trim() ? { comment: d.comment.trim() } : {}),
          items: p.items
            .filter((i) => d.items[i.orderItemId]?.rating > 0)
            .map((i) => ({ orderItemId: i.orderItemId, rating: d.items[i.orderItemId].rating, ...(d.items[i.orderItemId].comment.trim() ? { comment: d.items[i.orderItemId].comment.trim() } : {}) })),
        };
      }),
    };
    submit.mutateAsync(body)
      .then(() => { notify('Thanks for your review', 'It helps other shoppers and keeps stores and drivers sharp.'); router.back(); })
      .catch((e) => notify('Review not sent', getErrorMessage(e)));
  };

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Stack.Screen options={{ title: 'Rate your order' }} />
      {parcels.map((p) => (p.canReview ? (
        <ParcelForm key={p.shipmentId} p={p} d={drafts[p.shipmentId]} set={set} setItem={setItem} />
      ) : (
        <Done key={p.shipmentId} p={p} />
      )))}
      {open.length > 0 && (
        <Button
          label={ready.length ? 'Send review' : 'Rate the store to continue'} size="lg"
          disabled={!ready.length} loading={submit.isPending} onPress={send}
        />
      )}
    </ScrollView>
  );
}

function ParcelForm({ p, d, set, setItem }: {
  p: ReviewableParcel; d?: Draft;
  set: (sid: string, patch: Partial<Draft>) => void;
  setItem: (sid: string, itemId: string, patch: Partial<{ rating: number; comment: string }>) => void;
}) {
  const t = useMarketTheme();
  if (!d) return null;
  const input = [styles.input, { borderColor: t.border, color: t.text, backgroundColor: t.surface }];
  return (
    <Panel title={`Parcel ${p.reference}`}>
      <Typography variant="bodySm" weight="semibold">{p.store}</Typography>
      <View style={styles.inline}>
        <StarInput label="Store" value={d.store} onChange={(n) => set(p.shipmentId, { store: n })} />
        <Typography variant="caption" color={t.textSecondary}>{starLabel(d.store)}</Typography>
      </View>

      {p.driver && (
        <>
          <Typography variant="bodySm" weight="semibold" style={styles.gapTop}>Your driver{p.driver.name ? `, ${p.driver.name}` : ''}</Typography>
          <View style={styles.inline}>
            <StarInput label="Driver" value={d.driver} onChange={(n) => set(p.shipmentId, { driver: n })} />
            <Typography variant="caption" color={t.textSecondary}>{starLabel(d.driver)}</Typography>
          </View>
        </>
      )}

      <TextInput
        style={input} placeholder="Anything to add about the store or delivery? (optional)" placeholderTextColor={t.textSecondary}
        value={d.comment} onChangeText={(v) => set(p.shipmentId, { comment: v })} multiline maxLength={1000}
      />

      <Typography variant="bodySm" weight="semibold" style={styles.gapTop}>The products</Typography>
      {p.items.map((i) => (
        <View key={i.orderItemId} style={[styles.item, { borderTopColor: t.border }]}>
          <Typography variant="bodySm" numberOfLines={2}>{i.quantity} × {i.title}</Typography>
          <StarInput label={i.title} size={24} value={d.items[i.orderItemId]?.rating ?? 0} onChange={(n) => setItem(p.shipmentId, i.orderItemId, { rating: n })} />
          {(d.items[i.orderItemId]?.rating ?? 0) > 0 && (
            <TextInput
              style={input} placeholder="What did you think? (optional, shown publicly)" placeholderTextColor={t.textSecondary}
              value={d.items[i.orderItemId].comment} onChangeText={(v) => setItem(p.shipmentId, i.orderItemId, { comment: v })} multiline maxLength={1000}
            />
          )}
        </View>
      ))}
    </Panel>
  );
}

function Done({ p }: { p: ReviewableParcel }) {
  const t = useMarketTheme();
  return (
    <Panel title={`Parcel ${p.reference}`}>
      <Typography variant="bodySm" weight="semibold">{p.store}</Typography>
      {p.review ? (
        <>
          <View style={styles.inline}><Typography variant="caption" color={t.textSecondary}>Store</Typography><Stars value={p.review.storeRating} /></View>
          {p.review.driverRating != null && <View style={styles.inline}><Typography variant="caption" color={t.textSecondary}>Driver</Typography><Stars value={p.review.driverRating} /></View>}
          <Typography variant="caption" color={t.success}>Thanks, you’ve rated this parcel.</Typography>
        </>
      ) : (
        <Typography variant="caption" color={t.textSecondary}>{p.reason}</Typography>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  gapTop: { marginTop: spacing.sm },
  item: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, gap: 6, marginTop: spacing.xs },
  input: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, minHeight: 44, fontSize: 14, textAlignVertical: 'top' },
});
