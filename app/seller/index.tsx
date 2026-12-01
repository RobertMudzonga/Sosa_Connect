import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, ActivityIndicator, RefreshControl, Switch } from 'react-native';
import { useRouter } from 'expo-router';
import { AlarmClock, CheckCircle2, Circle, ChevronRight, Eye, EyeOff, ShieldAlert, Star, Plus } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, StatTile } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { WorkspacePage } from '@/src/components/workspace/WorkspaceChrome';
import { useProviderSummary, useWorkspaceAction, useWorkspaceMoney, ProviderSummary } from '@/src/hooks/useWorkspace';
import { api } from '@/src/services/api';
import { getErrorMessage } from '@/src/utils/format';
import { confirmAction, notify } from '@/src/utils/notify';
import { radius, spacing } from '@/src/theme/spacing';

const APPROVAL: Record<string, { title: string; body: string; tone: 'warn' | 'bad' } | undefined> = {
  PENDING: { title: 'Kuwana is checking your business', body: 'You can set everything up now. Buyers can order as soon as you are approved.', tone: 'warn' },
  REJECTED: { title: 'Action needed: not approved yet', body: 'Fix the points in Kuwana’s note, then contact support so we can look again.', tone: 'bad' },
  SUSPENDED: { title: 'Your business is suspended', body: 'Buyers can’t see you or order. Contact support to resolve it.', tone: 'bad' },
};

/** What each unfinished step means for buyers, in plain words */
const WHY: Record<string, string> = {
  profile: 'they can’t contact you',
  location: 'we don’t know where you are, so you don’t show up in “near me” searches',
  hours: 'they don’t know when you’re open',
  services: 'you have nothing listed to order',
  approved: 'Kuwana hasn’t approved you yet',
  open: 'you’re set to closed',
};

const STEP_ROUTE: Record<string, string> = { profile: '/seller/settings', location: '/seller/settings', hours: '/seller/settings', services: '/seller/services' };

/** 7m, 3h, 2d */
const waitLabel = (m: number) => (m < 60 ? `${m}m` : m < 48 * 60 ? `${Math.round(m / 60)}h` : `${Math.round(m / 1440)}d`);

function useNow() {
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const h = setInterval(() => setNow(Date.now()), 30_000); return () => clearInterval(h); }, []);
  return now;
}

function WaitingOrder({ o, fetchedAt }: { o: ProviderSummary['waiting'][number]; fetchedAt: number }) {
  const t = useMarketTheme();
  const router = useRouter();
  const now = useNow();
  const money = useWorkspaceMoney();
  const mins = o.minutesWaiting + Math.max(0, Math.round((now - fetchedAt) / 60000));
  const color = mins > 10 ? t.error : mins > 5 ? t.warning : t.accent;
  return (
    <TouchableOpacity onPress={() => router.replace('/seller/orders')} style={[styles.urgent, { borderColor: color, backgroundColor: t.surface }]}
      accessibilityRole="button" accessibilityLabel={`Order ${o.ref}, waiting ${waitLabel(mins)}. Open orders to accept it`}>
      <AlarmClock size={22} color={color} />
      <View style={styles.flex}>
        <Typography variant="bodySm" weight="bold">Accept #{o.ref}</Typography>
        <Typography variant="caption" color={t.textSecondary}>{o.items} item{o.items === 1 ? '' : 's'} · {o.fulfilment === 'COLLECTION' ? 'Collection' : 'Delivery'} · {money(o.totalUsd)}</Typography>
      </View>
      <View style={styles.countdown}>
        <Typography variant="h3" weight="bold" color={color}>{waitLabel(mins)}</Typography>
        <Typography variant="caption" color={t.textSecondary}>waiting</Typography>
      </View>
    </TouchableOpacity>
  );
}

/** Provider workspace home: open/closed, what needs doing, go-live checklist, money and reviews */
export default function ProviderHome() {
  const t = useMarketTheme();
  const router = useRouter();
  const money = useWorkspaceMoney();
  const { data, isLoading, error, refetch, isRefetching, dataUpdatedAt } = useProviderSummary();
  const setOpen = useWorkspaceAction((isOpen: boolean) => api.patch('/providers/me', { isOpen }));
  const [optimisticOpen, setOptimisticOpen] = useState<boolean | null>(null);

  if (!data) {
    return (
      <View style={[styles.center, { backgroundColor: t.background }]}>
        {isLoading ? <ActivityIndicator color={t.accent} /> : (
          <>
            <Typography color={t.textSecondary} align="center">{getErrorMessage(error, 'Couldn’t load your business. Check your connection.')}</Typography>
            <Button label="Try again" variant="outline" size="sm" onPress={() => refetch()} />
          </>
        )}
      </View>
    );
  }

  const p = data.provider;
  const isOpen = optimisticOpen ?? p.isOpen;
  const approval = APPROVAL[p.approvalStatus];
  const missing = data.steps.filter((s) => !s.done);
  const q = data.queue;

  const toggleOpen = async (next: boolean) => {
    const ok = await confirmAction(
      next ? 'Open for orders?' : 'Close for now?',
      next ? 'Buyers nearby can see you and place orders straight away.' : 'Buyers can still see you, but can’t order until you open again. Orders you already accepted are not affected.',
      next ? 'Open' : 'Close',
      !next,
    );
    if (!ok) return;
    setOptimisticOpen(next);
    setOpen.mutateAsync(next)
      .then(() => setOptimisticOpen(null))
      .catch((e) => { setOptimisticOpen(null); notify('Not changed', getErrorMessage(e, 'Check your connection and try again.')); });
  };

  return (
    <WorkspacePage refreshControl={<RefreshControl refreshing={isRefetching} onRefresh={refetch} tintColor={t.accent} />}>
      <View style={[styles.openCard, { backgroundColor: isOpen ? t.success : t.surface, borderColor: isOpen ? t.success : t.border }]}>
        <View style={styles.flex}>
          <Typography variant="h3" weight="bold" color={isOpen ? '#fff' : t.text}>{isOpen ? 'Open for orders' : 'Closed'}</Typography>
          <Typography variant="caption" color={isOpen ? '#fff' : t.textSecondary}>{isOpen ? 'Tap the switch when you need a break.' : 'Buyers can’t order until you open.'}</Typography>
        </View>
        <Switch value={isOpen} disabled={setOpen.isPending} onValueChange={toggleOpen} accessibilityLabel={isOpen ? 'Open; switch to close' : 'Closed; switch to open'}
          trackColor={{ true: '#ffffff80', false: t.border }} thumbColor={isOpen ? '#fff' : undefined} style={styles.bigSwitch} />
      </View>

      {approval && (
        <Panel style={{ borderColor: approval.tone === 'bad' ? t.error : t.warning, borderWidth: 1 }}>
          <View style={styles.row}>
            <ShieldAlert size={20} color={approval.tone === 'bad' ? t.error : t.warning} />
            <Typography variant="body" weight="bold" style={styles.flex}>{approval.title}</Typography>
          </View>
          <Typography variant="bodySm" color={t.textSecondary}>{approval.body}</Typography>
          {!!p.rejectionNote && <Typography variant="bodySm" color={t.error}>Kuwana’s note: {p.rejectionNote}</Typography>}
        </Panel>
      )}

      <Panel>
        <View style={styles.row}>
          {data.discoverable ? <Eye size={20} color={t.success} /> : <EyeOff size={20} color={t.warning} />}
          <Typography variant="body" weight="bold" style={styles.flex}>
            {data.discoverable ? 'You are visible to nearby buyers' : 'Buyers can’t find you yet'}
          </Typography>
        </View>
        {!data.discoverable && (
          <Typography variant="bodySm" color={t.textSecondary}>
            Because {missing.map((s) => WHY[s.key] ?? s.label.toLowerCase()).join('; ')}.
          </Typography>
        )}
        {data.steps.map((s) => {
          const route = !s.done ? STEP_ROUTE[s.key] : undefined;
          const Row = route ? TouchableOpacity : View;
          return (
            <Row key={s.key} onPress={route ? () => router.replace(route as never) : undefined} style={styles.step} accessibilityRole={route ? 'link' : undefined}>
              {s.done ? <CheckCircle2 size={18} color={t.success} /> : <Circle size={18} color={t.textSecondary} />}
              <Typography variant="bodySm" color={s.done ? t.textSecondary : t.text} style={[styles.flex, s.done ? styles.done : undefined]}>{s.label}</Typography>
              {route && <ChevronRight size={16} color={t.textSecondary} />}
            </Row>
          );
        })}
      </Panel>

      {data.waiting.length > 0 ? (
        <View style={styles.section}>
          <Typography variant="body" weight="bold">Do now</Typography>
          {data.waiting.map((o) => <WaitingOrder key={o.id} o={o} fetchedAt={dataUpdatedAt} />)}
        </View>
      ) : (
        <Panel>
          <View style={styles.row}>
            <CheckCircle2 size={20} color={t.success} />
            <Typography variant="bodySm" style={styles.flex}>No orders waiting. New orders appear here, and your phone buzzes on the Orders tab.</Typography>
          </View>
        </Panel>
      )}

      <TouchableOpacity onPress={() => router.replace('/seller/orders')} style={[styles.pipeline, { backgroundColor: t.surface, borderColor: t.border }]} accessibilityRole="button" accessibilityLabel="Open orders">
        {([['New', q.new, q.new ? t.error : t.text], ['Accepted', q.accepted, t.text], ['Preparing', q.preparing, t.text], ['Ready', q.ready, t.text], ['On the way', q.onTheWay, t.text]] as const).map(([lbl, n, c]) => (
          <View key={lbl} style={styles.stage}>
            <Typography variant="h3" weight="bold" color={c}>{n}</Typography>
            <Typography variant="caption" color={t.textSecondary} align="center">{lbl}</Typography>
          </View>
        ))}
        <ChevronRight size={18} color={t.textSecondary} />
      </TouchableOpacity>

      <View style={styles.tiles}>
        <StatTile label="You keep today" value={money(data.today.netUsd)} tone="good" hint={`${data.today.orders} order${data.today.orders === 1 ? '' : 's'} · ${money(data.today.salesUsd)} sales`} onPress={() => router.replace('/seller/earnings')} />
        <StatTile label="Last 7 days" value={money(data.week.netUsd)} hint={`${data.week.orders} orders · after Kuwana’s commission`} onPress={() => router.replace('/seller/earnings')} />
      </View>

      <View style={styles.tiles}>
        <StatTile label="Items on sale" value={data.services.live} hint={`of ${data.services.total} listed`} onPress={() => router.replace('/seller/services')} />
        <StatTile label="Unavailable" value={data.services.unavailable} tone={data.services.unavailable ? 'warn' : undefined} hint="switched off or sold out" onPress={() => router.replace('/seller/services')} />
      </View>

      <Panel title="Reviews" right={<Button label="All reviews" size="sm" variant="ghost" onPress={() => router.push('/seller/reviews' as never)} />}>
        <View style={styles.row}>
          <Star size={18} color={t.star} fill={t.star} />
          <Typography variant="body" weight="bold">{data.health.reviewCount ? data.health.rating.toFixed(1) : '—'}</Typography>
          <Typography variant="caption" color={t.textSecondary}>
            {data.health.reviewCount ? `${data.health.reviewCount} reviews` : 'No reviews yet'}{data.health.rating30d ? ` · ${data.health.rating30d} in the last 30 days` : ''}
          </Typography>
        </View>
        {data.recentReviews.map((r) => (
          <View key={r.id} style={[styles.review, { borderColor: t.border }]}>
            <View style={styles.row}>{[1, 2, 3, 4, 5].map((n) => <Star key={n} size={12} color={t.star} fill={n <= r.rating ? t.star : 'transparent'} />)}</View>
            {!!r.comment && <Typography variant="caption">“{r.comment}”</Typography>}
          </View>
        ))}
      </Panel>

      <Button label="Add an item or service" icon={<Plus size={16} color="#fff" />} onPress={() => router.push('/seller/product/new')} />
    </WorkspacePage>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  step: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 36 },
  done: { textDecorationLine: 'line-through' },
  section: { gap: spacing.sm },
  openCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, minHeight: 72 },
  bigSwitch: { transform: [{ scale: 1.2 }] },
  urgent: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderWidth: 2, borderRadius: radius.lg, padding: spacing.md },
  countdown: { alignItems: 'flex-end' },
  pipeline: { flexDirection: 'row', alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  stage: { flex: 1, alignItems: 'center' },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  review: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.xs, gap: 2 },
});
