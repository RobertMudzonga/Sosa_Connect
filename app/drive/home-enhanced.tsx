import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, Switch, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { MapPin, AlertCircle, Wallet, TrendingUp, ChevronRight, Clock, Package, AlertTriangle } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { radius, spacing } from '@/src/theme/spacing';

// PHASE 1: Enhanced Driver Home & Status Management
export default function DriveHomeEnhanced() {
  const t = useMarketTheme();
  const router = useRouter();
  const [isOnline, setIsOnline] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const onRefresh = () => {
    setIsRefreshing(true);
    setTimeout(() => setIsRefreshing(false), 1000);
  };

  // Mock data
  const driver = {
    name: 'John Mupeta',
    slaScore: 92,
    ratingAvg: 4.8,
    kycStatus: 'APPROVED',
  };

  const wallet = {
    availableUsd: 245.50,
    lockedUsd: 85.30,
    maxCapacityUsd: 500,
  };

  const jobs = {
    available: 5,
    active: 1,
  };

  const collateralUsage = (wallet.lockedUsd / wallet.maxCapacityUsd) * 100;
  const collateralWarning = collateralUsage > 80;

  return (
    <ScrollView
      style={{ backgroundColor: t.background }}
      contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={t.accent} />}
    >
      {/* STATUS BAR - PHASE 1 */}
      <View style={[styles.statusBar, { backgroundColor: isOnline ? t.success + '15' : t.surfaceVariant }]}>
        <View style={styles.flex}>
          <View style={styles.inline}>
            <View style={[styles.statusDot, { backgroundColor: isOnline ? t.success : t.textSecondary }]} />
            <Typography variant="bodySm" weight="bold" color={isOnline ? t.success : t.textSecondary}>
              {isOnline ? 'Online' : 'Offline'}
            </Typography>
          </View>
          <Typography variant="caption" color={t.textSecondary}>
            {isOnline ? `${jobs.available} jobs nearby` : 'Go online to see jobs'}
          </Typography>
        </View>
        <Switch value={isOnline} onValueChange={setIsOnline} />
      </View>

      {/* 3-STAT DASHBOARD - PHASE 1 */}
      <View style={styles.statsRow}>
        <StatCard
          label="Available"
          value={`$${wallet.availableUsd.toFixed(2)}`}
          subtext="Ready to withdraw"
          color={t.success}
          onPress={() => router.push('/drive/wallet')}
        />
        <StatCard
          label="Locked"
          value={`$${wallet.lockedUsd.toFixed(2)}`}
          subtext={`${collateralUsage.toFixed(0)}% capacity`}
          color={collateralWarning ? t.error : t.warning}
          onPress={() => router.push('/drive/wallet')}
        />
        <StatCard
          label="SLA Score"
          value={`${driver.slaScore}%`}
          subtext="On-time rate"
          color={driver.slaScore >= 90 ? t.success : t.warning}
          onPress={() => router.push('/drive/performance')}
        />
      </View>

      {/* ALERTS - PHASE 1 */}
      {jobs.active > 0 && (
        <TouchableOpacity
          onPress={() => router.push('/drive/active')}
          style={[styles.alert, { backgroundColor: t.accent + '15', borderColor: t.accent }]}
          activeOpacity={0.7}
        >
          <Package size={18} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="bold">
              {jobs.active} active trip
            </Typography>
            <Typography variant="caption" color={t.textSecondary}>
              Tap to continue delivery
            </Typography>
          </View>
          <ChevronRight size={18} color={t.accent} />
        </TouchableOpacity>
      )}

      {collateralWarning && (
        <View style={[styles.alert, { backgroundColor: t.error + '15', borderColor: t.error }]}>
          <AlertTriangle size={18} color={t.error} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="bold">Collateral nearly full</Typography>
            <Typography variant="caption" color={t.textSecondary}>
              Can't claim high-value COD jobs. Complete deliveries to unlock.
            </Typography>
          </View>
        </View>
      )}

      {driver.kycStatus !== 'APPROVED' && (
        <View style={[styles.alert, { backgroundColor: t.warning + '15', borderColor: t.warning }]}>
          <AlertCircle size={18} color={t.warning} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="bold">KYC verification pending</Typography>
            <Typography variant="caption" color={t.textSecondary}>
              Your documents are being reviewed.
            </Typography>
          </View>
        </View>
      )}

      {/* JOB BOARD PREVIEW - PHASE 1 */}
      <Panel title={`Available jobs (${jobs.available})`}>
        {!isOnline ? (
          <Typography variant="bodySm" color={t.textSecondary} align="center">
            Go online to see jobs in your area.
          </Typography>
        ) : (
          <>
            <TouchableOpacity onPress={() => router.push('/drive/job/JOB1')} style={[styles.jobCard, { backgroundColor: t.surfaceVariant }]}>
              <View style={styles.flex}>
                <Typography variant="bodySm" weight="bold">DEL-2024-001</Typography>
                <View style={styles.inline}>
                  <MapPin size={12} color={t.textSecondary} />
                  <Typography variant="caption" color={t.textSecondary}>2.5 km • $8.50 payout</Typography>
                </View>
                <Typography variant="caption" color={t.textSecondary}>Borrowmart → Eastlea</Typography>
              </View>
              <Typography variant="caption" weight="bold" color={t.accent}>Claim</Typography>
            </TouchableOpacity>

            <TouchableOpacity onPress={() => router.push('/drive/jobs')} style={[styles.seeMore, { borderColor: t.border }]}>
              <Typography variant="bodySm" weight="semibold" color={t.accent}>See all {jobs.available} jobs</Typography>
              <ChevronRight size={16} color={t.accent} />
            </TouchableOpacity>
          </>
        )}
      </Panel>

      {/* QUICK ACTIONS - PHASE 1 */}
      <Panel title="Quick Actions">
        <View style={styles.actionGrid}>
          <ActionButton label="Wallet" icon={Wallet} onPress={() => router.push('/drive/wallet')} theme={t} />
          <ActionButton label="History" icon={Clock} onPress={() => router.push('/drive/history')} theme={t} />
          <ActionButton label="Performance" icon={TrendingUp} onPress={() => router.push('/drive/performance')} theme={t} />
          <ActionButton label="Profile" icon={Package} onPress={() => router.push('/drive/profile')} theme={t} />
        </View>
      </Panel>

      <Typography variant="caption" color={t.textSecondary} align="center" style={{ marginTop: spacing.lg }}>
        {driver.name} • v1.0.0
      </Typography>
    </ScrollView>
  );
}

function StatCard({ label, value, subtext, color, onPress }: { label: string; value: string; subtext: string; color: string; onPress?: () => void }) {
  const t = useMarketTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.statCard, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
      <Typography variant="h2" weight="bold" color={color}>{value}</Typography>
      <Typography variant="caption" color={t.textSecondary}>{subtext}</Typography>
    </TouchableOpacity>
  );
}

function ActionButton({ label, icon: Icon, onPress, theme }: { label: string; icon: any; onPress: () => void; theme: any }) {
  return (
    <TouchableOpacity onPress={onPress} style={[styles.actionBtn, { backgroundColor: theme.surfaceVariant }]}>
      <Icon size={20} color={theme.accent} />
      <Typography variant="caption" weight="semibold" align="center">{label}</Typography>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  statusBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  statusDot: { width: 8, height: 8, borderRadius: 4 },
  statsRow: { flexDirection: 'row', gap: spacing.sm },
  statCard: { flex: 1, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs },
  alert: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  jobCard: { borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md, marginBottom: spacing.sm },
  seeMore: { borderTopWidth: 1, paddingTop: spacing.md, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs },
  actionGrid: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  actionBtn: { flex: 1, minWidth: '48%', borderRadius: radius.md, padding: spacing.md, alignItems: 'center', gap: spacing.xs },
});
