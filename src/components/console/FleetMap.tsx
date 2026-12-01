import React, { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import type { FleetMapData } from '@/src/hooks/useConsole';
import { fleetMapHtml, fleetStart, FLEET_ENGINE } from './fleetMapHtml';
import { radius, spacing } from '@/src/theme/spacing';

const HARARE = { lat: -17.8292, lng: 31.0522 };

/** Live stores, drivers, suburbs and jobs. Tapping a job opens its order. */
export function FleetMap({ data, height = 360, onOpenOrder }: { data: FleetMapData | undefined; height?: number; onOpenOrder?: (orderId: string) => void }) {
  const t = useMarketTheme();
  const centre = data?.city?.lat != null && data.city.lng != null ? { lat: data.city.lat, lng: data.city.lng } : HARARE;
  // Built once per city; data is pushed in afterwards
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => fleetMapHtml(centre), [data?.city?.id]);
  const host = useRef<View>(null);
  const fleet = useRef<{ apply: (d: unknown) => void } | null>(null);
  const native = useRef<WebView>(null);
  const ready = useRef(false);
  const onOpen = useRef(onOpenOrder);
  onOpen.current = onOpenOrder;

  const push = () => {
    if (!data || !ready.current) return;
    const msg = JSON.stringify({ type: 'data', ...data });
    if (Platform.OS === 'web') fleet.current?.apply(JSON.parse(msg));
    else native.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(msg)} })); true;`);
  };
  const handle = (raw: string) => {
    try {
      const m = JSON.parse(raw);
      if (m.type === 'ready') { ready.current = true; push(); }
      if (m.type === 'open' && m.orderId) onOpen.current?.(m.orderId);
    } catch { /* not ours */ }
  };

  // Web: run the engine straight in the page (MapLibre from the CDN, as the pin map does)
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;
    let instance: { apply: (d: unknown) => void; map: { remove: () => void } } | null = null;
    import('@/src/components/map/MapView.web').then(({ loadMapLibre }) => loadMapLibre()).then((gl) => {
      if (cancelled || !host.current) return;
      // eslint-disable-next-line no-new-func
      const engine = new Function('maplibregl', 'container', 'S', 'send', FLEET_ENGINE);
      instance = engine(gl, host.current as unknown as HTMLElement, fleetStart(centre), (m: object) => handle(JSON.stringify(m)));
      fleet.current = instance;
      ready.current = true;
      push();
    }).catch(() => undefined);
    return () => { cancelled = true; ready.current = false; fleet.current = null; instance?.map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.city?.id]);
  useEffect(() => { if (Platform.OS !== 'web') ready.current = false; }, [html]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(push, [data]);

  return (
    <View style={styles.wrap}>
      <View style={[styles.map, { height, borderColor: t.border }]}>
        {Platform.OS === 'web'
          ? <View ref={host} style={styles.flex} accessibilityLabel="Live fleet map" />
          : <WebView ref={native} originWhitelist={['*']} source={{ html }} javaScriptEnabled onMessage={(e) => handle(e.nativeEvent.data)} style={styles.flex} />}
      </View>
      <View style={styles.legend}>
        {[['#1baf7a', 'Store open'], ['#94a3b8', 'Store closed'], ['#e34948', 'Paused / late job'], ['#2a78d6', 'Driver on a job'], ['#6250d6', 'Driver free'], ['#eb6834', 'Job route']].map(([c, l]) => (
          <View key={l} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: c }]} />
            <Typography variant="caption" color={t.textSecondary}>{l}</Typography>
          </View>
        ))}
      </View>
      {data && (
        <Typography variant="caption" color={t.textSecondary}>
          {data.stores.length} stores · {data.drivers.length} drivers out · {data.jobs.length} live jobs{data.city ? ` · ${data.city.name}` : ''}. Numbers on stores are parcels waiting to be accepted.
        </Typography>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  wrap: { gap: spacing.xs },
  map: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, overflow: 'hidden' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: '#fff' },
});
