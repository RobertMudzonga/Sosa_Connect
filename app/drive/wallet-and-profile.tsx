import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Stack } from 'expo-router';
import { TrendingUp, TrendingDown, AlertCircle, CheckCircle2, Shield, Phone } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { radius, spacing } from '@/src/theme/spacing';

// PHASE 4: Wallet, Collateral & Earnings
export function WalletScreen() {
  const t = useMarketTheme();

  const wallet = {
    totalBalance: 330.80,
    availableUsd: 245.50,
    lockedUsd: 85.30,
    maxCapacityUsd: 500,
    holdHours: 48,
  };

  const earnings = {
    last7Days: 580.50,
    last30Days: 2340.75,
    last90Days: 6820.30,
  };

  const transactions = [
    { date: '2024-12-01', type: 'DELIVERY_EARNING', amount: 8.50, description: 'Borrowmart → Eastlea', status: 'posted' },
    { date: '2024-11-30', type: 'DELIVERY_EARNING', amount: 12.30, description: 'Store XYZ → Westlea', status: 'posted' },
    { date: '2024-11-29', type: 'COLLATERAL_LOCK', amount: -15.00, description: 'Locked for delivery JOB-456', status: 'pending' },
  ];

  const collateralUsage = (wallet.lockedUsd / wallet.maxCapacityUsd) * 100;

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: 'Wallet & Earnings' }} />

      {/* COLLATERAL LOCKUP - PHASE 4 */}
      <Panel title="Float Balance">
        <View style={styles.balanceRow}>
          <View style={styles.flex}>
            <Typography variant="caption" color={t.textSecondary}>Available to withdraw</Typography>
            <Typography variant="h2" weight="bold" color={t.success}>${wallet.availableUsd.toFixed(2)}</Typography>
          </View>
          <Button label="Withdraw" size="sm" onPress={() => {}} />
        </View>

        <View style={[styles.collateralGauge, { borderColor: t.border }]}>
          <View style={styles.gaugeRow}>
            <Typography variant="caption" color={t.textSecondary}>Locked in deliveries</Typography>
            <Typography variant="caption" weight="bold" color={t.warning}>${wallet.lockedUsd.toFixed(2)} ({collateralUsage.toFixed(0)}%)</Typography>
          </View>
          <View style={[styles.gaugeBar, { backgroundColor: t.border }]}>
            <View style={[styles.gaugeFill, { backgroundColor: collateralUsage > 80 ? t.error : t.warning, width: `${collateralUsage}%` }]} />
          </View>
          <View style={styles.gaugeRow}>
            <Typography variant="caption" color={t.textSecondary}>Max capacity</Typography>
            <Typography variant="caption" color={t.textSecondary}>${wallet.maxCapacityUsd.toFixed(2)}</Typography>
          </View>
        </View>

        {collateralUsage > 80 && (
          <View style={[styles.warning, { backgroundColor: t.error + '15', borderColor: t.error }]}>
            <AlertCircle size={14} color={t.error} />
            <Typography variant="caption" color={t.error}>Can't claim high-value jobs. Complete deliveries to unlock.</Typography>
          </View>
        )}
      </Panel>

      {/* EARNINGS - PHASE 4 */}
      <Panel title="Earnings">
        <View style={styles.earningsGrid}>
          <EarningCard label="Last 7 days" value={`$${earnings.last7Days.toFixed(2)}`} />
          <EarningCard label="Last 30 days" value={`$${earnings.last30Days.toFixed(2)}`} />
          <EarningCard label="All-time" value={`$${earnings.last90Days.toFixed(2)}`} />
        </View>
      </Panel>

      {/* TRANSACTION HISTORY - PHASE 4 */}
      <Panel title="Transaction History">
        {transactions.map((tx, i) => (
          <TouchableOpacity key={i} style={[styles.transaction, { borderBottomColor: t.border }]}>
            <View style={[styles.txIcon, { backgroundColor: tx.type === 'DELIVERY_EARNING' ? t.success + '15' : t.warning + '15' }]}>
              {tx.type === 'DELIVERY_EARNING' ? (
                <TrendingUp size={16} color={t.success} />
              ) : (
                <TrendingDown size={16} color={t.warning} />
              )}
            </View>
            <View style={styles.flex}>
              <Typography variant="bodySm" weight="semibold">{tx.description}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{tx.date}</Typography>
            </View>
            <Typography variant="bodySm" weight="bold" color={tx.type === 'DELIVERY_EARNING' ? t.success : t.warning}>
              {tx.type === 'DELIVERY_EARNING' ? '+' : ''}{tx.amount.toFixed(2)}
            </Typography>
          </TouchableOpacity>
        ))}
      </Panel>

      {/* PAYOUT INFO - PHASE 4 */}
      <Panel title="Payouts">
        <Typography variant="bodySm" color={t.textSecondary} style={{ marginBottom: spacing.md }}>
          Earnings are held for {wallet.holdHours} hours after delivery to allow for returns. After that, you can request a payout.
        </Typography>
        <Button label="Request Payout" onPress={() => {}} variant="outline" />
      </Panel>
    </ScrollView>
  );
}

function EarningCard({ label, value }: { label: string; value: string }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.earningCard, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
      <Typography variant="h3" weight="bold" color={t.success}>{value}</Typography>
    </View>
  );
}

// PHASE 5: Driver Profile & Safety
export function ProfileSafetyScreen() {
  const t = useMarketTheme();

  const driver = {
    name: 'John Mupeta',
    email: 'john@example.com',
    phone: '+263 71 123 4567',
    kycStatus: 'APPROVED',
    slaScore: 92,
    ratingAvg: 4.8,
    vehicleClass: 'CAR',
    licenseStatus: 'Valid until 2025-12-31',
    insuranceStatus: 'Active until 2025-06-30',
    emergencyContacts: [
      { name: 'Kuwana Emergency', phone: '+263 71 999 0000', type: 'police' },
      { name: 'Medical Emergency', phone: '+263 71 888 1111', type: 'medical' },
      { name: 'Roadside Assistance', phone: '+263 71 777 2222', type: 'assistance' },
    ],
  };

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: 'Profile & Safety' }} />

      {/* SAFETY TOOLS - PHASE 5 */}
      <Panel title="🛡️ Safety Tools">
        <TouchableOpacity style={[styles.emergencyBtn, { backgroundColor: t.error + '15', borderColor: t.error }]}>
          <AlertCircle size={20} color={t.error} />
          <Typography variant="bodySm" weight="bold" color={t.error}>Emergency (SOS)</Typography>
        </TouchableOpacity>
        <Typography variant="caption" color={t.textSecondary} style={{ marginTop: spacing.sm }}>
          Tap emergency button anytime you feel unsafe. Alert will be sent to authorities and Kuwana support.
        </Typography>
      </Panel>

      {/* EMERGENCY CONTACTS - PHASE 5 */}
      <Panel title="Emergency Contacts">
        {driver.emergencyContacts.map((contact, i) => (
          <TouchableOpacity key={i} style={[styles.contact, { borderBottomColor: t.border }]}>
            <View>
              <Typography variant="bodySm" weight="semibold">{contact.name}</Typography>
              <Typography variant="caption" color={t.accent}>{contact.phone}</Typography>
            </View>
            <TouchableOpacity style={[styles.callBtn, { backgroundColor: t.accent + '15' }]}>
              <Phone size={16} color={t.accent} />
            </TouchableOpacity>
          </TouchableOpacity>
        ))}
      </Panel>

      {/* PERFORMANCE - PHASE 5 */}
      <Panel title="Your Performance">
        <View style={styles.perfGrid}>
          <PerfItem label="SLA Score" value={`${driver.slaScore}%`} color={t.success} />
          <PerfItem label="Rating" value={`${driver.ratingAvg}★`} color={t.success} />
          <PerfItem label="KYC Status" value={driver.kycStatus} color={t.success} />
          <PerfItem label="Completion" value="97%" color={t.success} />
        </View>
      </Panel>

      {/* COMPLIANCE - PHASE 5 */}
      <Panel title="Vehicle & Compliance">
        <ComplianceRow label="License" value={driver.licenseStatus} status="valid" />
        <ComplianceRow label="Insurance" value={driver.insuranceStatus} status="active" />
        <ComplianceRow label="Vehicle Class" value={driver.vehicleClass} status="valid" />
      </Panel>

      {/* ACCOUNT SETTINGS - PHASE 5 */}
      <Panel title="Account">
        <TouchableOpacity style={[styles.settingRow, { borderBottomColor: t.border }]}>
          <View>
            <Typography variant="bodySm" weight="semibold">Name</Typography>
            <Typography variant="caption" color={t.textSecondary}>{driver.name}</Typography>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.settingRow, { borderBottomColor: t.border }]}>
          <View>
            <Typography variant="bodySm" weight="semibold">Email</Typography>
            <Typography variant="caption" color={t.textSecondary}>{driver.email}</Typography>
          </View>
        </TouchableOpacity>
        <TouchableOpacity style={styles.settingRow}>
          <View>
            <Typography variant="bodySm" weight="semibold">Phone</Typography>
            <Typography variant="caption" color={t.textSecondary}>{driver.phone}</Typography>
          </View>
        </TouchableOpacity>
      </Panel>

      {/* HELP - PHASE 5 */}
      <Panel>
        <Button label="Help & Support" variant="outline" onPress={() => {}} />
      </Panel>
    </ScrollView>
  );
}

function PerfItem({ label, value, color }: { label: string; value: string; color: string }) {
  const t = useMarketTheme();
  return (
    <View style={[styles.perfItem, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Typography variant="caption" color={t.textSecondary}>{label}</Typography>
      <Typography variant="h3" weight="bold" color={color}>{value}</Typography>
    </View>
  );
}

function ComplianceRow({ label, value, status }: { label: string; value: string; status: 'valid' | 'active' | 'expired' }) {
  const t = useMarketTheme();
  const statusColor = status === 'valid' || status === 'active' ? t.success : t.error;
  return (
    <View style={[styles.complianceRow, { borderBottomColor: t.border }]}>
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="semibold">{label}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{value}</Typography>
      </View>
      <CheckCircle2 size={16} color={statusColor} />
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  flex: { flex: 1 },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.md },
  collateralGauge: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, gap: spacing.sm },
  gaugeRow: { flexDirection: 'row', justifyContent: 'space-between' },
  gaugeBar: { height: 6, borderRadius: 3, overflow: 'hidden' },
  gaugeFill: { height: '100%' },
  warning: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.md },
  earningsGrid: { gap: spacing.sm },
  earningCard: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  transaction: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md, borderBottomWidth: 1 },
  txIcon: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  emergencyBtn: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  contact: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.md, borderBottomWidth: 1 },
  callBtn: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  perfGrid: { gap: spacing.sm },
  perfItem: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  complianceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.md, borderBottomWidth: 1 },
  settingRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.md, borderBottomWidth: 1 },
});
