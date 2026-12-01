import React, { useEffect, useState } from 'react';
import { View, StyleSheet, RefreshControl, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Star } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Panel, Pill, StatTile } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { Page, PageHeader, Chips, SearchBox, DataTable, Pager, ToolLinks, SlideOver, KeyValue, Split, useMoney, useWide, label, ago, Column } from '@/src/components/console/kit';
import { FleetMap } from '@/src/components/console/FleetMap';
import { useFleetMap } from '@/src/hooks/useConsole';
import { useConsoleDrivers, useConsoleDriver, DriverRow } from '@/src/hooks/console/orders';
import { useConsoleStore } from '@/src/store/console-store';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

type Tab = 'map' | 'drivers';
const STATUS = [
  { value: '', label: 'All drivers' }, { value: 'ONLINE', label: 'Online now' }, { value: 'APPROVED', label: 'Approved' },
  { value: 'PENDING', label: 'Waiting for approval' }, { value: 'SUSPENDED', label: 'Suspended' }, { value: 'REJECTED', label: 'Rejected' },
];
const JOB_LABEL: Record<string, string> = { AWAITING_STORE: 'At the store', OPEN: 'Waiting for a driver', CLAIMED: 'Driver on the way to the store', IN_TRANSIT: 'On the road', RETURNING: 'Coming back' };
const minutesSince = (iso: string | null) => (iso ? Math.round((Date.now() - new Date(iso).getTime()) / 60000) : null);

function LiveMap() {
  const t = useMarketTheme();
  const wide = useWide();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const [cityId, setCityId] = useState<string | undefined>(undefined);
  const map = useFleetMap(cityId);
  const board = useConsoleDrivers({ page: 1 }).data?.jobBoard;
  const jobs = [...(map.data?.jobs ?? [])].sort((a, b) => (b.minutesSoFar - b.etaMinutes) - (a.minutesSoFar - a.etaMinutes));

  return (
    <>
      <View style={styles.kpis}>
        <StatTile label="At the store" value={board?.awaitingStore ?? '—'} />
        <StatTile label="Waiting for a driver" value={board?.open ?? '—'} tone={board?.open ? 'warn' : undefined} />
        <StatTile label="Driver going to store" value={board?.claimed ?? '—'} />
        <StatTile label="On the road" value={board?.inTransit ?? '—'} />
        <StatTile label="Coming back" value={board?.returning ?? '—'} tone={board?.returning ? 'warn' : undefined} />
      </View>
      {!!map.data?.cities.length && (
        <Chips value={cityId ?? map.data.city?.id ?? ''} onChange={(v) => setCityId(v)} options={map.data.cities.map((c) => ({ value: c.id, label: c.name }))} />
      )}
      <Split ratio={[3, 1.3]}>
        <Panel title={map.data?.city ? `Live map · ${map.data.city.name}` : 'Live map'}>
          {map.error && !map.data ? <Typography color={t.error}>{getErrorMessage(map.error)}</Typography> : <FleetMap data={map.data} height={wide ? 560 : 340} onOpenOrder={openOrder} />}
        </Panel>
        <Panel title={`Live jobs (${jobs.length})`}>
          {map.isLoading ? <ActivityIndicator color={t.accent} /> : !jobs.length ? (
            <Typography variant="bodySm" color={t.textSecondary}>No deliveries moving in this town right now.</Typography>
          ) : jobs.map((j) => {
            const late = j.minutesSoFar > j.etaMinutes;
            return (
              <TouchableOpacity key={j.id} onPress={() => openOrder(j.orderId)} style={[styles.job, { borderColor: t.border }]} accessibilityRole="button">
                <View style={styles.inline}>
                  <Typography variant="bodySm" weight="bold" style={styles.flex}>{j.reference}</Typography>
                  {late && <Pill label="Late" tone="bad" />}
                </View>
                <Typography variant="caption" color={t.textSecondary}>{JOB_LABEL[j.status] ?? label(j.status)} · from {j.from.name}</Typography>
                <Typography variant="caption" color={late ? t.error : t.textSecondary}>{ago(j.minutesSoFar)} so far · usually ~{j.etaMinutes} min{j.to ? '' : ' · no drop-off pin'}</Typography>
              </TouchableOpacity>
            );
          })}
        </Panel>
      </Split>
    </>
  );
}

function DriverDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const t = useMarketTheme();
  const money = useMoney();
  const openOrder = useConsoleStore((s) => s.openOrder);
  const { data: d, isLoading, error } = useConsoleDriver(id);
  const show = d && d.id === id ? d : undefined;
  const delta = (v: number) => (v ? `${v > 0 ? '+' : '−'}${money(Math.abs(v))}` : null);
  return (
    <SlideOver open={!!id} onClose={onClose} title={show?.name ?? 'Driver'}>
      {!show ? (isLoading ? <ActivityIndicator color={t.accent} /> : <Typography color={t.error}>{getErrorMessage(error, 'Driver not found')}</Typography>) : (
        <>
          <View style={styles.inlineWrap}>
            <Pill label={label(show.kycStatus)} tone={show.kycStatus === 'APPROVED' ? 'good' : show.kycStatus === 'PENDING' ? 'warn' : 'bad'} />
            {show.accountStatus !== 'ACTIVE' && <Pill label={`Account ${label(show.accountStatus).toLowerCase()}`} tone="bad" />}
          </View>
          <Panel title="Details">
            <KeyValue k="Phone" v={show.phone ?? '—'} />
            <KeyValue k="Email" v={show.email} />
            <KeyValue k="Vehicle" v={[label(show.vehicle), show.vehicleReg, show.vehicleDescription].filter(Boolean).join(' · ')} />
            {show.licenseExpiry && <KeyValue k="Licence expires" v={formatDateTime(show.licenseExpiry)} />}
          </Panel>
          <View style={styles.kpis}>
            <StatTile label="Free float" value={money(show.wallet.floatUsd)} hint="Covers new parcels" />
            <StatTile label="Collateral locked" value={money(show.wallet.collateralUsd)} hint="Parcels in hand" />
            <StatTile label="Earnings" value={money(show.wallet.earningsUsd)} hint="Can withdraw" tone="good" />
          </View>
          <Panel title="Recent jobs">
            {!show.jobs.length ? <Typography variant="bodySm" color={t.textSecondary}>No jobs yet.</Typography> : show.jobs.map((j) => (
              <TouchableOpacity key={j.id} onPress={() => openOrder(j.orderId)} style={[styles.row, { borderColor: t.border }]} accessibilityRole="button">
                <View style={styles.flex}>
                  <Typography variant="bodySm" weight="semibold">{j.reference} · {label(j.status)}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>
                    {j.claimedAt ? `Claimed ${formatDateTime(j.claimedAt)}` : 'Not claimed'}{j.failReason ? ` · failed: ${label(j.failReason)}` : ''}
                  </Typography>
                </View>
                <Typography variant="caption">{money(j.driverFeeUsd)}{j.codAmountUsd ? ` · cash ${money(j.codAmountUsd)}` : ''}</Typography>
              </TouchableOpacity>
            ))}
          </Panel>
          <Panel title="Wallet history">
            {!show.entries.length ? <Typography variant="bodySm" color={t.textSecondary}>No wallet activity.</Typography> : show.entries.map((e) => (
              <View key={e.id} style={[styles.row, { borderColor: t.border }]}>
                <View style={styles.flex}>
                  <Typography variant="bodySm">{label(e.type)}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>{formatDateTime(e.at)}{e.memo ? ` · ${e.memo}` : ''}{e.reference ? ` · ${e.reference}` : ''}</Typography>
                </View>
                <Typography variant="caption" align="right">
                  {[delta(e.floatDelta) && `float ${delta(e.floatDelta)}`, delta(e.collateralDelta) && `collateral ${delta(e.collateralDelta)}`, delta(e.earningsDelta) && `earnings ${delta(e.earningsDelta)}`].filter(Boolean).join('\n')}
                </Typography>
              </View>
            ))}
          </Panel>
        </>
      )}
    </SlideOver>
  );
}

function Drivers({ initialDriver }: { initialDriver: string | null }) {
  const t = useMarketTheme();
  const money = useMoney();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<string | null>(initialDriver);
  useEffect(() => setOpen(initialDriver), [initialDriver]);
  useEffect(() => { const h = setTimeout(() => { setDebounced(q.trim()); setPage(1); }, 350); return () => clearTimeout(h); }, [q]);
  useEffect(() => setPage(1), [status]);
  const { data, isLoading, error } = useConsoleDrivers({ q: debounced, status, page });

  const columns: Column<DriverRow>[] = [
    { key: 'name', label: 'Driver', flex: 1.4, render: (d) => (
      <View>
        <Typography variant="bodySm" weight="bold">{d.name}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{d.phone ?? d.email}{d.city ? ` · ${d.city}` : ''}</Typography>
      </View>
    ) },
    { key: 'vehicle', label: 'Vehicle', flex: 0.9, render: (d) => `${label(d.vehicle)}${d.vehicleReg ? ` · ${d.vehicleReg}` : ''}` },
    { key: 'status', label: 'Status', flex: 1.2, render: (d) => (
      <View style={styles.inlineWrap}>
        <Pill label={d.accountStatus === 'SUSPENDED' ? 'Suspended' : label(d.kycStatus)} tone={d.accountStatus === 'SUSPENDED' || d.kycStatus === 'REJECTED' ? 'bad' : d.kycStatus === 'PENDING' ? 'warn' : 'good'} />
        <Typography variant="caption" color={d.isOnline ? t.success : t.textSecondary}>
          {d.isOnline ? 'Online' : 'Offline'}{d.lastSeen ? ` · seen ${ago(minutesSince(d.lastSeen) ?? 0)} ago` : ''}
        </Typography>
      </View>
    ) },
    { key: 'jobs', label: 'Jobs', flex: 0.9, render: (d) => `${d.activeJobs} now · ${d.completedJobs} done` },
    { key: 'sla', label: 'Last 30 days', flex: 1.2, render: (d) => (
      <View>
        <Typography variant="bodySm" color={d.sla.onTimePct !== null && d.sla.onTimePct < 80 ? t.warning : t.text}>
          {d.sla.onTimePct === null ? 'No deliveries' : `${d.sla.onTimePct}% on time`}
        </Typography>
        <Typography variant="caption" color={t.textSecondary}>{d.sla.jobs30d} job{d.sla.jobs30d === 1 ? '' : 's'}{d.sla.successPct !== null ? ` · ${d.sla.successPct}% delivered` : ''}{d.sla.failed30d ? ` · ${d.sla.failed30d} failed` : ''}</Typography>
      </View>
    ) },
    { key: 'rating', label: 'Rating', flex: 0.7, render: (d) => d.ratingCount ? (
      <View style={styles.inline}><Star size={12} color={t.star} fill={t.star} /><Typography variant="bodySm">{d.rating.toFixed(1)} ({d.ratingCount})</Typography></View>
    ) : 'No ratings' },
    { key: 'wallet', label: 'Float · collateral · earnings', flex: 1.6, align: 'right', render: (d) => `${money(d.wallet.floatUsd)} · ${money(d.wallet.collateralUsd)} · ${money(d.wallet.earningsUsd)}` },
  ];

  return (
    <>
      <SearchBox value={q} onChangeText={setQ} placeholder="Name, phone, email or number plate" />
      <Chips value={status} onChange={setStatus} options={STATUS} />
      <DataTable columns={columns} rows={data?.items} rowKey={(d) => d.id} onRowPress={(d) => setOpen(d.id)} loading={isLoading} error={error}
        empty={debounced || status ? 'No drivers match.' : 'No drivers have signed up yet.'} />
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      <DriverDrawer id={open} onClose={() => setOpen(null)} />
    </>
  );
}

/** Logistics & drivers: live map and job board, driver directory with wallets and SLA */
export default function ConsoleLogistics() {
  const t = useMarketTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string; driver?: string }>();
  const tab: Tab = params.tab === 'drivers' || params.driver ? 'drivers' : 'map';
  const map = useFleetMap();
  const setTab = (v: Tab) => router.setParams({ tab: v === 'map' ? undefined : v, driver: undefined } as never);

  return (
    <Page refreshControl={<RefreshControl refreshing={map.isRefetching} onRefresh={() => map.refetch()} tintColor={t.accent} />}>
      <PageHeader title="Logistics & drivers" subtitle="Where stores, drivers and deliveries are right now, and how each driver is doing." />
      <Chips value={tab} onChange={setTab} options={[{ value: 'map', label: 'Live map' }, { value: 'drivers', label: 'Drivers' }]} />
      {tab === 'map' ? <LiveMap /> : <Drivers initialDriver={params.driver ?? null} />}
      <View style={styles.tools}>
        <Typography variant="body" weight="bold">More tools</Typography>
        <ToolLinks tools={[
          { label: 'Driver approvals and limits', hint: 'Approve or suspend, parcel value caps, float top-ups, withdrawals', route: '/ops/drivers' },
          { label: 'Payout queue', hint: 'Driver withdrawals with stores and buyers, CSV for bulk payment', route: '/ops/payout-queue' },
          { label: 'Live dispatch', hint: 'Late parcels: move, re-offer to drivers, cancel', route: '/ops/dispatch' },
          { label: 'Towns, suburbs & zones', hint: 'Delivery areas and the zone price matrix', route: '/ops/locations' },
        ]} />
      </View>
    </Page>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  inlineWrap: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  kpis: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  job: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: spacing.sm, gap: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  tools: { gap: spacing.xs, maxWidth: 720 },
});
