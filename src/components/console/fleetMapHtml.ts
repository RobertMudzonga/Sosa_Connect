import { MAPLIBRE_VERSION, MAP_STYLE_URL, OSM_RASTER_STYLE } from '@/src/components/map/mapHtml';

/**
 * Live fleet map engine (plain JS, so the same code runs in the phone WebView and directly in the web page).
 * Called as engine(maplibregl, container, S, send) → { apply(data) }. Clicks send {type:'open', orderId}.
 * Stores = ringed circles (size = parcels waiting), drivers = dots, jobs = dashed lines store → drop-off.
 */
export const FLEET_ENGINE = `
  var map = new maplibregl.Map({ container:container, style:S.style, center:[S.centre.lng,S.centre.lat], zoom:11.5, attributionControl:{compact:true} });
  var fellBack = false;
  map.on('error', function(e){ if (!fellBack && e && e.error && String(e.error.message||'').match(/style|fetch|load/i) && !map.isStyleLoaded()) { fellBack = true; map.setStyle(S.fallback); } });
  map.addControl(new maplibregl.NavigationControl({ showCompass:false }), 'top-right');
  var pending = null, ready = false, fitted = false;
  var empty = { type:'FeatureCollection', features:[] };
  function setup(){
    if (map.getSource('jobs')) return;
    map.addSource('suburbs', { type:'geojson', data:empty });
    map.addSource('jobs', { type:'geojson', data:empty });
    map.addSource('stores', { type:'geojson', data:empty });
    map.addSource('drivers', { type:'geojson', data:empty });
    map.addLayer({ id:'suburbs', type:'circle', source:'suburbs', paint:{ 'circle-radius':3, 'circle-color':'#94a3b8', 'circle-opacity':0.6 } });
    map.addLayer({ id:'suburb-labels', type:'symbol', source:'suburbs', minzoom:12, layout:{ 'text-field':['get','name'], 'text-size':10, 'text-offset':[0,0.9] }, paint:{ 'text-color':'#64748b', 'text-halo-color':'#fff', 'text-halo-width':1 } });
    map.addLayer({ id:'jobs', type:'line', source:'jobs', paint:{ 'line-width':2, 'line-color':['case',['get','late'],'#e34948','#eb6834'], 'line-dasharray':[2,1.5] } });
    map.addLayer({ id:'stores', type:'circle', source:'stores', paint:{ 'circle-radius':['+',7,['min',['get','waiting'],6]], 'circle-color':['case',['get','paused'],'#e34948',['get','open'],'#1baf7a','#94a3b8'], 'circle-stroke-color':'#ffffff', 'circle-stroke-width':2 } });
    map.addLayer({ id:'store-count', type:'symbol', source:'stores', filter:['>',['get','waiting'],0], layout:{ 'text-field':['to-string',['get','waiting']], 'text-size':10, 'text-allow-overlap':true }, paint:{ 'text-color':'#ffffff' } });
    map.addLayer({ id:'drivers', type:'circle', source:'drivers', paint:{ 'circle-radius':6, 'circle-color':['case',['get','busy'],'#2a78d6','#6250d6'], 'circle-stroke-color':'#ffffff', 'circle-stroke-width':2 } });
    ['stores','drivers','jobs'].forEach(function(l){
      map.on('mouseenter', l, function(){ map.getCanvas().style.cursor='pointer'; });
      map.on('mouseleave', l, function(){ map.getCanvas().style.cursor=''; });
      map.on('click', l, function(e){
        var f = e.features && e.features[0]; if (!f) return;
        new maplibregl.Popup({ closeButton:false }).setLngLat(e.lngLat).setHTML(f.properties.html).addTo(map);
        if (f.properties.orderId) send({ type:'open', orderId:f.properties.orderId });
      });
    });
    ready = true;
    if (pending) apply(pending);
  }
  function esc(s){ return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];}); }
  function pt(lng,lat,p){ return { type:'Feature', geometry:{ type:'Point', coordinates:[lng,lat] }, properties:p }; }
  function apply(d){
    if (!ready) { pending = d; return; }
    map.getSource('suburbs').setData({ type:'FeatureCollection', features:d.suburbs.map(function(s){ return pt(s.lng,s.lat,{ name:s.name, html:esc(s.name)+(s.zone?' · zone '+esc(s.zone):'') }); }) });
    map.getSource('stores').setData({ type:'FeatureCollection', features:d.stores.map(function(s){ return pt(s.lng,s.lat,{ open:s.open, paused:s.isPaused, waiting:s.waiting, html:'<b>'+esc(s.name)+'</b><br>'+(s.isPaused?'Paused':s.open?'Open':'Closed')+(s.waiting?' · '+s.waiting+' waiting to accept':'') }); }) });
    map.getSource('drivers').setData({ type:'FeatureCollection', features:d.drivers.map(function(v){ return pt(v.lng,v.lat,{ busy:v.busy, html:'<b>'+esc(v.name)+'</b><br>'+esc(v.vehicle.toLowerCase())+' · '+(v.busy?'on a job':'free') }); }) });
    map.getSource('jobs').setData({ type:'FeatureCollection', features:d.jobs.filter(function(j){ return j.to; }).map(function(j){
      var late = j.minutesSoFar > j.etaMinutes;
      return { type:'Feature', geometry:{ type:'LineString', coordinates:[[j.from.lng,j.from.lat],[j.to.lng,j.to.lat]] }, properties:{ late:late, orderId:j.orderId, html:'<b>'+esc(j.reference)+'</b><br>'+(j.label ? esc(j.label) : esc(j.status.toLowerCase().replace(/_/g,' '))+' · '+j.minutesSoFar+' of ~'+j.etaMinutes+' min')+(!j.label && late?' · <b style=\\"color:#e34948\\">late</b>':'') } };
    }) });
    if (!fitted) {
      var pts = d.stores.map(function(s){return [s.lng,s.lat];}).concat(d.drivers.map(function(v){return [v.lng,v.lat];}));
      if (pts.length > 1) { var b = pts.reduce(function(b,p){ return b.extend(p); }, new maplibregl.LngLatBounds(pts[0],pts[0])); map.fitBounds(b,{ padding:40, maxZoom:13, duration:0 }); }
      fitted = true;
    }
  }
  map.on('load', setup);
  map.on('styledata', function(){ if (map.isStyleLoaded() && !map.getSource('jobs')) { ready=false; setup(); } });
  return { apply: function(d){ if (d.recentre) fitted = false; apply(d); }, map: map };
`;

export const fleetStart = (centre: { lat: number; lng: number }) => ({ centre, style: MAP_STYLE_URL, fallback: OSM_RASTER_STYLE });

/** Phone: a self-contained page around the engine; data arrives as {type:'data'} messages */
export function fleetMapHtml(centre: { lat: number; lng: number }) {
  return `<!doctype html><html><head><meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1" />
<link rel="stylesheet" href="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.css" />
<script src="https://unpkg.com/maplibre-gl@${MAPLIBRE_VERSION}/dist/maplibre-gl.js"></script>
<style>
html,body,#map{margin:0;height:100%;width:100%;font-family:-apple-system,system-ui,sans-serif}
.maplibregl-popup-content{font-size:12px;padding:8px 10px;border-radius:8px}
#err{position:absolute;inset:0;display:none;align-items:center;justify-content:center;color:#475569;font-size:13px;background:#f8fafc}
</style></head><body><div id="map"></div><div id="err">Map unavailable on this connection</div>
<script>
(function(){
  var send = function(m){ window.ReactNativeWebView && window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  if (!window.maplibregl) { document.getElementById('err').style.display='flex'; return; }
  var fleet = (function(maplibregl, container, S, send){ ${FLEET_ENGINE} })(window.maplibregl, 'map', ${JSON.stringify(fleetStart(centre))}, send);
  var onMsg = function(e){ try { var m = JSON.parse(e.data); if (m && m.type === 'data') fleet.apply(m); } catch(_){} };
  window.addEventListener('message', onMsg);
  document.addEventListener('message', onMsg);
  send({ type:'ready' });
})();
</script></body></html>`;
}
