import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronDown, ChevronRight, Lock, Pencil } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Field, Panel, Pill, Tabs, parseAmount } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { Page, PageHeader, Chips, DataTable, Pager, SearchBox, KeyValue, ToolLinks, Split, label, Column, useWide } from '@/src/components/console/kit';
import { useConsoleMe } from '@/src/hooks/useConsole';
import { useOpsAction } from '@/src/hooks/useOps';
import { useMarketRules, usePromoCodes, useRates, useAudit, useTeam, PromoCode, RateRow, AuditRow, TeamMember } from '@/src/hooks/console/finance';
import { api } from '@/src/services/api';
import { notify } from '@/src/utils/notify';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

type Tab = 'rules' | 'promos' | 'rates' | 'audit' | 'team';
const TABS: { value: Tab; label: string }[] = [
  { value: 'rules', label: 'Market rules' }, { value: 'promos', label: 'Promo codes' }, { value: 'rates', label: 'Exchange rates' },
  { value: 'audit', label: 'Audit log' }, { value: 'team', label: 'Admin team' },
];
const usd = (v: unknown) => `$${Number(v ?? 0).toFixed(2)}`;
const fail = (title: string) => (e: unknown) => { if ((e as { cancelled?: boolean })?.cancelled) return; notify(title, getErrorMessage(e)); };

function NoAccess({ text }: { text: string }) {
  const t = useMarketTheme();
  return (
    <View style={styles.inline}>
      <Lock size={14} color={t.textSecondary} />
      <Typography variant="caption" color={t.textSecondary} style={styles.flex}>{text}</Typography>
    </View>
  );
}

// ── Market rules ──
function MarketRules() {
  const t = useMarketTheme();
  const router = useRouter();
  const { data: s, isLoading, error } = useMarketRules();
  if (isLoading) return <Typography variant="bodySm" color={t.textSecondary}>Loading…</Typography>;
  if (!s) return <Typography variant="bodySm" color={t.error}>{getErrorMessage(error)}</Typography>;
  const mins = (v: unknown) => `${v} min`;
  const groups: { title: string; edit: { label: string; route: string }; rows: [string, string][] }[] = [
    {
      title: 'Fees', edit: { label: 'Edit fees', route: '/ops/settings' },
      rows: [
        ['Next-day metro delivery', usd(s.metroNextDayFeeUsd)], ['Same-day metro delivery', `${usd(s.metroSameDayFeeUsd)} (order by ${s.sameDayCutoffHour}:00)`],
        ['Intercity courier', usd(s.intercityFeeUsd)], ['Pickup point (local / intercity)', `${usd(s.pickupFeeUsd)} / ${usd(s.intercityPickupFeeUsd)}`],
        ['Free delivery from', usd(s.freeDeliveryThresholdUsd)], ['Cash on delivery fee', usd(s.codFeeUsd)],
        ['Pickup-point discount on store runs', `${s.pickupPointDiscountPct}%`], ['Minimum store payout', usd(s.minPayoutUsd)],
      ],
    },
    {
      title: 'SLA timers', edit: { label: 'Edit timers', route: '/ops/settings' },
      rows: [
        ['Store must accept within', mins(s.storeAcceptSlaMinutes)], ['Online payment must arrive within', mins(s.paymentTimeoutMinutes)],
        ['COD SMS code valid for', mins(s.codOtpTimeoutMinutes)], ['Store earnings held after delivery', `${s.escrowHoldHours} h`],
        ['Seller hold (hub orders)', `${s.sellerHoldDays} days`], ['Return window', `${s.returnWindowDays} days`],
      ],
    },
    {
      title: 'Delivery limits', edit: { label: 'Edit limits', route: '/ops/settings' },
      rows: [
        ['Furthest delivery', `${s.maxDeliveryRadiusKm} km`], ['Jobs first offered to drivers within', `${s.jobBroadcastRadiusKm} km`],
        ['Jobs a driver may hold at once', String(s.driverMaxActiveJobs)], ['Delivery attempts before return', String(s.maxDeliveryAttempts)],
        ['Heavy parcels', `${usd(s.heavySurchargePerKgUsd)} per kg over ${s.heavyThresholdKg} kg`], ['Driver collateral buffer', `${s.collateralBufferPct}%`],
        ['Kuwana hubs', s.hubsEnabled ? 'On (hub stock competes)' : 'Off (stores deliver)'],
      ],
    },
    {
      title: 'Cash on delivery', edit: { label: 'Edit COD rules', route: '/ops/settings' },
      rows: [
        ['Cash on delivery', s.codEnabled ? 'On' : 'Off'], ['Largest COD order', usd(s.codMaxOrderUsd)],
        ['Minimum buyer trust score', String(s.codMinTrustScore)], ['Upfront deposit (delivery + COD fee)', s.codDepositRequired ? 'Required' : 'Not required'],
      ],
    },
  ];
  return (
    <>
      <Typography variant="bodySm" color={t.textSecondary}>
        These apply to every new marketplace order. Saving a change on the edit screens asks for a reason, shows what it will affect, and is kept in the audit log.
      </Typography>
      <View style={styles.grid}>
        {groups.map((g) => (
          <Panel key={g.title} title={g.title} style={styles.gridCell} right={<Button label={g.edit.label} size="sm" variant="ghost" icon={<Pencil size={14} color={t.accent} />} onPress={() => router.push(g.edit.route as never)} />}>
            {g.rows.map(([k, v]) => (
              <View key={k} style={[styles.ruleRow, { borderColor: t.border }]}>
                <Typography variant="bodySm" color={t.textSecondary} style={styles.flex}>{k}</Typography>
                <Typography variant="bodySm" weight="semibold">{v}</Typography>
              </View>
            ))}
          </Panel>
        ))}
      </View>
      <Panel title="Places and prices">
        <ToolLinks tools={[
          { label: 'Towns, suburbs & zones', hint: 'Where Kuwana delivers, and the zone price matrix per town', route: '/ops/locations' },
          { label: 'Pickup points', hint: 'Partner counters, daily capacity and agent fees', route: '/ops/pickup-points' },
          { label: 'Distance fees', hint: 'Fallback buyer fee and driver pay by vehicle and distance', route: '/ops/fees' },
          { label: 'Food & services settings', hint: 'Commission, service fee and tax on food & service orders', route: '/admin/settings' },
        ]} />
      </Panel>
    </>
  );
}

// ── Promo codes ──
function PromoForm({ onDone }: { onDone: () => void }) {
  const [code, setCode] = useState('');
  const [type, setType] = useState<'PERCENT' | 'FIXED'>('PERCENT');
  const [value, setValue] = useState('');
  const [min, setMin] = useState('');
  const [maxUses, setMaxUses] = useState('');
  const [expires, setExpires] = useState('');
  const v = parseAmount(value);
  const m = min.trim() ? parseAmount(min) : 0;
  const uses = maxUses.trim() ? Number(maxUses) : undefined;
  const expiry = expires.trim() ? new Date(`${expires.trim()}T23:59:59`) : undefined;
  const errors = [
    !/^[A-Za-z0-9_-]{3,30}$/.test(code.trim()) && 'Code: 3–30 letters or numbers',
    (!v || v <= 0) && 'Enter a discount above 0',
    type === 'PERCENT' && v !== undefined && v > 100 && 'A percentage cannot exceed 100',
    m === undefined && 'Minimum order must be a number',
    uses !== undefined && (!Number.isInteger(uses) || uses < 1) && 'Uses must be a whole number above 0',
    expiry && (Number.isNaN(expiry.getTime()) ? 'Expiry: use YYYY-MM-DD' : expiry < new Date() && 'Expiry must be in the future'),
  ].filter(Boolean) as string[];
  const create = useOpsAction(() => api.post('/admin/promo-codes', {
    code: code.trim().toUpperCase(), type, value: v, minSubtotal: m ?? 0,
    ...(uses ? { maxUses: uses } : {}), ...(expiry ? { expiresAt: expiry.toISOString() } : {}),
  }));
  return (
    <Panel title="New promo code">
      <Field label="Code" value={code} onChangeText={(s) => setCode(s.toUpperCase())} placeholder="e.g. WELCOME10" autoCapitalize="characters" />
      <Tabs value={type} onChange={setType} options={[{ value: 'PERCENT', label: '% off' }, { value: 'FIXED', label: '$ off' }]} />
      <Field label={type === 'PERCENT' ? 'Discount (%)' : 'Discount ($)'} value={value} onChangeText={setValue} keyboardType="decimal-pad" placeholder={type === 'PERCENT' ? '10' : '5.00'} />
      <Field label="Minimum order ($)" value={min} onChangeText={setMin} keyboardType="decimal-pad" placeholder="0" />
      <Field label="Maximum uses (optional)" value={maxUses} onChangeText={setMaxUses} keyboardType="number-pad" placeholder="No limit" />
      <Field label="Expires (optional)" value={expires} onChangeText={setExpires} placeholder="YYYY-MM-DD" hint="Ends at midnight that day" />
      {code.length > 0 && errors.map((e) => <Typography key={e} variant="caption" color="#DC2626">{e}</Typography>)}
      <Button label="Create code" size="sm" disabled={errors.length > 0} loading={create.isPending}
        onPress={() => create.mutateAsync(undefined).then(() => { notify('Promo code created', code.toUpperCase()); onDone(); }).catch(fail('Not created'))} />
    </Panel>
  );
}

function PromoCodes() {
  const t = useMarketTheme();
  const { data: me } = useConsoleMe();
  const { data, isLoading, error } = usePromoCodes();
  const [adding, setAdding] = useState(false);
  const canEdit = !!me?.can.config;
  const toggle = useOpsAction((p: PromoCode) => api.patch(`/admin/promo-codes/${p.id}`, { isActive: !p.isActive }));
  const cols: Column<PromoCode>[] = [
    { key: 'c', label: 'Code', render: (p) => <Typography variant="bodySm" weight="bold">{p.code}</Typography> },
    { key: 'v', label: 'Discount', render: (p) => (p.type === 'PERCENT' ? `${Number(p.value)}% off` : `${usd(p.value)} off`) },
    { key: 'm', label: 'Min. order', render: (p) => (Number(p.minSubtotal) ? usd(p.minSubtotal) : 'None') },
    { key: 'u', label: 'Used', render: (p) => `${p.usedCount}${p.maxUses ? ` of ${p.maxUses}` : ''}` },
    { key: 'e', label: 'Expires', render: (p) => (p.expiresAt ? formatDateTime(p.expiresAt) : 'Never') },
    { key: 's', label: 'Status', render: (p) => {
      const expired = p.expiresAt && new Date(p.expiresAt) < new Date();
      const usedUp = p.maxUses !== null && p.usedCount >= p.maxUses;
      return <Pill label={!p.isActive ? 'Off' : expired ? 'Expired' : usedUp ? 'Used up' : 'Active'} tone={p.isActive && !expired && !usedUp ? 'good' : undefined} />;
    } },
    { key: 'a', label: '', render: (p) => canEdit ? (
      <Button label={p.isActive ? 'Turn off' : 'Turn on'} size="sm" variant={p.isActive ? 'ghost' : 'outline'} loading={toggle.isPending && toggle.variables?.id === p.id}
        onPress={() => toggle.mutateAsync(p).catch(fail('Not changed'))} />
    ) : null },
  ];
  return (
    <>
      <Panel>
        <Typography variant="bodySm" color={t.textSecondary}>
          Promo codes currently apply to food & service orders only. The shop (marketplace) checkout doesn’t take codes yet.
        </Typography>
      </Panel>
      <View style={styles.row}>
        {!canEdit ? <NoAccess text="Only admins with configuration rights can create or switch off codes." /> : <View />}
        {canEdit && <Button label={adding ? 'Close' : 'New promo code'} size="sm" variant={adding ? 'ghost' : 'primary'} onPress={() => setAdding(!adding)} />}
      </View>
      {adding && <PromoForm onDone={() => setAdding(false)} />}
      <DataTable columns={cols} rows={data} rowKey={(p) => p.id} loading={isLoading} error={error} empty="No promo codes yet." />
    </>
  );
}

// ── Exchange rates ──
function Rates() {
  const t = useMarketTheme();
  const { data: me } = useConsoleMe();
  const { data, isLoading, error } = useRates();
  const rows = data?.data;
  const current = rows?.find((r) => r.status === 'CURRENT');
  const [rate, setRate] = useState('');
  const [when, setWhen] = useState('');
  const [note, setNote] = useState('');
  const r = parseAmount(rate);
  const effective = when.trim() ? new Date(when.trim().replace(' ', 'T')) : undefined;
  const badDate = effective && Number.isNaN(effective.getTime());
  const change = r && current ? ((r - current.rate) / current.rate) * 100 : null;
  const save = useOpsAction(() => api.post('/currency/rates', { rate: r, ...(effective ? { effectiveFrom: effective.toISOString() } : {}), ...(note.trim() ? { note: note.trim() } : {}) }));
  const canEdit = !!me?.can.finance;

  const cols: Column<RateRow>[] = [
    { key: 'r', label: 'ZiG per US$1', render: (x) => <Typography variant="bodySm" weight="bold">{x.rate.toFixed(4).replace(/0+$/, '').replace(/\.$/, '')}</Typography> },
    { key: 'f', label: 'From', flex: 1.3, render: (x) => formatDateTime(x.effectiveFrom) },
    { key: 's', label: 'Status', render: (x) => <Pill label={x.status === 'CURRENT' ? 'In use' : x.status === 'SCHEDULED' ? 'Scheduled' : 'Past'} tone={x.status === 'CURRENT' ? 'good' : x.status === 'SCHEDULED' ? 'info' : undefined} /> },
    { key: 'b', label: 'Set by', flex: 1.3, render: (x) => x.setBy ?? x.source },
    { key: 'n', label: 'Note', flex: 1.5, render: (x) => x.note ?? '—' },
  ];
  return (
    <Split ratio={[3, 2]}>
      <Panel title="Rate history">
        <Typography variant="caption" color={t.textSecondary}>Rates are never edited: each change is a new row, so old orders keep the rate they were placed at.</Typography>
        <DataTable columns={cols} rows={rows} rowKey={(x) => x.id} loading={isLoading} error={error} empty="No rate set yet. ZiG prices are hidden until one is." />
      </Panel>
      <Panel title="Set a new rate">
        {current && <KeyValue k="In use now" v={`ZiG ${current.rate} per US$1 since ${formatDateTime(current.effectiveFrom)}`} />}
        {!canEdit ? <NoAccess text="Only admins with finance rights can set the rate." /> : (
          <>
            <Field label="ZiG per US$1" value={rate} onChangeText={setRate} keyboardType="decimal-pad" placeholder={current ? String(current.rate) : '26.75'} />
            {change !== null && (
              <Typography variant="caption" color={Math.abs(change) >= 5 ? t.error : t.textSecondary}>
                {change === 0 ? 'Same as now.' : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change).toFixed(2)}% from the current rate.`}{Math.abs(change) >= 5 ? ' That’s a big move: double-check the figure.' : ''}
              </Typography>
            )}
            <Field label="Takes effect (optional)" value={when} onChangeText={setWhen} placeholder="YYYY-MM-DD HH:MM — blank means now" hint="Harare time on this device. A future time schedules the change." />
            {badDate && <Typography variant="caption" color={t.error}>Use YYYY-MM-DD HH:MM.</Typography>}
            <Field label="Note (optional)" value={note} onChangeText={setNote} placeholder="e.g. RBZ interbank mid-rate" maxLength={200} />
            <Typography variant="caption" color={t.textSecondary}>New prices and orders use it straight away (or from the scheduled time). You’ll be asked for a reason.</Typography>
            <Button label={effective ? 'Schedule rate' : 'Set rate now'} size="sm" disabled={!r || r <= 0 || !!badDate} loading={save.isPending}
              onPress={() => save.mutateAsync(undefined).then(() => { notify('Exchange rate saved', `ZiG ${r} per US$1`); setRate(''); setWhen(''); setNote(''); }).catch(fail('Rate not saved'))} />
          </>
        )}
      </Panel>
    </Split>
  );
}

// ── Audit log ──
const COMMON_ACTIONS = ['SETTINGS_UPDATED', 'EXCHANGE_RATE_SET', 'DISPATCH_OVERRIDE', 'ORDER_CANCELLED', 'DISPUTE_RESOLVED', 'PAYOUT_UPDATED', 'PAYOUT_HOLD_UPDATED', 'SELLER_KYC_UPDATED', 'DRIVER_KYC_UPDATED', 'USER_SUSPENDED', 'REVIEW_MODERATED', 'ADMIN_TEAM_UPDATED', 'ADMIN_ACTION'];

function AuditItem({ a }: { a: AuditRow }) {
  const t = useMarketTheme();
  const [open, setOpen] = useState(false);
  const Chevron = open ? ChevronDown : ChevronRight;
  return (
    <TouchableOpacity onPress={() => setOpen(!open)} style={[styles.auditRow, { borderColor: t.border }]} accessibilityRole="button" accessibilityState={{ expanded: open }}>
      <View style={styles.inline}>
        <Chevron size={14} color={t.textSecondary} />
        <Typography variant="bodySm" weight="semibold" style={styles.flex} numberOfLines={1}>{label(a.action)}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{formatDateTime(a.at)}</Typography>
      </View>
      <Typography variant="caption" color={t.textSecondary}>
        {a.actor ? a.actor.name : 'System'}{a.targetType ? ` · ${a.targetType}` : ''}{a.targetId ? ` ${a.targetId.slice(0, 8)}…` : ''}
      </Typography>
      {!!a.reason && <Typography variant="bodySm">“{a.reason}”</Typography>}
      {open && (
        <View style={[styles.auditDetail, { backgroundColor: t.surfaceVariant }]}>
          {a.changes && Object.entries(a.changes).map(([k, v]) => <KeyValue key={k} k={k} v={String(v)} />)}
          {!a.changes && <Typography variant="caption" color={t.textSecondary}>No field changes recorded.</Typography>}
          <KeyValue k="Request" v={`${a.method ?? ''} ${a.path ?? ''}`.trim() || '—'} />
          {a.targetId && <KeyValue k="Target id" v={a.targetId} />}
          <KeyValue k="IP address" v={a.ip ?? '—'} />
        </View>
      )}
    </TouchableOpacity>
  );
}

function AuditLog() {
  const t = useMarketTheme();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [action, setAction] = useState('');
  const [actorId, setActorId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => { const h = setTimeout(() => { setDebounced(q); setPage(1); }, 300); return () => clearTimeout(h); }, [q]);
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const { data, isLoading, error } = useAudit({
    q: debounced || undefined, action: action || undefined, actorId: actorId || undefined,
    from: day.test(from) ? `${from}T00:00:00` : undefined, to: day.test(to) ? `${to}T23:59:59` : undefined, page,
  });
  const wide = useWide();
  return (
    <>
      <Panel>
        <View style={styles.inline}>
          <Lock size={14} color={t.textSecondary} />
          <Typography variant="bodySm" color={t.textSecondary} style={styles.flex}>
            Every admin change is recorded here with who, when, what and why. Entries can’t be edited or deleted, by anyone.
          </Typography>
        </View>
      </Panel>
      <View style={[styles.filters, wide && styles.filtersWide]}>
        <SearchBox value={q} onChangeText={setQ} placeholder="Search reasons, paths, admin names or a target id" style={wide ? styles.flex : undefined} />
        <View style={styles.inline}>
          <Field label="From" value={from} onChangeText={(v) => { setFrom(v); setPage(1); }} placeholder="YYYY-MM-DD" style={styles.date} />
          <Field label="To" value={to} onChangeText={(v) => { setTo(v); setPage(1); }} placeholder="YYYY-MM-DD" style={styles.date} />
        </View>
      </View>
      <Chips value={action} onChange={(v) => { setAction(v); setPage(1); }} options={[{ value: '', label: 'All actions' }, ...COMMON_ACTIONS.map((a) => ({ value: a, label: label(a) }))]} />
      {data && data.admins.length > 1 && (
        <Chips value={actorId} onChange={(v) => { setActorId(v); setPage(1); }} options={[{ value: '', label: 'All admins' }, ...data.admins.map((a) => ({ value: a.id, label: a.name }))]} />
      )}
      <Panel>
        {isLoading && !data ? <Typography variant="bodySm" color={t.textSecondary}>Loading…</Typography>
          : !data ? <Typography variant="bodySm" color={t.error}>{getErrorMessage(error)}</Typography>
          : data.items.length === 0 ? <Typography variant="bodySm" color={t.textSecondary}>No entries match.</Typography>
          : data.items.map((a) => <AuditItem key={a.id} a={a} />)}
        {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      </Panel>
    </>
  );
}

// ── Admin team ──
const SCOPES: { value: string; label: string; hint: string }[] = [
  { value: 'OPS', label: 'Operations', hint: 'Orders, dispatch, returns, nudging stores' },
  { value: 'FINANCE', label: 'Finance', hint: 'Payouts, refunds, disputes, payout holds, exchange rate, cash-up' },
  { value: 'MODERATION', label: 'Moderation', hint: 'Approve or suspend stores, drivers and providers; catalog; reviews; users' },
  { value: 'CONFIG', label: 'Configuration', hint: 'Fees, SLA timers, zones, pickup points, promo codes, emergency numbers, staff' },
  { value: 'SUPPORT', label: 'Support (read-only)', hint: 'Sees everything, changes nothing' },
];
const scopeLabel = (s: string) => SCOPES.find((x) => x.value === s)?.label ?? label(s);

/** Scope picker. "Super admin" (no scopes) has to be chosen on purpose and confirmed. */
function ScopePicker({ value, onChange }: { value: { superAdmin: boolean; scopes: string[] }; onChange: (v: { superAdmin: boolean; scopes: string[] }) => void }) {
  const t = useMarketTheme();
  const [confirming, setConfirming] = useState(false);
  const toggle = (s: string) => {
    const has = value.scopes.includes(s);
    const scopes = s === 'SUPPORT' ? (has ? [] : ['SUPPORT']) : has ? value.scopes.filter((x) => x !== s) : [...value.scopes.filter((x) => x !== 'SUPPORT'), s];
    onChange({ superAdmin: false, scopes });
  };
  return (
    <View style={styles.scopeList}>
      {SCOPES.map((s) => {
        const on = !value.superAdmin && value.scopes.includes(s.value);
        return (
          <TouchableOpacity key={s.value} onPress={() => toggle(s.value)} style={[styles.scope, { borderColor: on ? t.primary : t.border, backgroundColor: on ? t.surfaceVariant : t.surface }]} accessibilityRole="checkbox" accessibilityState={{ checked: on }}>
            <View style={[styles.check, { borderColor: on ? t.primary : t.border, backgroundColor: on ? t.primary : 'transparent' }]} />
            <View style={styles.flex}>
              <Typography variant="bodySm" weight="semibold">{s.label}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{s.hint}</Typography>
            </View>
          </TouchableOpacity>
        );
      })}
      {value.superAdmin ? (
        <View style={[styles.scope, { borderColor: t.error }]}>
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold" color={t.error}>Super admin: full access</Typography>
            <Typography variant="caption" color={t.textSecondary}>Can change everything, including who is on the admin team.</Typography>
          </View>
          <Button label="Undo" size="sm" variant="ghost" onPress={() => onChange({ superAdmin: false, scopes: [] })} />
        </View>
      ) : confirming ? (
        <View style={[styles.scope, { borderColor: t.warning }]}>
          <Typography variant="caption" style={styles.flex}>Give full access to everything, including the admin team?</Typography>
          <Button label="Cancel" size="sm" variant="ghost" onPress={() => setConfirming(false)} />
          <Button label="Yes, super admin" size="sm" variant="danger" onPress={() => { setConfirming(false); onChange({ superAdmin: true, scopes: [] }); }} />
        </View>
      ) : (
        <Button label="Make super admin instead…" size="sm" variant="ghost" onPress={() => setConfirming(true)} />
      )}
    </View>
  );
}

function AddAdmin({ onDone }: { onDone: () => void }) {
  const t = useMarketTheme();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [access, setAccess] = useState({ superAdmin: false, scopes: ['SUPPORT'] });
  const valid = /^\S+@\S+\.\S+$/.test(email.trim()) && name.trim().length >= 2 && password.length >= 10 && (access.superAdmin || access.scopes.length > 0);
  const add = useOpsAction(() => api.post('/console/team', { email: email.trim(), fullName: name.trim(), password, scopes: access.superAdmin ? [] : access.scopes }));
  return (
    <Panel title="Add an admin">
      <Field label="Full name" value={name} onChangeText={setName} />
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Temporary password" value={password} onChangeText={setPassword} secureTextEntry hint="At least 10 characters. Ask them to change it after signing in." />
      <Typography variant="bodySm" weight="semibold">What they can change</Typography>
      <ScopePicker value={access} onChange={setAccess} />
      {!access.superAdmin && access.scopes.length === 0 && <Typography variant="caption" color={t.error}>Choose at least one, or make them a super admin.</Typography>}
      <Button label="Add admin" size="sm" disabled={!valid} loading={add.isPending}
        onPress={() => add.mutateAsync(undefined).then(() => { notify('Admin added', `${name.trim()} can sign in now.`); onDone(); }).catch(fail('Not added'))} />
    </Panel>
  );
}

function MemberRow({ m, editable }: { m: TeamMember; editable: boolean }) {
  const t = useMarketTheme();
  const [editing, setEditing] = useState(false);
  const [access, setAccess] = useState({ superAdmin: m.scopes.length === 0, scopes: m.scopes });
  const save = useOpsAction((v: { scopes: string[]; active?: boolean }) => api.put(`/console/team/${m.id}`, v));
  const active = m.status === 'ACTIVE';
  const changed = access.superAdmin !== (m.scopes.length === 0) || access.scopes.slice().sort().join() !== m.scopes.slice().sort().join();
  return (
    <View style={[styles.member, { borderColor: t.border }]}>
      <View style={styles.inline}>
        <View style={styles.flex}>
          <Typography variant="bodySm" weight="semibold">{m.name}</Typography>
          <Typography variant="caption" color={t.textSecondary}>{m.email} · added {formatDateTime(m.createdAt)}</Typography>
        </View>
        {!active && <Pill label="Deactivated" tone="bad" />}
      </View>
      <View style={styles.pills}>
        {m.scopes.length === 0 ? <Pill label="Super admin" tone="info" /> : m.scopes.map((s) => <Pill key={s} label={scopeLabel(s)} />)}
      </View>
      {editable && !editing && (
        <View style={styles.inline}>
          <Button label="Change access" size="sm" variant="outline" onPress={() => setEditing(true)} />
          <Button label={active ? 'Deactivate' : 'Reactivate'} size="sm" variant={active ? 'ghost' : 'outline'} loading={save.isPending && save.variables?.active !== undefined}
            onPress={() => save.mutateAsync({ scopes: m.scopes, active: !active }).then(() => notify(active ? 'Admin deactivated' : 'Admin reactivated', m.name)).catch(fail('Not changed'))} />
        </View>
      )}
      {editing && (
        <>
          <ScopePicker value={access} onChange={setAccess} />
          <View style={styles.inline}>
            <Button label="Cancel" size="sm" variant="ghost" onPress={() => { setEditing(false); setAccess({ superAdmin: m.scopes.length === 0, scopes: m.scopes }); }} />
            <Button label="Save access" size="sm" disabled={!changed || (!access.superAdmin && access.scopes.length === 0)} loading={save.isPending}
              onPress={() => save.mutateAsync({ scopes: access.superAdmin ? [] : access.scopes }).then(() => { notify('Access updated', m.name); setEditing(false); }).catch(fail('Not changed'))} />
          </View>
        </>
      )}
    </View>
  );
}

function Team() {
  const t = useMarketTheme();
  const { data: me } = useConsoleMe();
  const { data, isLoading, error } = useTeam();
  const [adding, setAdding] = useState(false);
  const isSuper = !!me?.can.superAdmin;
  return (
    <>
      <Panel title="Who can change what">
        <Typography variant="caption" color={t.textSecondary}>Every admin can view the whole console. Their access decides what they can change; anything else is greyed out or refused by the server.</Typography>
        {SCOPES.map((s) => <KeyValue key={s.value} k={s.label} v={s.hint} />)}
        <KeyValue k="Super admin" v="Everything, including the admin team. Kuwana always keeps at least one." />
      </Panel>
      <View style={styles.row}>
        {isSuper ? <Typography variant="caption" color={t.textSecondary} style={styles.flex}>You can’t change your own access; ask another super admin.</Typography>
          : <NoAccess text="Only super admins can add admins or change access." />}
        {isSuper && <Button label={adding ? 'Close' : 'Add admin'} size="sm" variant={adding ? 'ghost' : 'primary'} onPress={() => setAdding(!adding)} />}
      </View>
      {adding && <AddAdmin onDone={() => setAdding(false)} />}
      <Panel title={`Admin team (${data?.length ?? 0})`}>
        {isLoading ? <Typography variant="bodySm" color={t.textSecondary}>Loading…</Typography>
          : !data ? <Typography variant="bodySm" color={t.error}>{getErrorMessage(error)}</Typography>
          : data.map((m) => <MemberRow key={m.id} m={m} editable={isSuper && m.id !== me?.id} />)}
      </Panel>
    </>
  );
}

/** System & settings: market rules, promo codes, exchange rates, the audit log and the admin team */
export default function ConsoleSystem() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab = (TABS.some((x) => x.value === params.tab) ? params.tab : 'rules') as Tab;
  return (
    <Page>
      <PageHeader title="System & settings" subtitle="Rules every order follows, rates, promo codes, the audit trail and who can change what" />
      <Chips value={tab} onChange={(v) => router.setParams({ tab: v })} options={TABS} />
      {tab === 'rules' && <MarketRules />}
      {tab === 'promos' && <PromoCodes />}
      {tab === 'rates' && <Rates />}
      {tab === 'audit' && <AuditLog />}
      {tab === 'team' && <Team />}
    </Page>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, justifyContent: 'space-between', flexWrap: 'wrap' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  gridCell: { flexGrow: 1, flexBasis: 340, minWidth: 0 },
  ruleRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 6, borderTopWidth: StyleSheet.hairlineWidth },
  filters: { gap: spacing.sm },
  filtersWide: { flexDirection: 'row', alignItems: 'flex-end' },
  date: { width: 130 },
  auditRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: spacing.sm, gap: 2 },
  auditDetail: { borderRadius: radius.md, padding: spacing.sm, marginTop: 4 },
  scopeList: { gap: spacing.xs },
  scope: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, flexWrap: 'wrap' },
  check: { width: 16, height: 16, borderRadius: 4, borderWidth: 2 },
  member: { borderTopWidth: StyleSheet.hairlineWidth, paddingVertical: spacing.sm, gap: spacing.xs },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
