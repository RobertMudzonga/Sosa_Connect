import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, ScrollView, TouchableOpacity, TextInput, Linking, Modal, Pressable, ActivityIndicator, RefreshControl } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  Store, MapPin, Phone, MessageSquare, Navigation, Banknote, CheckCircle2, Undo2, Siren, X, CloudOff, AlertTriangle, PackageCheck, Clock,
} from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { SwipeConfirm } from '@/src/components/drive/SwipeConfirm';
import { TripMap } from '@/src/components/drive/TripMap';
import { useDriverJob, useJobAction, useMyJobs } from '@/src/hooks/useDriver';
import { useDriverSummary, driverMoney, TripJob, TripStage } from '@/src/hooks/useDriverWorkspace';
import { useEmergencyContacts } from '@/src/hooks/useEmergency';
import { useDriverQueue, QueuedStep } from '@/src/store/driver-queue';
import { getErrorMessage } from '@/src/utils/format';
import { confirmAction, notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const STEPS = [
  { n: 1, label: 'To the store' },
  { n: 2, label: 'Pickup PIN' },
  { n: 3, label: 'To the buyer' },
  { n: 4, label: 'Hand over' },
];
const STEP_OF: Partial<Record<TripStage, number>> = { TO_STORE: 1, AT_STORE: 2, TO_DROPOFF: 3, AT_DROPOFF: 4 };

const FAIL_REASONS = [
  { value: 'NOT_HOME', label: 'Nobody there / not answering' },
  { value: 'REFUSED', label: 'Buyer refused the parcel' },
  { value: 'WRONG_ADDRESS', label: 'Can’t find or reach the address' },
  { value: 'OTHER', label: 'Something else' },
] as const;

type Pt = { lat: number; lng: number };

/** Road-ish minutes from straight-line distance (city: ~3 min/km, roads ~30% longer) */
function minutesBetween(a: Pt | null, b: Pt | null) {
  if (!a || !b) return null;
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  const km = 2 * R * Math.asin(Math.sqrt(h)) * 1.3;
  return { km: Math.round(km * 10) / 10, minutes: Math.max(1, Math.round(km * 3 + 2)) };
}

/** What the trip looks like once the steps saved on the phone have gone through */
function optimisticStage(stage: TripStage, pending: QueuedStep[]): TripStage {
  let s = stage;
  for (const p of pending) {
    if (p.kind === 'arrived' && p.body.at === 'STORE' && s === 'TO_STORE') s = 'AT_STORE';
    else if (p.kind === 'pickup' && (s === 'AT_STORE' || s === 'TO_STORE')) s = 'TO_DROPOFF';
    else if (p.kind === 'arrived' && p.body.at === 'DROPOFF' && s === 'TO_DROPOFF') s = 'AT_DROPOFF';
    else if (p.kind === 'deliver' && (s === 'AT_DROPOFF' || s === 'TO_DROPOFF')) s = 'DELIVERED';
    else if (p.kind === 'fail' && (s === 'AT_DROPOFF' || s === 'TO_DROPOFF')) s = 'RETURNING';
  }
  return s;
}

const navigateTo = (p: Pt | null | undefined, app: 'google' | 'waze' = 'google') => {
  if (!p) return notify('No map pin', 'This place has no map pin. Use the address and landmark, or call ahead.');
  const url = app === 'waze' ? `https://waze.com/ul?ll=${p.lat},${p.lng}&navigate=yes` : `https://www.google.com/maps/dir/?api=1&destination=${p.lat},${p.lng}&travelmode=driving`;
  Linking.openURL(url).catch(() => notify('Couldn’t open maps', 'Install Google Maps or Waze, or use the address shown.'));
};
const call = (phone?: string | null) => (phone ? Linking.openURL(`tel:${phone.replace(/\s/g, '')}`) : notify('No phone number', 'There is no number on file. Ask Kuwana support for help.'));
const sms = (phone?: string | null, body?: string) => (phone ? Linking.openURL(`sms:${phone.replace(/\s/g, '')}${body ? `?body=${encodeURIComponent(body)}` : ''}`) : notify('No phone number', 'There is no number on file.'));

/** Large digit boxes over one hidden input (keeps the number pad and paste working) */
function PinBoxes({ length, value, onChange, label, error }: { length: number; value: string; onChange: (v: string) => void; label: string; error?: string | null }) {
  const t = useMarketTheme();
  const input = useRef<TextInput>(null);
  return (
    <View style={styles.pinWrap}>
      <Pressable onPress={() => input.current?.focus()} style={styles.pinRow} accessibilityLabel={label}>
        {Array.from({ length }).map((_, i) => {
          const filled = i < value.length;
          const current = i === value.length;
          return (
            <View key={i} style={[styles.pinBox, { borderColor: error ? t.error : current ? t.accent : t.border, backgroundColor: t.surface, width: length > 4 ? 44 : 60 }]}>
              <Typography variant="h1" weight="bold">{filled ? value[i] : ''}</Typography>
            </View>
          );
        })}
        <TextInput
          ref={input}
          value={value}
          onChangeText={(v) => onChange(v.replace(/\D/g, '').slice(0, length))}
          keyboardType="number-pad"
          inputMode="numeric"
          maxLength={length}
          autoComplete="one-time-code"
          style={styles.pinInput}
          accessibilityLabel={label}
          caretHidden
        />
      </Pressable>
      {!!error && <Typography variant="bodySm" weight="semibold" color={t.error} align="center">{error}</Typography>}
    </View>
  );
}

function ActionButton({ label, icon, onPress, tone = 'outline' }: { label: string; icon: React.ReactNode; onPress: () => void; tone?: 'outline' | 'danger' }) {
  const t = useMarketTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.action, { borderColor: tone === 'danger' ? t.error : t.border, backgroundColor: t.surface }]} accessibilityRole="button" accessibilityLabel={label}>
      {icon}
      <Typography variant="bodySm" weight="bold" color={tone === 'danger' ? t.error : t.text}>{label}</Typography>
    </TouchableOpacity>
  );
}

function EmergencySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const t = useMarketTheme();
  const router = useRouter();
  const { data, isLoading } = useEmergencyContacts();
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: t.surface }]} onPress={() => undefined}>
          <View style={styles.rowBetween}>
            <Typography variant="h3" weight="bold" color={t.error}>Emergency help</Typography>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close" hitSlop={12}><X size={24} color={t.text} /></TouchableOpacity>
          </View>
          <Typography variant="bodySm" color={t.textSecondary}>If you’re in danger, get somewhere safe first. Calls go straight from your phone.</Typography>
          <TouchableOpacity onPress={() => { onClose(); router.push('/sos' as never); }} style={[styles.sos, { backgroundColor: t.error }]} accessibilityRole="button">
            <Siren size={22} color="#fff" />
            <Typography variant="body" weight="bold" color="#fff">Send an SOS alert to Kuwana</Typography>
          </TouchableOpacity>
          <ScrollView style={styles.sheetList}>
            {isLoading && <ActivityIndicator color={t.accent} />}
            {data?.map((c) => (
              <TouchableOpacity key={c.id} onPress={() => call(c.phone)} style={[styles.contact, { borderColor: t.border }]} accessibilityRole="button" accessibilityLabel={`Call ${c.label} on ${c.phone}`}>
                <View style={styles.flex}>
                  <Typography variant="body" weight="bold">{c.label}</Typography>
                  <Typography variant="caption" color={t.textSecondary}>{[c.description, c.city].filter(Boolean).join(' · ')}</Typography>
                </View>
                <View style={[styles.callPill, { backgroundColor: t.error }]}>
                  <Phone size={16} color="#fff" />
                  <Typography variant="bodySm" weight="bold" color="#fff">{c.phone}</Typography>
                </View>
              </TouchableOpacity>
            ))}
            {data && !data.length && <Typography variant="bodySm" color={t.textSecondary}>No numbers loaded. In Zimbabwe dial 999 (police), 994 (ambulance) or 993 (fire).</Typography>}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function FailSheet({ open, onClose, onConfirm }: { open: boolean; onClose: () => void; onConfirm: (reason: (typeof FAIL_REASONS)[number]['value'], note: string) => void }) {
  const t = useMarketTheme();
  const [reason, setReason] = useState<(typeof FAIL_REASONS)[number]['value'] | null>(null);
  const [note, setNote] = useState('');
  useEffect(() => { if (open) { setReason(null); setNote(''); } }, [open]);
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.sheet, { backgroundColor: t.surface }]} onPress={() => undefined}>
          <View style={styles.rowBetween}>
            <Typography variant="h3" weight="bold">Can’t deliver?</Typography>
            <TouchableOpacity onPress={onClose} accessibilityLabel="Close" hitSlop={12}><X size={24} color={t.text} /></TouchableOpacity>
          </View>
          <Typography variant="bodySm" color={t.textSecondary}>Try calling the buyer first. If you still can’t hand it over, say why. You’ll take the parcel back to the store; you’re paid for the trip once they confirm they have it.</Typography>
          {FAIL_REASONS.map((r) => (
            <TouchableOpacity key={r.value} onPress={() => setReason(r.value)} style={[styles.reason, { borderColor: reason === r.value ? t.accent : t.border, backgroundColor: reason === r.value ? t.surfaceVariant : t.surface }]} accessibilityRole="radio" accessibilityState={{ selected: reason === r.value }}>
              <View style={[styles.radio, { borderColor: reason === r.value ? t.accent : t.border }]}>{reason === r.value && <View style={[styles.radioDot, { backgroundColor: t.accent }]} />}</View>
              <Typography variant="body">{r.label}</Typography>
            </TouchableOpacity>
          ))}
          <TextInput
            value={note} onChangeText={setNote} placeholder={reason === 'OTHER' ? 'What happened? (required)' : 'Anything the store should know? (optional)'} placeholderTextColor={t.textSecondary}
            style={[styles.note, { borderColor: t.border, color: t.text }]} multiline maxLength={300}
          />
          <Button label="Take it back to the store" variant="danger" disabled={!reason || (reason === 'OTHER' && note.trim().length < 3)} onPress={() => reason && onConfirm(reason, note.trim())} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Active Trip: the full-focus screen once a job is claimed */
export default function TripScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const params = useLocalSearchParams<{ job?: string }>();
  const { data: mine, isLoading, refetch, isRefetching } = useMyJobs();
  const { data: summary } = useDriverSummary();
  const active = (mine?.active ?? []) as TripJob[];
  const [picked, setPicked] = useState<string | null>(params.job ?? null);
  useEffect(() => { if (params.job) setPicked(params.job); }, [params.job]);
  const jobId = picked ?? active[0]?.id ?? null;
  const fromActive = active.find((j) => j.id === jobId);
  const { data: fetched } = useDriverJob(fromActive ? undefined : jobId ?? undefined);
  const job = (fromActive ?? fetched) as TripJob | undefined;

  const steps = useDriverQueue((s) => s.steps);
  const rejectedAll = useDriverQueue((s) => s.rejected);
  const offline = useDriverQueue((s) => s.offline);
  const enqueue = useDriverQueue((s) => s.enqueue);
  const dismiss = useDriverQueue((s) => s.dismiss);
  const pending = useMemo(() => steps.filter((s) => s.step.jobId === jobId).map((s) => s.step), [steps, jobId]);
  const rejected = rejectedAll.filter((r) => r.step.jobId === jobId);
  const stage = job ? optimisticStage(job.stage, pending) : null;

  const [storePin, setStorePin] = useState('');
  const [customerPin, setCustomerPin] = useState('');
  const [cash, setCash] = useState('');
  const [failOpen, setFailOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);
  const release = useJobAction();

  // Keep typed PINs until a step actually goes through; clear them when the stage moves on
  // (use the server's stage, not the optimistic one, so a refused PIN is still there to fix)
  const serverStage = job?.stage;
  useEffect(() => { if (serverStage && serverStage !== 'AT_STORE' && serverStage !== 'TO_STORE') setStorePin(''); }, [serverStage]);
  useEffect(() => {
    if (job?.cashOnDelivery?.collect && !cash) setCash(job.cashOnDelivery.collect.amount.toFixed(2));
  }, [job?.cashOnDelivery?.collect, cash]);

  const me = summary?.location.lat != null && summary.location.lng != null ? { lat: summary.location.lat, lng: summary.location.lng } : null;
  const storePt = job ? { lat: job.store.lat, lng: job.store.lng, name: job.store.name } : null;
  const dropPt = job?.dropoff.lat != null && job.dropoff.lng != null ? { lat: job.dropoff.lat, lng: job.dropoff.lng } : job?.dropoff.approx ?? null;

  if (isLoading && !job) return <View style={[styles.center, { backgroundColor: t.background }]}><ActivityIndicator color={t.accent} /></View>;

  if (!job || !stage) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        <PackageCheck size={48} color={t.textSecondary} />
        <Typography variant="h3" weight="bold" align="center">No trip in progress</Typography>
        <Typography variant="body" color={t.textSecondary} align="center">Claim a job from the board and it opens here, step by step.</Typography>
        <Button label="Find a job" onPress={() => router.replace('/drive' as never)} />
      </View>
    );
  }

  const send = (step: QueuedStep) => {
    rejected.filter((r) => r.step.kind === step.kind).forEach((r) => dismiss(r.id));
    enqueue(step);
  };
  const rejectedFor = (kind: QueuedStep['kind']) => rejected.find((r) => r.step.kind === kind)?.message ?? null;
  const waitingFor = (kind: QueuedStep['kind']) => pending.some((p) => p.kind === kind);
  const toPoint = job.dropoff.type === 'PICKUP_POINT';
  const cod = job.cashOnDelivery?.collect && !toPoint ? job.cashOnDelivery.collect : null;
  const codLabel = cod ? (cod.currency === 'ZWG' ? `ZiG ${cod.amount.toFixed(2)}` : driverMoney(cod.amount)) : null;
  const toStore = minutesBetween(me, storePt);
  const toDrop = minutesBetween(stage === 'RETURNING' ? me : me ?? storePt, stage === 'RETURNING' ? storePt : dropPt);
  const leg = stage === 'TO_STORE' || stage === 'AT_STORE' ? 'TO_STORE' : stage === 'TO_DROPOFF' || stage === 'AT_DROPOFF' ? 'TO_DROPOFF' : stage === 'RETURNING' ? 'RETURNING' : 'NONE';
  const current = STEP_OF[stage] ?? (stage === 'DELIVERED' ? 5 : 0);
  const done = stage === 'DELIVERED' || stage === 'RETURNED';

  const handBack = async () => {
    if (!(await confirmAction('Hand back this job?', 'It goes back on the board for another driver and your collateral is unlocked. Too many hand-backs lower the jobs you see.', 'Hand back', true))) return;
    try {
      await release.mutateAsync({ id: job.id, action: 'release' });
      setPicked(null);
      notify('Job handed back', 'Your collateral is unlocked.');
      router.replace('/drive' as never);
    } catch (e) {
      notify('Not handed back', getErrorMessage(e, 'You need a signal to hand a job back. Try again in a moment.'));
    }
  };

  const completeDelivery = () => {
    if (!toPoint && customerPin.length !== 6) return notify('Enter the buyer’s PIN', 'Ask the buyer for the 6-digit PIN from their SMS or app.');
    if (cod) {
      const n = Number(cash);
      if (!Number.isFinite(n) || cash.trim() === '') return notify('Enter the cash you collected', `You should collect ${codLabel}.`);
      send({ kind: 'deliver', jobId: job.id, body: { otp: customerPin, cashCollected: Math.round(n * 100) / 100 } });
    } else {
      send({ kind: 'deliver', jobId: job.id, body: toPoint ? {} : { otp: customerPin } });
    }
  };

  return (
    <View style={[styles.flex, { backgroundColor: t.background }]}>
      <ScrollView contentContainerStyle={styles.scroll} refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
        {active.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {active.map((j) => (
              <TouchableOpacity key={j.id} onPress={() => setPicked(j.id)} style={[styles.chip, { borderColor: j.id === job.id ? t.accent : t.border, backgroundColor: j.id === job.id ? t.accent : t.surface }]} accessibilityRole="tab" accessibilityState={{ selected: j.id === job.id }}>
                <Typography variant="bodySm" weight="bold" color={j.id === job.id ? '#fff' : t.text}>{j.reference}{j.cashOnDelivery ? ' · cash' : ''}</Typography>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {!done && <TripMap data={{ me, store: storePt, dropoff: dropPt, leg }} height={stage === 'AT_STORE' || stage === 'AT_DROPOFF' ? 120 : 200} />}

        {!done && stage !== 'RETURNING' && (
          <View style={styles.tracker} accessibilityRole="progressbar" accessibilityLabel={`Step ${current} of 4: ${STEPS[current - 1]?.label ?? ''}`}>
            {STEPS.map((s) => {
              const isDone = s.n < current;
              const now = s.n === current;
              return (
                <View key={s.n} style={styles.step}>
                  <View style={[styles.stepDot, { backgroundColor: isDone ? t.success : now ? t.accent : t.surfaceVariant, width: now ? 34 : 26, height: now ? 34 : 26 }]}>
                    {isDone ? <CheckCircle2 size={16} color="#fff" /> : <Typography variant="caption" weight="bold" color={now ? '#fff' : t.textSecondary}>{s.n}</Typography>}
                  </View>
                  <Typography variant="caption" weight={now ? 'bold' : 'semibold'} color={now ? t.text : t.textSecondary} align="center">{s.label}</Typography>
                </View>
              );
            })}
          </View>
        )}

        {pending.length > 0 && (
          <View style={[styles.banner, { backgroundColor: offline ? t.warning : t.surfaceVariant }]} accessibilityRole="alert">
            {offline ? <CloudOff size={18} color="#fff" /> : <ActivityIndicator size="small" color={t.accent} />}
            <Typography variant="bodySm" weight="bold" color={offline ? '#fff' : t.text} style={styles.flex}>
              {offline ? 'Saved on your phone. Sending when you have signal; keep going.' : 'Sending…'}
            </Typography>
          </View>
        )}

        {/* ── 1. To the store ── */}
        {stage === 'TO_STORE' && (
          <View style={styles.card}>
            <Typography variant="caption" weight="bold" color={t.textSecondary}>GO TO THE STORE</Typography>
            <View style={styles.row}><Store size={22} color={t.success} /><Typography variant="h2" weight="bold" style={styles.flex}>{job.store.name}</Typography></View>
            <Typography variant="body">{job.store.address}</Typography>
            {!!job.store.landmark && <Typography variant="body" color={t.textSecondary}>Landmark: {job.store.landmark}</Typography>}
            {toStore && <View style={styles.row}><Clock size={16} color={t.textSecondary} /><Typography variant="bodySm" color={t.textSecondary}>About {toStore.minutes} min · {toStore.km} km away</Typography></View>}
            <Typography variant="bodySm" color={t.textSecondary}>Parcel {job.parcel.reference}: {job.parcel.items.join(', ')}</Typography>
            <View style={styles.actions}>
              <ActionButton label="Navigate" icon={<Navigation size={18} color={t.accent} />} onPress={() => navigateTo(storePt)} />
              <ActionButton label="Waze" icon={<Navigation size={18} color={t.accent} />} onPress={() => navigateTo(storePt, 'waze')} />
              <ActionButton label="Call store" icon={<Phone size={18} color={t.accent} />} onPress={() => call(job.store.phone)} />
              <ActionButton label="SMS" icon={<MessageSquare size={18} color={t.accent} />} onPress={() => sms(job.store.phone, `Kuwana driver on the way for parcel ${job.parcel.reference}.`)} />
            </View>
            <TouchableOpacity onPress={handBack} disabled={release.isPending} style={styles.linkBtn} accessibilityRole="button">
              <Undo2 size={16} color={t.textSecondary} />
              <Typography variant="bodySm" weight="semibold" color={t.textSecondary}>{release.isPending ? 'Handing back…' : 'Hand back this job'}</Typography>
            </TouchableOpacity>
          </View>
        )}

        {/* ── 2. At the store: pickup PIN ── */}
        {stage === 'AT_STORE' && (
          <View style={styles.card}>
            <Typography variant="caption" weight="bold" color={t.textSecondary}>AT {job.store.name.toUpperCase()}</Typography>
            <Typography variant="h2" weight="bold">Enter the pickup PIN</Typography>
            <Typography variant="body" color={t.textSecondary}>Ask the store staff for the 4-digit PIN on their screen. Check the parcel ({job.parcel.items.join(', ')}) before you confirm.</Typography>
            <PinBoxes length={4} value={storePin} onChange={(v) => { setStorePin(v); rejected.filter((r) => r.step.kind === 'pickup').forEach((r) => dismiss(r.id)); }} label="Store pickup PIN" error={rejectedFor('pickup')} />
            <View style={styles.actions}>
              <ActionButton label="Call store" icon={<Phone size={18} color={t.accent} />} onPress={() => call(job.store.phone)} />
            </View>
            <TouchableOpacity onPress={handBack} disabled={release.isPending} style={styles.linkBtn} accessibilityRole="button">
              <Undo2 size={16} color={t.textSecondary} />
              <Typography variant="bodySm" weight="semibold" color={t.textSecondary}>Hand back this job</Typography>
            </TouchableOpacity>
          </View>
        )}

        {/* ── 3. To the buyer ── */}
        {stage === 'TO_DROPOFF' && (
          <View style={styles.card}>
            <Typography variant="caption" weight="bold" color={t.textSecondary}>{toPoint ? 'TAKE IT TO THE PICKUP POINT' : 'DELIVER TO'}</Typography>
            <View style={styles.row}><MapPin size={22} color="#eb6834" /><Typography variant="h2" weight="bold" style={styles.flex}>{toPoint ? job.dropoff.name ?? 'Pickup point' : job.dropoff.recipientName ?? 'Buyer'}</Typography></View>
            <Typography variant="body">{job.dropoff.address || job.dropoff.area}</Typography>
            {!!job.dropoff.landmark && <Typography variant="body" color={t.textSecondary}>Landmark: {job.dropoff.landmark}</Typography>}
            {!!job.dropoff.instructions && <Typography variant="body" color={t.textSecondary}>Note: {job.dropoff.instructions}</Typography>}
            {!!job.parcel.notes && <Typography variant="body" color={t.textSecondary}>Order note: {job.parcel.notes}</Typography>}
            {toDrop && <View style={styles.row}><Clock size={16} color={t.textSecondary} /><Typography variant="bodySm" color={t.textSecondary}>About {toDrop.minutes} min · {toDrop.km} km</Typography></View>}
            {cod && (
              <View style={[styles.cash, { backgroundColor: t.warning }]} accessibilityRole="alert">
                <Banknote size={26} color="#fff" />
                <View style={styles.flex}>
                  <Typography variant="caption" weight="bold" color="#fff">COLLECT CASH</Typography>
                  <Typography variant="h1" weight="bold" color="#fff">{codLabel}</Typography>
                </View>
              </View>
            )}
            <View style={styles.actions}>
              <ActionButton label="Navigate" icon={<Navigation size={18} color={t.accent} />} onPress={() => navigateTo(dropPt)} />
              <ActionButton label="Waze" icon={<Navigation size={18} color={t.accent} />} onPress={() => navigateTo(dropPt, 'waze')} />
              <ActionButton label={toPoint ? 'Call point' : 'Call buyer'} icon={<Phone size={18} color={t.accent} />} onPress={() => call(job.dropoff.recipientPhone)} />
              <ActionButton label="SMS" icon={<MessageSquare size={18} color={t.accent} />} onPress={() => sms(job.dropoff.recipientPhone, `Hi, this is your Kuwana driver with parcel ${job.parcel.reference}. I'm on my way.`)} />
            </View>
          </View>
        )}

        {/* ── 4. At the drop-off: hand over ── */}
        {stage === 'AT_DROPOFF' && (
          <View style={styles.card}>
            <Typography variant="caption" weight="bold" color={t.textSecondary}>HAND OVER</Typography>
            <Typography variant="h2" weight="bold">{toPoint ? `Drop at ${job.dropoff.name ?? 'the pickup point'}` : `Give the parcel to ${job.dropoff.recipientName ?? 'the buyer'}`}</Typography>
            {toPoint ? (
              <Typography variant="body" color={t.textSecondary}>Hand the parcel to the agent at the counter. The buyer collects it there with their PIN; you don’t need one.</Typography>
            ) : (
              <>
                <Typography variant="body" color={t.textSecondary}>Ask for the 6-digit PIN from their SMS or app. Only hand over once the PIN is right.</Typography>
                <PinBoxes length={6} value={customerPin} onChange={(v) => { setCustomerPin(v); rejected.filter((r) => r.step.kind === 'deliver').forEach((r) => dismiss(r.id)); }} label="Buyer's 6-digit PIN" error={rejectedFor('deliver')} />
              </>
            )}
            {cod && (
              <View style={[styles.cashBox, { borderColor: t.warning }]}>
                <Typography variant="bodySm" weight="bold">Cash collected ({cod.currency === 'ZWG' ? 'ZiG' : 'USD'}) · due {codLabel}</Typography>
                <TextInput value={cash} onChangeText={(v) => setCash(v.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" style={[styles.cashInput, { borderColor: t.border, color: t.text }]} accessibilityLabel="Cash collected" />
                {cash !== '' && Math.abs(Number(cash) - cod.amount) > 0.009 && (
                  <View style={styles.row}>
                    <AlertTriangle size={16} color={t.error} />
                    <Typography variant="caption" weight="bold" color={t.error} style={styles.flex}>That’s not the amount due. The full {codLabel} still comes off your float, so any shortfall is yours.</Typography>
                  </View>
                )}
              </View>
            )}
            <View style={styles.actions}>
              <ActionButton label={toPoint ? 'Call point' : 'Call buyer'} icon={<Phone size={18} color={t.accent} />} onPress={() => call(job.dropoff.recipientPhone)} />
              {!toPoint && <ActionButton label="Can’t deliver" icon={<Undo2 size={18} color={t.error} />} tone="danger" onPress={() => setFailOpen(true)} />}
            </View>
          </View>
        )}

        {/* ── Returning to the store ── */}
        {stage === 'RETURNING' && (
          <View style={[styles.card, { borderColor: t.warning, borderWidth: 2 }]}>
            <Typography variant="caption" weight="bold" color={t.warning}>DELIVERY DIDN’T HAPPEN</Typography>
            <Typography variant="h2" weight="bold">Take it back to {job.store.name}</Typography>
            <Typography variant="body">{job.store.address}{job.store.landmark ? ` · ${job.store.landmark}` : ''}</Typography>
            <Typography variant="body" color={t.textSecondary}>Hand the parcel to the store staff. They confirm it in their app; then your collateral unlocks and you’re paid {driverMoney(job.earningsUsd)} for the trip.</Typography>
            {toDrop && <View style={styles.row}><Clock size={16} color={t.textSecondary} /><Typography variant="bodySm" color={t.textSecondary}>About {toDrop.minutes} min · {toDrop.km} km</Typography></View>}
            <View style={styles.actions}>
              <ActionButton label="Navigate" icon={<Navigation size={18} color={t.accent} />} onPress={() => navigateTo(storePt)} />
              <ActionButton label="Call store" icon={<Phone size={18} color={t.accent} />} onPress={() => call(job.store.phone)} />
            </View>
          </View>
        )}

        {/* ── Done ── */}
        {done && (
          <View style={[styles.card, styles.doneCard]}>
            <CheckCircle2 size={56} color={t.success} />
            <Typography variant="h2" weight="bold" align="center">{stage === 'DELIVERED' ? (waitingFor('deliver') ? 'Delivery saved' : 'Delivered!') : 'Back at the store'}</Typography>
            {waitingFor('deliver') ? (
              <Typography variant="body" color={t.textSecondary} align="center">It’s saved on your phone and goes to Kuwana as soon as you have signal. Your money updates then.</Typography>
            ) : (
              <>
                <Typography variant="h1" weight="bold" color={t.success}>+{driverMoney(job.earningsUsd)}</Typography>
                <Typography variant="body" color={t.textSecondary} align="center">Earned for {job.reference}. {driverMoney(job.collateralUsd)} collateral is back in your free float.{job.cashOnDelivery ? ' The cash you collected came off your float.' : ''}</Typography>
              </>
            )}
            <Button label="Next job" onPress={() => { setPicked(null); router.replace('/drive' as never); }} />
            {active.length > 0 && <Button label={`Continue ${active[0].reference}`} variant="outline" onPress={() => setPicked(active[0].id)} />}
          </View>
        )}
      </ScrollView>

      {/* Thumb zone: the one big action for this step, and Emergency always */}
      <View style={[styles.bottom, { backgroundColor: t.surface, borderColor: t.border }]}>
        <View style={styles.bottomInner}>
        {stage === 'TO_STORE' && <Button label={waitingFor('arrived') ? 'Saved…' : 'I’m at the store'} size="lg" onPress={() => send({ kind: 'arrived', jobId: job.id, body: { at: 'STORE' } })} disabled={waitingFor('arrived')} />}
        {stage === 'AT_STORE' && (
          <SwipeConfirm label={storePin.length === 4 ? 'Slide to confirm pickup' : 'Enter the 4-digit PIN first'} disabled={storePin.length !== 4 || waitingFor('pickup')} busy={waitingFor('pickup')}
            onConfirm={() => send({ kind: 'pickup', jobId: job.id, body: { pin: storePin } })} />
        )}
        {stage === 'TO_DROPOFF' && <Button label={waitingFor('arrived') ? 'Saved…' : toPoint ? 'I’m at the pickup point' : 'I’m at the drop-off'} size="lg" onPress={() => send({ kind: 'arrived', jobId: job.id, body: { at: 'DROPOFF' } })} disabled={waitingFor('arrived')} />}
        {stage === 'AT_DROPOFF' && (
          <SwipeConfirm label={toPoint || customerPin.length === 6 ? 'Slide to complete delivery' : 'Enter the buyer’s PIN first'} disabled={(!toPoint && customerPin.length !== 6) || waitingFor('deliver')} busy={waitingFor('deliver')} onConfirm={completeDelivery} />
        )}
        <TouchableOpacity onPress={() => setSosOpen(true)} style={[styles.emergency, { borderColor: t.error }]} accessibilityRole="button" accessibilityLabel="Emergency help">
          <Siren size={18} color={t.error} />
          <Typography variant="bodySm" weight="bold" color={t.error}>Emergency</Typography>
        </TouchableOpacity>
        </View>
      </View>

      <FailSheet open={failOpen} onClose={() => setFailOpen(false)} onConfirm={(reason, note) => { setFailOpen(false); send({ kind: 'fail', jobId: job.id, body: { reason, ...(note ? { note } : {}) } }); }} />
      <EmergencySheet open={sosOpen} onClose={() => setSosOpen(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
  scroll: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl, width: '100%', maxWidth: 640, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { gap: spacing.xs },
  chip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 10, minHeight: 44, justifyContent: 'center' },
  tracker: { flexDirection: 'row', justifyContent: 'space-between', gap: 4 },
  step: { flex: 1, alignItems: 'center', gap: 4 },
  stepDot: { borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, padding: spacing.sm },
  card: { gap: spacing.sm },
  doneCard: { alignItems: 'center', paddingVertical: spacing.xl },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  action: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: 14, minHeight: 48 },
  linkBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 12, alignSelf: 'flex-start', minHeight: 44 },
  cash: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.lg, padding: spacing.md },
  cashBox: { borderWidth: 2, borderRadius: radius.md, padding: spacing.sm, gap: spacing.xs },
  cashInput: { borderWidth: 1.5, borderRadius: radius.md, fontSize: 24, fontWeight: '700', paddingHorizontal: spacing.md, height: 56 },
  pinWrap: { gap: spacing.xs, alignItems: 'center', marginVertical: spacing.sm },
  pinRow: { flexDirection: 'row', gap: spacing.sm, justifyContent: 'center' },
  pinBox: { height: 68, borderWidth: 2, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  pinInput: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, opacity: 0.02, fontSize: 1, color: 'transparent' },
  bottom: { borderTopWidth: StyleSheet.hairlineWidth, padding: spacing.md, width: '100%' },
  bottomInner: { gap: spacing.sm, width: '100%', maxWidth: 640, alignSelf: 'center' },
  emergency: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: 1.5, borderRadius: 999, minHeight: 44, alignSelf: 'center', paddingHorizontal: spacing.lg },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, padding: spacing.lg, gap: spacing.sm, maxHeight: '85%', width: '100%', maxWidth: 640, alignSelf: 'center' },
  sheetList: { flexGrow: 0 },
  sos: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, borderRadius: radius.md, minHeight: 56 },
  contact: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: spacing.sm, minHeight: 56 },
  callPill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, paddingHorizontal: 14, minHeight: 44 },
  reason: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1.5, borderRadius: radius.md, padding: spacing.md, minHeight: 52 },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  radioDot: { width: 10, height: 10, borderRadius: 5 },
  note: { borderWidth: 1.5, borderRadius: radius.md, padding: spacing.sm, minHeight: 64, textAlignVertical: 'top', fontSize: 15 },
});
