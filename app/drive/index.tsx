import React, { useMemo, useState } from 'react';
import { View, StyleSheet, ScrollView, ActivityIndicator, TouchableOpacity, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Bike, Car, Truck, MapPin, Store, ChevronRight, Banknote, Navigation, List, Map as MapIcon, Power, LocateOff, Lock, Clock } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { JobsMap } from '@/src/components/drive/JobsMap';
import { useDriverGps } from '@/src/components/drive/DriverChrome';
import { useAvailableJobs, useDriverMe, useJobAction } from '@/src/hooks/useDriver';
import { useDriverSummary, driverMoney, TripJob } from '@/src/hooks/useDriverWorkspace';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const VEHICLE = { BIKE: Bike, CAR: Car, BAKKIE: Truck } as const;
const VEHICLE_LABEL = { BIKE: 'Motorbike', CAR: 'Car', BAKKIE: 'Bakkie' } as const;

function JobCard({ j, onClaim, claiming, highlight }: { j: TripJob; onClaim: () => void; claiming: boolean; highlight?: boolean }) {
  const t = useMarketTheme();
  const router = useRouter();
  const Icon = VEHICLE[j.vehicleRequired];
  const blocked = j.blockers.length > 0;
  const floatBlocked = j.blockers.some((b) => /float/i.test(b));
  return (
    <View style={[styles.job, { backgroundColor: t.surface, borderColor: highlight ? t.accent : t.border, borderWidth: highlight ? 2 : 1 }]}>
      <View style={styles.rowBetween}>
        <Typography variant="h2" weight="bold" color={blocked ? t.textSecondary : t.success}>{driverMoney(j.earningsUsd)}</Typography>
        {j.paymentType === 'CASH'
          ? <Pill label={`Cash · collect ${driverMoney(j.cashOnDelivery?.amountUsd ?? 0)}`} tone="warn" />
          : <Pill label="Prepaid" tone="good" />}
      </View>
      <View style={styles.inline}>
        <Clock size={15} color={t.textSecondary} />
        <Typography variant="bodySm" weight="semibold">
          ~{j.etaMinutes.total ?? j.etaMinutes.trip} min · {j.kmToStore !== null ? `${j.kmToStore} km to store · ` : ''}{j.tripKm.toFixed(1)} km trip
        </Typography>
      </View>
      <View style={styles.inline}>
        <Store size={15} color={t.textSecondary} />
        <Typography variant="bodySm" weight="semibold" style={styles.flex}>{j.store.name}{j.store.suburb ? ` · ${j.store.suburb}` : ''}</Typography>
      </View>
      <View style={styles.inline}>
        <MapPin size={15} color={t.textSecondary} />
        <Typography variant="bodySm" style={styles.flex}>{j.dropoff.type === 'PICKUP_POINT' ? 'To a pickup point in ' : 'To '}{j.dropoff.area || 'the customer'}</Typography>
      </View>
      <View style={styles.inline}>
        <Icon size={15} color={t.textSecondary} />
        <Typography variant="caption" color={t.textSecondary}>{VEHICLE_LABEL[j.vehicleRequired]} or bigger · {j.parcel.items.join(' · ')}</Typography>
      </View>
      <View style={styles.inline}>
        <Lock size={13} color={t.textSecondary} />
        <Typography variant="caption" color={t.textSecondary}>Locks {driverMoney(j.collateralUsd)} of your float until delivered</Typography>
      </View>
      {blocked ? (
        <View style={[styles.blocked, { backgroundColor: t.surfaceVariant }]}>
          {j.blockers.map((b) => <Typography key={b} variant="bodySm" weight="semibold" color={t.error}>{b.charAt(0).toUpperCase() + b.slice(1)}</Typography>)}
          {floatBlocked && <Button label="Top up float" variant="outline" onPress={() => router.push('/drive/wallet' as never)} />}
        </View>
      ) : (
        <Button label={claiming ? 'Claiming…' : `Claim · ${driverMoney(j.earningsUsd)}`} onPress={onClaim} loading={claiming} size="lg" />
      )}
    </View>
  );
}

/** Jobs tab: the board of nearby jobs (application states for drivers not yet approved) */
export default function DriveHome() {
  const t = useMarketTheme();
  const router = useRouter();
  const qc = useQueryClient();
  const { data: me, isLoading } = useDriverMe();
  const approved = me?.kycStatus === 'APPROVED';
  const { data: summary, refetch: refetchSummary } = useDriverSummary(approved);
  const online = approved && !!summary?.isOnline;
  const { data: feed, error: feedError, isFetching, refetch: refetchFeed } = useAvailableJobs(online);
  const gps = useDriverGps((s) => s.gps);
  const act = useJobAction();
  const [view, setView] = useState<'list' | 'map'>('list');
  const [selected, setSelected] = useState<string | null>(null);
  const [gone, setGone] = useState<string[]>([]);

  const jobs = useMemo(
    () => ((feed ?? []) as TripJob[]).filter((j) => !gone.includes(j.id)).sort((a, b) => (a.kmToStore ?? 99) - (b.kmToStore ?? 99)),
    [feed, gone],
  );

  const claim = async (j: TripJob) => {
    try {
      await act.mutateAsync({ id: j.id, action: 'claim' });
      router.replace({ pathname: '/drive/trip', params: { job: j.id } } as never);
    } catch (e) {
      const msg = getErrorMessage(e, 'Check your connection and try again.');
      if (/another driver/i.test(msg)) {
        setGone((g) => [...g, j.id]);
        notify('Too late', 'Another driver took this job. Here are the others near you.');
        qc.invalidateQueries({ queryKey: ['drive', 'jobs', 'available'] });
      } else {
        notify('Couldn’t claim this job', msg);
      }
    }
  };

  if (isLoading) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;

  if (!me || me.kycStatus !== 'APPROVED') {
    const copy = !me
      ? { title: 'Earn by delivering from local stores', body: 'Use your motorbike, car or bakkie. Pick up packed orders from shops near you and deliver them to customers or pickup points.', cta: 'Apply to drive' }
      : me.kycStatus === 'PENDING'
        ? { title: 'Application received', body: 'We’re checking your documents. We’ll text you when your account is approved.', cta: null }
        : me.kycStatus === 'REJECTED'
          ? { title: 'Your application needs changes', body: me.rejectionNote ?? 'Check your details and resend.', cta: 'Fix and resend' }
          : { title: 'Your driver account is suspended', body: me.rejectionNote ?? 'Contact Kuwana support.', cta: null };
    return (
      <ScrollView style={{ backgroundColor: t.background }} contentContainerStyle={styles.scroll}>
        <Panel title={copy.title}>
          <Typography variant="bodySm" color={t.textSecondary}>{copy.body}</Typography>
          {copy.cta && <Button label={copy.cta} onPress={() => router.push('/drive/apply')} />}
        </Panel>
      </ScrollView>
    );
  }

  const active = summary?.active ?? [];
  const locationProblem = feedError && /location/i.test(getErrorMessage(feedError));
  const selectedJob = jobs.find((j) => j.id === selected) ?? null;

  return (
    <View style={[styles.flex, { backgroundColor: t.background }]}>
      {active.length > 0 && (
        <TouchableOpacity
          onPress={() => router.replace({ pathname: '/drive/trip', params: { job: active[0].id } } as never)}
          style={[styles.activeBanner, { backgroundColor: t.accent }]}
          accessibilityRole="button"
        >
          <Navigation size={20} color="#fff" />
          <Typography variant="body" weight="bold" color="#fff" style={styles.flex}>
            You have {active.length} active job{active.length === 1 ? '' : 's'}
          </Typography>
          <Typography variant="bodySm" weight="bold" color="#fff">Open trip</Typography>
          <ChevronRight size={20} color="#fff" />
        </TouchableOpacity>
      )}

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={() => { refetchSummary(); if (online) refetchFeed(); }} tintColor={t.accent} />}
      >
        {!online ? (
          <>
            <View style={[styles.offline, { backgroundColor: t.surface, borderColor: t.border }]}>
              <Power size={40} color={t.textSecondary} />
              <Typography variant="h2" weight="bold" align="center">You’re offline</Typography>
              <Typography variant="body" color={t.textSecondary} align="center">
                Go online with the switch at the top to see jobs near you. Stay online while you’re on the road; switch off when you stop.
              </Typography>
            </View>
            {summary && (
              <Panel title="Your snapshot">
                <View style={styles.snapshot}>
                  <View style={styles.snapItem}><Typography variant="h3" weight="bold">{summary.completedJobs}</Typography><Typography variant="caption" color={t.textSecondary}>Deliveries</Typography></View>
                  <View style={styles.snapItem}><Typography variant="h3" weight="bold" color={t.success}>{driverMoney(summary.wallet.earningsUsd)}</Typography><Typography variant="caption" color={t.textSecondary}>To withdraw</Typography></View>
                  <View style={styles.snapItem}><Typography variant="h3" weight="bold">{driverMoney(summary.wallet.floatUsd)}</Typography><Typography variant="caption" color={t.textSecondary}>Free float</Typography></View>
                </View>
                {summary.warnings.map((w) => <Typography key={w} variant="bodySm" color={t.warning}>• {w}</Typography>)}
              </Panel>
            )}
          </>
        ) : (
          <>
            <View style={styles.rowBetween}>
              <View style={styles.titleCol}>
                <Typography variant="h3" weight="bold">Jobs near you</Typography>
                <Typography variant="caption" color={t.textSecondary}>
                  {jobs.length ? `${jobs.length} job${jobs.length === 1 ? '' : 's'} · closest store first · updates every 20 s` : 'Updates every 20 s'}
                </Typography>
              </View>
              <View style={[styles.toggle, { backgroundColor: t.surfaceVariant }]}>
                {(['list', 'map'] as const).map((v) => {
                  const on = view === v;
                  const Icon = v === 'list' ? List : MapIcon;
                  return (
                    <TouchableOpacity key={v} onPress={() => setView(v)} style={[styles.toggleBtn, on && { backgroundColor: t.surface }]} accessibilityRole="tab" accessibilityState={{ selected: on }} accessibilityLabel={v === 'list' ? 'List' : 'Map'}>
                      <Icon size={18} color={on ? t.accent : t.textSecondary} />
                      <Typography variant="caption" weight="bold" color={on ? t.accent : t.textSecondary}>{v === 'list' ? 'List' : 'Map'}</Typography>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {locationProblem || gps.status === 'denied' ? (
              <Panel>
                <View style={styles.inline}>
                  <LocateOff size={22} color={t.error} />
                  <Typography variant="body" weight="bold" style={styles.flex}>We need your location</Typography>
                </View>
                <Typography variant="bodySm" color={t.textSecondary}>
                  Jobs are matched to you by distance. Turn on your phone’s GPS and allow Kuwana to use your location, then pull down to refresh.
                </Typography>
              </Panel>
            ) : feedError ? (
              <Panel>
                <Typography variant="bodySm" color={t.error}>{getErrorMessage(feedError, 'Couldn’t load jobs. Check your connection.')}</Typography>
                <Button label="Try again" variant="outline" onPress={() => refetchFeed()} />
              </Panel>
            ) : !feed ? (
              <ActivityIndicator color={t.accent} />
            ) : jobs.length === 0 ? (
              <View style={[styles.offline, { backgroundColor: t.surface, borderColor: t.border }]}>
                <Typography variant="body" weight="bold" align="center">No jobs nearby right now</Typography>
                <Typography variant="bodySm" color={t.textSecondary} align="center">New jobs appear here as stores pack orders. Keep the app open and stay online.</Typography>
              </View>
            ) : view === 'map' ? (
              <>
                <JobsMap jobs={jobs} me={summary?.location ?? null} onSelect={setSelected} />
                <Typography variant="caption" color={t.textSecondary}>Tap a line on the map, or pick a job:</Typography>
                <View style={styles.chips}>
                  {jobs.map((j) => {
                    const on = j.id === selected;
                    return (
                      <TouchableOpacity key={j.id} onPress={() => setSelected(j.id)} style={[styles.chip, { borderColor: on ? t.accent : t.border, backgroundColor: on ? t.accent : t.surface }]} accessibilityRole="button" accessibilityState={{ selected: on }}>
                        <Typography variant="bodySm" weight="bold" color={on ? '#fff' : j.blockers.length ? t.textSecondary : t.success}>{driverMoney(j.earningsUsd)}</Typography>
                        <Typography variant="caption" color={on ? '#fff' : t.textSecondary}>{j.dropoff.area.split(',')[0] || 'drop-off'} · {j.tripKm.toFixed(1)} km</Typography>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                {selectedJob && <JobCard j={selectedJob} onClaim={() => claim(selectedJob)} claiming={act.isPending && act.variables?.id === selectedJob.id} highlight />}
              </>
            ) : (
              jobs.map((j) => <JobCard key={j.id} j={j} onClaim={() => claim(j)} claiming={act.isPending && act.variables?.id === j.id} />)
            )}
          </>
        )}

        <TouchableOpacity onPress={() => router.push('/driver')} style={[styles.inline, styles.legacyLink]} accessibilityRole="link">
          <Banknote size={14} color={t.textSecondary} />
          <Typography variant="bodySm" color={t.textSecondary}>Food & service deliveries</Typography>
          <ChevronRight size={14} color={t.textSecondary} />
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scroll: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xxl, width: '100%', maxWidth: 720, alignSelf: 'center' },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  titleCol: { flex: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6, minHeight: 48, justifyContent: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  activeBanner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingHorizontal: spacing.md, minHeight: 56 },
  offline: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, alignItems: 'center' },
  snapshot: { flexDirection: 'row', justifyContent: 'space-between' },
  snapItem: { alignItems: 'center', flex: 1, gap: 2 },
  toggle: { flexDirection: 'row', borderRadius: radius.md, padding: 3 },
  toggleBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: spacing.sm, minHeight: 44, borderRadius: radius.sm },
  job: { borderRadius: radius.lg, padding: spacing.md, gap: 8 },
  blocked: { borderRadius: radius.md, padding: spacing.sm, gap: spacing.xs },
  legacyLink: { alignSelf: 'center', paddingVertical: spacing.md, minHeight: 48 },
});
