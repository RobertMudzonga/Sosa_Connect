import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { Stack } from 'expo-router';
import { TrendingUp, TrendingDown, Clock, CheckCircle2, AlertTriangle, Award } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Panel, MetricCard } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { radius, spacing } from '@/src/theme/spacing';

export default function DriverPerformance() {
  const t = useMarketTheme();
  const [timeRange, setTimeRange] = useState<'7' | '30' | '90'>('30');

  // Mock data - would fetch from useDriverAnalytics hook
  const analytics = {
    slaScore: {
      current: 92,
      trend: [88, 89, 90, 90, 91, 91, 92, 92],
    },
    onTimePickupRate: {
      current: 94,
      trend: [92, 92, 93, 93, 94, 94, 94, 95],
    },
    completionRate: {
      current: 97,
      trend: [96, 96, 97, 97, 97, 97, 97, 98],
    },
    avgDeliveryTime: {
      current: 24, // minutes
      trend: [28, 27, 26, 25, 25, 24, 24, 24],
    },
    customerRating: {
      current: 4.8,
      count: 142,
      trend: [4.6, 4.7, 4.7, 4.8, 4.8, 4.8, 4.8, 4.8],
    },
    earnings: {
      last7Days: 580.50,
      last30Days: 2340.75,
      last90Days: 6820.30,
      trend: [245, 265, 230, 310, 240, 275, 300, 310],
    },
    performance: {
      deliveredCount: 142,
      failedCount: 4,
      returnedCount: 2,
      cancelledCount: 1,
    },
  };

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: 'Your Performance' }} />

      {/* Time Range Filter */}
      <View style={styles.timeRangeContainer}>
        {(['7', '30', '90'] as const).map((range) => (
          <View
            key={range}
            style={[
              styles.timeRangeBtn,
              { backgroundColor: timeRange === range ? t.primary : t.surfaceVariant },
            ]}
          >
            <Typography
              variant="caption"
              weight="bold"
              color={timeRange === range ? '#fff' : t.text}
            >
              {range}d
            </Typography>
          </View>
        ))}
      </View>

      {/* SLA Score */}
      <Panel title="On-Time Performance">
        <View style={styles.row}>
          <MetricCard
            label="SLA Score"
            value={`${analytics.slaScore.current}%`}
            color={analytics.slaScore.current >= 90 ? 'success' : 'warning'}
          />
          <MetricCard
            label="Target"
            value="85%"
            color="accent"
          />
        </View>
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          % of deliveries picked up and delivered on time. Affects job priority and earnings.
        </Typography>
      </Panel>

      {/* Pickup & Delivery Rates */}
      <Panel title="Delivery Reliability">
        <View style={styles.row}>
          <MetricCard
            label="On-Time Pickups"
            value={`${analytics.onTimePickupRate.current}%`}
            color="success"
          />
          <MetricCard
            label="Completed"
            value={`${analytics.completionRate.current}%`}
            color="success"
          />
        </View>
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Pickup time is measured from when you arrive at the store. Completion includes successful delivers and returns.
        </Typography>
      </Panel>

      {/* Delivery Time */}
      <Panel title="Delivery Speed">
        <View style={styles.row}>
          <MetricCard
            label="Avg Delivery Time"
            value={`${analytics.avgDeliveryTime.current}`}
            unit=" min"
            color="accent"
          />
        </View>
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Average time from pickup to delivery (not including travel). Faster is better—more jobs per day.
        </Typography>
      </Panel>

      {/* Customer Rating */}
      {analytics.customerRating.count > 0 && (
        <Panel title="Customer Satisfaction">
          <View style={styles.row}>
            <MetricCard
              label="Rating"
              value={`${analytics.customerRating.current.toFixed(1)}★`}
              color={analytics.customerRating.current >= 4.5 ? 'success' : 'warning'}
            />
            <MetricCard
              label="From Reviews"
              value={analytics.customerRating.count}
              color="accent"
            />
          </View>
          <Typography variant="caption" color={t.textSecondary} style={styles.note}>
            Higher ratings improve job priority. Treat customers with respect—it impacts your earnings.
          </Typography>
        </Panel>
      )}

      {/* Earnings */}
      <Panel title="Earnings">
        <View style={styles.row}>
          <MetricCard
            label="Last 30 Days"
            value={`$${analytics.earnings.last30Days.toFixed(2)}`}
            color="success"
          />
        </View>
        <Typography variant="caption" color={t.textSecondary} style={styles.note}>
          Your net earnings after Kuwana commission (15%) and delivery insurance.
        </Typography>
      </Panel>

      {/* Performance Summary */}
      <Panel title="30-Day Summary">
        <View style={styles.summaryGrid}>
          <SummaryItem
            icon={CheckCircle2}
            label="Delivered"
            value={analytics.performance.deliveredCount}
            color={t.success}
          />
          <SummaryItem
            icon={TrendingDown}
            label="Failed"
            value={analytics.performance.failedCount}
            color={t.error}
          />
          <SummaryItem
            icon={TrendingUp}
            label="Returned"
            value={analytics.performance.returnedCount}
            color={t.warning}
          />
          <SummaryItem
            icon={AlertTriangle}
            label="Cancelled"
            value={analytics.performance.cancelledCount}
            color={t.error}
          />
        </View>
      </Panel>

      {/* Tips */}
      <Panel title="💡 Performance Tips">
        <View style={styles.tipsList}>
          {analytics.slaScore.current < 85 && (
            <Tip
              title="Improve your SLA"
              body="Being late on pickups/deliveries reduces your job priority. Set reminders and leave early."
              color={t.error}
            />
          )}
          {analytics.completionRate.current < 95 && (
            <Tip
              title="Reduce failed deliveries"
              body="Too many failed attempts lower your reputation. Confirm addresses with customers beforehand."
              color={t.warning}
            />
          )}
          {analytics.customerRating.current < 4.5 && (
            <Tip
              title="Boost your rating"
              body="Treat customers professionally. Safe, on-time deliveries = better ratings = more jobs."
              color={t.warning}
            />
          )}
          {analytics.slaScore.current >= 90 && analytics.customerRating.current >= 4.7 && (
            <Tip
              title="Great performance!"
              body="Your metrics are excellent. You'll receive priority job access and bonus opportunities."
              color={t.success}
            />
          )}
        </View>
      </Panel>
    </ScrollView>
  );
}

function SummaryItem({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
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
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  timeRangeContainer: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  timeRangeBtn: { flex: 1, paddingVertical: 8, borderRadius: radius.md, alignItems: 'center' },
  row: { flexDirection: 'row', gap: spacing.sm },
  note: { marginTop: spacing.sm, fontStyle: 'italic' },
  summaryGrid: { gap: spacing.sm },
  summaryItem: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: spacing.xs },
  tipsList: { gap: spacing.sm },
  tip: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
});
