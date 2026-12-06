// Venue Tracker – Offline-Unterstützung
const V="vt-v76";
const CORE=["./","./index.html","./style.css","./app.js","./gazetteer.js","./namefilter.js","./icons.js","./aliases.js","./i18n.js","./recap.js","./qr.js","./achievements.js","./whatsnew.js","./config.js","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png",
  "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css","https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js",
  "https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js","https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json"];
self.addEventListener("install",e=>{e.waitUntil(caches.open(V).then(c=>Promise.allSettled(CORE.map(u=>c.add(u)))).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=="vt-tiles").map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
async function trimTiles(){const c=await caches.open("vt-tiles");const ks=await c.keys();for(let i=0;i<ks.length-800;i++)await c.delete(ks[i])}
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET")return;
  if(u.hostname.endsWith("supabase.co")||u.hostname.includes("nominatim"))return; // Daten & Suche immer live
  if(u.hostname==="tile.openstreetmap.org"){ // Kartenkacheln: Cache zuerst
    e.respondWith(caches.open("vt-tiles").then(async c=>{const hit=await c.match(e.request);if(hit)return hit;
      try{const r=await fetch(e.request);if(r.ok){c.put(e.request,r.clone());trimTiles()}return r}catch(_){return hit||Response.error()}}));return;
  }
  // App-Dateien: erst Netz, sonst Cache
  e.respondWith(fetch(e.request,u.origin===location.origin?{cache:"no-cache"}:{}).then(r=>{if(r.ok&&(u.origin===location.origin||CORE.includes(e.request.url))){const cl=r.clone();caches.open(V).then(c=>c.put(e.request,cl))}return r})
    .catch(()=>caches.match(e.request).then(h=>h||caches.match("./index.html"))));
});
