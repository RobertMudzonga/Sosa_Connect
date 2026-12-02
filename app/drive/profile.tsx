import React from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl, Linking } from 'react-native';
import { useRouter } from 'expo-router';
import { AlertTriangle, BadgeCheck, Bell, ChevronRight, CircleCheck, CircleX, LogOut, ShieldCheck, ShoppingBag, Siren, Star } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useDriverMe } from '@/src/hooks/useDriver';
import { useDriverSummary, driverMoney } from '@/src/hooks/useDriverWorkspace';
import { signOut } from '@/src/utils/sign-out';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

const SUPPORT_EMAIL = 'support@kuwana.co.zw';
const VEHICLE: Record<string, string> = { BIKE: 'Motorbike', CAR: 'Car', BAKKIE: 'Bakkie' };
const KYC: Record<string, { label: string; tone: 'good' | 'warn' | 'bad'; text: string }> = {
  APPROVED: { label: 'Verified', tone: 'good', text: 'You’re verified and can take jobs.' },
  PENDING: { label: 'Being checked', tone: 'warn', text: 'Kuwana is checking your documents.' },
  REJECTED: { label: 'Not approved', tone: 'bad', text: 'Fix the details below and apply again.' },
  SUSPENDED: { label: 'Suspended', tone: 'bad', text: 'You can’t take jobs. Contact Kuwana support.' },
};
const DAY = 86_400_000;

/** One scorecard row: the number, a plain-language meaning, and whether it's healthy */
function Score({ label, value, meaning }: { label: string; value: number | null; meaning: string }) {
  const t = useMarketTheme();
  const color = value === null ? t.textSecondary : value >= 90 ? t.success : value >= 80 ? t.warning : t.error;
  return (
    <View style={[styles.score, { borderColor: t.border }]}>
      <View style={styles.flex}>
        <Typography variant="body" weight="semibold">{label}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{meaning}</Typography>
      </View>
      <Typography variant="h2" weight="bold" color={color}>{value === null ? '—' : `${value}%`}</Typography>
    </View>
  );
}

function Row({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  const t = useMarketTheme();
  return (
    <View style={styles.kv}>
      <Typography variant="bodySm" color={t.textSecondary} style={styles.kvKey}>{label}</Typography>
      <Typography variant="bodySm" weight="semibold" color={warn ? t.error : t.text} style={styles.flex}>{value}</Typography>
    </View>
  );
}

function Doc({ label, ok }: { label: string; ok: boolean }) {
  const t = useMarketTheme();
  const Icon = ok ? CircleCheck : CircleX;
  return (
    <View style={styles.inline}>
      <Icon size={18} color={ok ? t.success : t.error} />
      <Typography variant="bodySm">{label}: {ok ? 'on file' : 'missing'}</Typography>
    </View>
  );
}

function LinkRow({ icon: Icon, label, onPress, danger }: { icon: typeof Bell; label: string; onPress: () => void; danger?: boolean }) {
  const t = useMarketTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.link, { borderColor: t.border }]} accessibilityRole="button">
      <Icon size={22} color={danger ? t.error : t.text} />
      <Typography variant="body" weight="semibold" color={danger ? t.error : t.text} style={styles.flex}>{label}</Typography>
      {!danger && <ChevronRight size={18} color={t.textSecondary} />}
    </TouchableOpacity>
  );
}

/** Driver profile: verification, vehicle & licence, SLA scorecard and warnings, links and sign out */
export default function DriverProfileScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data: me, isLoading: meLoading } = useDriverMe();
  const { data: s, isLoading, error, refetch, isRefetching } = useDriverSummary();

  if (isLoading || meLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;
  if (!s) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <Typography color={t.textSecondary} align="center">{getErrorMessage(error, 'Couldn’t load your profile. Check your connection.')}</Typography>
        <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
      </View>
    );
  }

  const c = s.compliance;
  const kyc = KYC[c.kycStatus] ?? KYC.PENDING;
  const expiry = c.licenseExpiry ? new Date(c.licenseExpiry) : null;
  const expired = !!expiry && expiry.getTime() < Date.now();
  const expiring = !!expiry && !expired && expiry.getTime() < Date.now() + 30 * DAY;
  const missingDocs = !c.documents.id || !c.documents.license || !c.documents.selfie;
  const sla = s.sla;
  const doSignOut = async () => { await signOut(); router.replace('/(auth)/login'); };

  return (
    <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}
      refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      <View style={styles.inner}>
        <Panel>
          <View style={styles.inline}>
            <BadgeCheck size={28} color={kyc.tone === 'good' ? t.success : kyc.tone === 'warn' ? t.warning : t.error} />
            <View style={styles.flex}>
              <Typography variant="h3" weight="bold">{me?.fullName ?? 'Driver'}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{[me?.phone, me?.city?.name].filter(Boolean).join(' · ')}</Typography>
            </View>
            <Pill label={kyc.label} tone={kyc.tone} />
          </View>
          <Typography variant="bodySm">{kyc.text}</Typography>
          {!!me?.rejectionNote && <Typography variant="bodySm" color={t.error}>Kuwana’s note: {me.rejectionNote}</Typography>}
          <View style={styles.stats}>
            <View style={styles.stat}>
              <View style={styles.inline}><Star size={18} color={t.star} fill={t.star} /><Typography variant="h2" weight="bold">{s.ratingCount ? s.rating.toFixed(1) : '—'}</Typography></View>
              <Typography variant="caption" color={t.textSecondary}>{s.ratingCount ? `${s.ratingCount} rating${s.ratingCount === 1 ? '' : 's'}` : 'no ratings yet'}</Typography>
            </View>
            <View style={styles.stat}>
              <Typography variant="h2" weight="bold">{s.completedJobs}</Typography>
              <Typography variant="caption" color={t.textSecondary}>deliveries done</Typography>
            </View>
            <View style={styles.stat}>
              <Typography variant="h2" weight="bold" color={sla.score === null ? t.textSecondary : sla.score >= 90 ? t.success : sla.score >= 80 ? t.warning : t.error}>{sla.score === null ? '—' : `${sla.score}%`}</Typography>
              <Typography variant="caption" color={t.textSecondary}>SLA score</Typography>
            </View>
          </View>
        </Panel>

        {s.warnings.length > 0 && (
          <View style={[styles.warnings, { borderColor: t.error, backgroundColor: t.surface }]} accessibilityRole="alert">
            <View style={styles.inline}>
              <AlertTriangle size={20} color={t.error} />
              <Typography variant="body" weight="bold" color={t.error}>Fix these: they affect which jobs you see first</Typography>
            </View>
            {s.warnings.map((w) => <Typography key={w} variant="bodySm">• {w}</Typography>)}
          </View>
        )}

        <Panel title="Your SLA scorecard (last 30 days)">
          <Score label="On-time pickup" value={sla.onTimePickupPct} meaning="Collected from the store within 45 minutes of claiming." />
          <Score label="On-time delivery" value={sla.onTimeDeliveryPct} meaning="Delivered within the expected time for the distance (about 3 min per km plus 30 min)." />
          <Score label="Completion" value={sla.completionPct} meaning="Jobs you claimed that ended delivered. Hand-backs and jobs taken off you count against it." />
          <View style={styles.counts}>
            {[['Claimed', sla.jobs30d], ['Delivered', sla.delivered30d], ['Failed', sla.failed30d], ['Handed back', sla.handBacks30d], ['Taken off you', sla.takenOff30d]].map(([k, v]) => (
              <View key={String(k)} style={[styles.count, { backgroundColor: t.surfaceVariant }]}>
                <Typography variant="body" weight="bold">{v}</Typography>
                <Typography variant="caption" color={t.textSecondary}>{k}</Typography>
              </View>
            ))}
          </View>
          <Typography variant="caption" color={t.textSecondary}>A higher score puts you first in line for new jobs. “—” means there isn’t enough to measure yet.</Typography>
        </Panel>

        <Panel title="Vehicle & licence">
          <Row label="Vehicle" value={`${VEHICLE[c.vehicleClass] ?? c.vehicleClass}${c.vehicleReg ? ` · ${c.vehicleReg}` : ''}`} />
          {!!c.vehicleDescription && <Row label="Description" value={c.vehicleDescription} />}
          <Row label="Licence" value={c.licenseNumber ?? 'Not on file'} warn={!c.licenseNumber} />
          <Row label="Licence expiry" value={expiry ? `${expiry.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}${expired ? ' · expired' : expiring ? ' · expires soon' : ''}` : 'Not on file'} warn={expired || expiring || !expiry} />
          <Row label="Parcel limit" value={s.capacity.maxParcelValueUsd ? `Parcels worth up to ${driverMoney(s.capacity.maxParcelValueUsd)}` : 'No limit set'} />
          <Row label="Jobs at once" value={`Up to ${s.capacity.maxActiveJobs}`} />
        </Panel>

        <Panel title="Documents">
          <Doc label="National ID" ok={c.documents.id} />
          <Doc label="Driver’s licence" ok={c.documents.license} />
          <Doc label="Selfie" ok={c.documents.selfie} />
          {c.kycStatus === 'REJECTED' ? (
            <Button label="Update details and apply again" onPress={() => router.push('/drive/apply')} />
          ) : (missingDocs || expired || expiring) ? (
            <>
              <Typography variant="bodySm" color={t.textSecondary}>To add or replace a document (e.g. a renewed licence), email Kuwana support with a clear photo.</Typography>
              <Button label="Email support" variant="outline" onPress={() => Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Driver documents — ${me?.fullName ?? ''}`)}`)} />
            </>
          ) : (
            <Typography variant="caption" color={t.textSecondary}>Need to change something? Email {SUPPORT_EMAIL}.</Typography>
          )}
        </Panel>

        <Panel>
          <LinkRow icon={Siren} label="Emergency contacts" onPress={() => router.push('/emergency-contacts')} />
          <LinkRow icon={Bell} label="Notifications" onPress={() => router.push('/notifications')} />
          <LinkRow icon={ShieldCheck} label="Privacy & security" onPress={() => router.push('/security')} />
          <LinkRow icon={ShoppingBag} label="Open the shop" onPress={() => router.push('/(tabs)')} />
          <LinkRow icon={LogOut} label="Sign out" onPress={doSignOut} danger />
        </Panel>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: spacing.md, padding: spacing.lg },
  scroll: { padding: spacing.md, paddingBottom: spacing.xxl },
  inner: { gap: spacing.md, width: '100%', maxWidth: 720, alignSelf: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  stats: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs },
  stat: { flex: 1, alignItems: 'center', gap: 2 },
  warnings: { borderWidth: 2, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  score: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, minHeight: 56 },
  counts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  count: { borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6, alignItems: 'center', minWidth: 88, flexGrow: 1 },
  kv: { flexDirection: 'row', gap: spacing.sm, paddingVertical: 4 },
  kvKey: { width: 120 },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 52, borderTopWidth: StyleSheet.hairlineWidth },
});
