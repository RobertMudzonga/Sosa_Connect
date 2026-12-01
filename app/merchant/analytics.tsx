import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { Stack } from 'expo-router';
import { TrendingUp, TrendingDown, Award, Users, DollarSign, Clock } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Panel, MetricCard, usd } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useStoreAnalytics } from '@/src/hooks/useStore';
import { useMarketStore } from '@/src/store/market-store';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

type TimeRange = '30' | '60' | '90';

export default function StoreAnalytics() {
  const t = useMarketTheme();
  const currency = useMarketStore((s) => s.currency);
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
          {getErrorMessage(error) || 'Failed to load analytics'}
        </Typography>
      </View>
    );
  }

  const getTrendData = (trend: Array<{ date: string; value: number }>) => {
    if (trend.length === 0) return [];
    const daysToShow = parseInt(timeRange);
    return trend.slice(Math.max(0, trend.length - daysToShow));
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
              {range}d
            </Typography>
          </TouchableOpacity>
        ))}
      </View>

      {/* SLA Score Section */}
      <Panel title="On-Time Performance">
        <View style={styles.row}>
          <MetricCard
            label="Current SLA Score"
            value={`${data.slaScore.current.toFixed(0)}%`}
            color={getTrendColor(data.slaScore.current, 80)}
          />
          <MetricCard
            label="Target"
            value="85%"
            color="accent"
          />
        </View>
        <TrendChart data={getTrendData(data.slaScore.trend)} label="SLA Score Trend" />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          % of orders packed on time. Timeouts and late packing both count against this score.
        </Typography>
      </Panel>

      {/* Acceptance Rate Section */}
      <Panel title="Order Acceptance">
        <View style={styles.row}>
          <MetricCard
            label="Acceptance Rate"
            value={`${data.acceptanceRate.current.toFixed(0)}%`}
            color={getTrendColor(data.acceptanceRate.current, 80)}
          />
          <MetricCard
            label="Orders This Month"
            value={data.performance.acceptedCount}
            color="accent"
          />
        </View>
        <TrendChart data={getTrendData(data.acceptanceRate.trend)} label="Acceptance Rate Trend" />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          % of orders you accepted vs timed out. Missed deadlines hurt your SLA score.
        </Typography>
      </Panel>

      {/* Packing Efficiency */}
      <Panel title="Packing Efficiency">
        <View style={styles.row}>
          <MetricCard
            label="Avg Packing Time"
            value={`${data.avgPackingTime.current.toFixed(0)}`}
            unit=" min"
            color="accent"
          />
        </View>
        <TrendChart data={getTrendData(data.avgPackingTime.trend)} label="Packing Time Trend" />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Average time from accepting an order to marking it ready for pickup.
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
          <TrendChart data={getTrendData(data.customerRating.trend)} label="Rating Trend" />
          <Typography variant="caption" color={t.textSecondary} style={styles.note}>
            Based on customer reviews after delivery. Good ratings improve your visibility.
          </Typography>
        </Panel>
      )}

      {/* Revenue Overview */}
      <Panel title="Revenue">
        <View style={styles.row}>
          <MetricCard
            label="Last 30 Days"
            value={usd(data.revenue.last30Days)}
            color="success"
          />
        </View>
        <TrendChart data={getTrendData(data.revenue.trend)} label="Daily Revenue Trend" />
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Your net earnings after platform commission and fulfillment fees.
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
      <Panel title="💡 Performance Tips">
        <View style={styles.tipsList}>
          {data.slaScore.current < 80 && (
            <Tip
              title="Improve your SLA score"
              body="Missed deadlines hurt your visibility. Try reducing prep times or accepting fewer orders."
              color={t.error}
            />
          )}
          {data.acceptanceRate.current < 85 && (
            <Tip
              title="Accept more orders"
              body="Timeouts reduce your score and move orders to competitors. Use branch hours accurately."
              color={t.warning}
            />
          )}
          {data.avgPackingTime.current > 60 && (
            <Tip
              title="Speed up packing"
              body="Faster packing = better SLA scores and happier customers. Update prep times if needed."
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

function TrendChart({ data, label }: { data: Array<{ date: string; value: number }>; label: string }) {
  const t = useMarketTheme();

  if (data.length === 0) {
    return <Typography variant="caption" color={t.textSecondary}>No data yet</Typography>;
  }

  const values = data.map((d) => d.value);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const range = max - min || 1;

  return (
    <View style={styles.chartContainer}>
      <View style={styles.chart}>
        {data.map((point, i) => {
          const height = ((point.value - min) / range) * 100 + 10;
          return (
            <View key={i} style={styles.barWrapper}>
              <View style={[styles.bar, { height: `${height}%`, backgroundColor: t.accent }]} />
              {i % Math.ceil(data.length / 5) === 0 && (
                <Typography variant="caption" color={t.textSecondary} style={styles.barLabel}>
                  {point.date.slice(5)}
                </Typography>
              )}
            </View>
          );
        })}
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
  timeRangeBtn: { flex: 1, paddingVertical: 8, borderRadius: radius.md, alignItems: 'center' },
  row: { flexDirection: 'row', gap: spacing.sm },
  chartContainer: { marginVertical: spacing.md, height: 100 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, flex: 1 },
  barWrapper: { flex: 1, alignItems: 'center', height: '100%' },
  bar: { flex: 1, width: '100%', borderRadius: radius.sm },
  barLabel: { marginTop: 4, fontSize: 10, minHeight: 16 },
  note: { marginTop: spacing.sm, fontStyle: 'italic' },
  summaryGrid: { gap: spacing.sm },
  summaryItem: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: spacing.xs },
  tipsList: { gap: spacing.sm },
  tip: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
});
