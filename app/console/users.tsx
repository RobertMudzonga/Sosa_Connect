import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, RefreshControl, Linking, Switch } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { Phone, Plus, CheckCircle2, AlertTriangle } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill, Field, StatTile } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { Page, PageHeader, Chips, SearchBox, DataTable, Pager, SlideOver, ToolLinks, KeyValue, useMoney, label, Column } from '@/src/components/console/kit';
import { useBuyers, useEmergencyDirectory, useDebounced, BuyerRow, EmergencyContact } from '@/src/hooks/console/providers';
import { useConsoleMe } from '@/src/hooks/useConsole';
import { useOpsAction } from '@/src/hooks/useOps';
import { api } from '@/src/services/api';
import { notify } from '@/src/utils/notify';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

type Tab = 'buyers' | 'emergency' | 'sos';
const date = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const failed = (title: string) => (e: unknown) => { if ((e as { cancelled?: boolean })?.cancelled) return; notify(title, getErrorMessage(e)); };

// ── Buyers ──
function BuyerDrawer({ buyer, onClose }: { buyer: BuyerRow | null; onClose: () => void }) {
  const t = useMarketTheme();
  const money = useMoney();
  const canModerate = !!useConsoleMe().data?.can.moderation;
  const setStatus = useOpsAction((v: { id: string; status: 'ACTIVE' | 'SUSPENDED' }) => api.patch(`/admin/users/${v.id}/status`, { status: v.status }));
  const change = (status: 'ACTIVE' | 'SUSPENDED') =>
    setStatus.mutateAsync({ id: buyer?.id ?? '', status }).then(() => { notify(status === 'SUSPENDED' ? 'Account suspended' : 'Account reactivated', ''); onClose(); }).catch(failed('Not changed'));

  return (
    <SlideOver open={!!buyer} onClose={onClose} title={buyer?.name ?? 'Buyer'}>
      {buyer && (
        <>
          <View style={styles.pills}>
            <Pill label={label(buyer.status)} tone={buyer.status === 'ACTIVE' ? 'good' : 'bad'} />
            <Pill label={buyer.phoneVerified ? 'Phone verified' : 'Phone not verified'} tone={buyer.phoneVerified ? 'good' : 'warn'} />
          </View>
          <Panel>
            <KeyValue k="Email" v={buyer.email} />
            <KeyValue k="Phone" v={buyer.phone ?? 'None'} />
            <KeyValue k="City" v={buyer.city ?? '—'} />
            <KeyValue k="Joined" v={date(buyer.joined)} />
            <KeyValue k="Orders" v={String(buyer.orders)} />
            <KeyValue k="Wallet credit" v={money(buyer.walletUsd)} />
            <KeyValue k="COD trust" v={`${buyer.codTrustScore} / 100`} />
          </Panel>
          <Typography variant="caption" color={t.textSecondary}>
            Unverified phones can’t place orders. Suspending signs the person out everywhere within 30 seconds; you’ll be asked for a reason.
          </Typography>
          {buyer.status === 'DELETED' ? (
            <Typography variant="bodySm" color={t.textSecondary}>This account was deleted by its owner.</Typography>
          ) : !canModerate ? (
            <Typography variant="bodySm" color={t.textSecondary}>Only admins with moderation rights can suspend accounts.</Typography>
          ) : buyer.status === 'ACTIVE' ? (
            <Button label="Suspend account" variant="danger" size="sm" loading={setStatus.isPending} onPress={() => change('SUSPENDED')} />
          ) : (
            <Button label="Reactivate account" variant="outline" size="sm" loading={setStatus.isPending} onPress={() => change('ACTIVE')} />
          )}
        </>
      )}
    </SlideOver>
  );
}

function BuyersTab({ initialQ }: { initialQ: string }) {
  const t = useMarketTheme();
  const money = useMoney();
  const [q, setQ] = useState(initialQ);
  const [verified, setVerified] = useState<'all' | 'yes' | 'no'>('all');
  const [status, setStatus] = useState<'all' | 'ACTIVE' | 'SUSPENDED'>('all');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<BuyerRow | null>(null);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [dq, verified, status]);
  const { data, isLoading, error } = useBuyers({ q: dq, verified: verified === 'all' ? undefined : verified, status: status === 'all' ? undefined : status, page });

  const columns: Column<BuyerRow>[] = [
    {
      key: 'name', label: 'Buyer', flex: 2, render: (u) => (
        <View>
          <Typography variant="bodySm" weight="semibold" numberOfLines={1}>{u.name}</Typography>
          <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{u.email}</Typography>
        </View>
      ),
    },
    {
      key: 'phone', label: 'Phone', flex: 1.6, render: (u) => (
        <View style={styles.pills}>
          <Typography variant="bodySm">{u.phone ?? '—'}</Typography>
          <Pill label={u.phoneVerified ? 'Verified' : 'Not verified'} tone={u.phoneVerified ? 'good' : 'warn'} />
        </View>
      ),
    },
    { key: 'orders', label: 'Orders', flex: 0.6, align: 'right', render: (u) => String(u.orders) },
    { key: 'wallet', label: 'Wallet', align: 'right', render: (u) => money(u.walletUsd) },
    { key: 'trust', label: 'COD trust', flex: 0.7, align: 'right', render: (u) => String(u.codTrustScore), wideOnly: true },
    { key: 'joined', label: 'Joined', render: (u) => date(u.joined) },
    { key: 'status', label: 'Status', flex: 0.9, render: (u) => <Pill label={label(u.status)} tone={u.status === 'ACTIVE' ? 'good' : 'bad'} /> },
  ];

  return (
    <View style={styles.stack}>
      <View style={styles.tiles}>
        <StatTile label="Phones verified" value={data?.verifiedCount ?? '—'} tone="good" onPress={() => setVerified('yes')} />
        <StatTile label="Not verified yet" value={data?.unverifiedCount ?? '—'} tone={data?.unverifiedCount ? 'warn' : undefined} hint="Can’t order until verified" onPress={() => setVerified('no')} />
      </View>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search name, email or phone" />
      <Chips value={verified} onChange={setVerified} options={[{ value: 'all', label: 'All phones' }, { value: 'yes', label: 'Verified' }, { value: 'no', label: 'Not verified' }]} />
      <Chips value={status} onChange={setStatus} options={[{ value: 'all', label: 'Any status' }, { value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended' }]} />
      <DataTable columns={columns} rows={data?.items} rowKey={(u) => u.id} onRowPress={setOpen} loading={isLoading} error={error} empty="No buyers match." />
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}
      <BuyerDrawer buyer={open} onClose={() => setOpen(null)} />
    </View>
  );
}

// ── Emergency directory ──
type Draft = { label: string; phone: string; category: string; description: string; city: string; isActive: boolean };
const blank: Draft = { label: '', phone: '', category: '', description: '', city: '', isActive: true };

function ContactForm({ contact, onClose }: { contact: EmergencyContact | 'new' | null; onClose: () => void }) {
  const t = useMarketTheme();
  const editing = contact && contact !== 'new' ? contact : null;
  const [d, setD] = useState<Draft>(blank);
  useEffect(() => {
    setD(editing ? { label: editing.label, phone: editing.phone, category: editing.category, description: editing.description ?? '', city: editing.city ?? '', isActive: editing.isActive } : blank);
  }, [contact]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = useOpsAction(() => {
    const body = { label: d.label.trim(), phone: d.phone.trim(), category: d.category.trim().toLowerCase(), description: d.description.trim() || null, city: d.city.trim() || null, isActive: d.isActive };
    return editing ? api.put(`/console/emergency/${editing.id}`, body) : api.post('/console/emergency', body);
  });
  const ok = d.label.trim().length >= 2 && /^[+0-9 ()-]{3,20}$/.test(d.phone.trim()) && d.category.trim().length >= 2;
  const set = (k: keyof Draft) => (v: string) => setD((x) => ({ ...x, [k]: v }));

  return (
    <SlideOver open={!!contact} onClose={onClose} title={editing ? `Edit ${editing.label}` : 'Add emergency number'} width={480}>
      <Field label="Name shown in the app" value={d.label} onChangeText={set('label')} placeholder="e.g. Ambulance" />
      <Field label="Phone number" value={d.phone} onChangeText={set('phone')} placeholder="e.g. 994 or +263 242 700 000" keyboardType="phone-pad"
        hint={editing ? 'Changing the number clears its “checked” mark until someone rings it again.' : 'Ring it to check it works, then mark it as checked.'} />
      <Field label="Category" value={d.category} onChangeText={set('category')} placeholder="medical, security, fire, towing…" autoCapitalize="none" />
      <Field label="Description (optional)" value={d.description} onChangeText={set('description')} placeholder="e.g. City of Harare ambulance service" />
      <Field label="Town (optional)" value={d.city} onChangeText={set('city')} placeholder="Nationwide if blank" />
      <View style={styles.switchRow}>
        <View style={styles.flex}>
          <Typography variant="bodySm" weight="semibold">Shown in the app</Typography>
          <Typography variant="caption" color={t.textSecondary}>Turn off to hide a number without deleting it.</Typography>
        </View>
        <Switch value={d.isActive} onValueChange={(isActive) => setD((x) => ({ ...x, isActive }))} />
      </View>
      <Button label={editing ? 'Save changes' : 'Add number'} disabled={!ok} loading={save.isPending}
        onPress={() => save.mutateAsync(undefined).then(() => { notify(editing ? 'Saved' : 'Added', ''); onClose(); }).catch(failed('Not saved'))} />
    </SlideOver>
  );
}

function ContactRow({ c, canEdit, onEdit }: { c: EmergencyContact; canEdit: boolean; onEdit: () => void }) {
  const t = useMarketTheme();
  const verify = useOpsAction(() => api.post(`/console/emergency/${c.id}/verify`));
  return (
    <View style={[styles.contact, { borderColor: t.border }]}>
      <View style={styles.contactHead}>
        <View style={styles.flex}>
          <Typography variant="bodySm" weight="semibold">{c.label}{!c.isActive ? ' (hidden)' : ''}</Typography>
          <Typography variant="caption" color={t.textSecondary}>{[c.description, c.city].filter(Boolean).join(' · ') || 'Nationwide'}</Typography>
        </View>
        <TouchableOpacity onPress={() => Linking.openURL(`tel:${c.phone.replace(/[^+0-9]/g, '')}`)} style={[styles.call, { borderColor: t.border }]} accessibilityRole="link" accessibilityLabel={`Call ${c.label}`}>
          <Phone size={14} color={t.accent} />
          <Typography variant="bodySm" weight="bold" color={t.accent}>{c.phone}</Typography>
        </TouchableOpacity>
      </View>
      <View style={styles.pills}>
        {c.needsCheck ? (
          <View style={styles.inline}><AlertTriangle size={14} color={t.warning} /><Typography variant="caption" color={t.warning}>{c.verifiedAt ? `Last checked ${date(c.verifiedAt)}; due again` : 'Needs checking'}</Typography></View>
        ) : (
          <View style={styles.inline}><CheckCircle2 size={14} color={t.success} /><Typography variant="caption" color={t.textSecondary}>Checked {date(c.verifiedAt!)}{c.verifiedByName ? ` by ${c.verifiedByName}` : ''}</Typography></View>
        )}
        {canEdit && (
          <>
            <Button label="Mark as checked" size="sm" variant="ghost" loading={verify.isPending}
              onPress={() => verify.mutateAsync(undefined).then(() => notify('Marked as checked', `${c.label} rang through.`)).catch(failed('Not saved'))} />
            <Button label="Edit" size="sm" variant="ghost" onPress={onEdit} />
          </>
        )}
      </View>
    </View>
  );
}

function EmergencyTab() {
  const t = useMarketTheme();
  const canEdit = !!useConsoleMe().data?.can.config;
  const { data, isLoading, error } = useEmergencyDirectory();
  const [editing, setEditing] = useState<EmergencyContact | 'new' | null>(null);
  const groups = (data ?? []).reduce<Record<string, EmergencyContact[]>>((g, c) => { (g[c.category] ??= []).push(c); return g; }, {});
  const due = data?.filter((c) => c.isActive && c.needsCheck).length ?? 0;

  return (
    <View style={styles.stack}>
      <View style={styles.headRow}>
        <Typography variant="bodySm" color={t.textSecondary} style={styles.flex}>
          The numbers buyers see on the SOS screen. Ring each one at least every 90 days and mark it as checked.{due ? ` ${due} due now.` : ''}
        </Typography>
        {canEdit && <Button label="Add number" size="sm" icon={<Plus size={14} color="#fff" />} onPress={() => setEditing('new')} />}
      </View>
      {!canEdit && <Typography variant="caption" color={t.textSecondary}>Only admins with configuration rights can change these.</Typography>}
      {isLoading ? <Typography variant="bodySm" color={t.textSecondary}>Loading…</Typography>
        : error ? <Typography variant="bodySm" color={t.error}>{getErrorMessage(error)}</Typography>
        : !data?.length ? <Typography variant="bodySm" color={t.textSecondary}>No numbers yet.</Typography>
        : Object.entries(groups).map(([cat, list]) => (
          <Panel key={cat} title={cat.charAt(0).toUpperCase() + cat.slice(1)} right={<Pill label={`${list.length}`} />}>
            {list.map((c) => <ContactRow key={c.id} c={c} canEdit={canEdit} onEdit={() => setEditing(c)} />)}
          </Panel>
        ))}
      <ContactForm contact={editing} onClose={() => setEditing(null)} />
    </View>
  );
}

/** Users & emergency: the buyer directory, phone verification, and the emergency numbers in the app */
export default function UsersScreen() {
  const t = useMarketTheme();
  const params = useLocalSearchParams<{ tab?: string; q?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'emergency' || params.tab === 'sos' ? params.tab : 'buyers');
  const buyers = useBuyers({ q: '', page: 1 });
  const contacts = useEmergencyDirectory();

  return (
    <Page refreshControl={<RefreshControl refreshing={buyers.isRefetching || contacts.isRefetching} onRefresh={() => { buyers.refetch(); contacts.refetch(); }} tintColor={t.accent} />}>
      <PageHeader title="Users & emergency" subtitle="Buyers, their phone verification and accounts, and the emergency numbers in the app." />
      <Chips value={tab} onChange={setTab} options={[
        { value: 'buyers', label: 'Buyers', count: buyers.data?.total },
        { value: 'emergency', label: 'Emergency directory', count: contacts.data?.length },
        { value: 'sos', label: 'SOS alerts' },
      ]} />
      {tab === 'buyers' && <BuyersTab initialQ={params.q ?? ''} />}
      {tab === 'emergency' && <EmergencyTab />}
      {tab === 'sos' && (
        <ToolLinks tools={[
          { label: 'SOS alerts', hint: 'Live panic-button alerts from buyers, with location; resolve them here', route: '/admin/alerts' },
          { label: 'Emergency contacts (as buyers see them)', hint: 'The public SOS numbers screen in the app', route: '/emergency-contacts' },
        ]} />
      )}
    </Page>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: spacing.md },
  tiles: { flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, flexWrap: 'wrap' },
  contact: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm, gap: 4 },
  contactHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  call: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: 10, paddingVertical: 4 },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
