import React, { useEffect, useMemo, useRef } from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { WebView } from 'react-native-webview';
import { Typography } from '@/src/components/common/Typography';
import { useMarketTheme } from '@/src/components/marketplace/useMarketTheme';
import { MAPLIBRE_VERSION, MAP_STYLE_URL, OSM_RASTER_STYLE } from '@/src/components/map/mapHtml';
import { radius, spacing } from '@/src/theme/spacing';

type P = { lat: number; lng: number } | null;
export interface TripMapData {
  me: P;
  store: P & { name?: string } | null;
  dropoff: P & { name?: string } | null;
  /** Which leg is live: drawn solid; the other dashed */
  leg: 'TO_STORE' | 'TO_DROPOFF' | 'RETURNING' | 'NONE';
}

const HARARE = { lat: -17.8292, lng: 31.0522 };

/**
 * Trip map engine (plain JS so the same code runs in the phone WebView and directly in the web page).
 * engine(maplibregl, container, S) → { apply(data) }. Markers: store (green), drop-off (orange), you (blue).
 */
const TRIP_ENGINE = `
  var map = new maplibregl.Map({ container:container, style:S.style, center:[S.centre.lng,S.centre.lat], zoom:13, attributionControl:{compact:true} });
  var fellBack = false;
  map.on('error', function(e){ if (!fellBack && e && e.error && String(e.error.message||'').match(/style|fetch|load/i) && !map.isStyleLoaded()) { fellBack = true; map.setStyle(S.fallback); } });
  map.addControl(new maplibregl.NavigationControl({ showCompass:false }), 'top-right');
  var pending = null, ready = false, lastKey = '';
  var empty = { type:'FeatureCollection', features:[] };
  function setup(){
    if (map.getSource('pts')) return;
    map.addSource('legs', { type:'geojson', data:empty });
    map.addSource('pts', { type:'geojson', data:empty });
    map.addLayer({ id:'leg-other', type:'line', source:'legs', filter:['!',['get','live']], paint:{ 'line-width':3, 'line-color':'#94a3b8', 'line-dasharray':[2,2] } });
    map.addLayer({ id:'leg-live', type:'line', source:'legs', filter:['get','live'], paint:{ 'line-width':5, 'line-color':'#2a78d6' } });
    map.addLayer({ id:'pts', type:'circle', source:'pts', paint:{ 'circle-radius':['match',['get','kind'],'me',9,11], 'circle-color':['match',['get','kind'],'store','#1baf7a','dropoff','#eb6834','#2a78d6'], 'circle-stroke-color':'#ffffff', 'circle-stroke-width':3 } });
    map.addLayer({ id:'pt-labels', type:'symbol', source:'pts', filter:['!=',['get','kind'],'me'], layout:{ 'text-field':['get','label'], 'text-size':12, 'text-offset':[0,1.4], 'text-anchor':'top' }, paint:{ 'text-color':'#0f172a', 'text-halo-color':'#ffffff', 'text-halo-width':2 } });
    ready = true;
    if (pending) apply(pending);
  }
  function pt(p, kind, label){ return { type:'Feature', geometry:{ type:'Point', coordinates:[p.lng,p.lat] }, properties:{ kind:kind, label:label||'' } }; }
  function line(a, b, live){ return { type:'Feature', geometry:{ type:'LineString', coordinates:[[a.lng,a.lat],[b.lng,b.lat]] }, properties:{ live:live } }; }
  function apply(d){
    if (!ready) { pending = d; return; }
    var feats = [], legs = [];
    if (d.store) feats.push(pt(d.store, 'store', 'Store'));
    if (d.dropoff) feats.push(pt(d.dropoff, 'dropoff', 'Drop-off'));
    if (d.me) feats.push(pt(d.me, 'me', ''));
    if (d.leg === 'TO_STORE' && d.me && d.store) legs.push(line(d.me, d.store, true));
    if (d.store && d.dropoff) legs.push(line(d.store, d.dropoff, d.leg === 'TO_DROPOFF' && !d.me));
    if (d.leg === 'TO_DROPOFF' && d.me && d.dropoff) legs.push(line(d.me, d.dropoff, true));
    if (d.leg === 'RETURNING' && d.me && d.store) legs.push(line(d.me, d.store, true));
    map.getSource('pts').setData({ type:'FeatureCollection', features:feats });
    map.getSource('legs').setData({ type:'FeatureCollection', features:legs });
    // Re-fit when the leg changes (not on every GPS update, so the driver can pan)
    var key = d.leg + (d.store ? 's' : '') + (d.dropoff ? 'd' : '');
    if (key !== lastKey) {
      lastKey = key;
      var pts = feats.map(function(f){ return f.geometry.coordinates; });
      if (pts.length > 1) { var b = pts.reduce(function(b,p){ return b.extend(p); }, new maplibregl.LngLatBounds(pts[0],pts[0])); map.fitBounds(b,{ padding:50, maxZoom:15, duration:0 }); }
      else if (pts.length === 1) map.jumpTo({ center:pts[0], zoom:14 });
    }
  }
  map.on('load', setup);
  map.on('styledata', function(){ if (map.isStyleLoaded() && !map.getSource('pts')) { ready=false; setup(); } });
  return { apply: apply, map: map };
`;

function tripHtml(centre: { lat: number; lng: number }) {
  const S = JSON.stringify({ centre, style: MAP_STYLE_URL, fallback: OSM_RASTER_STYLE });
  return `<!doctype html><html><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css" />
<script src="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js"></script>
<style>html,body,#map{margin:0;height:100%;width:100%}#err{position:absolute;inset:0;display:none;align-items:center;justify-content:center;color:#475569;font:13px system-ui;background:#f8fafc}</style>
</head><body><div id="map"></div><div id="err">Map unavailable on this connection</div><script>
(function(){
  var send = function(m){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  if (!window.maplibregl) { document.getElementById('err').style.display='flex'; return; }
  var trip = (function(maplibregl, container, S){ ${TRIP_ENGINE} })(window.maplibregl, 'map', ${S});
  var onMsg = function(e){ try { var m = JSON.parse(e.data); if (m && m.type === 'data') trip.apply(m); } catch(_){} };
  window.addEventListener('message', onMsg); document.addEventListener('message', onMsg);
  send({ type:'ready' });
})();
</script></body></html>`;
}

/** Store, drop-off and you, with the live leg highlighted. Navigation itself opens Google Maps / Waze. */
export function TripMap({ data, height = 220 }: { data: TripMapData; height?: number }) {
  const t = useMarketTheme();
  const centre = data.me ?? data.store ?? HARARE;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const html = useMemo(() => tripHtml(centre), []);
  const host = useRef<View>(null);
  const engine = useRef<{ apply: (d: unknown) => void } | null>(null);
  const native = useRef<WebView>(null);
  const ready = useRef(false);
  const latest = useRef(data);
  latest.current = data;

  const push = () => {
    if (!ready.current) return;
    const payload = { type: 'data', ...latest.current };
    if (Platform.OS === 'web') engine.current?.apply(payload);
    else native.current?.injectJavaScript(`window.dispatchEvent(new MessageEvent('message', { data: ${JSON.stringify(JSON.stringify(payload))} })); true;`);
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;
    let instance: { apply: (d: unknown) => void; map: { remove: () => void } } | null = null;
    import('@/src/components/map/MapView.web').then(({ loadMapLibre }) => loadMapLibre()).then((gl) => {
      if (cancelled || !host.current) return;
      const make = new Function('maplibregl', 'container', 'S', TRIP_ENGINE);
      instance = make(gl, host.current as unknown as HTMLElement, { centre, style: MAP_STYLE_URL, fallback: OSM_RASTER_STYLE });
      engine.current = instance;
      ready.current = true;
      push();
    }).catch(() => undefined);
    return () => { cancelled = true; ready.current = false; engine.current = null; instance?.map.remove(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
   
  useEffect(push, [data.me?.lat, data.me?.lng, data.store?.lat, data.dropoff?.lat, data.leg]);

  return (
    <View>
      <View style={[styles.map, { height, borderColor: t.border }]}>
        {Platform.OS === 'web'
          ? <View ref={host} style={styles.flex} accessibilityLabel="Trip map" />
          : <WebView ref={native} originWhitelist={['*']} source={{ html }} javaScriptEnabled style={styles.flex}
              onMessage={(e) => { try { if (JSON.parse(e.nativeEvent.data).type === 'ready') { ready.current = true; push(); } } catch { /* not ours */ } }} />}
      </View>
      <View style={styles.legend}>
        {[['#1baf7a', 'Store'], ['#eb6834', 'Drop-off'], ['#2a78d6', 'You']].map(([c, l]) => (
          <View key={l} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: c }]} />
            <Typography variant="caption" color={t.textSecondary}>{l}</Typography>
          </View>
        ))}
        {!data.me && <Typography variant="caption" color={t.warning}>Waiting for your GPS…</Typography>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  map: { borderBottomWidth: StyleSheet.hairlineWidth, overflow: 'hidden', borderRadius: radius.md },
  legend: { flexDirection: 'row', gap: spacing.md, paddingHorizontal: spacing.xs, paddingTop: 4, alignItems: 'center' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
