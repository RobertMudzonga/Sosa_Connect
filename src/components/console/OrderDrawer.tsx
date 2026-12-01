import React, { useState } from 'react';
import { View, StyleSheet, Modal, Pressable, TouchableOpacity, ActivityIndicator, ScrollView } from 'react-native';
import { BellRing, CheckCircle2, XCircle, Circle } from 'lucide-react-native';
import { Typography } from '@/src/components/common/Typography';
import { Button } from '@/src/components/common/Button';
import { Panel, Pill } from '@/src/components/merchant/ui';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { useConsoleStore } from '@/src/store/console-store';
import { useReasonPrompt } from '@/src/store/reason-prompt';
import { useConsoleMe } from '@/src/hooks/useConsole';
import { useOpsAction } from '@/src/hooks/useOps';
import { useCandidates, useConsoleOrder, OrderDetail, PinState, Risk } from '@/src/hooks/console/orders';
import { api } from '@/src/services/api';
import { notify } from '@/src/utils/notify';
import { formatDateTime, getErrorMessage } from '@/src/utils/format';
import { SlideOver, KeyValue, useMoney, label } from './kit';
import { METHOD_LABEL } from './charts';
import { radius, spacing } from '@/src/theme/spacing';

const isCancelled = (e: unknown) => !!(e as { cancelled?: boolean })?.cancelled;
const fail = (title: string) => (e: unknown) => { if (!isCancelled(e)) notify(title, getErrorMessage(e)); };

export function RiskPill({ risk }: { risk: Risk }) {
  if (!risk) return null;
  return <Pill label={risk === 'BREACHED' ? 'SLA breached' : 'At risk'} tone={risk === 'BREACHED' ? 'bad' : 'warn'} />;
}

/** Pick another branch for a parcel (same city, can fill it at the same price first) */
function ReassignPicker({ shipmentId, onClose }: { shipmentId: string | null; onClose: () => void }) {
  const t = useMarketTheme();
  const { data, isLoading, error } = useCandidates(shipmentId);
  const move = useOpsAction((branchId: string) => api.post(`/control/dispatch/${shipmentId}/reassign`, { branchId, note: 'Moved from the admin console' }));
  return (
    <Modal visible={!!shipmentId} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.picker, { backgroundColor: t.surface, borderColor: t.border }]} onPress={() => {}}>
          <Typography variant="h3" weight="bold">Move parcel to another branch</Typography>
          <Typography variant="caption" color={t.textSecondary}>Branches in the same town. “Can fill” means every item is in stock there at the same price or less.</Typography>
          {isLoading ? <ActivityIndicator color={t.accent} /> : error ? <Typography color={t.error}>{getErrorMessage(error)}</Typography> : !data?.length ? (
            <Typography variant="bodySm" color={t.textSecondary}>No other branch in this town. Cancel the parcel instead.</Typography>
          ) : (
            <ScrollView style={styles.pickList}>
              {data.map((c) => (
                <TouchableOpacity key={c.id} disabled={move.isPending} onPress={() => move.mutateAsync(c.id).then(() => { notify('Parcel moved', `${c.name} has been told.`); onClose(); }).catch(fail('Not moved'))}
                  style={[styles.pickRow, { borderColor: t.border }]}>
                  <Typography variant="bodySm" weight="semibold" style={styles.flex}>{c.name}</Typography>
                  {c.isPaused && <Pill label="Paused" tone="warn" />}
                  <Pill label={c.canFill ? 'Can fill' : 'Missing stock'} tone={c.canFill ? 'good' : 'bad'} />
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
          <View style={styles.right}><Button label="Close" size="sm" variant="ghost" onPress={onClose} /></View>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Nudge / reassign / cancel / release-driver buttons for one parcel */
export function ParcelActions({ shipmentId, nudge, reassign, cancel, release }: { shipmentId: string; nudge?: boolean; reassign?: boolean; cancel?: boolean; release?: boolean }) {
  const t = useMarketTheme();
  const can = useConsoleMe().data?.can;
  const [picking, setPicking] = useState(false);
  const nudgeIt = useOpsAction(() => api.post(`/console/sla/${shipmentId}/nudge`));
  const cancelIt = useOpsAction((reason: string) => api.post(`/control/dispatch/${shipmentId}/cancel`, { reason }).then((r) => r.data.data));
  const releaseIt = useOpsAction((reason: string) => api.post(`/control/dispatch/${shipmentId}/release-driver`, { reason }));
  if (can && !can.ops) return <Typography variant="caption" color={t.textSecondary}>View only: your admin role can’t change parcels.</Typography>;
  const askThen = async (effect: string, run: (r: string) => Promise<unknown>, done: string) => {
    const reason = await useReasonPrompt.getState().ask(effect);
    if (!reason) return;
    await run(reason).then(() => notify(done, '')).catch(fail('Not done'));
  };
  return (
    <View style={styles.actions}>
      {nudge && (
        <Button label="Nudge store" size="sm" variant="outline" icon={<BellRing size={14} color={t.accent} />} loading={nudgeIt.isPending}
          onPress={() => nudgeIt.mutateAsync(undefined).then(() => notify('Store reminded', 'The owner and branch staff got a push.')).catch(fail('Not sent'))} />
      )}
      {reassign && <Button label="Move to another branch" size="sm" variant="outline" onPress={() => setPicking(true)} />}
      {release && (
        <Button label="Release driver" size="sm" variant="outline" loading={releaseIt.isPending}
          onPress={() => askThen('Takes the job off this driver and offers it to other drivers again. Their collateral is released.', (r) => releaseIt.mutateAsync(r), 'Driver released')} />
      )}
      {cancel && (
        <Button label="Cancel parcel" size="sm" variant="danger" loading={cancelIt.isPending}
          onPress={() => askThen('Cancels this parcel and refunds the buyer for it. The store and driver are told.', (r) => cancelIt.mutateAsync(r), 'Parcel cancelled')} />
      )}
      <ReassignPicker shipmentId={picking ? shipmentId : null} onClose={() => setPicking(false)} />
    </View>
  );
}

function PinLine({ name, pin }: { name: string; pin: PinState | { set: boolean; attempts: number; used?: boolean } }) {
  const t = useMarketTheme();
  const Icon = pin.used ? CheckCircle2 : pin.set ? Circle : XCircle;
  const color = pin.used ? t.success : pin.set ? t.textSecondary : t.warning;
  return (
    <View style={styles.inline}>
      <Icon size={14} color={color} />
      <Typography variant="caption" color={t.textSecondary}>
        {name}: {pin.used ? 'used' : pin.set ? 'issued, not used yet' : 'not issued'}{pin.attempts ? ` · ${pin.attempts} wrong attempt${pin.attempts === 1 ? '' : 's'}` : ''}
      </Typography>
    </View>
  );
}

function Shipments({ o }: { o: OrderDetail }) {
  const t = useMarketTheme();
  return (
    <>
      {o.shipments.map((s) => {
        const j = s.job;
        return (
          <Panel key={s.id} title={`Parcel ${s.reference}`} right={<View style={styles.inline}><RiskPill risk={s.risk} /><Pill label={label(j?.status ?? s.status)} tone="info" /></View>}>
            <KeyValue k="From" v={s.store ? `${s.store.name}${s.store.phone ? ` · ${s.store.phone}` : ''}` : s.hub ? `Kuwana hub · ${s.hub}` : '—'} />
            <KeyValue k="Delivery" v={label(s.tier)} />
            {s.acceptBy && <KeyValue k="Store to accept by" v={`${formatDateTime(s.acceptBy)}${s.acceptedAt ? ` · accepted ${formatDateTime(s.acceptedAt)}` : ''}`} />}
            {s.reassignCount > 0 && <KeyValue k="Moved" v={`${s.reassignCount} time${s.reassignCount === 1 ? '' : 's'}`} />}
            {j && (
              <>
                <KeyValue k="Driver" v={j.driver ? `${j.driver.name}${j.driver.vehicleReg ? ` · ${j.driver.vehicleReg}` : ''}${j.driver.phone ? ` · ${j.driver.phone}` : ''}` : 'Not claimed yet'} />
                <KeyValue k="Trip" v={`${j.distanceKm.toFixed(1)} km · driver paid $${j.driverFeeUsd.toFixed(2)}${j.codAmountUsd ? ` · collects $${j.codAmountUsd.toFixed(2)} cash` : ''}`} />
                <PinLine name="Store pickup PIN" pin={j.pickupPin} />
                <PinLine name="Customer delivery code" pin={j.deliveryCode} />
                {j.failReason && <Typography variant="caption" color={t.error}>Failed: {label(j.failReason)}{j.failNote ? ` · ${j.failNote}` : ''}</Typography>}
              </>
            )}
            {(s.canCancel || s.canReassign || j?.status === 'CLAIMED') && (
              <ParcelActions shipmentId={s.id} nudge={s.status === 'PROCESSING' && !s.acceptedAt} reassign={s.canReassign} cancel={s.canCancel} release={j?.status === 'CLAIMED'} />
            )}
          </Panel>
        );
      })}
    </>
  );
}

function Body({ o }: { o: OrderDetail }) {
  const t = useMarketTheme();
  const money = useMoney();
  const can = useConsoleMe().data?.can;
  const [result, setResult] = useState<{ cancelled: number; refundUsd: number; skipped: string[] } | null>(null);
  const cancel = useOpsAction(() => api.post(`/console/orders/${o.id}/cancel`, {}).then((r) => r.data.data));
  const signed = (v: number) => (v < 0 ? `−${money(-v)}` : money(v));
  const zig = o.paymentCurrency === 'ZWG';
  const tot = o.totals;
  const addr = o.delivery.address as { line1?: string; suburb?: string; landmark?: string; name?: string } | null;
  const toneOf = (x?: string) => (x === 'good' ? t.success : x === 'bad' ? t.error : t.accent);

  return (
    <>
      <View style={styles.inlineWrap}>
        <Pill label={label(o.status)} tone={o.status === 'CANCELLED' ? 'bad' : o.status === 'COMPLETED' ? 'good' : 'info'} />
        <Pill label={`${METHOD_LABEL[o.paymentMethod] ?? o.paymentMethod} · ${label(o.paymentStatus)}`} tone={o.paymentStatus === 'PAID' ? 'good' : o.paymentStatus === 'FAILED' ? 'bad' : 'warn'} />
        {o.payoutHoldAt && <Pill label="Store payout on hold" tone="warn" />}
        <Typography variant="caption" color={t.textSecondary}>Placed {formatDateTime(o.createdAt)}</Typography>
      </View>
      {o.cancelReason && <Typography variant="bodySm" color={t.error}>{o.cancelReason}</Typography>}

      <Panel title="Money">
        <KeyValue k="Items" v={money(tot.itemsUsd)} />
        <KeyValue k="Delivery" v={money(tot.deliveryUsd)} />
        {tot.codFeeUsd > 0 && <KeyValue k="Cash fee" v={money(tot.codFeeUsd)} />}
        {tot.discountUsd > 0 && <KeyValue k="Discount" v={`−${money(tot.discountUsd)}`} />}
        <KeyValue k="Total" v={<Typography variant="bodySm" weight="bold">{money(tot.totalUsd, zig ? { currency: 'ZWG', amount: tot.totalZwg } : undefined)}</Typography>} />
        {zig && <KeyValue k="Rate locked" v={`1 USD = ${o.rate.toFixed(2)} ZiG`} />}
        {tot.depositUsd > 0 && <KeyValue k="Deposit" v={money(tot.depositUsd)} />}
        {tot.cashDueUsd > 0 && <KeyValue k="Cash at the door" v={money(tot.cashDueUsd)} />}
      </Panel>

      <Panel title="Buyer">
        <KeyValue k="Name" v={o.buyer.name} />
        <KeyValue k="Contact" v={`${o.buyer.email}${o.buyer.phone ? ` · ${o.buyer.phone}` : ''}`} />
        <KeyValue k="Phone" v={o.buyer.phoneVerified ? 'Verified' : 'Not verified'} />
        <KeyValue k="Cash trust score" v={`${o.buyer.codTrustScore} / 100`} />
        <KeyValue k="Recipient" v={`${o.recipient.name} · ${o.recipient.phone}`} />
        <KeyValue k={o.delivery.mode === 'PICKUP' ? 'Collect from' : 'Deliver to'} v={
          o.delivery.pickupPoint ? `${o.delivery.pickupPoint.name} (${o.delivery.pickupPoint.code}), ${o.delivery.city}`
            : [addr?.line1, addr?.suburb, o.delivery.city].filter(Boolean).join(', ') + (addr?.landmark ? ` · near ${addr.landmark}` : '')
        } />
        {o.collectionPin && <PinLine name="Collection PIN" pin={o.collectionPin} />}
      </Panel>

      <Panel title={`Items (${o.items.length})`}>
        {o.items.map((i) => (
          <View key={i.id} style={[styles.item, { borderColor: t.border }]}>
            <View style={styles.inline}>
              <Typography variant="bodySm" weight="semibold" style={styles.flex} numberOfLines={2}>{i.quantity} × {i.title}</Typography>
              <Typography variant="bodySm">{money(i.lineTotalUsd)}</Typography>
            </View>
            <Typography variant="caption" color={t.textSecondary}>{i.seller}{i.branch ? ` · ${i.branch}` : ''} · SKU {i.sku} · store gets {money(i.sellerNetUsd)}</Typography>
            <Typography variant="caption" color={t.textSecondary}>
              Buy Box: {i.buyBox.boughtFromWinner ? 'bought from the winning offer' : 'not the winning offer now'}
              {i.buyBox.rank ? ` · ranked ${i.buyBox.rank} of ${i.buyBox.offerCount} by price` : ` · ${i.buyBox.offerCount} live offer${i.buyBox.offerCount === 1 ? '' : 's'}`}
              {i.buyBox.winner ? ` · winner now ${i.buyBox.winner.seller} at ${money(i.buyBox.winner.priceUsd)}` : ''}
              {i.buyBox.cheapestNowUsd !== null ? ` · cheapest now ${money(i.buyBox.cheapestNowUsd)}` : ''}
            </Typography>
          </View>
        ))}
      </Panel>

      <Shipments o={o} />

      {o.returns.length > 0 && (
        <Panel title="Returns">
          {o.returns.map((r) => (
            <KeyValue key={r.id} k={r.reference} v={`${label(r.status)} · ${label(r.reason)}${r.refundUsd !== null ? ` · ${money(r.refundUsd)} to ${label(r.refundDestination)}` : ''}${r.refundManual ? (r.manualRefundPaidAt ? ' · paid by hand' : ' · to pay by hand') : ''}`} />
          ))}
        </Panel>
      )}

      {o.payments.length > 0 && (
        <Panel title="Payments">
          {o.payments.map((p) => (
            <KeyValue key={p.id} k={formatDateTime(p.createdAt)} v={`${p.gateway} ${METHOD_LABEL[p.method] ?? p.method} · ${label(p.status)} · ${p.currency} ${p.amount.toFixed(2)}${p.gatewayRef ? ` · ref ${p.gatewayRef}` : ''}${p.failureCode ? ` · ${p.failureCode}` : ''}`} />
          ))}
        </Panel>
      )}

      {o.ledger.length > 0 && (
        <Panel title="Ledger">
          {o.ledger.map((l) => (
            <KeyValue key={l.id} k={label(l.type)} v={`${signed(l.grossUsd)}${l.walletDeltaUsd ? ` · wallet ${l.walletDeltaUsd > 0 ? '+' : ''}${signed(l.walletDeltaUsd)}` : ''} · Kuwana ${signed(l.platformRevenueUsd)}${l.memo ? ` · ${l.memo}` : ''}`} />
          ))}
        </Panel>
      )}

      <Panel title="Timeline">
        {o.timeline.map((e, k) => (
          <View key={k} style={styles.event}>
            <View style={[styles.eventDot, { backgroundColor: toneOf(e.tone) }]} />
            <View style={styles.flex}>
              <Typography variant="bodySm">{e.text}</Typography>
              <Typography variant="caption" color={t.textSecondary}>{formatDateTime(e.at)}{e.who ? ` · ${e.who}` : ''}</Typography>
            </View>
          </View>
        ))}
      </Panel>

      {!['CANCELLED', 'COMPLETED'].includes(o.status) && (
        <Panel title="Cancel the whole order">
          {can && !can.ops ? (
            <Typography variant="caption" color={t.textSecondary}>View only: your admin role can’t cancel orders.</Typography>
          ) : (
            <>
              <Typography variant="caption" color={t.textSecondary}>Cancels every parcel still at a store. Paid money goes back to the buyer’s wallet; parcels already with a driver are left alone.</Typography>
              {result && (
                <Typography variant="bodySm" color={t.success}>
                  {result.cancelled} parcel{result.cancelled === 1 ? '' : 's'} cancelled{result.refundUsd ? ` · ${money(result.refundUsd)} refunded` : ''}{result.skipped.length ? `. Not cancelled: ${result.skipped.join('; ')}` : ''}
                </Typography>
              )}
              <View style={styles.right}>
                <Button label="Cancel order" variant="danger" size="sm" loading={cancel.isPending}
                  onPress={() => cancel.mutateAsync(undefined).then(setResult).catch(fail('Not cancelled'))} />
              </View>
            </>
          )}
        </Panel>
      )}
    </>
  );
}

/** Order inspector slide-over, opened from anywhere via useConsoleStore().openOrder(id) */
export function OrderDrawer() {
  const t = useMarketTheme();
  const { orderId, openOrder } = useConsoleStore();
  const { data, isLoading, error } = useConsoleOrder(orderId);
  const o = data && data.id === orderId ? data : undefined;
  return (
    <SlideOver open={!!orderId} onClose={() => openOrder(null)} title={o ? `Order ${o.reference}` : 'Order'} width={600}>
      {o ? <Body o={o} /> : isLoading ? <ActivityIndicator color={t.accent} /> : <Typography color={t.error}>{getErrorMessage(error, 'Order not found')}</Typography>}
    </SlideOver>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  inlineWrap: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: 4 },
  right: { flexDirection: 'row', justifyContent: 'flex-end' },
  item: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.xs, gap: 2 },
  event: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  eventDot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  picker: { width: '100%', maxWidth: 520, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: spacing.lg, gap: spacing.sm },
  pickList: { maxHeight: 360 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
});
