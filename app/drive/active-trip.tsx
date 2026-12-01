import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert } from 'react-native';
import { Stack } from 'expo-router';
import { MapPin, Phone, MessageCircle, AlertTriangle, CheckCircle2, Clock, Camera } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { radius, spacing } from '@/src/theme/spacing';

// PHASE 3: Active Trip Management - Step-by-Step
export default function ActiveTrip() {
  const t = useMarketTheme();
  const [step, setStep] = useState<'store' | 'pickup-pin' | 'transit' | 'delivery' | 'complete'>('store');
  const [pinInput, setPinInput] = useState('');
  const [failureReason, setFailureReason] = useState<string | null>(null);

  // Mock data
  const trip = {
    id: 'JOB-001',
    store: { name: 'Borrowmart', phone: '+263 71 123 4567', distance: '1.2 km away' },
    customer: { name: 'Mary Johnson', phone: '+263 77 987 6543', address: 'No. 45 Main St, Eastlea' },
    items: 'Books (3 units)',
    payout: '$8.50',
    pickupPin: '4729',
    collateralLocked: '$15.00',
  };

  const steps = [
    { key: 'store', label: 'Go to store', icon: MapPin },
    { key: 'pickup-pin', label: 'Verify PIN', icon: Clock },
    { key: 'transit', label: 'In transit', icon: Phone },
    { key: 'delivery', label: 'At location', icon: MapPin },
    { key: 'complete', label: 'Complete', icon: CheckCircle2 },
  ];

  const currentStepIndex = steps.findIndex((s) => s.key === step);
  const progress = ((currentStepIndex + 1) / steps.length) * 100;

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
      <Stack.Screen options={{ title: 'Active Delivery' }} />

      {/* PROGRESS BAR - PHASE 3 */}
      <View style={[styles.progressBar, { backgroundColor: t.border }]}>
        <View style={[styles.progressFill, { backgroundColor: t.primary, width: `${progress}%` }]} />
      </View>

      {/* STEP INDICATORS - PHASE 3 */}
      <View style={styles.stepIndicators}>
        {steps.map((s, i) => {
          const Icon = s.icon;
          const isActive = step === s.key;
          const isDone = i < currentStepIndex;

          return (
            <View key={s.key} style={styles.stepItem}>
              <View
                style={[
                  styles.stepDot,
                  {
                    backgroundColor: isDone ? t.success : isActive ? t.primary : t.border,
                  },
                ]}
              >
                <Icon size={16} color={isDone || isActive ? '#fff' : t.textSecondary} />
              </View>
              <Typography
                variant="caption"
                color={isActive ? t.primary : isDone ? t.success : t.textSecondary}
                weight={isActive ? 'bold' : undefined}
              >
                {s.label}
              </Typography>
            </View>
          );
        })}
      </View>

      {/* STORE DETAILS */}
      <Panel title="Pick up from">
        <View style={styles.inline}>
          <MapPin size={16} color={t.accent} />
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="bold">{trip.store.name}</Typography>
            <Typography variant="caption" color={t.textSecondary}>{trip.store.distance}</Typography>
          </View>
        </View>
        <View style={styles.actionRow}>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: t.surfaceVariant }]}>
            <Phone size={16} color={t.accent} />
            <Typography variant="caption" weight="semibold">Call</Typography>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: t.surfaceVariant }]}>
            <MessageCircle size={16} color={t.accent} />
            <Typography variant="caption" weight="semibold">Message</Typography>
          </TouchableOpacity>
        </View>
      </Panel>

      {/* STEP: PICKUP PIN VERIFICATION - PHASE 3 */}
      {step === 'pickup-pin' && (
        <Panel title="Verify pickup PIN">
          <Typography variant="bodySm" color={t.textSecondary} style={{ marginBottom: spacing.md }}>
            Enter the PIN the store packer gave you to confirm order pickup.
          </Typography>
          <TextInput
            style={[styles.pinInput, { borderColor: t.border, color: t.text }]}
            placeholder="Enter 4-digit PIN"
            value={pinInput}
            onChangeText={setPinInput}
            keyboardType="number-pad"
            maxLength={4}
            placeholderTextColor={t.textSecondary}
          />
          <Button
            label="Confirm & Proceed"
            onPress={() => setStep('transit')}
            disabled={pinInput.length !== 4}
            style={{ marginTop: spacing.md }}
          />
        </Panel>
      )}

      {/* STEP: IN TRANSIT - PHASE 3 */}
      {step === 'transit' && (
        <Panel title="Deliver to">
          <View style={styles.inline}>
            <MapPin size={16} color={t.accent} />
            <View style={styles.flex}>
              <Typography variant="bodySm" weight="bold">{trip.customer.name}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{trip.customer.address}</Typography>
              <Typography variant="caption" color={t.textSecondary}>ETA: 8 minutes</Typography>
            </View>
          </View>
          <View style={styles.actionRow}>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: t.surfaceVariant }]}>
              <Phone size={16} color={t.accent} />
              <Typography variant="caption" weight="semibold">Call</Typography>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.actionBtn, { backgroundColor: t.surfaceVariant }]}>
              <MessageCircle size={16} color={t.accent} />
              <Typography variant="caption" weight="semibold">Message</Typography>
            </TouchableOpacity>
          </View>
          <Button label="Arrived at location" onPress={() => setStep('delivery')} style={{ marginTop: spacing.md }} />
        </Panel>
      )}

      {/* STEP: DELIVERY - PHASE 3 */}
      {step === 'delivery' && !failureReason && (
        <Panel title="Complete delivery">
          <Typography variant="bodySm" color={t.textSecondary} style={{ marginBottom: spacing.md }}>
            Enter the collection PIN the customer should provide. If delivery fails, tap below.
          </Typography>
          <TextInput
            style={[styles.pinInput, { borderColor: t.border, color: t.text }]}
            placeholder="Collection PIN"
            value={pinInput}
            onChangeText={setPinInput}
            keyboardType="number-pad"
            maxLength={6}
            placeholderTextColor={t.textSecondary}
          />
          <Button
            label="Confirm Delivery"
            onPress={() => setStep('complete')}
            disabled={pinInput.length < 4}
            style={{ marginTop: spacing.md }}
          />
          <TouchableOpacity
            onPress={() => setFailureReason('customer_unavailable')}
            style={[styles.failureBtn, { backgroundColor: t.error + '15', borderColor: t.error }]}
          >
            <AlertTriangle size={16} color={t.error} />
            <Typography variant="bodySm" weight="semibold" color={t.error}>Report issue</Typography>
          </TouchableOpacity>
        </Panel>
      )}

      {/* STEP: FAILURE WORKFLOW - PHASE 3 */}
      {failureReason && (
        <Panel title="Delivery issue">
          <TouchableOpacity style={[styles.reasonBtn, { backgroundColor: t.surfaceVariant }]}>
            <Typography variant="bodySm" weight="semibold">Customer unavailable</Typography>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.reasonBtn, { backgroundColor: t.surfaceVariant }]}>
            <Typography variant="bodySm" weight="semibold">Address not found</Typography>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.reasonBtn, { backgroundColor: t.surfaceVariant }]}>
            <Typography variant="bodySm" weight="semibold">Customer refused</Typography>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.reasonBtn, { backgroundColor: t.error + '15', borderColor: t.error }]}>
            <Camera size={16} color={t.error} />
            <Typography variant="bodySm" weight="semibold" color={t.error}>Take photo & return</Typography>
          </TouchableOpacity>
        </Panel>
      )}

      {/* ORDER DETAILS - PHASE 3 */}
      <Panel title="Order details">
        <View style={styles.detailRow}>
          <Typography variant="caption" color={t.textSecondary}>Items</Typography>
          <Typography variant="bodySm" weight="semibold">{trip.items}</Typography>
        </View>
        <View style={styles.detailRow}>
          <Typography variant="caption" color={t.textSecondary}>Collateral locked</Typography>
          <Typography variant="bodySm" weight="semibold" color={t.warning}>{trip.collateralLocked}</Typography>
        </View>
        <View style={styles.detailRow}>
          <Typography variant="caption" color={t.textSecondary}>Your payout</Typography>
          <Typography variant="bodySm" weight="semibold" color={t.success}>{trip.payout}</Typography>
        </View>
      </Panel>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
  progressBar: { height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%' },
  stepIndicators: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginVertical: spacing.md },
  stepItem: { alignItems: 'center', gap: spacing.xs },
  stepDot: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  flex: { flex: 1 },
  actionRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md },
  actionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs, borderRadius: radius.md, paddingVertical: spacing.md },
  pinInput: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, fontSize: 18, fontWeight: '600' },
  failureBtn: { borderWidth: 1, borderRadius: radius.md, padding: spacing.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, marginTop: spacing.md },
  reasonBtn: { borderRadius: radius.md, padding: spacing.md, marginBottom: spacing.sm, borderWidth: 1, borderColor: 'transparent' },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: spacing.sm },
});
