import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { Stack } from 'expo-router';
import { TrendingUp, TrendingDown, Award, Clock } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Panel, MetricCard } from '@/src/components/merchant/ui';
import { Button } from '@/src/components/common/Button';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useStoreAnalytics } from '@/src/hooks/useStore';
import { useWorkspaceMoney } from '@/src/hooks/useWorkspace';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

type TimeRange = '30' | '60' | '90';

export default function StoreAnalytics() {
  const t = useMarketTheme();
  const money = useWorkspaceMoney();
  const [timeRange, setTimeRange] = useState<TimeRange>('30');
  const { data, isLoading, error, refetch, isRefetching } = useStoreAnalytics();

  if (isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <ActivityIndicator color={t.accent} />
      </View>
    );
  }

  if (error || !data) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <Typography color={t.error} align="center">
          {getErrorMessage(error, 'Couldn’t load your analytics. Check your connection.')}
        </Typography>
        <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
      </View>
    );
  }

  const getTrendData = (trend: { date: string; value: number }[]) => {
    // Only days with activity are listed, so filter by date rather than taking the last N entries
    const since = new Date(Date.now() - parseInt(timeRange, 10) * 86_400_000).toISOString().slice(0, 10);
    return trend.filter((d) => d.date >= since);
  };

  const getTrendColor = (current: number, threshold = 50) => {
    return current >= threshold ? 'success' : 'warning';
  };

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}
    >
      <Stack.Screen options={{ title: 'Analytics & Performance' }} />

      {/* Time Range Filter */}
      <View style={styles.timeRangeContainer}>
        {(['30', '60', '90'] as TimeRange[]).map((range) => (
          <TouchableOpacity
            key={range}
            onPress={() => setTimeRange(range)}
            style={[styles.timeRangeBtn, { backgroundColor: timeRange === range ? t.primary : t.surfaceVariant }]}
          >
            <Typography
              variant="caption"
              weight="bold"
              color={timeRange === range ? '#fff' : t.text}
            >
              {range} days
            </Typography>
          </TouchableOpacity>
        ))}
      </View>

      {/* SLA Score Section */}
      <Panel title="On-Time Performance">
        <View style={styles.row}>
          <MetricCard
            label="On-time score"
            value={`${data.slaScore.current.toFixed(0)}%`}
            color={getTrendColor(data.slaScore.current, 85)}
          />
          <MetricCard
            label="Aim for"
            value="85%+"
            color="accent"
          />
        </View>
        <TrendChart data={getTrendData(data.slaScore.trend)} label="Packed on time, by day" format={(v) => `${Math.round(v * 100)}%`} />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Share of orders packed on time. Missed accept deadlines, late packing and “out of stock” all count against it.
        </Typography>
      </Panel>

      {/* Acceptance Rate Section */}
      <Panel title="Order Acceptance">
        <View style={styles.row}>
          <MetricCard
            label="Accepted in time"
            value={`${data.acceptanceRate.current.toFixed(0)}%`}
            color={getTrendColor(data.acceptanceRate.current, 80)}
          />
          <MetricCard
            label="Accepted (30 days)"
            value={data.performance.acceptedCount}
            color="accent"
          />
        </View>
        <TrendChart data={getTrendData(data.acceptanceRate.trend)} label="Accepted in time, by day" format={(v) => `${Math.round(v * 100)}%`} />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Orders you accepted before the deadline, out of all orders sent to you. A missed deadline sends the order to another store.
        </Typography>
      </Panel>

      {/* Packing Efficiency */}
      <Panel title="Packing Efficiency">
        <View style={styles.row}>
          <MetricCard
            label="Average packing time"
            value={data.avgPackingTime.current > 0 ? `${data.avgPackingTime.current.toFixed(0)}` : '—'}
            unit={data.avgPackingTime.current > 0 ? ' min' : ''}
            color="accent"
          />
        </View>
        <TrendChart data={getTrendData(data.avgPackingTime.trend)} label="Average packing time, by day" format={(v) => `${Math.round(v)} min`} />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Average time from accepting an order to marking it ready for the driver. “—” means no orders were packed in the last 30 days.
        </Typography>
      </Panel>

      {/* Customer Rating */}
      {data.customerRating.count > 0 && (
        <Panel title="Customer Satisfaction">
          <View style={styles.row}>
            <MetricCard
              label="Average Rating"
              value={`${data.customerRating.current.toFixed(1)}★`}
              color={data.customerRating.current >= 4 ? 'success' : 'warning'}
            />
            <MetricCard
              label="From Reviews"
              value={data.customerRating.count}
              color="accent"
            />
          </View>
          <TrendChart data={getTrendData(data.customerRating.trend)} label="Average rating, by day" format={(v) => `${v.toFixed(1)} ★`} />
          <Typography variant="caption" color={t.textSecondary} style={styles.note}>
            From buyers’ ratings after delivery. When stores tie on price, the better-rated one wins the Buy Box.
          </Typography>
        </Panel>
      )}

      {/* Revenue Overview */}
      <Panel title="Earnings from sales">
        <View style={styles.row}>
          <MetricCard
            label="Last 30 days"
            value={money(data.revenue.last30Days)}
            color="success"
          />
        </View>
        <TrendChart data={getTrendData(data.revenue.trend)} label="Average you keep per sale, by day" format={money} />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          What you keep from sales after Kuwana’s commission and any hub fees, before refunds. The Earnings tab has every transaction.
        </Typography>
      </Panel>

      {/* Performance Summary */}
      <Panel title="30-Day Summary">
        <View style={styles.summaryGrid}>
          <SummaryItem
            icon={Award}
            label="Orders Accepted"
            value={data.performance.acceptedCount}
            color={t.success}
          />
          <SummaryItem
            icon={TrendingUp}
            label="Packed On Time"
            value={data.performance.readyOnTimeCount}
            color={t.accent}
          />
          <SummaryItem
            icon={Clock}
            label="Timed Out"
            value={data.performance.timedOutCount}
            color={t.error}
          />
          <SummaryItem
            icon={TrendingDown}
            label="Out of Stock"
            value={data.performance.outOfStockCount}
            color={t.warning}
          />
        </View>
      </Panel>

      {/* Tips */}
      <Panel title="Tips">
        <View style={styles.tipsList}>
          {data.slaScore.current < 85 && (
            <Tip
              title="Raise your on-time score"
              body="Keep stock counts right so you don’t have to mark orders out of stock, set a prep time your staff can meet, and switch your branch off when you can’t take orders."
              color={t.error}
            />
          )}
          {data.acceptanceRate.current < 85 && (
            <Tip
              title="Accept more orders"
              body="Turn on notifications so new orders reach you straight away, and keep branch opening hours up to date so orders don’t arrive when you’re closed."
              color={t.warning}
            />
          )}
          {data.avgPackingTime.current > 60 && (
            <Tip
              title="Speed up packing"
              body="If packing usually takes longer, raise the prep time on your products so buyers see an honest delivery time."
              color={t.accent}
            />
          )}
          {data.customerRating.count === 0 && (
            <Tip
              title="Get your first reviews"
              body="Ratings build trust with buyers. Focus on fast, accurate orders to earn 5-star feedback."
              color={t.accent}
            />
          )}
        </View>
      </Panel>
    </ScrollView>
  );
}

function TrendChart({ data, label, format }: { data: { date: string; value: number }[]; label: string; format: (v: number) => string }) {
  const t = useMarketTheme();
  if (data.length === 0) {
    return <Typography variant="caption" color={t.textSecondary}>No data yet for this period.</Typography>;
  }
  const max = Math.max(...data.map((d) => d.value), 0) || 1;
  const latest = data[data.length - 1];
  const step = Math.ceil(data.length / 5);
  return (
    <View style={styles.chartContainer} accessibilityLabel={`${label}: latest ${format(latest.value)} on ${latest.date}`}>
      <Typography variant="caption" color={t.textSecondary}>{label} · latest {format(latest.value)} ({latest.date.slice(5)})</Typography>
      <View style={[styles.chart, { borderColor: t.border }]}>
        {data.map((point, i) => (
          <View key={point.date + i} style={styles.barWrapper}>
            <View style={[styles.bar, { height: `${Math.max(2, (Math.max(point.value, 0) / max) * 100)}%`, backgroundColor: t.accent }]} />
          </View>
        ))}
      </View>
      <View style={styles.labels}>
        {data.map((point, i) => (
          <View key={`l${point.date}${i}`} style={styles.barWrapperLabel}>
            {i % step === 0 && <Typography variant="caption" color={t.textSecondary} style={styles.barLabel} numberOfLines={1}>{point.date.slice(5)}</Typography>}
          </View>
        ))}
      </View>
    </View>
  );
}

function SummaryItem({ icon: Icon, label, value, color }: { icon: typeof Award; label: string; value: number; color: string }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.summaryItem, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Icon size={20} color={color} />
      <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
      <Typography variant="h3" weight="bold" color={color}>{value}</Typography>
    </View>
  );
}

function Tip({ title, body, color }: { title: string; body: string; color: string }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.tip, { backgroundColor: color + '15', borderColor: color }]}>
      <Typography variant="bodySm" weight="bold" color={color}>{title}</Typography>
      <Typography variant="caption" color={t.textSecondary}>{body}</Typography>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  timeRangeContainer: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  timeRangeBtn: { flex: 1, minHeight: 44, justifyContent: 'center', borderRadius: radius.md, alignItems: 'center' },
  row: { flexDirection: 'row', gap: spacing.sm },
  chartContainer: { marginVertical: spacing.sm, gap: 4 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 90, borderBottomWidth: 1 },
  barWrapper: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  bar: { width: '100%', borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  labels: { flexDirection: 'row' },
  barWrapperLabel: { flex: 1, overflow: 'visible' },
  barLabel: { fontSize: 10, width: 40 },
  note: { marginTop: spacing.sm },
  summaryGrid: { gap: spacing.sm },
  summaryItem: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: spacing.xs },
  tipsList: { gap: spacing.sm },
  tip: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
});
