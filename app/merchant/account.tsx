import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator, RefreshControl, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { Image } from 'expo-image';
import {
  CheckCircle2, Circle, ChevronRight, ShieldCheck, ShieldAlert, Users, Wallet, Star, BarChart3, LifeBuoy, Lock, Store, LogOut, Pencil, Plus, MapPin,
} from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill, Field } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspacePage } from '@/src/components/workspace/WorkspaceChrome';
import { useSellerSummary, useWorkspaceAction, SellerSummary } from '@/src/hooks/useWorkspace';
import { useMySellerProfile, useUpdateSellerProfile } from '@/src/hooks/useMerchant';
import { useAuthStore } from '@/src/store/auth-store';
import { useCartStore } from '@/src/store/cart-store';
import { useFavouritesStore } from '@/src/store/favourites-store';
import { unregisterFromPush } from '@/src/services/notifications';
import { api } from '@/src/services/api';
import { getErrorMessage } from '@/src/utils/format';
import { notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const STATUS_COPY: Record<SellerSummary['store']['kycStatus'], { label: string; tone: 'good' | 'warn' | 'bad'; body: string }> = {
  APPROVED: { label: 'Approved', tone: 'good', body: 'Your store is verified and buyers can order from it.' },
  PENDING: { label: 'Being checked', tone: 'warn', body: 'Kuwana is checking your details. Finish any steps below so nothing holds it up.' },
  REJECTED: { label: 'Action required', tone: 'bad', body: 'Verification wasn’t approved. Fix what Kuwana noted below, then email seller support so we can look again.' },
  SUSPENDED: { label: 'Suspended', tone: 'bad', body: 'Buyers can’t see your products. Email seller support to find out what’s needed.' },
};

function LinkRow({ icon: Icon, label, hint, onPress, danger }: { icon: typeof Store; label: string; hint?: string; onPress: () => void; danger?: boolean }) {
  const t = useMarketTheme();
  return (
    <TouchableOpacity onPress={onPress} style={[styles.link, { borderColor: t.border }]} accessibilityRole="button">
      <Icon size={20} color={danger ? t.error : t.accent} />
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="semibold" color={danger ? t.error : t.text}>{label}</Typography>
        {!!hint && <Typography variant="caption" color={t.textSecondary}>{hint}</Typography>}
      </View>
      {!danger && <ChevronRight size={18} color={t.textSecondary} />}
    </TouchableOpacity>
  );
}

function BranchRow({ b, isOwner }: { b: SellerSummary['branches'][number]; isOwner: boolean }) {
  const t = useMarketTheme();
  const router = useRouter();
  const toggle = useWorkspaceAction((isPaused: boolean) => api.post(`/workspace/seller/branches/${b.id}/open`, { isPaused }));
  const [optimistic, setOptimistic] = useState<boolean | null>(null);
  const paused = optimistic ?? b.isPaused;
  return (
    <View style={[styles.branch, { borderColor: t.border }]}>
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="semibold">{b.name}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{b.area || b.code}</Typography>
        <Typography variant="caption" color={t.textSecondary}>
          {!b.isActive ? 'Closed by Kuwana' : paused ? 'Closed for now' : b.openNow ? 'Open now' : 'Outside opening hours'} · Today {b.todayHours}
        </Typography>
        <View style={styles.inline}>
          <MapPin size={12} color={b.pinChecked ? t.success : t.warning} />
          <Typography variant="caption" color={b.pinChecked ? t.success : t.warning}>{b.pinChecked ? 'Map pin checked by Kuwana' : 'Map pin not checked yet'}</Typography>
        </View>
      </View>
      <View style={styles.branchActions}>
        {b.isActive && (
          <Switch
            value={!paused}
            disabled={toggle.isPending}
            onValueChange={(open) => {
              setOptimistic(!open);
              toggle.mutateAsync(!open).then(() => setOptimistic(null)).catch((e) => { setOptimistic(null); notify('Not changed', getErrorMessage(e, 'Check your connection and try again.')); });
            }}
            accessibilityLabel={`${b.name} is ${paused ? 'closed' : 'open'}; switch to ${paused ? 'open' : 'close'} it`}
          />
        )}
        {isOwner && (
          <TouchableOpacity onPress={() => router.push({ pathname: '/merchant/branch', params: { id: b.id } })} style={styles.iconBtn} accessibilityLabel={`Edit ${b.name}: address, hours and pin`}>
            <Pencil size={16} color={t.accent} />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

function ProfileEditor({ onDone }: { onDone: () => void }) {
  const { data: profile } = useMySellerProfile();
  const update = useUpdateSellerProfile();
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [description, setDescription] = useState(profile?.description ?? '');
  useEffect(() => { setPhone(profile?.phone ?? ''); setDescription(profile?.description ?? ''); }, [profile]);
  const save = () =>
    update.mutateAsync({ ...(phone.trim() ? { phone: phone.trim() } : {}), description: description.trim() })
      .then(() => { notify('Saved', 'Your store details are updated.'); onDone(); })
      .catch((e) => notify('Not saved', getErrorMessage(e, 'Check the phone number (e.g. +263771234567) and try again.')));
  return (
    <View style={styles.editor}>
      <Field label="Store phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" placeholder="+263771234567" hint="Kuwana and drivers call this number about orders." />
      <Field label="About your store" value={description} onChangeText={setDescription} multiline placeholder="What you sell and what makes you different" style={styles.multiline} />
      <View style={styles.inline}>
        <Button label="Cancel" variant="ghost" size="sm" onPress={onDone} />
        <Button label="Save" size="sm" loading={update.isPending} onPress={save} />
      </View>
    </View>
  );
}

/** Seller workspace: store profile, verification, branches, team and settings */
export default function AccountScreen() {
  const t = useMarketTheme();
  const router = useRouter();
  const staff = useAuthStore((s) => s.user?.role) === 'STORE_STAFF';
  const clearAuth = useAuthStore((s) => s.clearAuth);
  const { data, isLoading, error, refetch, isRefetching } = useSellerSummary();
  const profile = useMySellerProfile();
  const [editing, setEditing] = useState(false);

  const signOut = async () => {
    await unregisterFromPush();
    const { refreshToken } = useAuthStore.getState();
    if (refreshToken) await api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    useCartStore.getState().clearCart();
    useFavouritesStore.getState().setItems([]);
    clearAuth();
    router.replace('/(auth)/login');
  };

  if (!data) {
    return (
      <WorkspacePage>
        {isLoading ? <ActivityIndicator color={t.accent} /> : (
          <Panel>
            <Typography variant="bodySm" color={t.error}>{getErrorMessage(error, 'Couldn’t load your account.')}</Typography>
            <Button label="Try again" size="sm" variant="outline" onPress={() => refetch()} />
          </Panel>
        )}
        <LinkRow icon={LogOut} label="Sign out" onPress={signOut} danger />
      </WorkspacePage>
    );
  }

  const status = STATUS_COPY[data.store.kycStatus];
  const owner = data.store.isOwner;
  const p = profile.data;
  const payoutSet = [p?.usdPayoutDetails && Object.keys(p.usdPayoutDetails).length ? 'USD account' : null, p?.zigPayoutDetails && Object.keys(p.zigPayoutDetails).length ? 'ZiG account' : null].filter(Boolean) as string[];
  const toneColor = status.tone === 'good' ? t.success : status.tone === 'warn' ? t.warning : t.error;

  return (
    <WorkspacePage refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={() => { refetch(); profile.refetch(); }} tintColor={t.accent} />}>
      <Panel>
        <View style={styles.inline}>
          <View style={[styles.logo, { backgroundColor: t.surfaceVariant }]}>
            {data.store.logoUrl ? <Image source={{ uri: data.store.logoUrl }} style={styles.fill} contentFit="cover" /> : <Store size={26} color={t.textSecondary} />}
          </View>
          <View style={styles.flex}>
            <Typography variant="h3" weight="bold">{data.store.name}</Typography>
            <Typography variant="caption" color={t.textSecondary}>
              {data.store.kycTier === 'REGISTERED' ? 'Registered business' : 'Informal trader'}{p?.phone ? ` · ${p.phone}` : ''}{p?.city ? ` · ${p.city.name}` : ''}
            </Typography>
            {staff && <Typography variant="caption" color={t.textSecondary}>You’re signed in as branch staff.</Typography>}
          </View>
        </View>
        {!!p?.description && !editing && <Typography variant="bodySm" color={t.textSecondary}>{p.description}</Typography>}
        {owner && (editing ? <ProfileEditor onDone={() => setEditing(false)} /> : (
          <View style={styles.inline}>
            <Button label="Edit details" size="sm" variant="outline" icon={<Pencil size={14} color={t.accent} />} onPress={() => setEditing(true)} />
            <Button label="View my shop page" size="sm" variant="ghost" onPress={() => router.push({ pathname: '/shop/[slug]', params: { slug: data.store.slug } })} />
          </View>
        ))}
      </Panel>

      <Panel title="Verification" right={<Pill label={status.label} tone={status.tone} />}>
        <View style={styles.inline}>
          {status.tone === 'good' ? <ShieldCheck size={20} color={toneColor} /> : <ShieldAlert size={20} color={toneColor} />}
          <Typography variant="bodySm" style={styles.flex}>{status.body}</Typography>
        </View>
        {!!data.store.rejectionNote && <Typography variant="bodySm" color={t.error}>Kuwana’s note: {data.store.rejectionNote}</Typography>}
        {owner && data.kycSteps.map((s) => (
          <View key={s.key} style={styles.inline}>
            {s.done ? <CheckCircle2 size={18} color={t.success} /> : <Circle size={18} color={t.textSecondary} />}
            <Typography variant="bodySm" color={s.done ? t.textSecondary : t.text}>{s.label}</Typography>
          </View>
        ))}
        {data.store.kycStatus !== 'APPROVED' && <Button label="Email seller support" size="sm" variant="outline" onPress={() => router.push('/merchant/support')} />}
      </Panel>

      <Panel title={data.branches.length === 1 ? 'Branch' : `Branches (${data.branches.length})`} right={owner ? <Button label="Add" size="sm" variant="ghost" icon={<Plus size={14} color={t.accent} />} onPress={() => router.push('/merchant/branch')} /> : undefined}>
        <Typography variant="caption" color={t.textSecondary}>Switch a branch off to stop new orders for now, for example during a power cut. Opening hours are set in each branch’s details.</Typography>
        {data.branches.length === 0
          ? <Typography variant="bodySm" color={t.textSecondary}>No branches yet. Add one with its address and map pin so buyers nearby can order.</Typography>
          : data.branches.map((b) => <BranchRow key={b.id} b={b} isOwner={owner} />)}
        {owner && data.branches.length > 1 && <Button label="Manage all branches" size="sm" variant="ghost" onPress={() => router.push('/merchant/branches-manager' as never)} />}
      </Panel>

      {owner && (
        <Panel title="Money & team">
          <LinkRow icon={Wallet} label="Payout account" hint={payoutSet.length ? `Set: ${payoutSet.join(' and ')}. Change it on the payouts page.` : 'Not set yet: add EcoCash or a bank account to get paid'} onPress={() => router.push('/merchant/payouts')} />
          <LinkRow icon={Users} label="Branch staff" hint="Give staff their own sign-in for one branch" onPress={() => router.push('/merchant/staff')} />
        </Panel>
      )}

      <Panel title="Performance & help">
        <LinkRow icon={Star} label="Reviews & performance" hint={data.health.ratingCount ? `${data.health.rating.toFixed(1)} ★ from ${data.health.ratingCount} reviews · ${Math.round(data.health.slaScore)}% on time` : `${Math.round(data.health.slaScore)}% on time`} onPress={() => router.push('/merchant/reviews' as never)} />
        <LinkRow icon={BarChart3} label="Detailed analytics" hint="Trends for sales, acceptance and packing time" onPress={() => router.push('/merchant/analytics' as never)} />
        <LinkRow icon={LifeBuoy} label="Help & support" hint="Answers to common questions, and how to reach us" onPress={() => router.push('/merchant/support' as never)} />
        <LinkRow icon={Lock} label="Privacy & security" hint="Change your password, delete your account" onPress={() => router.push('/security')} />
      </Panel>

      <LinkRow icon={LogOut} label="Sign out" onPress={signOut} danger />
    </WorkspacePage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  logo: { width: 56, height: 56, borderRadius: radius.md, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth },
  branch: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  branchActions: { alignItems: 'center', gap: spacing.xs },
  iconBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  editor: { gap: spacing.sm },
  multiline: { minHeight: 80, textAlignVertical: 'top' },
});
