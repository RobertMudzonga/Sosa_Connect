import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { AlertTriangle, TrendingDown, Package, Eye, EyeOff } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Field, usd } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useMyOffers, useUpdateOffer, MyOffer } from '@/src/hooks/useMerchant';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

type Filter = 'all' | 'low-stock' | 'out-of-stock' | 'paused';

export default function InventoryManagement() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data: offers, isLoading, error, refetch, isRefetching } = useMyOffers();
  const updateOffer = useUpdateOffer();
  const [filter, setFilter] = useState<Filter>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [stockInput, setStockInput] = useState('');

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <Typography color={t.error} align="center">{getErrorMessage(error)}</Typography>
      </View>
    );
  }

  const allOffers = offers ?? [];

  // Filter offers based on status
  const filteredOffers = allOffers.filter((o) => {
    if (filter === 'low-stock') return o.stockQty > 0 && o.stockQty <= 5 && o.isActive;
    if (filter === 'out-of-stock') return o.stockQty === 0;
    if (filter === 'paused') return !o.isActive;
    return true;
  });

  // Calculate stats
  const totalValue = allOffers.reduce((sum, o) => sum + (o.stockQty * o.price.usd), 0);
  const lowStock = allOffers.filter((o) => o.stockQty > 0 && o.stockQty <= 5 && o.isActive).length;
  const outOfStock = allOffers.filter((o) => o.stockQty === 0).length;
  const paused = allOffers.filter((o) => !o.isActive).length;

  const handleQuickUpdate = async (offerId: string, newStock: number) => {
    try {
      const offer = allOffers.find((o) => o.id === offerId);
      if (!offer) return;

      await updateOffer.mutateAsync({
        id: offerId,
        priceUsd: offer.price.usd,
        isActive: offer.isActive,
        stockQty: newStock,
        prepTimeMins: offer.prepTimeMins,
      });

      setEditingId(null);
      setStockInput('');
      notify('Stock updated', `${offer.title} now has ${newStock} units`);
    } catch (e) {
      notify('Could not update', getErrorMessage(e));
    }
  };

  const handleToggleActive = async (offerId: string, isActive: boolean) => {
    try {
      const offer = allOffers.find((o) => o.id === offerId);
      if (!offer) return;

      await updateOffer.mutateAsync({
        id: offerId,
        priceUsd: offer.price.usd,
        isActive: !isActive,
        stockQty: offer.stockQty,
        prepTimeMins: offer.prepTimeMins,
      });

      notify(isActive ? 'Paused' : 'Listed', `${offer.title} is now ${isActive ? 'hidden' : 'visible'} to buyers`);
    } catch (e) {
      notify('Could not update', getErrorMessage(e));
    }
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
    >
      <Stack.Screen options={{ title: 'Inventory Management' }} />

      {/* Summary Cards */}
      <View style={styles.summaryGrid}>
        <SummaryCard
          label="Stock value"
          value={usd(totalValue)}
          icon={Package}
          color={t.accent}
        />
        <SummaryCard
          label="Low stock"
          value={lowStock}
          icon={TrendingDown}
          color={lowStock > 0 ? t.warning : t.textSecondary}
        />
        <SummaryCard
          label="Out of stock"
          value={outOfStock}
          icon={AlertTriangle}
          color={outOfStock > 0 ? t.error : t.textSecondary}
        />
        <SummaryCard
          label="Paused listings"
          value={paused}
          icon={EyeOff}
          color={t.textSecondary}
        />
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabs}>
        {(['all', 'low-stock', 'out-of-stock', 'paused'] as Filter[]).map((f) => {
          const isActive = filter === f;
          const labels: Record<Filter, string> = {
            'all': `All (${allOffers.length})`,
            'low-stock': `Low stock (${lowStock})`,
            'out-of-stock': `Out of stock (${outOfStock})`,
            'paused': `Paused (${paused})`,
          };

          return (
            <TouchableOpacity
              key={f}
              onPress={() => setFilter(f)}
              style={[styles.filterTab, { backgroundColor: isActive ? t.primary : t.surfaceVariant }]}
            >
              <Typography variant="caption" weight="bold" color={isActive ? '#fff' : t.text}>
                {labels[f]}
              </Typography>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Inventory List */}
      {filteredOffers.length === 0 ? (
        <Panel>
          <Typography variant="bodySm" color={t.textSecondary} align="center">
            {filter === 'all' ? 'No products yet' : `No products with ${filter.replace('-', ' ')} status`}
          </Typography>
        </Panel>
      ) : (
        filteredOffers.map((offer) => (
          <InventoryItem
            key={offer.id}
            offer={offer}
            isEditing={editingId === offer.id}
            stockInput={stockInput}
            onEditStart={() => {
              setEditingId(offer.id);
              setStockInput(String(offer.stockQty));
            }}
            onEditCancel={() => {
              setEditingId(null);
              setStockInput('');
            }}
            onStockChange={setStockInput}
            onSave={() => handleQuickUpdate(offer.id, Math.max(0, parseInt(stockInput) || 0))}
            onToggleActive={() => handleToggleActive(offer.id, offer.isActive)}
            isLoading={updateOffer.isPending}
            theme={t}
          />
        ))
      )}

      <Button
        label="Add a product"
        onPress={() => router.push('/merchant/new-offer')}
      />
    </ScrollView>
  );
}

function SummaryCard({ label, value, icon: Icon, color }: { label: string; value: string | number; icon: any; color: string }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.summaryCard, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Icon size={18} color={color} />
      <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
      <Typography variant="h3" weight="bold" color={color}>{value}</Typography>
    </View>
  );
}

function InventoryItem({
  offer,
  isEditing,
  stockInput,
  onEditStart,
  onEditCancel,
  onStockChange,
  onSave,
  onToggleActive,
  isLoading,
  theme,
}: {
  offer: MyOffer;
  isEditing: boolean;
  stockInput: string;
  onEditStart: () => void;
  onEditCancel: () => void;
  onStockChange: (val: string) => void;
  onSave: () => void;
  onToggleActive: () => void;
  isLoading: boolean;
  theme: any;
}) {
  const stockStatus = offer.stockQty === 0
    ? 'out-of-stock'
    : offer.stockQty <= 5
      ? 'low-stock'
      : 'in-stock';

  const statusColor = stockStatus === 'out-of-stock'
    ? theme.error
    : stockStatus === 'low-stock'
      ? theme.warning
      : theme.success;

  return (
    <View style={[styles.item, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      <View style={styles.itemHeader}>
        <View style={styles.flex}>
          <Typography variant="bodySm" weight="bold">{offer.title}</Typography>
          <Typography variant="caption" color={theme.textSecondary}>{offer.sku}</Typography>
        </View>
        <TouchableOpacity
          onPress={onToggleActive}
          disabled={isLoading}
          style={[styles.toggleBtn, { backgroundColor: offer.isActive ? theme.surfaceVariant : theme.error + '20' }]}
        >
          {offer.isActive ? (
            <Eye size={16} color={theme.accent} />
          ) : (
            <EyeOff size={16} color={theme.error} />
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.itemRow}>
        <View style={styles.flex}>
          <Typography variant="caption" color={theme.textSecondary}>Price</Typography>
          <Typography variant="bodySm" weight="bold">{usd(offer.price.usd)}</Typography>
        </View>
        <View style={styles.flex}>
          <Typography variant="caption" color={theme.textSecondary}>Packing time</Typography>
          <Typography variant="bodySm" weight="bold">{offer.prepTimeMins} min</Typography>
        </View>
      </View>

      <View style={styles.stockSection}>
        {isEditing ? (
          <View style={styles.stockEdit}>
            <Field
              label="Stock units"
              value={stockInput}
              onChangeText={onStockChange}
              keyboardType="number-pad"
            />
            <View style={styles.editButtons}>
              <Button label="Cancel" variant="outline" size="sm" onPress={onEditCancel} style={styles.flex} />
              <Button label="Save" size="sm" onPress={onSave} loading={isLoading} style={styles.flex} />
            </View>
          </View>
        ) : (
          <TouchableOpacity onPress={onEditStart} disabled={isLoading} style={styles.stockDisplay}>
            <View>
              <Typography variant="caption" color={theme.textSecondary}>Current stock</Typography>
              <Typography variant="h2" weight="bold" color={statusColor}>
                {offer.stockQty}
              </Typography>
            </View>
            <View style={[styles.stockBadge, { backgroundColor: statusColor + '20', borderColor: statusColor }]}>
              <Typography
                variant="caption"
                weight="bold"
                color={statusColor}
              >
                {stockStatus === 'out-of-stock'
                  ? 'Out'
                  : stockStatus === 'low-stock'
                    ? 'Low'
                    : 'Ok'}
              </Typography>
            </View>
          </TouchableOpacity>
        )}
      </View>

      {!offer.isActive && (
        <Typography variant="caption" color={theme.warning}>
          This listing is hidden from buyers. Toggle the eye icon to show it.
        </Typography>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  summaryGrid: { gap: spacing.sm },
  summaryCard: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: spacing.xs },
  filterTabs: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  filterTab: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.md },
  item: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.md },
  flex: { flex: 1 },
  toggleBtn: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
  itemRow: { flexDirection: 'row', gap: spacing.md },
  stockSection: { backgroundColor: 'rgba(0,0,0,0.02)', borderRadius: radius.md, padding: spacing.md },
  stockDisplay: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  stockEdit: { gap: spacing.sm },
  editButtons: { flexDirection: 'row', gap: spacing.sm },
  stockBadge: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 8, paddingVertical: 4 },
});
