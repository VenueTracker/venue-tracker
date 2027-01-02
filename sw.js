// Venue Tracker – Offline-Unterstützung
const V="vt-v274";
const CORE=["./","./index.html","./style.css","./native.js","./app.js","./gazetteer.js","./namefilter.js","./icons.js","./aliases.js","./i18n.js","./recap.js","./qr.js","./achievements.js","./whatsnew.js","./starter.js","./tourshare.js","./dupes.js","./admin.js","./planimport.js","./crew.js","./banners.js","./safety.js","./crewnotes.js","./halls.js","./hallsadmin.js","./push.js","./fonts/dmsans-var.woff","./fonts/fraunces-600.woff2","./config.js","./manifest.webmanifest","./icons/icon-192.png","./icons/icon-512.png"];
// Fremd-Bibliotheken und Weltkarte ändern sich nicht: eigener Cache, der bei App-Updates erhalten bleibt (spart ~1 MB pro Update)
const CORE_URLS=new Set(CORE.map(p=>new URL(p,self.location).href));
const LIB="vt-lib-1";
const LIBS=["https://unpkg.com/leaflet@1.9.4/dist/leaflet.css","https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
  "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.js",
  "https://cdn.jsdelivr.net/npm/topojson-client@3/dist/topojson-client.min.js","https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json"];
// Versionsanhang an App-Dateien: GitHub Pages hält Dateien bis zu 10 Min. im Zwischenspeicher –
// mit „?_v=<Version>“ bekommt eine neue App-Version garantiert auch die neuen Dateien
const bust=url=>url+(url.includes("?")?"&":"?")+"_v="+V;
self.addEventListener("install",e=>{e.waitUntil(Promise.all([
  caches.open(V).then(c=>Promise.allSettled(CORE.map(async u=>{const r=await fetch(bust(u),{cache:"no-cache"});if(r.ok)await c.put(u,r)}))),
  caches.open(LIB).then(async c=>Promise.allSettled(LIBS.map(async u=>{if(!(await c.match(u)))await c.add(u)})))
]).then(()=>self.skipWaiting()))});
self.addEventListener("activate",e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==V&&k!=="vt-tiles"&&k!==LIB).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
async function trimTiles(){const c=await caches.open("vt-tiles");const ks=await c.keys();for(let i=0;i<ks.length-800;i++)await c.delete(ks[i])}
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET")return;
  if(u.hostname.endsWith("supabase.co")||u.hostname.includes("nominatim"))return; // Daten & Suche immer live
  if(u.hostname==="tile.openstreetmap.org"){ // Kartenkacheln: Cache zuerst
    e.respondWith(caches.open("vt-tiles").then(async c=>{const hit=await c.match(e.request);if(hit)return hit;
      try{const r=await fetch(e.request);if(r.ok){c.put(e.request,r.clone());trimTiles()}return r}catch(_){return hit||Response.error()}}));return;
  }
  // Bibliotheken: Cache zuerst (Supabase-Bibliothek im Hintergrund auffrischen, weil @2 nicht fest versioniert ist)
  if(LIBS.includes(e.request.url)){e.respondWith(caches.open(LIB).then(async c=>{const hit=await c.match(e.request);
    const net=fetch(e.request).then(r=>{if(r.ok)c.put(e.request,r.clone());return r}).catch(()=>hit);
    if(hit){if(u.hostname==="cdn.jsdelivr.net"&&u.pathname.includes("supabase-js"))e.waitUntil(net.catch(()=>{}));return hit}return net}));return}
  const same=u.origin===location.origin;
  // App-Dateien dieser Version: sofort aus dem Speicher (schneller Start, auch mit schlechtem Netz in der Halle).
  // Neue Versionen kommen über eine neue sw.js: die lädt alle Dateien frisch vor, danach meldet die App „Neue Version“.
  if(same&&(CORE_URLS.has(u.origin+u.pathname)||e.request.mode==="navigate"&&CORE_URLS.has(u.origin+u.pathname.replace(/index\.html$/,"")))){
    e.respondWith(caches.open(V).then(async c=>{
      const hit=await c.match(e.request,{ignoreSearch:true})||(e.request.mode==="navigate"?await c.match("./",{ignoreSearch:true}):null);
      if(hit)return hit;
      return appFetch(e,true)}));
    return;
  }
  e.respondWith(appFetch(e,same));
});
// übrige Dateien (Impressum, Datenschutz …) und App-Dateien, die noch nicht gespeichert sind: erst Netz, sonst Cache
// (Server-Fehler wie 503 während eines Updates: lieber die gespeicherte Version nehmen als eine kaputte Seite)
function appFetch(e,same){
  return fetch(same?bust(e.request.url):e.request,same?{cache:"no-cache"}:{}).then(async r=>{
      // Umzug: die alte Adresse leitet auf venuetracker.de weiter. Eine umgeleitete Antwort darf eine
      // Seitennavigation nicht bekommen (sonst Fehlerseite) – dann die gespeicherte App starten, die selbst weiterleitet.
      if(e.request.mode==="navigate"&&r.redirected&&new URL(r.url).origin!==location.origin){
        const h=await caches.match("./index.html");return h||Response.redirect(new URL(r.url).origin+"/?moved=1",302)}
      if(r.ok){if(same){const cl=r.clone();caches.open(V).then(c=>c.put(e.request,cl))}return r}
      if(r.status>=500){const h=await caches.match(e.request);if(h)return h}
      return r})
    .catch(()=>caches.match(e.request).then(h=>h||caches.match("./index.html")));
}

// Push-Mitteilungen: anzeigen und beim Antippen die App an der passenden Stelle öffnen
self.addEventListener("push",e=>{let d={};try{d=e.data?e.data.json():{}}catch(_){d={body:e.data&&e.data.text()}}
  e.waitUntil(self.registration.showNotification(d.title||"Venue Tracker",{body:d.body||"",tag:d.tag,data:{url:d.url||"./"},icon:"./icons/icon-192.png",badge:"./icons/icon-192.png"}))});
self.addEventListener("notificationclick",e=>{e.notification.close();const url=(e.notification.data&&e.notification.data.url)||"./";
  const open=(new URL(url,self.location).searchParams.get("open"))||"";
  e.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(cs=>{
    const c=cs.find(x=>new URL(x.url).origin===self.location.origin);
    if(c){c.postMessage({type:"vt-open",open});return c.focus()}
    return self.clients.openWindow(url)}))});
