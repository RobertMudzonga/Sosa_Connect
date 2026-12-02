import React, { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { fleetMapHtml, fleetStart, FLEET_ENGINE } from '@/src/components/console/fleetMapHtml';
import type { TripJob } from '@/src/hooks/useDriverWorkspace';
import { radius, spacing } from '@/src/theme/spacing';

const HARARE = { lat: -17.8292, lng: 31.0522 };

/**
 * Nearby jobs on a map: you, each pickup store, and a line to the rough drop-off area
 * (the exact address only shows after claiming). Tapping a line selects that job.
 * Reuses the console's MapLibre engine (web: in the page; phones: in a WebView).
 */
export function JobsMap({ jobs, me, height = 360, onSelect }: {
  jobs: TripJob[];
  me: { lat: number | null; lng: number | null } | null;
  height?: number;
  onSelect: (jobId: string) => void;
}) {
  const t = useMarketTheme();
  const centre = me?.lat != null && me.lng != null ? { lat: me.lat, lng: me.lng } : HARARE;
  // Built once; data is pushed in afterwards so refreshes don't reload the map
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => fleetMapHtml(centre), []);
  const host = useRef<View>(null);
  const native = useRef<WebView>(null);
  const fleet = useRef<{ apply: (d: unknown) => void } | null>(null);
  const ready = useRef(false);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const data = useMemo(() => {
    const stores = new Map<string, { id: string; name: string; lat: number; lng: number; isPaused: boolean; open: boolean; waiting: number }>();
    for (const j of jobs) {
      const key = `${j.store.lat},${j.store.lng}`;
      const s = stores.get(key);
      if (s) s.waiting += 1;
      else stores.set(key, { id: key, name: `${j.store.name}${j.store.suburb ? ` · ${j.store.suburb}` : ''}`, lat: j.store.lat, lng: j.store.lng, isPaused: false, open: true, waiting: 1 });
    }
    return {
      type: 'data',
      stores: [...stores.values()],
      drivers: me?.lat != null && me.lng != null ? [{ id: 'me', name: 'You', lat: me.lat, lng: me.lng, vehicle: 'YOU', busy: false, online: true, lastSeen: null }] : [],
      suburbs: [],
      jobs: jobs.map((j) => ({
        id: j.id, reference: `$${j.earningsUsd.toFixed(2)} · ${j.dropoff.area || 'drop-off'}`, status: j.blockers.length ? 'CAN’T_CLAIM_YET' : 'TAP_TO_SEE', orderId: j.id,
        from: { lat: j.store.lat, lng: j.store.lng, name: j.store.name },
        to: j.dropoff.approx, minutesSoFar: 0, etaMinutes: j.etaMinutes.total ?? j.etaMinutes.trip,
        // Popup text for drivers (the console shows trip progress instead)
        label: `${j.tripKm.toFixed(1)} km trip · about ${j.etaMinutes.total ?? j.etaMinutes.trip} min${j.blockers.length ? ' · can’t claim yet' : ' · tap for details'}`,
      })),
    };
  }, [jobs, me?.lat, me?.lng]);

  const handle = (raw: string) => {
    try {
      const m = JSON.parse(raw);
      if (m.type === 'ready') { ready.current = true; push(); }
      if (m.type === 'open' && m.orderId) onSelectRef.current(m.orderId);
    } catch { /* not ours */ }
  };
  const push = () => {
    if (!ready.current) return;
    if (Platform.OS === 'web') fleet.current?.apply(data);
    else native.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(JSON.stringify(data))} })); true;`);
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;
    let instance: { apply: (d: unknown) => void; map: { remove: () => void } } | null = null;
    import('@/src/components/map/MapView.web').then(({ loadMapLibre }) => loadMapLibre()).then((gl) => {
      if (cancelled || !host.current) return;
       
      const engine = new Function('maplibregl', 'container', 'S', 'send', FLEET_ENGINE);
      instance = engine(gl, host.current as unknown as HTMLElement, fleetStart(centre), (m: object) => handle(JSON.stringify(m)));
      fleet.current = instance;
      ready.current = true;
      push();
    }).catch(() => undefined);
    return () => { cancelled = true; ready.current = false; fleet.current = null; instance?.map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
   
  useEffect(push, [data]);

  return (
    <View style={styles.wrap}>
      <View style={[styles.map, { height, borderColor: t.border }]}>
        {Platform.OS === 'web'
          ? <View ref={host} style={styles.flex} accessibilityLabel="Map of nearby jobs" />
          : <WebView ref={native} originWhitelist={['*']} source={{ html }} javaScriptEnabled onMessage={(e) => handle(e.nativeEvent.data)} style={styles.flex} />}
      </View>
      <View style={styles.legend}>
        {[['#1baf7a', 'Pickup store (number = jobs there)'], ['#6250d6', 'You'], ['#eb6834', 'To the drop-off area (tap a line)']].map(([c, l]) => (
          <View key={l} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: c }]} />
            <Typography variant="caption" color={t.textSecondary}>{l}</Typography>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: spacing.xs },
  map: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
