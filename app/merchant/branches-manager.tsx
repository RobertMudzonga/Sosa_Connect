import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { Stack, useRouter } from 'expo-router';
import { MapPin, Clock, AlertCircle, CheckCircle2, AlertTriangle } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useMyBranches, useUpdateBranch, StoreBranch } from '@/src/hooks/useMerchant';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

export default function BranchManagement() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data: branches, isLoading, error, refetch, isRefetching } = useMyBranches();
  const updateBranch = useUpdateBranch();
  const [expandedId, setExpandedId] = useState<string | null>(null);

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

  const allBranches = branches ?? [];
  const openNow = allBranches.filter((b) => b.isOpenNow && b.isActive).length;
  const paused = allBranches.filter((b) => b.isPaused).length;

  const handleTogglePause = async (branch: StoreBranch) => {
    try {
      await updateBranch.mutateAsync({
        id: branch.id,
        isPaused: !branch.isPaused,
      });
      notify(
        branch.isPaused ? 'Branch reopened' : 'Branch paused',
        `${branch.name} orders are now ${branch.isPaused ? 'accepted' : 'paused'}`
      );
    } catch (e) {
      notify('Could not update', getErrorMessage(e));
    }
  };

  const handleToggleActive = async (branch: StoreBranch) => {
    try {
      await updateBranch.mutateAsync({
        id: branch.id,
        isActive: !branch.isActive,
      });
      notify(
        branch.isActive ? 'Branch closed' : 'Branch opened',
        `${branch.name} is now ${branch.isActive ? 'closed' : 'open'}`
      );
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
      <Stack.Screen options={{ title: 'Store Branches' }} />

      {/* Summary */}
      <Panel>
        <View style={styles.summaryRow}>
          <View style={styles.summaryItem}>
            <Typography variant="caption" color={t.textSecondary}>Total branches</Typography>
            <Typography variant="h2" weight="bold" color={t.accent}>{allBranches.length}</Typography>
          </View>
          <View style={styles.summaryItem}>
            <Typography variant="caption" color={t.textSecondary}>Open now</Typography>
            <Typography variant="h2" weight="bold" color={t.success}>{openNow}</Typography>
          </View>
          <View style={styles.summaryItem}>
            <Typography variant="caption" color={t.textSecondary}>Paused</Typography>
            <Typography variant="h2" weight="bold" color={paused > 0 ? t.warning : t.textSecondary}>{paused}</Typography>
          </View>
        </View>
      </Panel>

      {/* Branches */}
      {allBranches.map((branch) => (
        <BranchCard
          key={branch.id}
          branch={branch}
          isExpanded={expandedId === branch.id}
          onToggleExpand={() => setExpandedId(expandedId === branch.id ? null : branch.id)}
          onTogglePause={() => handleTogglePause(branch)}
          onToggleActive={() => handleToggleActive(branch)}
          onEdit={() => router.push(`/merchant/branch?id=${branch.id}`)}
          isLoading={updateBranch.isPending}
          theme={t}
        />
      ))}

      <Button
        label="Add a branch"
        onPress={() => router.push('/merchant/branch')}
      />
    </ScrollView>
  );
}

function BranchCard({
  branch,
  isExpanded,
  onToggleExpand,
  onTogglePause,
  onToggleActive,
  onEdit,
  isLoading,
  theme,
}: {
  branch: StoreBranch;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onTogglePause: () => void;
  onToggleActive: () => void;
  onEdit: () => void;
  isLoading: boolean;
  theme: any;
}) {
  const statusColor = !branch.isActive
    ? theme.error
    : branch.isPaused
      ? theme.warning
      : branch.isOpenNow
        ? theme.success
        : theme.textSecondary;

  const statusLabel = !branch.isActive
    ? 'Closed'
    : branch.isPaused
      ? 'Paused'
      : branch.isOpenNow
        ? 'Open now'
        : 'Closed (opens later)';

  const StatusIcon = !branch.isActive
    ? AlertTriangle
    : branch.isPaused
      ? AlertCircle
      : branch.isOpenNow
        ? CheckCircle2
        : Clock;

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.border }]}>
      {/* Header */}
      <TouchableOpacity
        onPress={onToggleExpand}
        style={styles.cardHeader}
        activeOpacity={0.7}
      >
        <View style={styles.flex}>
          <Typography variant="bodySm" weight="bold">{branch.name}</Typography>
          <View style={styles.inline}>
            <StatusIcon size={14} color={statusColor} />
            <Typography variant="caption" color={statusColor}>{statusLabel}</Typography>
          </View>
        </View>
        <StatusIcon size={20} color={statusColor} />
      </TouchableOpacity>

      {/* Quick Actions Row */}
      <View style={styles.quickActions}>
        <TouchableOpacity
          onPress={onTogglePause}
          disabled={isLoading || !branch.isActive}
          style={[
            styles.quickActionBtn,
            {
              backgroundColor: branch.isPaused ? theme.warning + '20' : theme.surfaceVariant,
              borderColor: branch.isPaused ? theme.warning : 'transparent',
            },
          ]}
        >
          <Typography variant="caption" weight="semibold" color={branch.isPaused ? theme.warning : theme.text}>
            {branch.isPaused ? 'Resume' : 'Pause'}
          </Typography>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onToggleActive}
          disabled={isLoading}
          style={[
            styles.quickActionBtn,
            {
              backgroundColor: !branch.isActive ? theme.error + '20' : theme.surfaceVariant,
              borderColor: !branch.isActive ? theme.error : 'transparent',
            },
          ]}
        >
          <Typography variant="caption" weight="semibold" color={!branch.isActive ? theme.error : theme.text}>
            {branch.isActive ? 'Close' : 'Reopen'}
          </Typography>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={onEdit}
          style={[styles.quickActionBtn, { backgroundColor: theme.surfaceVariant }]}
        >
          <Typography variant="caption" weight="semibold">Edit</Typography>
        </TouchableOpacity>
      </View>

      {/* Location & Info */}
      <View style={styles.inline}>
        <MapPin size={14} color={theme.textSecondary} />
        <Typography variant="caption" color={theme.textSecondary} style={styles.flex}>
          {branch.suburb?.name || branch.city.name}
        </Typography>
      </View>

      {/* Expanded Details */}
      {isExpanded && (
        <View style={[styles.details, { borderTopColor: theme.border }]}>
          <DetailRow label="Branch code" value={branch.code} />
          <DetailRow label="Address" value={branch.address} />
          {branch.landmark && <DetailRow label="Landmark" value={branch.landmark} />}
          <DetailRow label="Phone" value={branch.phone || '—'} />
          <DetailRow label="Prep time" value={`${branch.defaultPrepTimeMins} min`} />
          {branch.activeOfferCount > 0 && (
            <DetailRow label="Active offers" value={String(branch.activeOfferCount)} />
          )}
          <DetailRow
            label="Hours"
            value={formatHours(branch.operatingHours)}
          />
          {!branch.isActive && (
            <View style={[styles.alert, { backgroundColor: theme.error + '15', borderColor: theme.error }]}>
              <AlertTriangle size={14} color={theme.error} />
              <Typography variant="caption" color={theme.error} style={styles.flex}>
                This branch is closed. Orders won’t go here.
              </Typography>
            </View>
          )}
          {branch.isPaused && (
            <View style={[styles.alert, { backgroundColor: theme.warning + '15', borderColor: theme.warning }]}>
              <AlertCircle size={14} color={theme.warning} />
              <Typography variant="caption" color={theme.warning} style={styles.flex}>
                This branch is paused. New orders will go to other branches.
              </Typography>
            </View>
          )}
        </View>
      )}
    </View>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  const t = useMarketTheme();
  return (
    <View style={styles.detailRow}>
      <Typography variant="caption" color={t.textSecondary} style={styles.flex}>{label}</Typography>
      <Typography variant="caption" weight="semibold" style={styles.flex}>{value}</Typography>
    </View>
  );
}

/** One line for a branch's week. No hours at all means it never opens (orders can't be placed). */
function formatHours(hours: Partial<Record<string, [string, string][]>> | null | undefined): string {
  const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
  const label: Record<string, string> = { mon: 'Mon', tue: 'Tue', wed: 'Wed', thu: 'Thu', fri: 'Fri', sat: 'Sat', sun: 'Sun' };
  const text = (d: string) => (hours?.[d]?.length ? hours[d]!.map(([a, b]) => `${a}–${b}`).join(', ') : 'closed');
  const open = days.filter((d) => hours?.[d]?.length);
  if (!open.length) return 'No opening hours set: buyers can’t order. Edit the branch to add them.';
  // Group consecutive days with the same hours: "Mon–Fri 08:00–17:00 · Sat 08:00–13:00 · Sun closed"
  const groups: { from: string; to: string; hours: string }[] = [];
  for (const d of days) {
    const h = text(d);
    const last = groups[groups.length - 1];
    if (last && last.hours === h) last.to = d;
    else groups.push({ from: d, to: d, hours: h });
  }
  if (groups.length === 1) return `Every day ${groups[0].hours}`;
  return groups.map((g) => `${label[g.from]}${g.to !== g.from ? `–${label[g.to]}` : ''} ${g.hours}`).join(' · ');
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-around' },
  summaryItem: { alignItems: 'center', gap: spacing.xs },
  flex: { flex: 1 },
  card: { borderWidth: 1, borderRadius: radius.lg, overflow: 'hidden' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md, gap: spacing.md },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  quickActions: { flexDirection: 'row', gap: spacing.xs, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  quickActionBtn: { flex: 1, paddingVertical: 8, borderRadius: radius.md, alignItems: 'center', borderWidth: 1, borderColor: 'transparent' },
  details: { paddingTop: spacing.md, borderTopWidth: 1, gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  alert: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, marginTop: spacing.sm },
});
