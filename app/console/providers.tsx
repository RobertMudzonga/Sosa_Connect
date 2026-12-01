import React, { useEffect, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, RefreshControl } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ChevronRight } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { Page, PageHeader, Chips, SearchBox, DataTable, Pager, SlideOver, ToolLinks, KeyValue, useMoney, ago, label, Column } from '@/src/components/console/kit';
import { useApprovals, useBranches, useBuyBox, useDebounced, BranchRow, BuyBoxRow } from '@/src/hooks/console/providers';
import { getErrorMessage } from '@/src/utils/format';
import { radius, spacing } from '@/src/theme/spacing';

type Tab = 'approvals' | 'branches' | 'buybox' | 'catalog';
const TABS: { value: Tab; label: string }[] = [
  { value: 'approvals', label: 'Approvals' },
  { value: 'branches', label: 'Branches' },
  { value: 'buybox', label: 'Buy Box' },
  { value: 'catalog', label: 'Catalog & reviews' },
];

const waited = (iso: string) => ago(Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000)));
const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'] as const;
/** Today's hours in Harare, e.g. "08:00–17:00" or "Closed today" */
function todaysHours(hours: BranchRow['hours']) {
  const day = DAYS[new Date(Date.now() + 2 * 3600_000).getUTCDay()];
  const slots = hours[day];
  return slots?.length ? slots.map(([a, b]) => `${a}–${b}`).join(', ') : 'Closed today';
}

// ── Approvals ──
function ApprovalGroup({ title, hint, rows, empty }: { title: string; hint: string; rows: { key: string; title: string; detail: string; since: string; onPress: () => void }[]; empty: string }) {
  const t = useMarketTheme();
  return (
    <Panel title={`${title} (${rows.length})`}>
      <Typography variant="caption" color={t.textSecondary}>{hint}</Typography>
      {rows.length === 0 ? <Typography variant="bodySm" color={t.textSecondary}>{empty}</Typography> : rows.map((r) => (
        <TouchableOpacity key={r.key} onPress={r.onPress} style={[styles.row, { borderColor: t.border }]} accessibilityRole="link">
          <View style={styles.flex}>
            <Typography variant="bodySm" weight="semibold" numberOfLines={1}>{r.title}</Typography>
            <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{r.detail}</Typography>
          </View>
          <Pill label={`waiting ${waited(r.since)}`} tone={Date.now() - new Date(r.since).getTime() > 2 * 86400_000 ? 'warn' : 'info'} />
          <ChevronRight size={16} color={t.textSecondary} />
        </TouchableOpacity>
      ))}
    </Panel>
  );
}

function ApprovalsTab() {
  const router = useRouter();
  const { data, isLoading, error } = useApprovals();
  const t = useMarketTheme();
  if (!data) return <Typography variant="bodySm" color={isLoading ? t.textSecondary : t.error}>{isLoading ? 'Loading…' : getErrorMessage(error)}</Typography>;
  return (
    <View style={styles.stack}>
      <ApprovalGroup
        title="Stores" hint="Check ID, payout accounts and branch pins, then approve, reject or suspend in the store review." empty="No stores waiting."
        rows={data.stores.map((s) => ({ key: s.id, title: s.name, detail: [label(s.tier), s.city, `${s.branches} branch${s.branches === 1 ? '' : 'es'}`, `${s.offers} offers`, s.phone].filter(Boolean).join(' · '), since: s.since, onPress: () => router.push({ pathname: '/ops/store-kyc', params: { id: s.id } }) }))}
      />
      <ApprovalGroup
        title="Drivers" hint="Review documents and approve in Drivers." empty="No drivers waiting."
        rows={data.drivers.map((d) => ({ key: d.id, title: d.name, detail: [label(d.vehicle), d.vehicleReg, `${d.docs}/3 documents`, d.phone].filter(Boolean).join(' · '), since: d.since, onPress: () => router.push('/ops/drivers') }))}
      />
      <ApprovalGroup
        title="Food & service providers" hint="Restaurants and service providers, approved in the food & services admin." empty="No providers waiting."
        rows={data.providers.map((p) => ({ key: p.id, title: p.name, detail: label(p.category), since: p.since, onPress: () => router.push('/admin/approvals') }))}
      />
      <ApprovalGroup
        title="Product requests" hint="Stores asking for a product to be added to the catalog." empty="No product requests waiting."
        rows={data.productRequests.map((r) => ({ key: r.id, title: r.title, detail: `from ${r.store}`, since: r.since, onPress: () => router.push({ pathname: '/ops/request', params: { id: r.id } }) }))}
      />
    </View>
  );
}

// ── Branches ──
type BranchFilter = 'all' | 'notReady' | 'paused' | 'pin';
function BranchesTab({ q, setQ }: { q: string; setQ: (s: string) => void }) {
  const t = useMarketTheme();
  const router = useRouter();
  const [filter, setFilter] = useState<BranchFilter>('all');
  const dq = useDebounced(q);
  const { data, isLoading, error } = useBranches(dq);
  const rows = data?.filter((b) => filter === 'all' || (filter === 'notReady' && !b.ready) || (filter === 'paused' && b.isPaused) || (filter === 'pin' && !b.locationVerified));
  const count = (f: (b: BranchRow) => boolean) => data?.filter(f).length;

  const columns: Column<BranchRow>[] = [
    {
      key: 'branch', label: 'Branch', flex: 2.2, render: (b) => (
        <View>
          <Typography variant="bodySm" weight="semibold" numberOfLines={1}>{b.store} · {b.name}</Typography>
          <Typography variant="caption" color={t.textSecondary} numberOfLines={1}>{b.code} · {[b.suburb, b.city].filter(Boolean).join(', ')}</Typography>
        </View>
      ),
    },
    {
      key: 'status', label: 'Now', flex: 1.4, render: (b) => (
        <View style={styles.pills}>
          {!b.isActive ? <Pill label="Inactive" tone="bad" /> : b.isPaused ? <Pill label="Paused" tone="bad" /> : b.openNow ? <Pill label="Open" tone="good" /> : <Pill label="Closed" />}
          <Typography variant="caption" color={t.textSecondary}>{todaysHours(b.hours)}</Typography>
        </View>
      ),
    },
    { key: 'pin', label: 'Pin', render: (b) => <Pill label={b.locationVerified ? 'Verified' : 'Not checked'} tone={b.locationVerified ? 'good' : 'warn'} /> },
    { key: 'offers', label: 'Offers', align: 'right', render: (b) => `${b.offers} live${b.outOfStock ? ` · ${b.outOfStock} out` : ''}` },
    {
      key: 'accept', label: 'Accepts on time (30d)', flex: 1.3, align: 'right', render: (b) =>
        b.acceptance30d.orders ? `${b.acceptance30d.onTimePct}% of ${b.acceptance30d.orders}${b.acceptance30d.timedOut ? ` · ${b.acceptance30d.timedOut} timed out` : ''}` : 'No orders yet',
    },
    {
      key: 'ready', label: 'Ready', render: (b) => (
        <View style={styles.pills}>
          <Pill label={b.ready ? 'Ready' : 'Not ready'} tone={b.ready ? 'good' : 'warn'} />
          {b.payoutHold && <Pill label="Payouts held" tone="bad" />}
        </View>
      ),
    },
  ];

  return (
    <View style={styles.stack}>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search store, branch or code" />
      <Chips value={filter} onChange={setFilter} options={[
        { value: 'all', label: 'All', count: data?.length },
        { value: 'notReady', label: 'Not ready', count: count((b) => !b.ready) },
        { value: 'paused', label: 'Paused', count: count((b) => b.isPaused) },
        { value: 'pin', label: 'Pin not verified', count: count((b) => !b.locationVerified) },
      ]} />
      <Typography variant="caption" color={t.textSecondary}>
        Ready = store approved, branch active and not paused, pin checked, and at least one live offer. Tap a branch to open its store review.
      </Typography>
      <DataTable columns={columns} rows={rows} rowKey={(b) => b.id} loading={isLoading} error={error} empty="No branches match."
        onRowPress={(b) => router.push({ pathname: '/ops/store-kyc', params: { id: b.sellerId } })} />
    </View>
  );
}

// ── Buy Box ──
const FLAG_TEXT = (flag: string, row: BuyBoxRow) => ({
  STOCKOUT: 'No stock anywhere',
  PRICE_SPREAD: `Prices differ by ${row.spreadPct}%`,
  WINNER_OUT_OF_STOCK: 'Winner out of stock',
  WINNER_NOT_CHEAPEST: 'Winner isn’t the cheapest in stock',
  NO_WINNER: 'No winner',
}[flag] ?? label(flag));

function BuyBoxTab({ q, setQ }: { q: string; setQ: (s: string) => void }) {
  const t = useMarketTheme();
  const router = useRouter();
  const money = useMoney();
  const [filter, setFilter] = useState<'issues' | 'stockout' | 'spread' | 'all'>('issues');
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<BuyBoxRow | null>(null);
  const dq = useDebounced(q);
  useEffect(() => setPage(1), [filter, dq]);
  const { data, isLoading, error } = useBuyBox(filter, dq, page);

  const columns: Column<BuyBoxRow>[] = [
    {
      key: 'product', label: 'Product', flex: 2.4, render: (p) => (
        <View>
          <Typography variant="bodySm" weight="semibold" numberOfLines={2}>{p.title}</Typography>
          <Typography variant="caption" color={t.textSecondary}>{p.sku}</Typography>
        </View>
      ),
    },
    { key: 'winner', label: 'Winner', flex: 1.6, render: (p) => (p.winner ? `${p.winner.seller} · ${money(p.winner.priceUsd)}` : '—') },
    { key: 'offers', label: 'Offers', align: 'right', render: (p) => `${p.inStockOffers} of ${p.offers.length} in stock` },
    { key: 'range', label: 'Price range', flex: 1.3, align: 'right', render: (p) => (p.offers.length > 1 ? `${money(p.minUsd)}–${money(p.maxUsd)}` : money(p.minUsd)) },
    {
      key: 'flags', label: 'Issues', flex: 1.8, render: (p) => (
        <View style={styles.pills}>
          {p.flags.length === 0 ? <Pill label="Healthy" tone="good" /> : p.flags.map((f) => <Pill key={f} label={FLAG_TEXT(f, p)} tone={f === 'STOCKOUT' || f === 'WINNER_OUT_OF_STOCK' || f === 'NO_WINNER' ? 'bad' : 'warn'} />)}
        </View>
      ),
    },
  ];

  return (
    <View style={styles.stack}>
      <SearchBox value={q} onChangeText={setQ} placeholder="Search product title or SKU" />
      <Chips value={filter} onChange={setFilter} options={[
        { value: 'issues', label: 'Needs a look' }, { value: 'stockout', label: 'No stock' }, { value: 'spread', label: 'Price spread over 25%' }, { value: 'all', label: 'All products' },
      ]} />
      <Typography variant="caption" color={t.textSecondary}>
        The Buy Box winner is the offer buyers see first. Tap a product to compare every store’s price and stock.
      </Typography>
      <DataTable columns={columns} rows={data?.items} rowKey={(p) => p.id} loading={isLoading} error={error} onRowPress={setOpen}
        empty={filter === 'issues' ? 'No Buy Box problems right now.' : 'No products match.'} />
      {data && <Pager page={data.page} pageSize={data.pageSize} total={data.total} onChange={setPage} />}

      <SlideOver open={!!open} onClose={() => setOpen(null)} title={open?.title ?? 'Product'}>
        {open && (
          <>
            <View style={styles.pills}>
              {open.flags.length === 0 ? <Pill label="Healthy" tone="good" /> : open.flags.map((f) => <Pill key={f} label={FLAG_TEXT(f, open)} tone="warn" />)}
            </View>
            <KeyValue k="SKU" v={open.sku} />
            <KeyValue k="Price range" v={`${money(open.minUsd)} – ${money(open.maxUsd)}${open.spreadPct ? ` (${open.spreadPct}% spread)` : ''}`} />
            <Typography variant="body" weight="bold">Offers, cheapest first</Typography>
            {open.offers.map((o) => (
              <View key={o.id} style={[styles.offer, { borderColor: o.winner ? t.success : t.border }]}>
                <View style={styles.offerHead}>
                  <Typography variant="bodySm" weight="semibold" style={styles.flex} numberOfLines={1}>{o.seller}{o.branch ? ` · ${o.branch}` : ''}</Typography>
                  <Typography variant="bodySm" weight="bold">{money(o.priceUsd)}</Typography>
                </View>
                <View style={styles.pills}>
                  {o.winner && <Pill label="Buy Box winner" tone="good" />}
                  <Pill label={o.stock > 0 ? `${o.stock} in stock` : 'Out of stock'} tone={o.stock > 0 ? undefined : 'bad'} />
                  {o.paused && <Pill label="Branch paused" tone="warn" />}
                  <Pill label={label(o.fulfilment)} />
                </View>
              </View>
            ))}
            <View style={styles.pills}>
              <Button label="Edit or take down product" size="sm" variant="outline" onPress={() => { setOpen(null); router.push({ pathname: '/ops/product', params: { id: open.id } }); }} />
              <Button label="View in shop" size="sm" variant="ghost" onPress={() => { setOpen(null); router.push({ pathname: '/catalog/[slug]', params: { slug: open.slug } }); }} />
            </View>
          </>
        )}
      </SlideOver>
    </View>
  );
}

function CatalogTab() {
  return (
    <ToolLinks tools={[
      { label: 'Catalog', hint: 'Add, edit, archive or take down products; photos, specs and categories', route: '/ops/catalog' },
      { label: 'Product requests', hint: 'Stores asking for products to be added', route: '/ops/requests' },
      { label: 'Reviews', hint: 'Product, store and driver reviews; hide abusive ones', route: '/ops/reviews' },
      { label: 'Store verification', hint: 'All stores, KYC status and payout holds', route: '/ops/sellers' },
    ]} />
  );
}

/** Providers & catalog: approvals, branch readiness, Buy Box health, moderation */
export default function ProvidersScreen() {
  const t = useMarketTheme();
  const params = useLocalSearchParams<{ tab?: string; q?: string }>();
  const [tab, setTab] = useState<Tab>((TABS.find((x) => x.value === params.tab)?.value) ?? (params.q ? 'branches' : 'approvals'));
  const [q, setQ] = useState(params.q ?? '');
  const approvals = useApprovals();
  const pending = approvals.data ? approvals.data.stores.length + approvals.data.drivers.length + approvals.data.providers.length + approvals.data.productRequests.length : undefined;

  return (
    <Page refreshControl={<RefreshControl refreshing={approvals.isRefetching} onRefresh={() => approvals.refetch()} tintColor={t.accent} />}>
      <PageHeader title="Providers & catalog" subtitle="Who is waiting for approval, which branches are ready to trade, and how products are priced across stores." />
      <Chips value={tab} onChange={setTab} options={TABS.map((x) => (x.value === 'approvals' ? { ...x, count: pending } : x))} />
      {tab === 'approvals' && <ApprovalsTab />}
      {tab === 'branches' && <BranchesTab q={q} setQ={setQ} />}
      {tab === 'buybox' && <BuyBoxTab q={q} setQ={setQ} />}
      {tab === 'catalog' && <CatalogTab />}
    </Page>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  stack: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, alignItems: 'center' },
  offer: { borderWidth: 1, borderRadius: radius.md, padding: spacing.sm, gap: 6 },
  offerHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
