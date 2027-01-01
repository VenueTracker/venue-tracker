"use strict";
/* Orte (Hotels, Restaurants …) vorerst ausgeblendet – Daten bleiben erhalten. Auf true setzen, um sie wieder anzuzeigen. */
const SHOW_PLACES=false;
/* ---------- Kategorien ---------- */
const CATS = {
  hotel:{label:"Hotel",icon:ic("bed"),color:"#2f6fdf"},
  restaurant:{label:"Restaurant",icon:ic("utensils"),color:"#d9542b"},
  cafe:{label:"Café",icon:ic("coffee"),color:"#8a5a2b"},
  bar:{label:"Bar",icon:ic("beer"),color:"#c98a10"},
  waschsalon:{label:"Waschsalon",icon:ic("laundry"),color:"#1f9aa6"},
  supermarkt:{label:"Einkauf",icon:ic("cart"),color:"#3d8b3d"},
  gym:{label:"Gym/Sport",icon:ic("dumbbell"),color:"#b0306a"},
  sonstiges:{label:"Sonstiges",icon:ic("pin"),color:"#6b737a"}
};
const VENUE_COLOR = "#7b3fd1";

/* ---------- Helfer ---------- */
const $ = s=>document.querySelector(s);
const esc = s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const norm = s=>String(s??"").trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"");
const uid = ()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const fmtDate = d=>{if(!d)return"";const p=d.split("-");return p.length===3?`${p[2]}.${p[1]}.${p[0]}`:d};
const today = ()=>new Date().toISOString().slice(0,10);
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.remove("undo");t.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("on"),2200)}
/* Meldung mit „Rückgängig“ (6 Sekunden) */
function toastUndo(msg,onUndo,ms=6000){const t=$("#toast");t.innerHTML=`<span>${esc(msg)}</span><button type="button" class="toastundo">${LANG==="en"?"Undo":"Rückgängig"}</button>`;t.classList.add("on","undo");
  clearTimeout(toast._t);let used=false;t.querySelector(".toastundo").onclick=()=>{if(used)return;used=true;t.classList.remove("on","undo");try{onUndo()}catch(_){}};
  toast._t=setTimeout(()=>t.classList.remove("on","undo"),ms)}
/* Venue löschen mit Rückgängig: erst nach 6 s wirklich an den Server (oder wenn die App geschlossen wird) */
const pendingDel=new Map();
function commitDel(id){const p=pendingDel.get(id);if(!p)return;clearTimeout(p.t);pendingDel.delete(id);
  const ob=lsGet(outboxKey(),[]);ob.push({kind:"venues",op:"del",id});lsSet(outboxKey(),ob);flushOutbox()}
function removeVenueUndoable(v,msg){
  applyLocal("venues","del",{id:v.id});if(typeof openVenues!=="undefined")openVenues.delete(v.id);
  pendingDel.set(v.id,{v,t:setTimeout(()=>commitDel(v.id),6500)});
  toastUndo(msg||`„${v.name}“ gelöscht`,()=>{const p=pendingDel.get(v.id);if(!p)return;clearTimeout(p.t);pendingDel.delete(v.id);applyLocal("venues","put",p.v);toast("Wiederhergestellt")});
}
const flushPendingDel=()=>[...pendingDel.keys()].forEach(commitDel);
window.addEventListener("pagehide",flushPendingDel);
document.addEventListener("visibilitychange",()=>{if(document.visibilityState==="hidden")flushPendingDel()});
/* Einsatz löschen mit Rückgängig */
async function removeGigUndoable(v,gid){
  const g=(v.gigs||[]).find(x=>x.id===gid);const before={...v,gigs:[...(v.gigs||[])]};
  await save("venues",{...v,gigs:v.gigs.filter(x=>x.id!==gid)});
  toastUndo(`Einsatz${g&&g.production?` „${g.production}“`:""} gelöscht`,async()=>{const cur=state.venues.find(x=>x.id===v.id)||before;
    if((cur.gigs||[]).some(x=>x.id===gid))return;await save("venues",{...cur,gigs:[...(cur.gigs||[]),g].sort((a,b)=>(a.date||"").localeCompare(b.date||""))});toast("Wiederhergestellt")});
}
function confirmDlg(text,yes){return new Promise(res=>{$("#dialogText").textContent=text;$("#dlgYes").textContent=yes||"Löschen";$("#dlgYes").className="btn "+(yes?"v":"danger");$("#dialog").classList.add("on");$("#scrim").classList.add("on");
  const done=v=>{$("#dialog").classList.remove("on");if(!$("#sheet").classList.contains("on"))$("#scrim").classList.remove("on");$("#dlgYes").onclick=$("#dlgNo").onclick=null;res(v)};
  $("#dlgYes").onclick=()=>done(true);$("#dlgNo").onclick=()=>done(false);})}
function mapsLink(name,addr,city,country){return "https://www.google.com/maps/search/?api=1&query="+encodeURIComponent([name,addr,city,country].filter(Boolean).join(", "))}
/* „Frankfurt am Main“ → „frankfurt“, „Halle (Saale)“ → „halle“, „Mülheim an der Ruhr“ → „mulheim“ */
function cityBase(c){return norm(c).replace(/\s*\(.*\)\s*$/,"").replace(/\s*\/.*$/,"").replace(/\s+(am|an der|an|im|in der|in|ob der|bei|vor der)\s+.*$/,"").trim()}
// englische / einheimische Städtenamen → Name im Verzeichnis (Tourpläne sind oft auf Englisch)
const CITY_EXO={munich:"München",muenchen:"München",cologne:"Köln",koeln:"Köln",vienna:"Wien",prague:"Prag",praha:"Prag",warsaw:"Warschau",warszawa:"Warschau",copenhagen:"Kopenhagen",kobenhavn:"Kopenhagen",brussels:"Brüssel",bruxelles:"Brüssel",brussel:"Brüssel",rome:"Rom",roma:"Rom",milan:"Mailand",milano:"Mailand",venice:"Venedig",venezia:"Venedig",florence:"Florenz",firenze:"Florenz",naples:"Neapel",napoli:"Neapel",turin:"Turin",torino:"Turin",lisbon:"Lissabon",lisboa:"Lissabon",antwerp:"Antwerpen",anvers:"Antwerpen",thehague:"Den Haag","the hague":"Den Haag","s-gravenhage":"Den Haag",gothenburg:"Göteborg",goteborg:"Göteborg",nuremberg:"Nürnberg",nuernberg:"Nürnberg",hanover:"Hannover",belgrade:"Belgrad",beograd:"Belgrad",bucharest:"Bukarest",bucuresti:"Bukarest",athens:"Athen",athina:"Athen",geneva:"Genf",geneve:"Genf",lucerne:"Luzern",krakow:"Krakau",cracow:"Krakau",gdansk:"Danzig",wroclaw:"Breslau",poznan:"Posen",liege:"Lüttich",luik:"Lüttich",brno:"Brünn",strasbourg:"Straßburg",nice:"Nizza",luxembourg:"Luxemburg",arnhem:"Arnheim",ghent:"Gent",bruges:"Brügge",brugge:"Brügge",lodz:"Łódź",katowice:"Kattowitz",szczecin:"Stettin",kyiv:"Kiew",kiev:"Kiew",vilnius:"Vilnius",zurich:"Zürich",zuerich:"Zürich",duesseldorf:"Düsseldorf",dusseldorf:"Düsseldorf",frankfurt:"Frankfurt am Main","frankfurt/main":"Frankfurt am Main","frankfurt a. m.":"Frankfurt am Main","frankfurt a.m.":"Frankfurt am Main","frankfurt/m":"Frankfurt am Main",copenhague:"Kopenhagen",moscow:"Moskau",bratislava:"Bratislava",ljubljana:"Ljubljana",bern:"Bern",berne:"Bern",basle:"Basel",salzburg:"Salzburg",saarbrucken:"Saarbrücken",osnabruck:"Osnabrück",lubeck:"Lübeck",gottingen:"Göttingen",wurzburg:"Würzburg",tubingen:"Tübingen",cottbus:"Cottbus",halle:"",offenbach:"Offenbach am Main",freiburg:"Freiburg im Breisgau",mulheim:"Mülheim an der Ruhr",muelheim:"Mülheim an der Ruhr"};
/* Städte aus allen bekannten Venues (eigene, Kollegen, Verzeichnis) – für neue Nutzer ohne eigene Venues wichtig */
let _cityIdx={src:null,map:null,base:null};
function cityIndex(){let ov=[];try{ov=typeof otherVenues==="function"?otherVenues():[]}catch(_){}
  if(_cityIdx.src===ov&&_cityIdx.n===state.venues.length+state.places.length)return _cityIdx;
  const map=new Map(),base=new Map();
  for(const x of [...state.places,...state.venues,...ov]){if(!x||!x.city||x.lat==null||!isFinite(x.lat))continue;
    const o={city:x.city,country:x.country,lat:x.lat,lng:x.lng};const n=norm(x.city);if(!map.has(n))map.set(n,o);const b=cityBase(x.city);if(b&&b!==n&&!base.has(b))base.set(b,o)}
  return _cityIdx={src:ov,n:state.venues.length+state.places.length,map,base}}
function findCity(name){let n=norm(name).replace(/\s+/g," ").trim();if(!n)return null;
  const nx=n.replace(/ø/g,"o").replace(/æ/g,"ae").replace(/ł/g,"l").replace(/ß/g,"ss").replace(/đ/g,"d");
  const ex=CITY_EXO[n]??CITY_EXO[nx]??CITY_EXO[nx.replace(/[^a-z]/g,"")];if(ex===""&&!/\(/.test(name))return null;if(ex)n=norm(ex);
  const idx=cityIndex();
  const own=idx.map.get(n);if(own)return own;
  const g=GAZ.find(g=>norm(g.city)===n);if(g)return g;
  // nur „Frankfurt“ geschrieben: „Frankfurt am Main“ finden (die bekanntere Stadt steht im Verzeichnis zuerst)
  if(n.length<5||(typeof GENERIC_VENUE_WORDS!=="undefined"&&GENERIC_VENUE_WORDS.has(n)))return null;   // nicht „Halle“ → Halle (Saale), nicht „weil“ → Weil am Rhein
  return GAZ.find(g=>cityBase(g.city)===n)||idx.base.get(n)||null}
/* Tippfehler aus Fotos („Numberg“ → Nürnberg): nur wenn sonst nichts passt, nur längere Namen */
function findCityFuzzy(name){const n=norm(name).replace(/[^a-z ]/g,"").trim();if(n.length<6||typeof fzLev!=="function")return null;
  const max=n.length>=7?2:1;let best=null,bd=max+1;
  const cands=[...GAZ.map(g=>({o:g,k:norm(g.city)})),...[...cityIndex().map].map(([k,o])=>({o,k}))];
  for(const c of cands){if(Math.abs(c.k.length-n.length)>max)continue;const d=fzLev(n,c.k,max);if(d<bd){bd=d;best=c.o}}
  return bd<=max?best:null}

/* ---------- Speicher: Supabase + Offline-Cache ---------- */
const sb = window.supabase.createClient(window.VT_CONFIG.SUPABASE_URL, window.VT_CONFIG.SUPABASE_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
});
const state={places:[],venues:[],user:null,catalog:[],directory:[]};
const cacheKey=()=>"vt-cache-"+(state.user?state.user.id:"anon");
const outboxKey=()=>"vt-outbox-"+(state.user?state.user.id:"anon");
function lsGet(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}
function cacheSave(){lsSet(cacheKey(),{places:state.places,venues:state.venues,at:Date.now()})}
function setStatus(t,warn){const s=$("#status");s.textContent=t;s.classList.toggle("warn",!!warn)}
/* Offline-Hinweis: oranger Balken ohne Netz (mit Zahl wartender Änderungen), grün „Wieder online“, wenn alles gespeichert ist */
const NB_OFF='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 2l20 20M8.5 16.5a5 5 0 0 1 7 0M5 12.9a10 10 0 0 1 5.2-2.8M19 12.9a10 10 0 0 0-2.3-1.6M2 8.8a15 15 0 0 1 4.2-2.7M22 8.8A15 15 0 0 0 10.7 5"/><circle cx="12" cy="20" r="1" fill="currentColor"/></svg>';
const NB_OK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
let _nbOffline=false,_nbPending=0,_nbT=0;
function netbar(cls,html){let n=document.getElementById("netbar");if(!n){n=document.createElement("div");n.id="netbar";n.className="netbar";n.setAttribute("role","status");n.setAttribute("data-noi18n","");document.body.appendChild(n)}
  clearTimeout(_nbT);if(!cls){n.classList.remove("on");return}
  const h=document.querySelector("header");n.style.top=((h?h.getBoundingClientRect().bottom:0)+10)+"px";
  n.className="netbar on "+(cls==="ok"?"ok":"");n.innerHTML=html;
  if(cls==="ok")_nbT=setTimeout(()=>n.classList.remove("on"),3500)}
function netbarUpdate(ob){
  if(!state.user){netbar(null);return}
  const en=typeof LANG!=="undefined"&&LANG==="en",k=ob.length;
  if(!navigator.onLine){_nbOffline=true;_nbPending=Math.max(_nbPending,k);
    netbar("off",NB_OFF+(k?`<span>${en?`Offline · ${k} change${k>1?"s":""} waiting`:`Offline · ${k} Änderung${k>1?"en":""} warten`}<small>${en?"Saved automatically as soon as you're back online":"Werden automatisch gespeichert, sobald du wieder Netz hast"}</small></span>`
      :`<span>${en?"Offline – your entries will be saved as soon as you're back online":"Offline – deine Einträge werden gespeichert, sobald du wieder Netz hast"}</span>`));return}
  if(_nbOffline&&!k){const n=_nbPending;_nbOffline=false;_nbPending=0;
    netbar("ok",NB_OK+`<span>${en?(n?`Back online – ${n} change${n>1?"s":""} saved`:"Back online"):(n?`Wieder online – ${n} Änderung${n>1?"en":""} gespeichert`:"Wieder online")}</span>`)}
}
function countStatus(){
  const ob=lsGet(outboxKey(),[]);netbarUpdate(ob);
  if(ob.length) setStatus(navigator.onLine?`${ob.length} Änderung${ob.length>1?"en":""} werden gespeichert …`:`Offline · ${ob.length} Änderung${ob.length>1?"en":""} warten`,true);
  else setStatus(navigator.onLine?(SHOW_PLACES?`${state.places.length} Orte · ${state.venues.length} Venues`:""):"Offline",!navigator.onLine);
}

function applyLocal(kind,op,obj){
  const arr=state[kind];
  if(op==="del"){state[kind]=arr.filter(x=>x.id!==obj.id)}
  else{const i=arr.findIndex(x=>x.id===obj.id);if(i>=0)arr[i]=obj;else arr.push(obj)}
  cacheSave();renderAll();
}
async function save(kind,obj){ // kind: places|venues
  obj={...obj,updatedAt:Date.now()};
  applyLocal(kind,"put",obj);
  const ob=lsGet(outboxKey(),[]);ob.push({kind,op:"put",id:obj.id,data:obj});lsSet(outboxKey(),ob);
  const fl=flushOutbox();
  // neue oder umbenannte Venue: Prüfstatus vom Server holen („wird geprüft · nur für dich“)
  if(kind==="venues")Promise.resolve(fl).then(()=>{[800,4000].forEach(ms=>setTimeout(()=>{if(typeof loadReview==="function")loadReview(true)},ms))});
}
async function remove(kind,id){
  applyLocal(kind,"del",{id});
  const ob=lsGet(outboxKey(),[]);ob.push({kind,op:"del",id});lsSet(outboxKey(),ob);
  flushOutbox();
}
let flushing=false;
async function flushOutbox(){
  if(flushing||!state.user)return; flushing=true;
  try{
    for(;;){
      const ob=lsGet(outboxKey(),[]); // jedes Mal neu lesen – sonst gehen Änderungen verloren, die während des Speicherns dazukommen
      if(!ob.length||!navigator.onLine)break;
      const it=ob[0];let error;
      if(it.op==="put"){({error}=await sb.from(it.kind).upsert({id:it.id,data:it.data,updated_at:new Date().toISOString()}))}
      else{({error}=await sb.from(it.kind).delete().eq("id",it.id))}
      if(error){console.warn(error);if(/JWT|auth/i.test(error.message||""))break; toast("Speichern fehlgeschlagen: "+(error.message||"unbekannt"));break}
      const cur=lsGet(outboxKey(),[]);if(cur.length&&cur[0].id===it.id&&cur[0].op===it.op&&cur[0].kind===it.kind)cur.shift();lsSet(outboxKey(),cur);
    }
  }finally{flushing=false;countStatus()}
}
window.addEventListener("online",()=>{flushOutbox();loadAll()});
/* Neue Venues ohne Neuladen: beim Zurückkehren in die App (nach ≥ 5 Min.) alles neu holen,
   solange die App offen ist alle 10 Min. die Venues der Kollegen. Nicht während ein Formular offen ist. */
let _laAt=Date.now();
const sheetBusy=()=>{const sh=document.getElementById("sheet");return !!(sh&&sh.classList.contains("on"))};
document.addEventListener("visibilitychange",()=>{if(document.hidden||!state.user||!navigator.onLine)return;
  if(Date.now()-_laAt>5*60e3&&!sheetBusy()){_laAt=Date.now();loadAll()}});
setInterval(()=>{if(state.user&&!document.hidden&&navigator.onLine&&!sheetBusy()){loadCatalog();loadReview(true)}},10*60e3);
window.addEventListener("offline",countStatus);

async function fetchAll(kind){
  const out=[];let from=0;const step=1000;
  for(;;){
    const {data,error}=await sb.from(kind).select("id,data").range(from,from+step-1);
    if(error)throw error;
    data.forEach(r=>out.push({...r.data,id:r.id}));
    if(data.length<step)break;from+=step;
  }
  return out;
}
/* ---------- Prüfstatus eigener Venues: neue Venues sehen andere erst nach Freigabe ---------- */
let venueReview={};
let renameOpen={}; // venue_id → gemeldeter neuer Name (noch nicht geprüft)
async function loadRenames(){try{const {data,error}=await sb.from("venue_renames").select("venue_id,new_name").eq("user_id",state.user.id).eq("status","open");
  if(error||!data)return;const m={};data.forEach(r=>m[r.venue_id]=r.new_name);const ch=JSON.stringify(m)!==JSON.stringify(renameOpen);renameOpen=m;if(ch&&tab==="venues")renderVenues()}catch(_){}}
async function loadReview(quiet){loadRenames();
  try{const {data,error}=await sb.from("venues").select("id,approved,rejected").eq("user_id",state.user.id);
    if(error||!data)return;const m={};data.forEach(r=>{if(!r.approved)m[r.id]=r.rejected?"private":"pending"});
    const changed=JSON.stringify(m)!==JSON.stringify(venueReview);venueReview=m;if(changed&&tab==="venues")renderVenues()}catch(_){}
  if(state.user.id===ADMIN_ID&&!quiet){try{const {data}=await sb.rpc("admin_venue_list",{q:""}).select("id").eq("approved",false).eq("rejected",false);
    const n=(data||[]).length;window._reviewCount=n;if(n&&!window._reviewToast){window._reviewToast=1;toast(`${n} neue Venue${n>1?"s":""} zu prüfen – Einstellungen → Admin: Venues`)}}catch(_){}
    // gemeldete neue Hallennamen
    try{const {data,error}=await sb.rpc("admin_rename_list");if(!error){const n=(data||[]).length;window._renameCount=n;
      if(n&&!window._renameToast){window._renameToast=1;setTimeout(()=>toast(`${n} neue${n>1?"":"r"} Hallenname${n>1?"n":""} gemeldet – Admin: Venues → Neue Namen`),window._reviewToast?4500:0)}}}catch(_){}}
}
const reviewTag=v=>venueReview[v.id]==="pending"?`<span class="revtag" title="Andere sehen die Venue erst, wenn sie geprüft ist">wird geprüft · nur für dich</span>`:venueReview[v.id]==="private"?`<span class="revtag bad" role="button" title="Nur du siehst die Venue. Bitte Name, Adresse und Kartenpunkt prüfen – nach dem Speichern wird sie erneut geprüft." onclick="event.preventDefault();event.stopPropagation();openVenueForm(state.venues.find(x=>x.id==='${v.id}'))">${LANG==="en"?"rejected – please check":"abgelehnt – bitte prüfen"} ›</span>`:"";
/* ---------- Venues der Kollegen (nur Name & Ort, keine Einsätze) ---------- */
// Kommt aus der Datenbank-Ansicht public.venue_catalog. Fehlt sie noch, bleibt die Liste einfach leer.
async function loadCatalog(){
  const uidk=state.user.id;const c=lsGet("vt-catalog-"+uidk,null);if(c&&!state.catalog.length){state.catalog=c;renderMap();renderLegend()}
  const catSel=()=>"id,mine,name,city,country,address,lat,lng"+(window._catNoFormer?"":",former");
  const keep=x=>!x.mine&&x.lat!=null&&x.name;
  try{
    const t0=performance.now();let list=null,rows=0;
    // Schneller Weg: nur die Kurzliste (ID + Fingerabdruck) holen und dann nur neue/geänderte Venues komplett laden.
    // Fällt auf das komplette Laden zurück, wenn etwas nicht passt (erster Start, SQL fehlt, jeder 25. Start zur Sicherheit).
    const oldIdx=lsGet("vt-catidx-"+uidk,null);const starts=(lsGet("vt-catstarts",0)||0)+1;lsSet("vt-catstarts",starts);
    let idx=null;
    try{const r=await sb.rpc("venue_catalog_index");if(!r.error&&typeof r.data==="string"){idx={};if(r.data)for(const p of r.data.split(",")){const k=p.lastIndexOf(":");idx[p.slice(0,k)]=p.slice(k+1)}}}catch(_){}
    if(idx&&c&&oldIdx&&starts%25!==0){
      const changed=Object.keys(idx).filter(id=>oldIdx[id]!==idx[id]);
      const byId=new Map(c.map(x=>[String(x.id),x]));
      for(const id of Object.keys(oldIdx))if(!(id in idx))byId.delete(id); // gelöscht / nicht mehr freigegeben
      for(const id of changed)byId.delete(id);
      const parts=[];for(let k=0;k<changed.length;k+=150)parts.push(changed.slice(k,k+150));
      const rs=await Promise.all(parts.map(ids=>sb.from("venue_catalog").select(catSel()).in("id",ids)));
      let ok=true;for(const r of rs){if(r.error){ok=false;break}for(const x of r.data)if(keep(x))byId.set(String(x.id),x)}
      if(ok&&byId.size===Object.keys(idx).length){list=[...byId.values()];rows=list.length;window._catDelta=changed.length}
    }
    if(!list){list=(await loadCatalogFull(c)).filter(keep);rows=list.length;window._catDelta=null}
    // Ladezeit: Mittel der letzten 5 Starts, damit ein einzelner langsamer Moment im Netz keinen Alarm auslöst
    {const ms=Math.round(performance.now()-t0);const h=lsGet("vt-catms",[]).concat(ms).slice(-5);lsSet("vt-catms",h);const so=[...h].sort((a,b)=>a-b);window._catLoadMs=so[Math.floor(so.length/2)];window._catLoadLast=ms}
    window._catRows=rows+state.venues.length;
    const t1=performance.now();state.catalog=list;try{localStorage.setItem("vt-catalog-"+uidk,JSON.stringify(list))}catch(_){idx=null} // Katalog nicht gespeichert → Kurzliste auch nicht, sonst passt beides nicht zusammen
    try{if(idx)lsSet("vt-catidx-"+uidk,idx);else localStorage.removeItem("vt-catidx-"+uidk)}catch(_){} // erst nach dem Katalog speichern
    renderMap();renderLegend();
    window._mapRenderMs=Math.round(performance.now()-t1);
    if(state.user.id===ADMIN_ID&&typeof healthCheck==="function")setTimeout(healthCheck,1500);
  }catch(e){console.warn("Kollegen-Venues nicht geladen",e)}
}
// alle Kollegen-Venues komplett laden (erster Start / Sicherheitsabgleich)
async function loadCatalogFull(c){
  const out=[];let from=0;
  // „former“ (frühere Namen) gibt es erst nach supabase/venue_rename.sql – sonst ohne laden
  const sel=()=>"id,mine,name,city,country,address,lat,lng"+(window._catNoFormer?"":",former");
  const page=f=>sb.from("venue_catalog").select(sel()).order("id").range(f,f+999); // ohne feste Reihenfolge fehlen ab 1000 Venues sonst einzelne
  // Seite 1 und die Gesamtzahl gleichzeitig holen, danach alle restlichen Seiten auf einmal (statt Seite für Seite)
  const cnt=sb.from("venue_catalog").select("id",{count:"exact",head:true});
  let first=await page(0);
  if(first.error&&!window._catNoFormer&&/former/i.test(first.error.message||"")){window._catNoFormer=true;first=await page(0)}
  if(first.error)throw first.error;out.push(...first.data);
  if(first.data.length===1000){
    let total=0;try{const r=await cnt;total=r.count||0}catch(_){}
    const pages=Math.max(1,Math.ceil(Math.max(total,((c&&c.length)||0)*1.1)/1000)-1);from=1000;
    for(;;){const rs=await Promise.all(Array.from({length:pages},(_,i)=>page(from+i*1000)));
      let done=false;for(const r of rs){if(r.error)throw r.error;out.push(...r.data);if(r.data.length<1000){done=true;break}}
      if(done)break;from+=pages*1000}
  }
  return out;
}
// Verzeichnis großer Veranstaltungsorte (gepflegt vom Admin)
async function loadDirectory(){
  const key="vt-directory";const c=lsGet(key,null);if(c&&!state.directory.length){state.directory=c;renderMap()}
  try{const out=[];let from=0;
    for(;;){const {data,error}=await sb.from("venue_directory").select("id,name,city,country,address,lat,lng").range(from,from+999);
      if(error)throw error;out.push(...data);if(data.length<1000)break;from+=1000}
    state.directory=out;lsSet(key,out);renderMap();
  }catch(e){console.warn("Venue-Verzeichnis nicht geladen",e)}
}
const DIR_MIN_ZOOM=9;
const GREY_MIN_ZOOM=7; // Test 17.12.: graue Kollegen-Punkte erst ab Regions-Zoom, damit die Übersicht cleaner wirkt
const LABEL_ZOOM=8; // ab dieser Zoomstufe stehen die Städtenamen dauerhaft da // Verzeichnis-Venues erst beim Reinzoomen zeigen
// Venues anderer, in denen ich selbst noch nicht war (doppelte zusammengefasst)
// (zwischengespeichert + Rasterindex statt jeder-gegen-jeden – das war beim Zoomen der teuerste Teil)
let _ovMemo={key:null,out:[]};
let altNames=new Map(); // Objekt → weitere Namen am selben Ort (nur für die Suche, wird nie gespeichert)
const altOf=o=>{const a=altNames.get(o)||[],f=formerOf(o);return f.length?[...a,...f]:a};
// frühere Namen nach einer bestätigten Umbenennung („Barclaycard Arena“ → „Barclays Arena“)
const formerOf=o=>{const f=o&&(o.formerNames||o.former);return Array.isArray(f)?f.filter(x=>typeof x==="string"&&x):[]};
function otherVenues(){
  const vs=state.venues;let sig=vs.length+"|";for(const v of vs)sig+=(v.lat||0).toFixed(4)+(v.name||"").length;
  const key=[sig,state.catalog,state.directory];
  if(_ovMemo.key&&_ovMemo.key[0]===sig&&_ovMemo.key[1]===state.catalog&&_ovMemo.key[2]===state.directory)return _ovMemo.out;
  const cell=p=>Math.floor(p.lat*50)+":"+Math.floor(p.lng*50); // ~2 km Raster
  const idx=new Map(),names=new Set();
  const addIdx=p=>{if(p.lat==null||!isFinite(p.lat))return;const k=cell(p);if(!idx.has(k))idx.set(k,[]);idx.get(k).push(p);names.add(norm(p.name)+"|"+norm(p.city))};
  const near=p=>{if(p.lat==null||!isFinite(p.lat))return null;const r=Math.floor(p.lat*50),c=Math.floor(p.lng*50);
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const l=idx.get((r+i)+":"+(c+j));const q=l&&l.find(q=>distKm(q,p)<0.15&&!otherHall(q,p));if(q)return q}return null};
  // verschiedene Hallen am selben Ort („Stadthalle D“ / „Stadthalle F“, „Halle 1“ / „Halle 2“) nicht zusammenlegen
  const otherHall=(a,b)=>typeof dupHallLetter==="function"&&(dupHallLetter(a.name||"",b.name||"")||dupDigits(a.name||"")!==dupDigits(b.name||""));
  altNames=new Map();const addAlt=(o,n)=>{if(!o||!n||norm(n)===norm(o.name))return;const a=altNames.get(o)||[];if(!a.some(x=>norm(x)===norm(n))){a.push(n);altNames.set(o,a)}};
  vs.forEach(addIdx);
  const out=[];
  // zuerst Venues der Kollegen, dann das Verzeichnis großer Veranstaltungsorte
  for(const c of [...state.catalog,...state.directory.map(d=>({...d,src:"dir"}))]){
    if(names.has(norm(c.name)+"|"+norm(c.city)))continue;const q=near(c);if(q){addAlt(q,c.name);continue}out.push(c);addIdx(c)}
  _ovMemo={key,out};return out;
}
// graue Punkte auf einer gemeinsamen Canvas statt je ein DOM-Element – bei hunderten Kollegen-Venues deutlich schneller
let othersRenderer=null;
function otherMarker(c){
  const z=map.getZoom(),size=z>=DETAIL_ZOOM?14:9;
  if(!othersRenderer)othersRenderer=L.canvas({padding:.3,tolerance:8});
  const m=L.circleMarker([c.lat,c.lng],{renderer:othersRenderer,radius:size/2,weight:1.5,color:"#c4ccd4",opacity:.45,fillColor:"#6f7c89",fillOpacity:.85,bubblingMouseEvents:false});
  m.bindTooltip(esc(c.name),{permanent:z>=14,direction:"right",offset:[size/2,0],className:"vt-label small other"});
  m.on("click",()=>{if(pickCb)return;if(c.src==="own0")openVenueDetail(c.id);else openOtherVenue(c)});
  return m;
}
function openOtherVenue(c){
  openSheet(c.name,`<div class="cityhead">${esc([c.address,c.city,c.country].filter(Boolean).join(", "))}</div>
    <div class="othernote">${ic("dot","muted")} ${c.src==="dir"?"Hier warst du noch nicht.":"Hier war schon ein Kollege – du noch nicht."}</div>
    <div class="formbtns"><a class="btn" href="${esc(mapsLink(c.name,c.address,c.city,c.country))}" target="_blank" rel="noopener">↗ Maps</a>${state.user&&state.user.id===ADMIN_ID&&c.src!=="dir"?`<button class="btn" data-act="venueAdmin" data-q="${esc(c.name)}">Admin: bearbeiten</button>`:""}<button class="btn v" data-act="trackOther" data-id="${esc(c.id)}">+ Einsatz hier eintragen</button></div>
    ${c.src!=="dir"?(renameNote(c.id)||`<button type="button" class="vren-link" data-act="renameOther" data-id="${esc(c.id)}">Halle hat einen neuen Namen?</button>`):""}`,"other");
}

/* ---------- Halle hat einen neuen Namen → für alle melden, der Admin bestätigt ---------- */
const renameNote=id=>renameOpen[id]?`<div class="vren">${ic("clock")} Neuer Name gemeldet: <b>„${esc(renameOpen[id])}“</b> – wird geprüft</div>`:"";
function openRenameVenue(o,back){
  openSheet("Neuer Name der Halle",`<form id="rnF" autocomplete="off"><p class="hint">Heißt <b>${esc(o.name)}</b>${o.city?` in ${esc(o.city)}`:""} inzwischen anders? Melde den neuen Namen – nach der Prüfung heißt die Halle für <b>alle</b> so. Der alte Name bleibt in der Suche auffindbar, deine Einsätze bleiben, wie sie sind.</p>
    <label class="f">Neuer Name *</label><input class="in" name="nn" value="${esc(renameOpen[o.id]||"")}" placeholder="z. B. ${esc(o.name)} → neuer Name" maxlength="120" required>
    <label class="f">Hinweis (optional)</label><input class="in" name="note" maxlength="300" placeholder="z. B. seit Januar 2026, steht auf der Website">
    <div class="formbtns"><button type="button" class="btn" id="rnBack">Abbrechen</button><button class="btn v" type="submit">Melden</button></div></form>`,"form");
  $("#rnBack").onclick=()=>back?back():closeSheet();
  setTimeout(()=>{const i=$("#rnF").nn;if(i&&!i.value)i.focus()},150);
  $("#rnF").onsubmit=async ev=>{ev.preventDefault();const f=$("#rnF");const nn=f.nn.value.trim().replace(/\s+/g," ");
    if(nn.length<2){toast("Bitte den neuen Namen eingeben");return}
    if(norm(nn)===norm(o.name)){toast("Das ist schon der aktuelle Name");return}
    const b=f.querySelector('[type="submit"]');b.disabled=true;
    const {error}=await sb.rpc("request_venue_rename",{p_venue_id:o.id,p_new_name:nn,p_note:f.note.value.trim()});
    if(error){b.disabled=false;toast(/request_venue_rename|function|schema cache/i.test(error.message)?"Diese Funktion ist gleich verfügbar – bitte später noch einmal probieren":error.message);return}
    renameOpen[o.id]=nn;toast("Danke! Der neue Name wird geprüft.");back?back():closeSheet();if(tab==="venues")renderVenues()};
}
async function loadAll(){
  if(!state.user)return;
  const c=lsGet(cacheKey(),null);
  if(c&&!state.places.length&&!state.venues.length){state.places=c.places||[];state.venues=c.venues||[];window._dataLoaded=true;renderAll()}
  if(!navigator.onLine){countStatus();return}
  setStatus("Lade …");
  try{
    await flushOutbox();
    const [p,v]=await Promise.all([fetchAll("places"),fetchAll("venues")]);
    state.places=p;state.venues=v;window._dataLoaded=true;cacheSave();renderAll();countStatus();
    _laAt=Date.now();loadCatalog();loadDirectory();loadReview();
  }catch(e){console.warn(e);setStatus(/permission|denied|42501/i.test((e&&(e.message||e.code))||"")?"Keine Datenbank-Rechte – siehe Chat-Anleitung":"Server nicht erreichbar – zeige gespeicherte Daten",true)}
}

/* ---------- Import / Export ---------- */
async function importData(obj){
  const venues=Array.isArray(obj.venues)?obj.venues:[], places=Array.isArray(obj.places)?obj.places:[];
  if(!venues.length&&!places.length){toast("Keine Daten in der Datei gefunden");return}
  const now=new Date().toISOString();
  for(const [kind,arr] of [["venues",venues],["places",places]]){
    for(let i=0;i<arr.length;i+=200){
      const rows=arr.slice(i,i+200).filter(x=>x&&x.id).map(x=>({id:String(x.id),data:x,updated_at:now}));
      const {error}=await sb.from(kind).upsert(rows);
      if(error){const el=document.getElementById("impErr");const m="Import-Fehler: "+(error.message||"")+(error.code?" ("+error.code+")":"")+(error.hint?" – "+error.hint:"");if(el)el.textContent=m;toast(m);return false}
    }
  }
  toast(`Importiert: ${venues.length} Venues, ${places.length} Orte`);
  await loadAll();return true;
}
function exportData(){
  const blob=new Blob([JSON.stringify({exportedAt:new Date().toISOString(),venues:state.venues,places:state.places},null,1)],{type:"application/json"});
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=`venue-tracker-backup-${today()}.json`;
  document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
}
/* ---------- Tabs ---------- */
let tab="map";
if(!SHOW_PLACES){const b=document.querySelector('nav.tabs [data-tab="places"]');if(b)b.hidden=true;$("#fab").classList.add("venue")}
document.querySelectorAll("nav.tabs button").forEach(b=>b.onclick=()=>setTab(b.dataset.tab));
/* Pille positionieren + „Tap, Pill, Glide“: antippen springt, mit dem Finger über die Leiste ziehen lässt die Pille mitgleiten */
function tabPill(){
  const nav=document.querySelector("nav.tabs");if(!nav)return null;
  let p=nav.querySelector(".tabpill");if(!p){p=document.createElement("span");p.className="tabpill";nav.prepend(p)}
  return {nav,p,btns:[...nav.querySelectorAll("button")].filter(b=>!b.hidden&&b.offsetParent!==null)};
}
function placePill(target,instant){
  const t=tabPill();if(!t)return;const b=target||t.nav.querySelector("button.active");if(!b)return;
  const nr=t.nav.getBoundingClientRect(),br=b.getBoundingClientRect();
  if(instant)t.p.style.transition="none";
  t.p.style.width=(br.width-8)+"px";t.p.style.height=br.height+"px";t.p.style.top=(br.top-nr.top)+"px";
  t.p.style.transform=`translateX(${br.left-nr.left+4}px)`;
  if(instant){void t.p.offsetWidth;t.p.style.transition=""}
}
(function(){
  const nav=document.querySelector("nav.tabs");if(!nav)return;
  let drag=null,suppress=false;
  const under=x=>{const t=tabPill();return t.btns.find(b=>{const r=b.getBoundingClientRect();return x>=r.left&&x<=r.right})||null};
  nav.addEventListener("pointerdown",e=>{if(e.button)return;drag={x:e.clientX,moved:false,id:e.pointerId}});
  nav.addEventListener("pointermove",e=>{if(!drag||e.pointerId!==drag.id)return;
    if(!drag.moved&&Math.abs(e.clientX-drag.x)<8)return;
    if(!drag.moved){drag.moved=true;nav.classList.add("dragging");try{nav.setPointerCapture(e.pointerId)}catch(_){}}
    const t=tabPill();const nr=nav.getBoundingClientRect();const w=parseFloat(t.p.style.width)||0;
    const x=Math.max(nr.left+8,Math.min(nr.right-8-w,e.clientX-w/2));t.p.style.transform=`translateX(${x-nr.left}px)`;
    const h=under(e.clientX);t.btns.forEach(b=>b.classList.toggle("hover",b===h))});
  const end=e=>{if(!drag)return;const d=drag;drag=null;if(!d.moved)return;
    nav.classList.remove("dragging");const h=under(e.clientX);tabPill().btns.forEach(b=>b.classList.remove("hover"));
    suppress=true;setTimeout(()=>suppress=false,350);
    if(h&&h.dataset.tab!==tab){setTab(h.dataset.tab)}else placePill()};
  nav.addEventListener("pointerup",end);nav.addEventListener("pointercancel",e=>{if(drag&&drag.moved){drag=null;nav.classList.remove("dragging");placePill()}else drag=null});
  nav.addEventListener("click",e=>{if(suppress){e.stopPropagation();e.preventDefault()}},true);
  addEventListener("resize",()=>placePill(null,true));
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(()=>placePill(null,true));
  setTimeout(()=>placePill(null,true),50);
})();
function setTab(t){const prev=tab;tab=t;document.querySelectorAll("nav.tabs button").forEach(b=>b.classList.toggle("active",b.dataset.tab===t));placePill();
  const vOld=document.getElementById("view-"+prev),vNew=document.getElementById("view-"+t);
  document.querySelectorAll(".view").forEach(v=>v.classList.toggle("active",v.id==="view-"+t));
  tabSlide(prev,t,vOld,vNew);
  $("#fab").classList.toggle("venue",!SHOW_PLACES||t==="venues");
  if(t==="map"&&map)setTimeout(()=>map.invalidateSize(),30);
  if(t==="friends")loadFeed();
  if(t==="buddies")renderBuddies();
  if(t==="venues"&&venuesDirty)renderVenues();
  if(typeof tipsForTab==="function")tipsForTab(t);if(typeof renderStarter==="function")renderStarter()}
/* Reiterwechsel: alter Inhalt gleitet in Richtung der Pille raus, neuer kommt von der anderen Seite rein */
function tabSlide(prev,t,vOld,vNew){
  if(!vNew||!vOld||vOld===vNew||!vNew.animate||matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const order=[...document.querySelectorAll("nav.tabs button")].filter(b=>!b.hidden).map(b=>b.dataset.tab);
  const dir=order.indexOf(t)>order.indexOf(prev)?1:-1,dx=Math.min(56,innerWidth*.12);
  const ease="cubic-bezier(.22,1,.36,1)";
  if(vOld._fx){try{vOld._fx.cancel()}catch(_){}}if(vNew._fx){try{vNew._fx.cancel()}catch(_){}vNew._fx=null}vNew.classList.remove("leaving"); // schnell hin und zurück: nichts hängen lassen
  vOld.classList.add("leaving");
  const out=vOld.animate([{transform:"none",opacity:1},{transform:`translateX(${-dir*dx}px)`,opacity:0}],{duration:200,easing:"cubic-bezier(.4,0,1,1)",fill:"forwards"});vOld._fx=out;
  const inn=vNew.animate([{transform:`translateX(${dir*dx}px)`,opacity:0},{transform:"none",opacity:1}],{duration:320,easing:ease});vNew._fx=inn;
  const done=()=>{if(vOld._fx!==out)return;vOld._fx=null;vOld.classList.remove("leaving");try{out.cancel()}catch(_){}};
  out.onfinish=done;setTimeout(done,320); // Sicherheitsnetz
  inn.onfinish=()=>{if(vNew._fx===inn)vNew._fx=null;if(t==="map"&&typeof map!=="undefined"&&map)map.invalidateSize()};
}
$("#fab").onclick=()=>{ if($("#fab").classList.contains("open")&&$("#sheet").classList.contains("on")){closeSheet();return} openFromFab(()=>{ if(!SHOW_PLACES||tab==="venues")openAddMenu(); else openPlaceForm(); }); };


/* ---------- Karte (Leaflet + OpenStreetMap/CARTO) ---------- */
let streetLayer=null, atlasLayer=null, mapStyle="atlas";
async function loadAtlas(){
  try{
    const topo=await (await fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json")).json();
    const geo=topojson.feature(topo,topo.objects.countries);
    // Länder über die Datumsgrenze (Russland, Fidschi …) erzeugen sonst einen Streifen quer über die Karte:
    // Ringe, die über ±180° springen, auf eine Seite „entfalten“. Antarktis weglassen.
    geo.features=geo.features.filter(f=>f.id!=="010");
    const fixRing=r=>{let jump=false;for(let i=1;i<r.length;i++)if(Math.abs(r[i][0]-r[i-1][0])>180){jump=true;break}
      return jump?r.map(([x,y])=>[x<0?x+360:x,y]):r};
    geo.features.forEach(f=>{const g=f.geometry;if(!g)return;
      if(g.type==="Polygon")g.coordinates=g.coordinates.map(fixRing);
      else if(g.type==="MultiPolygon")g.coordinates=g.coordinates.map(p=>p.map(fixRing));});
    // Schatten um die Küsten: zwei weiche dunkle Ränder direkt mitgezeichnet statt CSS-Unschärfe über die ganze Fläche (spart auf dem Handy viel Grafikspeicher)
    const rend=L.canvas({padding:.3,pane:"atlas"});
    const halo=(wt,op)=>L.geoJSON(geo,{interactive:false,pane:"atlas",renderer:rend,style:{fill:false,color:"#000",weight:wt,opacity:op}});
    // Flächen (eigene Länder heller) ohne Linien, die Grenzen kommen danach als eigene Ebene obendrauf –
    // so sehen sie überall genau gleich aus wie vor der Einfärbung
    // Reihenfolge beim Anlegen = Reihenfolge beim Zeichnen: Küstenschatten zuerst, sonst liegen sie über den Grenzen
    const h1=halo(12,.10),h2=halo(6,.16);
    atlasLand=L.geoJSON(geo,{interactive:false,pane:"atlas",renderer:rend,style:atlasStyle});
    const borders=L.geoJSON(geo,{interactive:false,pane:"atlas",renderer:rend,style:{fill:false,color:"#3b5168",weight:.8,opacity:1}});
    atlasLayer=L.layerGroup([h1,h2,atlasLand,borders]);
    applyMapLayers();
  }catch(e){console.warn("Atlas-Karte nicht geladen",e);if(mapStyle==="atlas")setMapStyle("streets")}
}
/* Länder, in denen du gearbeitet hast, heller einfärben (je mehr Einsätze, desto heller) */
let atlasLand=null,_myCountries=null,_myCountriesKey="";
const NE_ALIAS={"united states":"United States of America","vereinigte staaten":"United States of America","vereinigte staaten von amerika":"United States of America","usa":"United States of America",
  "uae":"United Arab Emirates","vae":"United Arab Emirates","czech republic":"Czechia","bosnien und herzegowina":"Bosnia and Herz.","nordmazedonien":"North Macedonia",
  "argentinien":"Argentina","indien":"India","neuseeland":"New Zealand","russland":"Russia","katar":"Qatar","saudi arabien":"Saudi Arabia","kolumbien":"Colombia",
  "marokko":"Morocco","agypten":"Egypt","zypern":"Cyprus","albanien":"Albania","weissrussland":"Belarus","moldau":"Moldova","georgien":"Georgia","armenien":"Armenia",
  "aserbaidschan":"Azerbaijan","kasachstan":"Kazakhstan","philippinen":"Philippines","indonesien":"Indonesia","dominikanische republik":"Dominican Rep.","kuba":"Cuba","jordanien":"Jordan","libanon":"Lebanon","tunesien":"Tunisia"};
function neName(c){const n=norm(c||"").replace(/-/g," ").trim();return norm(NE_ALIAS[n]||(typeof COUNTRY_EN!=="undefined"&&COUNTRY_EN[c])||c||"")}
function myCountries(){const key=state.venues.length+":"+state.venues.reduce((a,v)=>a+(v.gigs||[]).length,0);
  if(_myCountries&&_myCountriesKey===key)return _myCountries;const m=new Map();
  for(const v of state.venues){const n=(v.gigs||[]).length;if(!n||!v.country)continue;const k=neName(v.country);m.set(k,(m.get(k)||0)+n)}
  _myCountries=m;_myCountriesKey=key;return m}
function showCountries(){return lsGet("vt-showcountries",true)!==false}
function atlasStyle(f){const base={fillColor:"#1d2e41",fillOpacity:1,stroke:false};
  if(!showCountries())return base;const m=myCountries();const n=m.get(norm(f.properties.name||""));if(!n)return base;
  const max=Math.max(...m.values());const t=Math.sqrt(n/max);const a=[44,58,86],b=[76,68,128]; // heller, leicht lila
  const c=`rgb(${a.map((x,i)=>Math.round(x+(b[i]-x)*t)).join(",")})`;return {...base,fillColor:c}} // Grenze als normaler dünner Strich wie bei allen Ländern
function atlasRestyle(){if(atlasLand)atlasLand.setStyle(atlasStyle)}
function setShowCountries(on){lsSet("vt-showcountries",!!on);tglSet($("#cntTgl"),on);atlasRestyle()}
document.addEventListener("click",e=>{const b=e.target.closest("#cntTgl");if(b)setShowCountries(!b.classList.contains("on"))});
function setMapStyle(st){
  mapStyle=st;lsSet("vt-mapstyle",st);
  if(!map)return;
  applyMapLayers();
  const b=document.getElementById("styleBtn");if(b){b.innerHTML=st==="streets"?ic("globe"):ic("route");b.title=st==="streets"?"Atlas-Ansicht":"Straßenkarte"}
}
// Atlas-Ansicht: beim Reinzoomen automatisch Straßen zeigen, damit man sieht, wo die Venue genau liegt
function applyMapLayers(){
  if(!map)return;
  const streets=mapStyle==="streets"||map.getZoom()>=DETAIL_ZOOM;
  if(streets){if(atlasLayer&&map.hasLayer(atlasLayer))atlasLayer.remove();if(!map.hasLayer(streetLayer))streetLayer.addTo(map);map.getContainer().classList.remove("atlas")}
  else{if(map.hasLayer(streetLayer))streetLayer.remove();if(atlasLayer&&!map.hasLayer(atlasLayer))atlasLayer.addTo(map);map.getContainer().classList.add("atlas")}
}
let layerOthers=null;
let map=null, layerCities=null, layerItems=null, layerRoute=null, meMarker=null, pickCb=null;
const DETAIL_ZOOM=11;
function initMap(){
  if(!window.L){$("#mapFallback").style.display="flex";return}
  map=L.map("map",{zoomControl:false,attributionControl:true,worldCopyJump:true,minZoom:2,maxZoom:19}).setView([50.5,10.5],6);
  map.createPane("atlas");map.getPane("atlas").style.zIndex=250;
  streetLayer=L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{
    maxZoom:19,className:"vt-streets",
    attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
  loadAtlas();
  setMapStyle(lsGet("vt-mapstyle","atlas"));
  map.attributionControl.setPrefix(false);
  {const at=map.attributionControl.getContainer();L.DomEvent.disableClickPropagation(at);at.addEventListener("click",e=>{if(!at.classList.contains("open")){e.preventDefault();at.classList.add("open");setTimeout(()=>at.classList.remove("open"),5000)}})} // kein „Leaflet“-Hinweis; OSM-Nennung ist Pflicht und bleibt (eingeklappt als ⓘ)
  // keine Zoom-Knöpfe: überlappen mit dem +-Knopf, gezoomt wird per Fingergeste bzw. Mausrad
  layerRoute=L.layerGroup().addTo(map);
  layerOthers=L.layerGroup().addTo(map);
  layerCities=L.layerGroup().addTo(map);
  layerItems=L.layerGroup().addTo(map);
  map.on("zoomend",()=>{applyMapLayers();renderMap("view")});
  map.on("moveend",()=>{if(_rmBounds&&!_rmBounds.contains(map.getBounds()))renderMap("view")});
  map.on("click",async e=>{
    if(!pickCb)return;
    const cb=pickCb;endPick();
    const pt={lat:+e.latlng.lat.toFixed(6),lng:+e.latlng.lng.toFixed(6)};
    try{const r=await reverseGeocode(pt.lat,pt.lng);Object.assign(pt,r)}catch(_){}
    cb(pt);
  });
  renderMap();
}
function groupColor(g){
  const onlyVenue=g.places.length===0;
  return onlyVenue?VENUE_COLOR:(g.places.some(p=>p.cat==="hotel")?CATS.hotel.color:(CATS[g.places[0].cat]||CATS.sonstiges).color);
}
function cityMarker(g,label){
  const n=g.places.length+g.venues.length;
  const color=groupColor(g), mixed=g.venues.length&&g.places.length;
  const size=Math.round(Math.min(14+Math.sqrt(n)*5,36));
  // Städtenamen erst beim Reinzoomen dauerhaft zeigen (sonst zu unruhig) – vorher nur beim Antippen/Hovern.
  // Dauerhafte Namen stehen direkt im Symbol: ein Leaflet-Tooltip misst sich beim Platzieren aus und zwingt
  // den Browser bei jeder Stadt, die Seite neu zu berechnen (bei 30 Städten auf dem Handy spürbar).
  const showLabel=tourFilter||map.getZoom()>=LABEL_ZOOM;
  const html=`<div class="vt-dot" style="width:${size}px;height:${size}px;background:${color};box-shadow:0 0 14px ${color};border-color:${mixed?"#c9a7ff":"rgba(255,255,255,.95)"}">${n>1?`<b>${n}</b>`:""}</div>${showLabel?`<span class="vt-dlabel" style="left:${size+6}px">${esc(label)}</span>`:""}`;
  const m=L.marker([g.lat,g.lng],{icon:L.divIcon({className:"vt-ico",html,iconSize:[size,size],iconAnchor:[size/2,size/2]}),riseOnHover:true,keyboard:false});
  if(!showLabel)m.bindTooltip(esc(label),{direction:"right",offset:[size/2,0],className:"vt-label"});
  m.on("click",()=>{if(!pickCb)openCity({city:g.city,country:g.country})});
  return m;
}
function itemMarker(it,kind,pos){
  const c=kind==="venue"?{icon:ic("arena"),color:VENUE_COLOR}:(CATS[it.cat]||CATS.sonstiges);
  const showLabel=map.getZoom()>=14; // dauerhafter Name direkt im Symbol (siehe cityMarker)
  const html=`<div class="vt-pin" style="background:${c.color};box-shadow:0 0 12px ${c.color}">${c.icon}</div>${showLabel?`<span class="vt-dlabel small" style="left:36px">${esc(it.name)}</span>`:""}`;
  const m=L.marker(pos,{icon:L.divIcon({className:"vt-ico",html,iconSize:[30,30],iconAnchor:[15,15]}),riseOnHover:true,keyboard:false});
  if(!showLabel)m.bindTooltip(esc(it.name),{direction:"right",offset:[15,0],className:"vt-label small"});
  m.on("click",()=>{if(pickCb)return; kind==="venue"?openVenueDetail(it.id):openPlaceDetail(it.id)});
  return m;
}
let _rmBand=null,_rmBounds=null;
function renderMap(reason){
  if(!map)return;
  if(reason!=="view"&&atlasLand){const k=_myCountriesKey;myCountries();if(k!==_myCountriesKey)atlasRestyle()}
  const z=map.getZoom();
  const band=[z>=6,z>=GREY_MIN_ZOOM,z>=LABEL_ZOOM,z>=DIR_MIN_ZOOM,z>=DETAIL_ZOOM,z>=14,tourFilter,!!pickCb].join();
  if(reason==="view"&&band===_rmBand&&(!_rmBounds||_rmBounds.contains(map.getBounds())))return;
  _rmBand=band;try{renderLegend()}catch(e){}
  // ab DIR_MIN_ZOOM nur Marker im (großzügigen) Ausschnitt zeichnen
  const cull=z>=DIR_MIN_ZOOM;_rmBounds=cull?map.getBounds().pad(0.75):null;
  const vis=p=>!cull||(p.lat!=null&&_rmBounds.contains([p.lat,p.lng]));
  layerCities.clearLayers();layerItems.clearLayers();layerRoute.clearLayers();layerOthers.clearLayers();
  const greyOk=z>=GREY_MIN_ZOOM; // graue Punkte (Kollegen + eigene ohne Einsatz) erst beim Reinzoomen
  if(!tourFilter){otherVenues().filter(c=>greyOk&&(c.src!=="dir"||z>=DIR_MIN_ZOOM)&&vis(c)).forEach(c=>otherMarker(c).addTo(layerOthers));
    if(greyOk)state.venues.filter(v=>!hasGigs(v)&&v.lat!=null&&isFinite(v.lat)&&vis(v)).forEach(v=>otherMarker({...v,src:"own0"}).addTo(layerOthers))}
  let groups=cityGroups();
  const tour=tourFilter?tourGigs(tourFilter):null;
  let ids=null;
  if(tour){ids=new Set(tour.map(g=>g.vid));groups=groups.filter(g=>g.venues.some(v=>ids.has(v.id))).map(g=>({...g,places:[],venues:g.venues.filter(v=>ids.has(v.id))}));}
  if(map.getZoom()<DETAIL_ZOOM){
    groups.filter(vis).forEach(g=>{const n=g.places.length+g.venues.length;cityMarker(g,tour?g.city:(n>1?`${g.city}`:g.city)).addTo(layerCities)});
  }else{
    // einzelne Orte; gleiche Koordinaten leicht auffächern
    const seen=new Map();
    const place=(it,kind)=>{
      if(it.lat==null||!isFinite(it.lat)||!vis(it))return;
      const k=it.lat.toFixed(4)+","+it.lng.toFixed(4);const n=seen.get(k)||0;seen.set(k,n+1);
      const ang=n*2.399, r=n?0.0009*Math.sqrt(n):0;
      itemMarker(it,kind,[it.lat+r*Math.sin(ang),it.lng+r*Math.cos(ang)*1.5]).addTo(layerItems);
    };
    groups.forEach(g=>{g.venues.forEach(v=>place(v,"venue"));g.places.forEach(p=>place(p,"place"))});
  }
  const ct=!tour&&!pickCb?getCurrentTour():"";const cg=ct?tourGigs(ct):[];
  if(ct&&cg.length&&showRoute()){
    const t=today();const done=cg.filter(g=>g.lat!=null&&(!g.date||g.date<=t)).map(g=>[g.lat,g.lng]);
    const next=cg.filter(g=>g.lat!=null&&g.date>t).map(g=>[g.lat,g.lng]);
    if(done.length>1){L.polyline(done,{color:"#9b6bff",weight:4,opacity:.15,interactive:false}).addTo(layerRoute);L.polyline(done,{color:"#c4a2ff",weight:1.3,opacity:.85,interactive:false}).addTo(layerRoute)}
    if(next.length&&done.length)next.unshift(done[done.length-1]);
    if(next.length>1)L.polyline(next,{color:"#c4a2ff",weight:1.2,opacity:.6,dashArray:"3 6",interactive:false}).addTo(layerRoute);
    if(done.length){const last=done[done.length-1];L.circleMarker(last,{radius:9,color:"#fff",weight:2,fillColor:"#7b3fd1",fillOpacity:1,interactive:false,className:"vt-here"}).addTo(layerRoute)}
  }
  renderCurTourChip(ct,cg);
  if(tour&&tour.length>1){
    const pts=tour.filter(g=>g.lat!=null).map(g=>[g.lat,g.lng]);
    L.polyline(pts,{color:"#9b6bff",weight:4,opacity:.15,interactive:false}).addTo(layerRoute);
    L.polyline(pts,{color:"#c4a2ff",weight:1.5,opacity:.9,interactive:false,className:"vt-route"}).addTo(layerRoute);
  }
}
function flyTo(c,zoom){ if(!map||!c)return; map.flyTo([c.lat,c.lng],zoom||Math.max(map.getZoom(),11),{duration:.8}); }
function startPick(cb,city,country){pickCb=cb;closeSheet();setTab("map");$("#pickbar").classList.add("on");$("#legend").style.display="none";$("#mapSearch").style.visibility="hidden";
  if(map)map.getContainer().style.cursor="crosshair";
  pickZoomTo(city,country)}
/* Karte auf die eingetragene Stadt zoomen – erst aus bekannten Venues, sonst über die Ortssuche */
async function pickZoomTo(city,country){
  if(!city||!String(city).trim())return;
  const n=norm(city);
  const m=findCity(city)||(state.catalog||[]).find(c=>norm(c.city)===n&&c.lat!=null);
  if(m){setTimeout(()=>flyTo({lat:m.lat,lng:m.lng},14),60);return}
  try{const r=await withTimeout(nomiFetch(`${NOMI}/search?format=jsonv2&limit=1&accept-language=de&q=${encodeURIComponent([city,country].filter(Boolean).join(", "))}`),8000);
    const d=await r.json();const x=Array.isArray(d)&&d[0];
    if(x&&pickCb)flyTo({lat:+x.lat,lng:+x.lon},/^(city|town|village|municipality|suburb)$/.test(x.addresstype||x.type||"")?14:13)}catch(_){}
}
function endPick(){pickCb=null;$("#pickbar").classList.remove("on");$("#legend").style.display="";$("#mapSearch").style.visibility="";if(map)map.getContainer().style.cursor=""}
$("#pickCancel").onclick=()=>{const cb=pickCb;endPick();if(cb)cb(null)};

/* Kartensuche: eigene Vorschlagsliste (funktioniert in allen Browsern, anders als <datalist>) */
let msugItems=[],msugTok=0,msugTimer=null,msugRaf=0,msugPend=null;
function msugRunLocal(){const q=msugPend;if(q==null)return;msugPend=null;msugItems=msugLocal(q);if(q.length>=3)msugItems.push({k:"load"});msugRender()}
/* Länder in der Kartensuche – auch englische Namen und gängige Kürzel */
const COUNTRY_ALIAS={"uk":"Vereinigtes Königreich","gb":"Vereinigtes Königreich","grossbritannien":"Vereinigtes Königreich","great britain":"Vereinigtes Königreich","england":"Vereinigtes Königreich","schottland":"Vereinigtes Königreich","scotland":"Vereinigtes Königreich","wales":"Vereinigtes Königreich","nordirland":"Vereinigtes Königreich","northern ireland":"Vereinigtes Königreich","britain":"Vereinigtes Königreich",
  "usa":"Vereinigte Staaten","us":"Vereinigte Staaten","amerika":"Vereinigte Staaten","america":"Vereinigte Staaten","united states":"Vereinigte Staaten","vereinigte staaten von amerika":"Vereinigte Staaten",
  "holland":"Niederlande","ch":"Schweiz","at":"Österreich","de":"Deutschland","nl":"Niederlande","cz":"Tschechien","czech republic":"Tschechien","uae":"VAE","emirates":"VAE"};
function countryMatches(q){
  const n=norm(q).trim();if(n.length<2)return [];
  const all=new Map();const add=c=>{if(c&&!all.has(norm(c)))all.set(norm(c),c)};
  state.venues.forEach(v=>add(v.country));otherVenues().forEach(c=>add(c.country));
  const hits=new Set();
  for(const [k,c] of all){const names=[c,(typeof COUNTRY_EN!=="undefined"&&COUNTRY_EN[c])||""].filter(Boolean);
    if(names.some(x=>norm(x).startsWith(n)&&n.length>=3))hits.add(c)}
  const al=COUNTRY_ALIAS[n]||Object.entries(COUNTRY_ALIAS).find(([k])=>n.length>=3&&k.startsWith(n))?.[1];
  if(al){const c=[...all.values()].find(x=>norm(x)===norm(al)||norm(x).startsWith(norm(al)));if(c)hits.add(c)}
  return [...hits].map(c=>{const own=state.venues.filter(v=>norm(v.country)===norm(c)).length,oth=otherVenues().filter(x=>norm(x.country)===norm(c)).length;
    return {k:"country",name:c,sub:`${own} Venue${own===1?"":"s"}${oth?` · ${oth} weitere`:""}`,own,oth}}).filter(x=>x.own||x.oth).sort((a,b)=>b.own-a.own);
}
function openCountry(c){
  const by=(x,y)=>x.name.localeCompare(y.name,"de",{sensitivity:"base"});
  const own=state.venues.filter(v=>norm(v.country)===norm(c)).sort(by);
  const oth=otherVenues().filter(x=>norm(x.country)===norm(c)).sort(by);
  const cities=new Set(own.map(v=>norm(v.city))).size;
  let h=`<div class="cityhead">${own.length} Venue${own.length===1?"":"s"}${cities?` · ${cities} Städte`:""} · alphabetisch</div>`;
  if(own.length)h+=`<div class="secttl">${ic("arena")} Deine Venues</div><div class="list-card">`+own.map(v=>venueRow(v,false)).join("")+`</div>`;
  if(oth.length)h+=`<div class="secttl">${ic("dot","muted")} Weitere Hallen (Kollegen &amp; Verzeichnis)</div><div class="list-card">`+oth.map((x,i)=>`<button type="button" class="orow" data-oc="${i}"><span><b>${esc(x.name)}</b><small>${esc(x.city)}</small></span>›</button>`).join("")+`</div>`;
  openSheet(c,h,"country");
  $("#sheetBody").querySelectorAll("[data-oc]").forEach(b=>b.onclick=()=>{const x=oth[+b.dataset.oc];flyTo(x,14);setTimeout(()=>openOtherVenue(x),700)});
  const pts=own.filter(v=>v.lat!=null&&isFinite(v.lat)).map(v=>[v.lat,v.lng]);
  if(map&&pts.length)map.fitBounds(L.latLngBounds(pts),{padding:[40,40],maxZoom:9,animate:true});
}
/* ---------- Unscharfe Suche für alle Suchfelder ----------
   findet auch: andere Schreibweise („Olympia Halle“ → „Olympiahalle“), andere Wortreihenfolge
   („Stadthalle Wien“ → „Wiener Stadthalle“), Umlaute als ae/oe/ue („Koeln“), kleine Tippfehler („Lanxes“, „Mitsubishi Elektrik“) */
// c → k nur vor einem weiteren Buchstaben außer h: sonst findet halb getipptes „münc“ München nicht mehr („munk“ ≠ „munchen“)
const fzKey=s=>norm(s).replace(/ß/g,"ss").replace(/ae/g,"a").replace(/oe/g,"o").replace(/ue/g,"u").replace(/c(?=[a-gi-z])/g,"k"); // Electric = Elektrik
// zwischengespeichert: dieselben Namen werden bei jedem Tastendruck hundertfach zerlegt (Ergebnis nur lesen, nicht verändern)
const _fzMemo=new Map();
const fzToks=s=>{const key=String(s??"");let r=_fzMemo.get(key);if(r)return r;
  r=fzKey(key).replace(/[^a-z0-9]+/g," ").trim().split(" ").filter(Boolean);if(_fzMemo.size>20000)_fzMemo.clear();_fzMemo.set(key,r);return r};
function fzLev(a,b,max){if(Math.abs(a.length-b.length)>max)return max+1;let p=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const c=[i];let lo=i;for(let j=1;j<=b.length;j++){c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));if(c[j]<lo)lo=c[j]}if(lo>max)return max+1;p=c}return p[b.length]}
function fzTokHit(q,t){ // 0 = Wortanfang, 1 = enthalten, 2 = Tippfehler, 9 = nein
  if(t.startsWith(q))return 0;if(q.length>=5&&t.includes(q))return 1;
  if(q.length>=5){const max=q.length>=10?2:1;if(fzLev(q,t.slice(0,q.length),max)<=max||fzLev(q,t,max)<=max)return 2}
  return 9}
// Texte einmal vorbereiten (Wörter + zusammengeschriebene Fassung); die Suche nutzt das für jede Halle wieder
function fzPrep(texts){const tt=texts.filter(Boolean).map(fzToks);const name=tt[0]||[];return {flat:tt.flat(),name,nameC:name.join(""),joined:tt.map(t=>t.join(""))}}
const _fzPrep1=new Map();
function fzPrep1(s){const k=String(s??"");let p=_fzPrep1.get(k);if(!p){p=fzPrep([k]);if(_fzPrep1.size>20000)_fzPrep1.clear();_fzPrep1.set(k,p)}return p}
function fzScoreP(query,P){
  const qt=fzToks(query);if(!qt.length)return 0;const qc=qt.join("");
  const {flat,name,nameC,joined}=P;if(!flat.length)return Infinity;
  if(nameC.startsWith(qc))return 0;                         // „olympia halle“ → Olympiahalle
  // mitten im Wort nur bei längeren Eingaben oder mehreren Wörtern („uber“ soll nicht Rothenburg ob der Tauber finden)
  if((qt.length>1?qc.length>=4:qc.length>=5)&&joined.some(j=>j.includes(qc)))return 1;
  let sum=0;for(const w of qt){let best=9;for(const t of flat){const h=fzTokHit(w,t);if(h<best)best=h;if(!best)break}
    if(best===9){ // zusammengeschriebene Wörter: „wiener stadthalle“ in „wienerstadthalle“
      if(w.length>=5&&joined.some(j=>j.includes(w)))best=1;else return Infinity}
    sum+=best}
  return 2+sum+(qt.every(w=>name.some(t=>fzTokHit(w,t)<9))?0:1);
}
/* Punktzahl: kleiner = besser, Infinity = kein Treffer. texts: [Name, Stadt, weitere …] */
function fzScore(query,texts){return fzScoreP(query,fzPrep(texts))}
// Liste aller Städte (eigene Venues, Ortsverzeichnis, Kollegen) nur neu bauen, wenn sich die Daten ändern
let _msCities={ov:null,vs:null,n:-1,list:[]};
function msugCityList(){
  const ov=otherVenues(),vs=state.venues;
  if(_msCities.ov===ov&&_msCities.vs===vs&&_msCities.n===vs.length)return _msCities.list;
  const seen=new Set(),list=[];
  for(const g of [...vs.filter(v=>v.lat!=null&&isFinite(v.lat)),...GAZ,...ov]){const k=norm(g.city);if(!g.city||seen.has(k))continue;seen.add(k);list.push(g)}
  _msCities={ov,vs,n:vs.length,list};return list;
}
// je Venue vorbereitete Suchtexte (Name, Stadt, frühere/andere Namen) – nur neu, wenn sich etwas ändert
const _msPrep=new WeakMap();
function msugPrep(o){const al=[...venueAliases(o.name,o.city),...altOf(o)];const key=o.name+"\u0001"+o.city+"\u0001"+al.join("\u0001");
  let c=_msPrep.get(o);if(c&&c.key===key)return c;
  c={key,al,all:fzPrep([o.name,o.city,...al]),base:fzPrep([o.name,o.city])};_msPrep.set(o,c);return c}
function msugLocal(q){
  otherVenues(); // füllt auch altNames
  // jede Venue nur einmal bewerten; „auch: …“ zeigen, wenn nur ein früherer/anderer Name passt
  const rate=o=>{const c=msugPrep(o);const r=fzScoreP(q,c.all);if(r===Infinity)return null;
    return {r,was:c.al.length&&fzScoreP(q,c.base)===Infinity?c.al.find(x=>fzScoreP(q,fzPrep1(x))<Infinity)||null:null}};
  const mine=[];for(const v of state.venues){if(v.lat==null||!isFinite(v.lat))continue;const s=rate(v);if(s)mine.push({k:"mine",name:v.name,sub:v.city,lat:v.lat,lng:v.lng,id:v.id,...s})}
  mine.sort((a,b)=>a.r-b.r);mine.length=Math.min(mine.length,4);
  const oth=[];for(const c of otherVenues()){const s=rate(c);if(s)oth.push({k:"other",name:c.name,sub:c.city,lat:c.lat,lng:c.lng,c,...s})}
  oth.sort((a,b)=>a.r-b.r);oth.length=Math.min(oth.length,4);
  let cities=[];
  for(const g of msugCityList()){const r=fzScoreP(q,fzPrep1(g.city));if(r<Infinity)cities.push({k:"city",name:g.city,sub:g.country,lat:g.lat,lng:g.lng,r})}
  // passt eine Stadt genau, keine Tippfehler-Treffer daneben zeigen („hamburg“ → nicht Homburg)
  if(cities.some(c=>c.r<=1))cities=cities.filter(c=>c.r<=1);
  cities.sort((a,b)=>a.r-b.r||a.name.length-b.name.length);
  // gängige Städte-Kürzel: „ffm“, „hh“, „nyc“ …
  const ca=CITY_ABBR[norm(q).trim()];if(ca){const g=msugCityList().find(x=>norm(x.city)===norm(ca));if(g&&!cities.some(c=>norm(c.name)===norm(ca)))cities.unshift({k:"city",name:g.city,sub:g.country,lat:g.lat,lng:g.lng,r:0})}
  // eigene Produktionen/Touren: „lets dance“ → Tour öffnen
  const prods=q.length>=3?allProductions().map(p=>({k:"prod",name:p.name,sub:`${p.isTour?"Tour":"Produktion"} · ${p.gigs.length} ${p.gigs.length===1?"Einsatz":"Einsätze"}`,r:fzScore(q,[p.name])})).filter(x=>x.r<Infinity).sort((a,b)=>a.r-b.r).slice(0,2):[];
  // nach Trefferqualität mischen: eigene Venues bekommen einen Vorsprung, aber ein genauer Treffer
  // bei den Kollegen („3arena“) steht vor einem Tippfehler-Treffer bei den eigenen
  const adj=x=>x.r-(x.k==="mine"?1:x.k==="city"?1.5:x.k==="prod"?.5:0);
  const rest=[...cities.slice(0,3),...mine,...prods,...oth].map((x,i)=>({x,i})).sort((a,b)=>adj(a.x)-adj(b.x)||a.i-b.i).map(o=>o.x);
  return [...countryMatches(q).slice(0,2),...rest];
}
const CITY_ABBR={ffm:"Frankfurt am Main",hh:"Hamburg",muc:"München",cgn:"Köln",dus:"Düsseldorf",nyc:"New York",ny:"New York",la:"Los Angeles",sf:"San Francisco"};
/* zuletzt gesucht (bei leerem Suchfeld) */
const msugRecentKey=()=>"vt-msrecent-"+(state.user?state.user.id:"");
function msugRemember(x){if(!x||x.k==="load")return;const it={k:x.k,name:x.name,sub:x.sub||"",lat:x.lat,lng:x.lng,id:x.id||null,cid:x.c?x.c.id:null};
  const l=lsGet(msugRecentKey(),[]).filter(y=>!(y.k===it.k&&y.name===it.name&&y.sub===it.sub));l.unshift(it);lsSet(msugRecentKey(),l.slice(0,6))}
function msugRecent(){return lsGet(msugRecentKey(),[]).map(x=>x.k==="other"?{...x,c:otherVenues().find(c=>c.id===x.cid)||state.catalog.find(c=>c.id===x.cid)}:x)
  .filter(x=>x.k!=="other"||x.c).filter(x=>x.k!=="mine"||state.venues.some(v=>v.id===x.id)).map(x=>({...x,recent:true}))}
let msugSel=-1;
/* gefundene Buchstaben fett markieren */
function msugMark(name,q){const qt=fzToks(q).filter(w=>w.length>=2);if(!qt.length)return esc(name);
  const parts=String(name).split(/(\s+|-)/);return parts.map(p=>{const k=fzKey(p).replace(/[^a-z0-9]/g,"");const w=qt.find(w=>k.startsWith(w));
    if(!w||!k)return esc(p);let n=0,i=0;while(i<p.length&&n<w.length){if(/[a-z0-9äöüß]/i.test(p[i]))n++;i++}return `<mark>${esc(p.slice(0,i))}</mark>${esc(p.slice(i))}`}).join("")}
function msugRender(){
  const box=$("#qMapSug");if(!msugItems.length){box.hidden=true;box.innerHTML="";return}
  const lab={mine:"Meine Venue",other:"Venue",city:"Stadt",addr:"Adresse",country:"Land",prod:"Produktion",load:""};
  const ico={mine:"arena",other:"pin",city:"map",addr:"route",country:"globe",prod:"ticket",load:"route"};
  const q=$("#qMap").value.trim();
  box.innerHTML=(msugItems[0]&&msugItems[0].recent?`<div class="msughead">Zuletzt gesucht</div>`:"")+msugItems.map((x,i)=>x.k==="load"?`<div class="msugrow load">Suche weitere Treffer …</div>`
    :x.k==="none"?`<div class="msugnone">Nichts gefunden für „${esc(q)}“.<div class="formbtns"><button type="button" class="btn sm" data-msn="addr">${ic("search")} Als Adresse suchen</button><button type="button" class="btn sm v" data-msn="new">+ Venue anlegen</button></div></div>`
    :`<button type="button" class="msugrow ${x.k} ${i===msugSel?"sel":""}" data-i="${i}">${ic(ico[x.k]||"pin")}<span class="msn"><b>${x.recent?esc(x.name):msugMark(x.name,q)}</b><small>${esc([x.sub,x.was?`auch: ${x.was}`:""].filter(Boolean).join(" · "))}</small></span><em>${lab[x.k]||""}</em></button>`).join("");
  box.hidden=false;
}
function msugPick(x){
  if(!x)return;msugRemember(x);const inp=$("#qMap");inp.value="";inp.blur();msugItems=[];msugSel=-1;msugRender();
  if(x.k==="country"){openCountry(x.name);return}
  if(x.k==="prod"){openTour(x.name);return}
  if(x.k==="city")flyTo(x,12);else flyTo(x,15);
  if(x.k==="mine")setTimeout(()=>openVenueDetail(x.id),850);
  else if(x.k==="other")setTimeout(()=>openOtherVenue(x.c),850);
}
$("#qMap").addEventListener("input",()=>{
  const q=$("#qMap").value.trim();const tok=++msugTok;clearTimeout(msugTimer);
  msugSel=-1;
  if(q.length<2){msugPend=null;msugItems=q.length?[]:msugRecent();msugRender();return}
  // erst den getippten Buchstaben zeigen, dann rechnen (auf dem Handy fühlt sich das Tippen sonst zäh an)
  msugPend=q;cancelAnimationFrame(msugRaf);msugRaf=requestAnimationFrame(()=>setTimeout(()=>{if(tok===msugTok)msugRunLocal()},0));
  if(q.length<3)return;
  msugTimer=setTimeout(async()=>{
    let r=[];try{
      let vb="-11,71,32,35";if(map&&map.getZoom()>=5){const b=map.getBounds();vb=[b.getWest(),b.getNorth(),b.getEast(),b.getSouth()].map(x=>x.toFixed(3)).join(",")}
      const d=await nomiFetch(`${NOMI}/search?format=jsonv2&limit=8&addressdetails=1&accept-language=de&viewbox=${vb}&q=${encodeURIComponent(q)}`).then(x=>x.json());
      r=d.map(x=>({lat:+x.lat,lng:+x.lon,label:x.display_name,name:x.name||"",city:nomiCity(x.address||{}),country:(x.address||{}).country||"",address:nomiAddr(x.address||{})}));
    }catch(_){}
    if(tok!==msugTok)return;
    const loc=msugItems.filter(x=>x.k!=="load");
    const seenA=new Set();const add=r.filter(g=>!loc.some(l=>distKm(l,g)<0.3)).filter(g=>{const k=norm((g.name||"")+(g.city||""));if(seenA.has(k))return false;seenA.add(k);return true}).slice(0,loc.length>=3?2:4).map(g=>({k:"addr",name:(g.name&&!/^\d+\w?$/.test(g.name)?g.name:"")||g.address||g.label.split(",").slice(0,2).join(","),sub:[g.address&&g.address!==g.name?g.address:"",g.city,g.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(", "),lat:g.lat,lng:g.lng}));
    msugItems=[...loc,...add];
    if(!msugItems.length)msugItems=[{k:"none"}];msugRender();
  },450);
});
$("#qMapSug").addEventListener("pointerdown",e=>e.preventDefault());
$("#qMapSug").addEventListener("click",e=>{const b=e.target.closest("[data-i]");if(b)msugPick(msugItems[+b.dataset.i])});
$("#qMap").addEventListener("keydown",async e=>{
  if(e.key==="Escape"){msugItems=[];msugRender();$("#qMap").blur();return}
  // Pfeiltasten durch die Vorschläge
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){const sel=msugItems.map((x,i)=>i).filter(i=>!["load","none"].includes(msugItems[i].k));if(!sel.length)return;e.preventDefault();
    const pos=sel.indexOf(msugSel);msugSel=e.key==="ArrowDown"?sel[(pos+1)%sel.length]:sel[(pos<=0?sel.length:pos)-1];msugRender();
    const b=document.querySelector(`#qMapSug [data-i="${msugSel}"]`);if(b)b.scrollIntoView({block:"nearest"});return}
  if(e.key!=="Enter")return;e.preventDefault();msugRunLocal(); // falls noch nicht gerechnet
  if(msugSel>=0&&msugItems[msugSel]){msugPick(msugItems[msugSel]);return}
  const first=msugItems.find(x=>x.k!=="load"&&x.k!=="none");if(first){msugPick(first);return}
  const q=$("#qMap").value.trim();if(!q)return;
  const m=findCity(q);if(m){msugPick({k:"city",...m});return}
  try{const r=await geocode(q);if(r.length)msugPick({k:"addr",lat:r[0].lat,lng:r[0].lng});else toast("Nichts gefunden")}
  catch(_){toast("Suche gerade nicht möglich")}
});
$("#qMap").addEventListener("blur",()=>setTimeout(()=>{msugItems=[];msugRender()},150));
$("#qMap").addEventListener("focus",()=>{fillCityLists();$("#qMap").dispatchEvent(new Event("input"))});
$("#qMapSug").addEventListener("mousedown",e=>{if(e.target.closest("[data-msn]"))e.preventDefault()}); // Feld nicht schließen
$("#qMapSug").addEventListener("click",async e=>{const b=e.target.closest("[data-msn]");if(!b)return;const q=$("#qMap").value.trim();
  if(b.dataset.msn==="new"){$("#qMap").value="";msugItems=[];msugRender();openVenueForm(null,null,{name:q});return}
  try{const r=await geocode(q);if(r.length)msugPick({k:"addr",name:q,lat:r[0].lat,lng:r[0].lng});else toast("Auch als Adresse nichts gefunden")}catch(_){toast("Suche gerade nicht möglich")}});

/* ---------- Geocoding (OpenStreetMap Nominatim) ---------- */
const NOMI="https://nominatim.openstreetmap.org";
/* Fällt Nominatim aus (Störung, Sperre, zu viele Anfragen), suchen wir über Photon (ebenfalls OpenStreetMap) und liefern dasselbe Format */
let _nomiDownUntil=0;
const PHOTON="https://photon.komoot.io";
function photonToNomi(f){const p=f.properties||{},[lon,lat]=(f.geometry&&f.geometry.coordinates)||[];
  const a={road:p.street||"",house_number:p.housenumber||"",postcode:p.postcode||"",city:p.city||"",town:"",village:p.locality||"",county:p.county||"",state:p.state||"",country:p.country||"",country_code:(p.countrycode||"").toLowerCase()};
  if(!a.city&&p.osm_value&&/^(city|town|village)$/.test(p.osm_value))a.city=p.name||"";
  if(!a.road&&(p.osm_key==="highway"||p.type==="street"))a.road=p.name||"";
  const disp=[p.name,a.road&&(a.road+(a.house_number?" "+a.house_number:"")),a.postcode,a.city,a.country].filter(Boolean).join(", ");
  return {lat:String(lat),lon:String(lon),name:p.name||"",display_name:disp,category:p.osm_key||"",class:p.osm_key||"",type:p.osm_value||"",address:a}}
async function photonFetch(u){const c=new AbortController();const t=setTimeout(()=>c.abort(),8000);try{return await fetch(u,{signal:c.signal})}finally{clearTimeout(t)}}
async function photonFor(url){
  const u=new URL(url),q=u.searchParams,lim=Math.min(+(q.get("limit")||6),15);
  if(u.pathname.endsWith("/reverse")){
    const r=await photonFetch(`${PHOTON}/reverse?lat=${q.get("lat")}&lon=${q.get("lon")}&lang=de&limit=1`);const d=await r.json();
    const f=(d.features||[])[0];return f?photonToNomi(f):{error:"Unable to geocode"}}
  let extra="";const vb=q.get("viewbox");
  if(vb){const [x1,y1,x2,y2]=vb.split(",").map(Number);const b=[Math.min(x1,x2),Math.min(y1,y2),Math.max(x1,x2),Math.max(y1,y2)];
    extra=q.get("bounded")==="1"?`&bbox=${b.join(",")}`:`&lat=${(b[1]+b[3])/2}&lon=${(b[0]+b[2])/2}`}
  const r=await photonFetch(`${PHOTON}/api/?q=${encodeURIComponent(q.get("q")||"")}&limit=${lim}&lang=de${extra}`);const d=await r.json();
  return (d.features||[]).map(photonToNomi)}
async function nomiFetch(url){
  const isSearch=/\/search\?/.test(url);
  if(Date.now()>_nomiDownUntil){
    try{const c=new AbortController();const tm=setTimeout(()=>c.abort(),7000);
      const r=await fetch(url,{signal:c.signal});clearTimeout(tm);
      if(r.ok){const data=await r.json();
        // Nominatim findet manche Adressen nicht („Mangelgasse 38, Wien“) – dann zusätzlich Photon fragen
        if(isSearch&&Array.isArray(data)&&!data.length){try{const alt=await photonFor(url);if(alt.length)return {ok:true,status:200,json:async()=>alt}}catch(_){}}
        return {ok:true,status:200,json:async()=>data}}
      if(r.status!==429&&r.status<500&&r.status!==403)return r}catch(_){}
    _nomiDownUntil=Date.now()+10*60*1000}
  const data=await photonFor(url);return {ok:true,status:200,json:async()=>data}}
function nomiCity(a){return a.city||a.town||a.village||a.municipality||a.county||""}
function nomiAddr(a){return [a.road?(a.road+(a.house_number?" "+a.house_number:"")):"",a.postcode].filter(Boolean).join(", ")}
async function geocode(q){
  const r=await nomiFetch(`${NOMI}/search?format=jsonv2&limit=6&addressdetails=1&accept-language=de&q=${encodeURIComponent(q)}`);
  const d=await r.json();
  return d.map(x=>({lat:+x.lat,lng:+x.lon,label:x.display_name,name:x.name||"",city:nomiCity(x.address||{}),country:(x.address||{}).country||"",address:nomiAddr(x.address||{})}));
}
async function reverseGeocode(lat,lng){
  const r=await nomiFetch(`${NOMI}/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=de&lat=${lat}&lon=${lng}`);
  const x=await r.json();const a=x.address||{};
  return {city:nomiCity(a),country:a.country||"",address:nomiAddr(a)};
}

/* ---------- In der Nähe ---------- */
function distKm(a,b){const R=6371,dLat=(b.lat-a.lat)*Math.PI/180,dLng=(b.lng-a.lng)*Math.PI/180;
  const s=Math.sin(dLat/2)**2+Math.cos(a.lat*Math.PI/180)*Math.cos(b.lat*Math.PI/180)*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(s))}
$("#styleBtn").onclick=()=>{setMapStyle(mapStyle==="atlas"?"streets":"atlas");toast(mapStyle==="atlas"?"Atlas-Ansicht":"Straßenkarte")};
$("#nearBtn").onclick=()=>{
  if(!navigator.geolocation){toast("Standort wird nicht unterstützt");return}
  toast("Suche deinen Standort …");
  navigator.geolocation.getCurrentPosition(pos=>{
    const me={lat:pos.coords.latitude,lng:pos.coords.longitude};
    if(map){
      if(meMarker)meMarker.remove();
      meMarker=L.marker([me.lat,me.lng],{icon:L.divIcon({className:"vt-ico",html:'<div class="vt-me"></div>',iconSize:[18,18],iconAnchor:[9,9]}),interactive:false}).addTo(map);
      map.flyTo([me.lat,me.lng],13,{duration:.8});
    }
    openNearby(me);
  },err=>toast(err.code===1?"Standort-Zugriff wurde nicht erlaubt":"Standort nicht verfügbar"),{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
};
function openNearby(me){
  const items=[...state.venues.map(v=>({k:"venue",it:v})),...(SHOW_PLACES?state.places:[]).map(p=>({k:"place",it:p}))]
    .filter(x=>x.it.lat!=null&&isFinite(x.it.lat)).map(x=>({...x,d:distKm(me,x.it)})).filter(x=>x.d<=50).sort((a,b)=>a.d-b.d);
  const fmtD=d=>d<1?Math.round(d*1000)+" m":d.toFixed(d<10?1:0).replace(".",",")+" km";
  const rows=items.map(x=>{const it=x.it;const c=x.k==="venue"?{icon:ic("arena"),color:VENUE_COLOR,label:"Venue"}:(CATS[it.cat]||CATS.sonstiges);
    const extra=x.k==="venue"?`${(it.gigs||[]).length}× gearbeitet`:(it.rating?"★".repeat(it.rating):c.label);
    return `<li data-act="${x.k==="venue"?"venueDetail":"placeDetail"}" data-id="${esc(it.id)}"><span class="n" style="background:${c.color}22;color:${c.color}">${c.icon}</span><span class="v"><b>${esc(it.name)}</b><small>${esc(it.city)} · ${esc(extra)}</small></span><span class="d">${fmtD(x.d)}</span></li>`}).join("");
  openSheet("In der Nähe",items.length?`<div class="cityhead">${items.length} Einträge im Umkreis von 50 km</div><ul class="tourlist near">${rows}</ul>`
    :`<div class="empty"><b>Hier warst du noch nicht</b>Im Umkreis von 50 km gibt es noch keine Einträge. Leg doch gleich einen an!</div><div class="formbtns">${SHOW_PLACES?`<button class="btn primary" data-act="newPlaceHere" data-lat="${me.lat}" data-lng="${me.lng}">+ Ort hier anlegen</button>`:""}</div>`,"near");
}

// Venue ohne Einsätze (z. B. letzter Eintrag gelöscht) gilt als „noch nicht da gewesen“ → grau
function hasGigs(v){return (v.gigs||[]).length>0}
function cityGroups(){
  const g=new Map();
  const key=(x)=>norm(x.city)+"|"+norm(x.country);
  for(const p of (SHOW_PLACES?state.places:[])){if(p.lat==null||!isFinite(p.lat))continue;const k=key(p);if(!g.has(k))g.set(k,{city:p.city,country:p.country,lat:p.lat,lng:p.lng,places:[],venues:[]});g.get(k).places.push(p)}
  for(const v of state.venues){if(v.lat==null||!isFinite(v.lat)||!hasGigs(v))continue;const k=key(v);if(!g.has(k))g.set(k,{city:v.city,country:v.country,lat:v.lat,lng:v.lng,places:[],venues:[]});g.get(k).venues.push(v)}
  return [...g.values()];
}

function renderLegend(){
  const used=new Set((SHOW_PLACES?state.places:[]).map(p=>p.cat));
  let h=Object.entries(CATS).filter(([k])=>used.has(k)).map(([k,c])=>`<span><i style="background:${c.color}"></i>${c.label}</span>`).join("");
  h+=`<span><i style="background:${VENUE_COLOR}"></i>Venue</span>`;
  if(map&&map.getZoom()>=GREY_MIN_ZOOM&&state.catalog.length&&otherVenues().some(c=>c.src!=="dir"))h+=`<span><i style="background:#7d8a97"></i>Hier waren Kollegen</span>`;
  $("#legend").innerHTML=h;
}

/* ---------- Sheet ---------- */
let sheetMode=null;
/* Fenster: schwebende Karte in der Mitte, „origin-aware“ – wächst aus dem Knopf, der sie geöffnet hat, und schrumpft dorthin zurück */
let _tapAt={x:innerWidth/2,y:innerHeight/2,t:0};
document.addEventListener("pointerdown",e=>{_tapAt={x:e.clientX,y:e.clientY,t:Date.now()}},true);
const sheetMotion=()=>!!document.body.animate&&!matchMedia("(prefers-reduced-motion: reduce)").matches;
function sheetFx(sh,frames,opt,onDone){if(sh._fx){const o=sh._fx;sh._fx=null;try{o.cancel()}catch(_){}}
  sh.style.transition="none";const fx=sh.animate(frames,{fill:"forwards",...opt});sh._fx=fx; // „forwards“: letztes Bild bleibt stehen, sonst blitzt das Fenster beim Schließen kurz auf
  const done=()=>{if(sh._fx!==fx)return;sh._fx=null;if(onDone)onDone();try{fx.cancel()}catch(_){}
    void getComputedStyle(sh).opacity; // Endzustand sofort übernehmen, solange die CSS-Überblendung aus ist – sonst blendet das Fenster nach dem Schließen nochmal als „Geist“ aus
    requestAnimationFrame(()=>{if(!sh._fx){sh.style.transition="";sh.style.transformOrigin=""}})};
  fx.onfinish=done;setTimeout(done,(opt.duration||300)+120)} // Sicherheitsnetz, falls die Animation nicht läuft (App im Hintergrund)
function openSheet(title,html,mode){sheetMode=mode||"form";const sh=$("#sheet");sh._back=null;const was=sh.classList.contains("on")&&!sh._closing;
  sh._closing=false;if(!_fabOpen)$("#fab").classList.remove("open");
  $("#sheetTitle").textContent=title;$("#sheetBody").innerHTML=html;sh.classList.add("on");$("#scrim").classList.add("on");$("#sheetBody").scrollTop=0;
  if(was||!sheetMotion())return;
  const fresh=Date.now()-_tapAt.t<900;const r=sh.getBoundingClientRect();
  const ox=fresh?_tapAt.x:r.left+r.width/2,oy=fresh?_tapAt.y:r.top+r.height/2;sh._origin={x:ox,y:oy};
  sh.style.transformOrigin=`${ox-r.left}px ${oy-r.top}px`;
  // weich: kleiner Größensprung, Deckkraft früh voll, sanft auslaufende Kurve (wie iOS) – ohne Nachfedern
  sheetFx(sh,[{transform:"scale(.6)",opacity:0},{transform:"scale(.86)",opacity:1,offset:.35},{transform:"none",opacity:1}],{duration:380,easing:"cubic-bezier(.22,1,.36,1)"});
}
function closeSheet(){const sh=$("#sheet");$("#fab").classList.remove("open");
  if(sh.classList.contains("on")&&!sh._closing&&sheetMotion()){
    const r=sh.getBoundingClientRect(),o=sh._origin||{x:r.left+r.width/2,y:r.top+r.height/2};
    sh.style.transformOrigin=`${o.x-r.left}px ${o.y-r.top}px`;sh._closing=true;
    // kurz und leicht: nur wenig schrumpfen, schnell ausblenden, sanft auslaufend (kein abruptes Ende)
    sheetFx(sh,[{transform:"none",opacity:1},{transform:"scale(.92)",opacity:0}],{duration:170,easing:"cubic-bezier(.3,0,.2,1)"},()=>{if(sh._closing){sh._closing=false;sh.classList.remove("on")}});
  }else if(!sh._closing)sh.classList.remove("on");
  $("#scrim").classList.remove("on");currentCity=null;sheetMode=null;sheetBack=[]}
let _fabOpen=false;
function openFromFab(fn){_fabOpen=true;try{fn()}finally{_fabOpen=false}$("#fab").classList.add("open")}
/* Tastatur auf dem Handy: Fenster im sichtbaren Bereich über der Tastatur zentrieren */
if(window.visualViewport){const vv=visualViewport;const fit=()=>{const sh=$("#sheet");if(!sh)return;const kb=Math.max(0,innerHeight-vv.height-vv.offsetTop);
  sh.style.bottom=kb>80?kb+"px":"";sh.style.top=kb>80?vv.offsetTop+"px":""};vv.addEventListener("resize",fit);vv.addEventListener("scroll",fit)}
/* Zurück-Stapel: Freundesliste → Profil eines Freundes → ✕ führt zurück zur Liste */
let sheetBack=[];
$("#sheetClose").onclick=()=>{const sh=$("#sheet");if(sh._back){const f=sh._back;sh._back=null;f();return}if(sheetBack.length&&sheetMode==="profile"){const fn=sheetBack.pop();const keep=sheetBack;fn();sheetBack=keep}else closeSheet()};
/* Tab / Shift+Tab: von Eingabefeld zu Eingabefeld springen (Hilfsknöpfe, Vorschläge, Chips werden übersprungen),
   am Ende zu den Speichern-Knöpfen, dann wieder nach oben – Fokus bleibt im offenen Fenster */
document.addEventListener("keydown",e=>{
  if(e.key!=="Tab"||e.altKey||e.ctrlKey||e.metaKey)return;
  const box=e.target.closest&&e.target.closest("#sheet.on, #dialog.on, #auth, .authcard, #trackPop.on");
  const au=$("#auth"),authOpen=au&&au.classList.contains("on")&&au.getClientRects().length>0;
  const scope=authOpen?au:(box||($("#sheet").classList.contains("on")?$("#sheet"):null));if(!scope)return;
  const vis=el=>el.getClientRects().length>0&&!el.disabled&&!el.closest("[hidden]");
  const list=[...scope.querySelectorAll('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=file]), select, textarea, .formbtns button, .formbtns a, button[type=submit]')].filter(vis);
  if(!list.length)return;
  let i=list.indexOf(e.target);
  if(i<0){if(!scope.contains(e.target)||!/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)){e.preventDefault();list[e.shiftKey?list.length-1:0].focus();}return}
  e.preventDefault();i=(i+(e.shiftKey?-1:1)+list.length)%list.length;const el=list[i];el.focus();
  if(el.select&&el.tagName==="INPUT"&&!/date|number/.test(el.type))try{el.select()}catch(_){}
});
$("#scrim").onclick=()=>{if(!$("#dialog").classList.contains("on"))closeSheet()};

/* ---------- Ort-Darstellung ---------- */
function starStr(n){n=+n||0;return n?`<span class="stars">${"★".repeat(n)}${"☆".repeat(5-n)}</span>`:""}
function thumbStr(v){return v==="ja"?`<span class="thumb" title="Gerne wieder">${ic("thumbup")}</span>`:v==="nein"?`<span class="thumb" title="Lieber nicht">${ic("thumbdown")}</span>`:""}
function placeItem(p,showCity){
  const c=CATS[p.cat]||CATS.sonstiges;
  const meta=[showCity?esc(p.city):"",p.address?esc(p.address):"",p.lastVisit?"zuletzt "+fmtDate(p.lastVisit):"",p.visits>1?p.visits+"× dort":""].filter(Boolean).join(" · ");
  return `<div class="item"><div class="ico" style="background:${c.color}1f">${c.icon}</div><div class="body">
    <div class="name">${esc(p.name)} ${starStr(p.rating)} ${thumbStr(p.again)}</div>
    ${meta?`<div class="meta">${c.label}${meta?" · "+meta:""}</div>`:`<div class="meta">${c.label}</div>`}
    ${p.notes?`<div class="notes">${esc(p.notes)}</div>`:""}
    <div class="actions"><a class="btn" href="${esc(mapsLink(p.name,p.address,p.city,p.country))}" target="_blank" rel="noopener">↗ Maps</a>
    <button class="btn" data-act="visit" data-id="${p.id}">+1 Besuch</button>
    <button class="btn" data-act="editPlace" data-id="${p.id}">Bearbeiten</button></div></div></div>`;
}
let currentCity=null;
function openCity(g){
  currentCity=g;
  const html=cityHtml(g);
  openSheet(g.city,html,"city");
}
function cityHtml(g){
  const ps=(SHOW_PLACES?state.places:[]).filter(p=>norm(p.city)===norm(g.city)&&norm(p.country)===norm(g.country));
  const vs=state.venues.filter(v=>norm(v.city)===norm(g.city)&&norm(v.country)===norm(g.country));
  ps.sort((a,b)=>Object.keys(CATS).indexOf(a.cat)-Object.keys(CATS).indexOf(b.cat)||(b.rating||0)-(a.rating||0));
  let h=`<div class="cityhead">${esc(g.country)}${SHOW_PLACES?` · ${ps.length} Orte`:""}${vs.length?` · ${vs.length} Venue${vs.length>1?"s":""}`:""}</div>`;
  if(vs.length){h+=`<div class="secttl">${ic("arena")} Venues</div><div class="list-card">`+vs.map(v=>venueRow(v,true)).join("")+`</div>`}
  if(ps.length){h+=`<div class="secttl">${ic("pin")} Orte</div><div class="list-card">`+ps.map(p=>placeItem(p,false)).join("")+`</div>`}
  h+=`<div class="formbtns">${SHOW_PLACES?`<button class="btn primary" data-act="newPlaceIn">+ Ort hier</button>`:""}<button class="btn v" data-act="newVenueIn">+ Venue hier</button></div>`;
  return h;
}
function refreshTourSheet(){ if(currentTour&&sheetMode==="tour"&&$("#sheet").classList.contains("on")){const st=$("#sheetBody").scrollTop;openTour(currentTour);$("#sheetBody").scrollTop=st} }
function refreshCitySheet(){ if(currentCity&&sheetMode==="city"&&$("#sheet").classList.contains("on")){const st=$("#sheetBody").scrollTop;$("#sheetBody").innerHTML=cityHtml(currentCity);$("#sheetBody").scrollTop=st} }

/* ---------- Orte-Liste ---------- */
let catSel="alle";
function renderCatFilter(){
  const counts={};state.places.forEach(p=>counts[p.cat]=(counts[p.cat]||0)+1);
  let h=`<button class="chip ${catSel==="alle"?"on":""}" data-cat="alle">Alle (${state.places.length})</button>`;
  for(const [k,c] of Object.entries(CATS)) if(counts[k]) h+=`<button class="chip ${catSel===k?"on":""}" data-cat="${k}">${c.icon} ${c.label} (${counts[k]})</button>`;
  h+=`<button class="chip" data-cat="__venues" style="color:var(--vtext);border-color:rgba(155,107,255,.35)">${ic("arena")} Venue (${state.venues.length}) →</button>`;
  $("#catFilter").innerHTML=h;
}
$("#catFilter").onclick=e=>{const b=e.target.closest("[data-cat]");if(!b)return;if(b.dataset.cat==="__venues"){setTab("venues");return}catSel=b.dataset.cat;renderCatFilter();renderPlaces()};
$("#qPlaces").oninput=()=>renderPlaces();
const openCities=new Set();
function renderPlaces(){
  const q=norm($("#qPlaces").value);
  let ps=state.places.filter(p=>(catSel==="alle"||p.cat===catSel)&&(!q||norm([p.name,p.city,p.country,p.notes,p.address,(CATS[p.cat]||{}).label].join(" ")).includes(q)));
  if(!state.places.length){$("#placesList").innerHTML=`<div class="empty"><b>Noch keine Orte</b>Tippe auf <strong>+</strong>, um dein erstes Hotel, Restaurant oder deinen Lieblings-Waschsalon einzutragen.</div>`;return}
  if(!ps.length){$("#placesList").innerHTML=`<div class="empty">Nichts gefunden.</div>`;return}
  const groups=new Map();
  for(const p of ps){const k=p.country+"|"+p.city;if(!groups.has(k))groups.set(k,{city:p.city,country:p.country,items:[]});groups.get(k).items.push(p)}
  const arr=[...groups.values()].sort((a,b)=>a.city.localeCompare(b.city,"de"));
  $("#placesList").innerHTML=arr.map(g=>{
    const k=g.country+"|"+g.city;const icons=[...new Set(g.items.map(p=>(CATS[p.cat]||CATS.sonstiges).icon))].join(" ");
    g.items.sort((a,b)=>Object.keys(CATS).indexOf(a.cat)-Object.keys(CATS).indexOf(b.cat)||(b.rating||0)-(a.rating||0));
    return `<details class="group" data-key="${esc(k)}" ${openCities.has(k)||q?"open":""}><summary><span class="caret">▶</span><span class="t">${esc(g.city)}<small>${esc(g.country)} · ${icons}</small></span><span class="badge">${g.items.length}</span></summary>
      <div class="items">${g.items.map(p=>placeItem(p,false)).join("")}</div></details>`}).join("");
}
$("#placesList").addEventListener("toggle",e=>{const d=e.target;if(d.matches&&d.matches("details.group")){d.open?openCities.add(d.dataset.key):openCities.delete(d.dataset.key)}},true);

/* ---------- Venues-Liste ---------- */
$("#qVenues").oninput=()=>renderVenues();
const openCountries=new Set(), openVenues=new Set();
function venueStats(v){const gigs=v.gigs||[];const prods={};gigs.forEach(g=>{const p=(g.production||"").trim()||"ohne Produktion";prods[p]=(prods[p]||0)+1});return{count:gigs.length,prods}}
function venueRow(v,inCity){
  const s=venueStats(v);
  const isOpen=openVenues.has(v.id);
  // Inhalt (Einsätze, Formular) erst beim Aufklappen bauen – sonst entstehen bei 100+ Venues über 10.000 DOM-Elemente
  return `<details class="venue" data-vid="${v.id}" ${isOpen?"open":""}><summary>
    <div class="ico ${s.count?"":"empty"}" style="background:${s.count?"#7b3fd11f":"rgba(255,255,255,.06)"}">${ic("arena")}</div>
    <span class="t" style="flex:1;min-width:0"><b>${esc(v.name)}</b>${reviewTag(v)}<small style="display:block;color:var(--muted);font-size:12px">${inCity?"":esc(v.city)}${!inCity&&s.count?" · ":""}${s.count?Object.keys(s.prods).length+" Produktion"+(Object.keys(s.prods).length>1?"en":""):""}</small></span>
    <span class="badge v">${s.count}×</span></summary>
    <div class="vbody">${isOpen?venueBodyInner(v):""}</div></details>`;
}
/* Notiz zur Venue (Ladezone, Parken, Catering …): zugeklappt nur eine Zeile, ohne Notiz nur ein kleiner Link */
// aufgeklappte Bereiche (Produktionen/Einsätze) merken, damit sie nach dem Speichern offen bleiben
const vbOpen=new Set();
document.addEventListener("toggle",e=>{const d=e.target;if(!d||!d.dataset||!d.dataset.vbk)return;if(d.open)vbOpen.add(d.dataset.vbk);else vbOpen.delete(d.dataset.vbk)},true);
function venueNoteHtml(v){
  const n=(v.notes||"").trim();
  if(!n)return `<button type="button" class="vnote-add" data-act="vnoteEdit" data-id="${v.id}">${ic("edit")} Notiz zur Venue</button>`;
  const first=n.split("\n")[0];
  return `<details class="vnote"><summary>${ic("edit")}<span class="vnote-prev">${esc(first)}</span><span class="vnote-lbl">Notiz zur Venue</span></summary>
    <div class="vnote-full">${esc(n)}</div><button type="button" class="vnote-edit" data-act="vnoteEdit" data-id="${v.id}">Bearbeiten</button></details>`;
}
function venueNoteEdit(btn,v){
  const box=btn.closest(".vnote")||btn;const ed=document.createElement("div");ed.className="vnote-ed";
  ed.innerHTML=`<textarea class="in" rows="4" placeholder="Ladezone, Parken, Catering, Backstage, Ansprechpartner …">${esc(v.notes||"")}</textarea>
    <div class="vnote-btns"><button type="button" class="btn sm" data-vn="cancel">Abbrechen</button><button type="button" class="btn sm v" data-vn="save">Speichern</button></div>`;
  box.replaceWith(ed);const ta=ed.querySelector("textarea");ta.focus();ta.setSelectionRange(ta.value.length,ta.value.length);
  ed.onclick=async e=>{const b=e.target.closest("[data-vn]");if(!b)return;
    const cur=state.venues.find(x=>x.id===v.id)||v;
    if(b.dataset.vn==="save"){const notes=ta.value.trim();if(notes!==(cur.notes||"").trim()){b.disabled=true;try{await save("venues",{...cur,notes});toast(notes?"Notiz gespeichert":"Notiz gelöscht")}catch(_){b.disabled=false;return}}}
    const nv=state.venues.find(x=>x.id===v.id)||cur;const t=document.createElement("div");t.innerHTML=venueNoteHtml(nv);ed.replaceWith(t.firstElementChild)};
}
function venueBodyInner(v){
  const s=venueStats(v);
  const gigs=[...(v.gigs||[])].sort((a,b)=>(b.date||"").localeCompare(a.date||""));
  const prodChips=Object.entries(s.prods).sort((a,b)=>b[1]-a[1]).map(([p,n])=>`<span class="prod">${esc(p)}${n>1?` · ${n}×`:""}</span>`).join("");
  const np=Object.keys(s.prods).length;
  // Produktionen zugeklappt – bei vielen Shows in einer Halle sonst eine lange Chip-Wand
  const op=k=>vbOpen.has(v.id+":"+k)?" open":"";
  // Reihenfolge: Notiz → Produktionen (zugeklappt) → Einsätze (zugeklappt) → Eintragen
  return `      ${renameNote(v.id)}${venueNoteHtml(v)}
      ${prodChips?`<details class="vprods" data-vbk="${v.id}:p"${op("p")}><summary>${ic("ticket")}<span>Vergangene Produktionen</span><b>${np}</b></summary><div class="prods">${prodChips}</div></details>`:""}
      ${gigs.length?`<details class="vprods vgigs" data-vbk="${v.id}:g"${op("g")}><summary>${ic("clock")}<span>Einsätze</span><b>${gigs.length}</b></summary><ul class="gigs">${gigs.map(g=>`<li><span class="d">${g.date?fmtDate(g.date):"–"}</span><span class="p">${esc(g.production||"–")}${g.note?`<small>${esc(g.note)}</small>`:""}${crewText(g)?`<small class="crew">${ic("users")} ${esc(crewText(g))}</small>`:""}</span><button data-act="gigEdit" data-id="${v.id}" data-gid="${g.id}" aria-label="Einsatz bearbeiten" title="Datum, Halle oder Produktion ändern">${ic("edit")}</button><button data-act="editCrew" data-id="${v.id}" data-gid="${g.id}" aria-label="Kollegen bearbeiten" title="Kollegen hinzufügen">${ic("users")}</button><button data-act="delGig" data-id="${v.id}" data-gid="${g.id}" aria-label="Einsatz löschen">✕</button></li>`).join("")}</ul></details>`:`<div class="meta" style="color:var(--muted);font-size:13px">Noch keine Einsätze eingetragen.</div>`}
      <details class="vprods vadd" data-vbk="${v.id}:a"${op("a")||(gigs.length?"":" open")}><summary>${ic("plus")}<span>Einsatz eintragen</span></summary>
      <div class="addgig" data-vid="${v.id}">
        <div class="row"><input class="in" type="date" data-f="date" value="${today()}" title="Datum"><input class="in" type="date" data-f="date2" title="bis (mehrere Tage, optional)"></div><div class="dinfo" data-f="dinfo"></div>${prodFieldHtml('data-f="production"',"single","")}${acceptedFriends().length?`<div class="crewlbl">${ic("users")} Mit dabei</div>${crewFieldHtml()}`:""}
        <input class="in" data-f="note" placeholder="Notiz (optional)" style="margin-top:6px">
        <div class="actions"><button class="btn v" data-act="addGig" data-id="${v.id}">✓ Einsatz speichern</button><button class="btn" data-act="multiGig" data-id="${v.id}">${ic("inbox")} Mehrere Termine</button></div>
      </div></details>
      <div class="actions vactions"><a class="btn sm" href="${esc(mapsLink(v.name,v.address,v.city,v.country))}" target="_blank" rel="noopener">↗ Maps</a>
        <button class="btn sm" data-act="editVenue" data-id="${v.id}">Bearbeiten</button><button class="btn sm danger" data-act="delVenue" data-id="${v.id}">Löschen</button></div>`;
}
// beim Aufklappen füllen (Venue-Liste, Stadt- und Länderansicht)
document.addEventListener("toggle",e=>{const d=e.target;if(!d.matches||!d.matches("details.venue")||!d.open)return;
  const b=d.querySelector(":scope > .vbody");if(b&&!b.childElementCount){const v=state.venues.find(x=>x.id===d.dataset.vid);if(v){b.innerHTML=venueBodyInner(v);if(typeof fillIcons==="function")fillIcons(b)}}
  const box=d.querySelector(".addgig");if(box&&!box.dataset.wired){box.dataset.wired="1";wireDateRange(box,'[data-f="date"]','[data-f="date2"]','[data-f="dinfo"]')}},true);
/* ---------- Venue tracken (Standort) ---------- */
const TRACK_RADIUS_KM=0.5;
function getPos(timeout){return new Promise((res,rej)=>{if(!navigator.geolocation)return rej(new Error("kein GPS"));
  navigator.geolocation.getCurrentPosition(p=>res({lat:p.coords.latitude,lng:p.coords.longitude,acc:p.coords.accuracy}),rej,{enableHighAccuracy:true,timeout:timeout||10000,maximumAge:60000})})}
const VENUE_AMENITY="events_venue|events_centre|theatre|arts_centre|concert_hall|music_venue|exhibition_centre|conference_centre|community_centre|nightclub|festival_grounds";
const VENUE_LEISURE="stadium|sports_centre|sports_hall";
function isVenueKind(cls,type){return (cls==="amenity"&&VENUE_AMENITY.split("|").includes(type))||(cls==="leisure"&&VENUE_LEISURE.split("|").includes(type))||(cls==="building"&&["stadium","theatre","civic"].includes(type))}
function withTimeout(p,ms){return Promise.race([p,new Promise((_,rej)=>setTimeout(()=>rej(new Error("timeout")),ms))])}
// 1) Nominatim: was steht genau an meinem Standort? (schnell, klappt wenn man an/in der Halle steht)
async function venueAtPoint(me,st){
  const r=await nomiFetch(`${NOMI}/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=de&lat=${me.lat}&lon=${me.lng}`);const x=await r.json();
  if(st&&x&&x.address)st.myCity=nomiCity(x.address)||"";
  if(!x||!x.name||!isVenueKind(x.category||x.class,x.type))return [];
  const lat=+x.lat,lng=+x.lon;return [{name:x.name,lat,lng,address:nomiAddr(x.address||{}),city:nomiCity(x.address||{}),country:(x.address||{}).country||"",d:distKm(me,{lat,lng})}];
}
// Plausibilität: Venue mit Kartenpunkt bei mir, aber Stadt ganz woanders (z. B. falsch gesetzter Punkt) → nicht vorschlagen
const _cityPt={};
async function cityPlausible(me,myCity,c){
  if(!c.city||!myCity)return true;
  const a=norm(c.city),b=norm(myCity);if(!a||!b||a===b||a.includes(b)||b.includes(a))return true;
  let pt=GAZ.find(x=>norm(x.city)===a)||null;
  if(!pt){if(a in _cityPt)pt=_cityPt[a];else{try{const r=await withTimeout(nomiFetch(`${NOMI}/search?format=jsonv2&limit=1&accept-language=de&q=${encodeURIComponent(c.city+(c.country?", "+c.country:""))}`).then(r=>r.json()),4000);pt=r&&r[0]?{lat:+r[0].lat,lng:+r[0].lon}:null}catch(_){pt=null}_cityPt[a]=pt}}
  return !pt||distKm(me,pt)<40;
}
// 1b) Nominatim-Suche nach Theatern/Stadien im Umkreis (findet z. B. Konzerthäuser, die als "theatre" eingetragen sind)
async function venuesByPhrase(me,radiusKm){
  const dl=radiusKm/111,dg=radiusKm/(111*Math.cos(me.lat*Math.PI/180));const vb=[me.lng-dg,me.lat+dl,me.lng+dg,me.lat-dl].join(",");
  const out=[];
  for(const q of ["theatre","stadium"]){
    await new Promise(r=>setTimeout(r,1100)); // Nominatim: max. 1 Anfrage pro Sekunde
    const d=await nomiFetch(`${NOMI}/search?format=jsonv2&limit=8&bounded=1&addressdetails=1&accept-language=de&viewbox=${vb}&q=${q}`).then(r=>r.json()).catch(()=>[]);
    d.forEach(x=>{if(!x.name)return;const lat=+x.lat,lng=+x.lon;out.push({name:x.name,lat,lng,address:nomiAddr(x.address||{}),city:nomiCity(x.address||{}),country:(x.address||{}).country||"",d:distKm(me,{lat,lng})})});
  }
  return out.filter(x=>x.d<=radiusKm);
}
// 2) Overpass: alle Venues im Umkreis (langsamer, mehrere Server)
async function osmVenuesNear(me,radiusM){
  const q=`[out:json][timeout:8];(nwr(around:${radiusM},${me.lat},${me.lng})["name"]["amenity"~"^(${VENUE_AMENITY})$"];nwr(around:${radiusM},${me.lat},${me.lng})["name"]["leisure"~"^(${VENUE_LEISURE})$"];);out center tags 30;`;
  const eps=["https://overpass-api.de/api/interpreter","https://maps.mail.ru/osm/tools/overpass/api/interpreter"];
  const d=await Promise.any(eps.map(u=>fetch(u+"?data="+encodeURIComponent(q)).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()})));
  return (d.elements||[]).map(e=>{const t=e.tags||{};const lat=e.lat??(e.center&&e.center.lat),lng=e.lon??(e.center&&e.center.lon);
    const addr=[[t["addr:street"],t["addr:housenumber"]].filter(Boolean).join(" "),t["addr:postcode"]].filter(Boolean).join(", ");
    return {name:t.name,lat,lng,address:addr,city:t["addr:city"]||"",country:""}}).filter(x=>x.name&&x.lat!=null)
    .map(x=>({...x,d:distKm(me,x)})).sort((a,b)=>a.d-b.d);
}
let trackBusy=false, trackState=null;
function mergeTrackOpts(known,osm){
  // Venues, die es in der App schon gibt (eigene + Kollegen), gehen vor – ein OSM-Name an (fast) derselben Stelle
  // würde sonst eine zweite Venue mit anderem Namen anlegen („Festhalle Frankfurt“ neben „Festhalle“)
  const app=[...known.map(k=>k.v),...osm.filter(o=>o.cat)];
  const sameSpot=o=>app.some(a=>a!==o&&a.lat!=null&&isFinite(a.lat)&&(distKm(a,o)<0.15||(distKm(a,o)<0.6&&typeof isDupVenue==="function"&&isDupVenue(a,o))));
  osm=osm.filter((o,i,a)=>a.findIndex(y=>norm(y.name)===norm(o.name))===i)
    .filter(o=>o.cat||!sameSpot(o))
    .filter(o=>!known.some(k=>norm(k.v.name)===norm(o.name)||norm(k.v.name+" "+k.v.city)===norm(o.name)||distKm(k.v,o)<0.08));
  return [...known.map(k=>({kind:"known",v:k.v,d:k.d})),...osm.map(o=>({kind:"osm",o,d:o.d}))].sort((a,b)=>a.d-b.d).slice(0,5);
}
async function trackHere(){
  if(trackBusy)return;trackBusy=true;
  toast("Suche Venue in deiner Nähe …");
  try{
    let me;try{me=await getPos(10000)}catch(_){openVenueForm();return}
    const known=state.venues.filter(v=>v.lat!=null&&isFinite(v.lat)).map(v=>({v,d:distKm(me,v)})).filter(x=>x.d<=TRACK_RADIUS_KM).sort((a,b)=>a.d-b.d);
    const coll=otherVenues().filter(c=>!c.mine).map(c=>({name:c.name,lat:c.lat,lng:c.lng,address:c.address||"",city:c.city||"",country:c.country||"",cat:true,d:distKm(me,c)})).filter(c=>c.d<=TRACK_RADIUS_KM);
    const st=trackState={me,known,osm:[],shown:false,myCity:""};
    const add=list=>{if(trackState!==st)return;st.osm=[...st.osm,...list];const opts=mergeTrackOpts(st.known,st.osm);
      if(opts.length){if(!st.shown){st.shown=true;showTrackPop(opts,me)}else if($("#trackPop").classList.contains("on"))updateTrackAlts(opts)}};
    const p1=withTimeout(venueAtPoint(me,st),5000).catch(()=>[]);
    const p2=withTimeout(osmVenuesNear(me,Math.round(TRACK_RADIUS_KM*1000)),9000).catch(()=>[]);
    const at=await p1;
    // eigene + Kollegen-Venues nur, wenn die eingetragene Stadt zum Standort passt
    const okK=await Promise.all(known.map(k=>cityPlausible(me,st.myCity,k.v)));st.known=known.filter((_,i)=>okK[i]);
    const okC=await Promise.all(coll.map(c=>cityPlausible(me,st.myCity,c)));st.osm=coll.filter((_,i)=>okC[i]);
    add(at);
    p2.then(add);
    const p3=withTimeout(venuesByPhrase(me,TRACK_RADIUS_KM),8000).then(add).catch(()=>{});
    if(!st.shown){await Promise.all([p2,p3]);if(!st.shown){toast("Keine Venue in der Nähe gefunden");openVenueHere(me)}}
  }finally{trackBusy=false}
}
const trkName=o=>o.kind==="known"?o.v.name:o.o.name, trkCity=o=>o.kind==="known"?o.v.city:(o.o.city||"");
const trkDist=d=>d<1?Math.round(d*1000)+" m":d.toFixed(1).replace(".",",")+" km";
function altsHtml(opts){const rest=opts.slice(1);return rest.length?`<small>Oder doch hier?</small>`+rest.map((o,i)=>`<button class="trk-alt" data-i="${i+1}">${esc(trkName(o))}${trkCity(o)?" · "+esc(trkCity(o)):""} <small>${trkDist(o.d)}</small></button>`).join(""):""}
function updateTrackAlts(opts){const el=$("#trackPop");const first=el._opts[0];
  // die oben angezeigte Venue bleibt, nur die Alternativen werden ergänzt
  const rest=opts.filter(o=>trkName(o)!==trkName(first));el._opts=[first,...rest].slice(0,5);
  el.querySelector(".trk-more").innerHTML=altsHtml(el._opts)}
function showTrackPop(opts,me){
  const first=opts[0];
  const el=$("#trackPop");el._opts=opts;
  el.innerHTML=`<div class="trk-k">${ic("arena")} Venue tracken</div><div class="trk-n">${esc(trkName(first))}</div><div class="trk-c">${esc(trkCity(first))}${trkCity(first)?" · ":""}${trkDist(first.d)} entfernt${first.kind==="known"?` · schon ${(first.v.gigs||[]).length}× gearbeitet`:""}</div>
    <div class="formbtns"><button class="btn" data-x>Andere Venue</button><button class="btn v" data-i="0">Track</button></div>
    <div class="trk-more">${altsHtml(opts)}</div>`;
  el.classList.add("on");$("#scrim").classList.add("on");
  const close=()=>{el.classList.remove("on");if(!$("#sheet").classList.contains("on"))$("#scrim").classList.remove("on")};
  el.onclick=e=>{const b=e.target.closest("button");if(!b)return;close();trackState=null;
    if(b.hasAttribute("data-x")){openVenueHere(me);return}
    openTrackForm(el._opts[+b.dataset.i],me)};
  $("#scrim").addEventListener("click",()=>{close();trackState=null},{once:true});
}
async function openVenueHere(me){let cp=null;try{const rg=await reverseGeocode(me.lat,me.lng);if(rg.city)cp={city:rg.city,country:rg.country}}catch(_){}
  openVenueForm(null,cp,{lat:me.lat,lng:me.lng,coordSrc:"here",hereCity:cp?cp.city:""})}
async function openTrackForm(opt,me,pre){
  pre=pre||{};
  let v;
  if(opt.kind==="known")v=opt.v;
  else{const o=opt.o;let city=o.city,country=o.country||"",address=o.address;
    try{const rg=await reverseGeocode(o.lat,o.lng);city=city||rg.city;country=country||rg.country;address=hasStreet(address)?address:(rg.address||address)}catch(_){}
    v={id:uid(),name:o.name,city:city||"",country:country||"",address:address||"",notes:"",gigs:[],lat:o.lat,lng:o.lng,coordSrc:"geo",createdAt:Date.now(),_new:true,_cat:!!o.cat}}
  const t=pre.date||today();const dup=(v.gigs||[]).some(g=>g.date===t);
  openSheet("Einsatz tracken",`<form id="tf" autocomplete="off">
    <div class="trk-head"><div class="ico" style="background:#7b3fd11f">${ic("arena")}</div><div><b>${esc(v.name)}</b><small>${esc([v.address,v.city,v.country].filter(Boolean).join(", "))}${v._new?" · neue Venue":` · bisher ${(v.gigs||[]).length}×`}</small></div></div>
    ${v._new&&(!v.city||!v.country)?`<div class="row"><div><label class="f">Stadt *</label><input class="in" name="city" value="${esc(v.city)}" required></div><div><label class="f">Land *</label><input class="in" name="country" value="${esc(v.country)}" required></div></div>`:""}
    <div class="row"><div><label class="f">Datum</label><input class="in" type="date" name="date" value="${t}"></div><div><label class="f">bis <small>(optional)</small></label><input class="in" type="date" name="date2" title="bis (mehrere Tage, optional)"></div></div><div class="dinfo" id="tfDinfo"></div>
    ${dup?`<div class="trk-warn">Für ${pre.date?"diesen Tag":"heute"} ist hier schon ein Einsatz eingetragen.</div>`:""}
    <label class="f">Produktion / Tour</label>${pre.production&&pre.production!==getCurrentTour()?prodFieldHtml('name="production"',"single",pre.production):prodFieldHtml('name="production"')}<label class="f">${ic("users")} Mit dabei</label>${crewFieldHtml(pre.crew)}
    <label class="f">Notiz (optional)</label><input class="in" name="note" placeholder="z. B. Aufbau, Probe, Show">
    <div class="formbtns"><button type="button" class="btn" data-edit>Venue bearbeiten</button><button type="submit" class="btn v">✓ Einsatz speichern</button></div>
  </form>`,"form");
  const form=$("#tf");
  wireDateRange(form,'[name="date"]','[name="date2"]',"#tfDinfo");
  form.querySelector("[data-edit]").onclick=()=>{openVenueForm(v._new?null:v,v._new&&v.city?{city:v.city,country:v.country}:null,v._new?{name:v.name,address:v.address,lat:v.lat,lng:v.lng,coordSrc:"geo"}:null)};
  form.onsubmit=async e=>{e.preventDefault();const val=readForm(form);const production=(val.production||"").trim();
    if(!production){toast("Bitte die Produktion eintragen");return}
    let out={...v,city:(val.city??v.city).trim(),country:(val.country??v.country).trim()};delete out._new;delete out._cat;
    if(!out.city||!out.country){toast("Stadt und Land sind Pflicht");return}
    if(v._new){
      // gleiche Venue schon in meiner Liste (z. B. anders geschrieben)? → dort eintragen
      const mineSame=state.venues.find(x=>x.lat!=null&&isFinite(x.lat)&&distKm(x,out)<0.15&&(norm(x.name)===norm(out.name)||(typeof isDupVenue==="function"&&isDupVenue(x,out))));
      if(mineSame)out={...mineSame};
      else{
        // gleicher Name wie bei Kollegen: deren Adresse und Kartenpunkt übernehmen (eine Venue auf der Karte)
        const catSame=v._cat?null:otherVenues().find(x=>!x.mine&&norm(x.name)===norm(out.name)&&typeof dupSamePlace==="function"&&dupSamePlace(x,out));
        if(catSame)out={...out,name:catSame.name,address:catSame.address||out.address,lat:catSame.lat,lng:catSame.lng,city:catSame.city||out.city,country:catSame.country||out.country};
        else if(!v._cat&&typeof dupCheckNew==="function"){const r=await dupCheckNew({id:out.id,name:out.name,city:out.city,country:out.country,lat:out.lat,lng:out.lng});
          if(r===undefined)return;
          if(r&&r.own)out={...r.own};
          else if(r&&r.other){const c=r.other;out={...out,name:c.name,address:c.address||out.address,lat:c.lat,lng:c.lng,city:c.city||out.city,country:c.country||out.country}}}}
    }
    const existingGigs=out.gigs||[];
    const kind=prodKind(form);
    const crew=readCrew(form);
    const days=gigDays(val.date||t,val.date2||"");if(days===null){toast("„bis“ muss nach dem Startdatum liegen (max. 31 Tage)");return}
    const add=days.filter(d=>!existingGigs.some(g=>g.date===d&&g.production===production)).map(d=>({id:uid(),date:d,production,note:(val.note||"").trim(),kind,with:crew}));
    if(!add.length){toast("Diesen Einsatz gibt es schon");return}
    out.gigs=[...existingGigs,...add];
    afterGigSaved(kind,production,crew,add[add.length-1].date);
    try{await save("venues",out);notifyCrew(out,add[0]);openVenues.add(out.id);openCountries.add(out.country);closeSheet();toast(`✓ ${out.name}: ${add.length>1?add.length+" Tage eingetragen · ":""}jetzt ${out.gigs.length}×`)}catch(_){}
  };
}

/* ---------- Laufende Tour ---------- */
// Wird beim ersten Einsatz mit Produktion gesetzt und bleibt, bis man „Tour vorbei“ drückt.
// Gespeichert im Benutzerkonto (gilt auf allen Geräten) + lokal als Fallback.
function tourKey(){return "vt-tour-"+(state.user?state.user.id:"x")}
function getCurrentTour(){const m=state.user&&state.user.user_metadata;if(m&&"currentTour" in m)return m.currentTour||"";return lsGet(tourKey(),"")||""}
async function setCurrentTour(name){
  name=(name||"").trim();lsSet(tourKey(),name);
  if(state.user){state.user={...state.user,user_metadata:{...(state.user.user_metadata||{}),currentTour:name}};
    sb.auth.updateUser({data:{currentTour:name}}).catch(()=>{});
    // im Profil speichern, damit Freunde sehen, dass man gerade auf Tour ist
    sb.from("profiles").update({current_tour:name}).eq("id",state.user.id).then(({error})=>{if(error)console.warn(error)});
    if(myProfile)myProfile={...myProfile,current_tour:name};}
  renderTourNow();refreshProdFields();
}
// Produktionsfeld mit Umschalter „Einzeljob“ / „Tour“.
// mode: "tour" (laufende Tour bzw. neue Tour starten) oder "single" (Einzeljob – wird nicht gemerkt)
function prodFieldHtml(attr,mode,val){
  // feste Produktion, z. B. Show zu einer (beendeten) Tour hinzufügen
  if(mode==="fixed")return `<div class="prodfield tourlock" data-prodfield="${esc(attr)}" data-kind="tour"><input type="hidden" ${attr} value="${esc(val||"")}"><span class="tl">${ic("ticket")} <b>${esc(val||"")}</b></span></div>`;
  const t=getCurrentTour();mode=mode||(t?"tour":"single");
  if(mode==="tour"&&t) return `<div class="prodfield tourlock" data-prodfield="${esc(attr)}" data-kind="tour"><input type="hidden" ${attr} value="${esc(t)}">
    <span class="tl">${ic("ticket")} <b>${esc(t)}</b></span><button type="button" class="btn sm" data-pk="single" title="Nur dieser Eintrag ist ein Einzeljob, die Tour läuft weiter">Einzeljob</button><button type="button" class="btn sm" data-act="endTour">Tour vorbei</button></div>`;
  return `<div class="prodfield" data-prodfield="${esc(attr)}" data-kind="${mode}">
    <div class="seg"><button type="button" data-pk="single" class="${mode==="single"?"on":""}">${ic("mic")} Einzeljob</button><button type="button" data-pk="tour" class="${mode==="tour"?"on":""}">${ic("ticket")} ${t?"Laufende Tour":"Tour starten"}</button></div>
    <input class="in" ${attr} list="prodList" value="${esc(val||"")}" placeholder="${mode==="tour"?"Name der Tour":"Produktion / Veranstaltung"}">
    <small class="pfhint">${mode==="tour"?"Die Tour bleibt bei den nächsten Einträgen drin, bis du „Tour vorbei“ drückst.":t?`Nur dieser Eintrag – die Tour „${esc(t)}“ läuft weiter.`:"Wird nur für diesen Eintrag gespeichert."}</small></div>`;
}
function prodKind(container){const el=container.querySelector("[data-prodfield]");return el?el.dataset.kind:"single"}
// „Mit dabei“-Freunde benachrichtigen
const _notified=new Set(); // in dieser Sitzung schon benachrichtigt (Doppeltippen, mehrere Tage derselben Produktion)
function notifyCrew(v,gig){
  let crew=(gig.with||[]);if(!crew.length||!navigator.onLine)return;
  crew=crew.filter(c=>{const k=[c.id,norm(v.name),norm(v.city),gig.production||"",(gig.date||"").slice(0,7)].join("|");if(_notified.has(k))return false;_notified.add(k);return true});if(!crew.length)return;
  const data={venue_name:v.name,city:v.city,country:v.country,address:v.address||"",lat:v.lat,lng:v.lng,date:gig.date,production:gig.production,kind:gig.kind||"single"};
  sb.from("notifications").insert(crew.map(c=>({user_id:c.id,actor:state.user.id,type:"tagged",data}))).then(({error})=>{if(error)console.warn("Benachrichtigung nicht gesendet",error)});
}
function addDays(d,n){const t=new Date((d||today())+"T12:00:00");t.setDate(t.getDate()+n);return t.getFullYear()+"-"+String(t.getMonth()+1).padStart(2,"0")+"-"+String(t.getDate()).padStart(2,"0")}
function afterGigSaved(kind,production,crew,date){
  if(date&&date<addDays(today(),-2))return; // Einträge aus der Vergangenheit starten keine „laufende Tour“
  if(kind==="tour"&&!getCurrentTour()&&production)setCurrentTour(production);
  if(kind==="tour")setTourCrew(crew||[]); // Kollegen der Tour für die nächsten Einträge merken
}
/* ---------- Mit dabei (Freunde beim Einsatz) ---------- */
function getTourCrew(){const m=state.user&&state.user.user_metadata;return getCurrentTour()&&m&&Array.isArray(m.tourCrew)?m.tourCrew:[]}
function setTourCrew(ids){ids=ids.map(c=>typeof c==="string"?c:c&&c.id).filter(Boolean);const cur=getTourCrew();if(cur.length===ids.length&&cur.every(x=>ids.includes(x)))return;
  state.user={...state.user,user_metadata:{...(state.user.user_metadata||{}),tourCrew:ids}};sb.auth.updateUser({data:{tourCrew:ids}}).catch(()=>{})}
function acceptedFriends(){return friends.filter(f=>f.status==="accepted")}
function crewFieldHtml(preIds){
  const fr=acceptedFriends();
  if(!fr.length)return `<div class="crew-field" data-crew><small class="pfhint">Noch keine Freunde – tippe oben auf deinen Namen, um Kollegen hinzuzufügen.</small></div>`;
  // Niemand wird automatisch markiert. Auf Tour gibt es nur einen Knopf, um die Kollegen vom letzten Eintrag zu übernehmen.
  const pre=preIds||[];
  const last=preIds?[]:getTourCrew().filter(id=>fr.some(f=>f.other_id===id));
  const lastNames=last.map(id=>fr.find(f=>f.other_id===id).username);
  const chip=f=>`<button type="button" class="cchip ${pre.includes(f.other_id)?"on":""}" data-cw="${f.other_id}" data-cn="${esc(f.username)}">${esc(f.username)}</button>`;
  // Die 5 Kollegen, mit denen man zuletzt zusammen war, stehen oben – alle anderen zum Ausklappen
  let main=fr,rest=[];
  if(fr.length>6){
    const recent=[];const seen=new Set();
    const gigs=state.venues.flatMap(v=>(v.gigs||[]).filter(g=>(g.with||[]).length)).sort((a,b)=>(b.date||"").localeCompare(a.date||""));
    for(const g of gigs){for(const c of g.with){if(!seen.has(c.id)&&fr.some(f=>f.other_id===c.id)){seen.add(c.id);recent.push(c.id)}}if(recent.length>=5)break}
    const top=new Set([...recent.slice(0,5),...pre,...last]);
    if(top.size<5)fr.slice().sort((a,b)=>a.username.localeCompare(b.username,"de")).some(f=>{top.add(f.other_id);return top.size>=5});
    main=fr.filter(f=>top.has(f.other_id)).sort((a,b)=>{const ia=recent.indexOf(a.other_id),ib=recent.indexOf(b.other_id);return (ia<0?99:ia)-(ib<0?99:ib)||a.username.localeCompare(b.username,"de")});
    rest=fr.filter(f=>!top.has(f.other_id)).sort((a,b)=>a.username.localeCompare(b.username,"de"));
  }
  return `<div class="crew-field" data-crew>${main.map(chip).join("")}
    ${rest.length?`<details class="crewmore"><summary data-noi18n>${LANG==="en"?"All colleagues":"Alle Kollegen"} (${fr.length}) ▾</summary>${rest.length>10?`<input class="in crewq" placeholder="Kollegen suchen …" autocomplete="off">`:""}<div class="crewrest">${rest.map(chip).join("")}</div></details>`:""}</div>
    ${last.length?`<button type="button" class="crewlast" data-crewlast="${esc(last.join(","))}">↺ Wie beim letzten Tour-Eintrag: ${esc(lastNames.join(", "))}</button>`:""}`;
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-crewlast]");if(!b)return;const ids=b.dataset.crewlast.split(",");
  const box=b.previousElementSibling;if(box)box.querySelectorAll(".cchip").forEach(c=>{if(ids.includes(c.dataset.cw)){c.classList.add("on");const d=c.closest("details");if(d)d.open=true}});b.remove()});
function readCrew(container){return [...container.querySelectorAll("[data-crew] .cchip.on")].map(b=>({id:b.dataset.cw,name:b.dataset.cn}))}
document.addEventListener("click",e=>{const b=e.target.closest(".cchip");if(b)b.classList.toggle("on")});
document.addEventListener("input",e=>{const q=e.target.closest&&e.target.closest(".crewq");if(!q)return;const t=norm(q.value);
  q.closest(".crewmore").querySelectorAll(".crewrest .cchip").forEach(c=>c.style.display=!t||norm(c.dataset.cn).includes(t)?"":"none")});
/* Schalter mit „Squash“: der Knopf staucht sich beim Umschalten und gleitet rüber */
function tglHtml(id,on,label){return `<button type="button" class="tgl${on?" on":""}" id="${id}" role="switch" aria-checked="${on}" aria-label="${esc(label||"")}"><span class="tglk"></span></button>`}
function tglSet(el,on){if(!el)return;el.classList.toggle("on",!!on);el.setAttribute("aria-checked",String(!!on));el.classList.remove("sq");void el.offsetWidth;el.classList.add("sq")}
document.addEventListener("click",e=>{const b=e.target.closest("#routeTgl");if(b)setShowRoute(!b.classList.contains("on"))});
function friendName(id,fallback){const f=friends.find(x=>x.other_id===id);return f?f.username:fallback||"?"}
function crewText(g){return (g.with||[]).map(c=>friendName(c.id,c.name)).join(", ")}
function sharedGigsHtml(id,name){
  const rows=[];for(const v of state.venues)for(const g of (v.gigs||[]))if((g.with||[]).some(c=>c.id===id))rows.push({v,g});
  if(!rows.length)return `<div class="fempty">Noch nichts zusammen eingetragen – wähle ${esc(name)} beim nächsten Einsatz unter „Mit dabei“ aus.</div>`;
  // nach Produktion zusammenfassen: Touren als ein Eintrag, Einzeljobs einzeln
  const by=new Map();rows.forEach(r=>{const p=(r.g.production||"–").trim();if(!by.has(p))by.set(p,[]);by.get(p).push(r)});
  const groups=[...by.entries()].map(([p,list])=>{list.sort((a,b)=>(a.g.date||"").localeCompare(b.g.date||""));
    return {p,list,first:list[0].g.date||"",last:list[list.length-1].g.date||"",tour:list.length>1||list.some(r=>r.g.kind==="tour")}})
    .sort((a,b)=>b.last.localeCompare(a.last));
  const venues=new Set(rows.map(r=>r.v.id)).size,tours=groups.filter(g=>g.tour).length,singles=groups.length-tours;
  const li=r=>`<li data-act="venueDetail" data-id="${esc(r.v.id)}"><span class="d">${r.g.date?fmtDate(r.g.date):"–"}</span><span class="v"><b>${esc(r.v.name)}</b><small>${esc(r.v.city)}</small></span></li>`;
  return `<div class="fempty" style="padding-bottom:6px">${rows.length}× zusammen gearbeitet · ${tours?`${tours} Tour${tours>1?"en":""}`:""}${tours&&singles?" · ":""}${singles?`${singles} Einzeljob${singles>1?"s":""}`:""} · ${venues} Venue${venues>1?"s":""}</div>
    <div class="sharedlist">${groups.map(gr=>gr.tour
      ?`<details class="sharedtour"><summary><span class="stic">${ic("ticket")}</span><span class="stt"><b>${esc(gr.p)}</b><small>${fmtRange(gr.first,gr.last)} · ${gr.list.length} Shows zusammen</small></span><span class="badge v">${gr.list.length}×</span></summary><ul class="tourlist">${gr.list.map(li).join("")}</ul></details>`
      :`<div class="sharedone" data-act="venueDetail" data-id="${esc(gr.list[0].v.id)}"><span class="stic">${ic("arena")}</span><span class="stt"><b>${esc(gr.p)}</b><small>${fmtDate(gr.first)} · ${esc(gr.list[0].v.name)}, ${esc(gr.list[0].v.city)}</small></span></div>`).join("")}</div>`;
}
function openFriendDetail(id){
  const f=friends.find(x=>x.other_id===id);const name=f?f.username:"?";
  const rows=[];for(const v of state.venues)for(const g of (v.gigs||[]))if((g.with||[]).some(c=>c.id===id))rows.push({v,g});
  rows.sort((a,b)=>(b.g.date||"").localeCompare(a.g.date||""));
  const venues=new Set(rows.map(r=>r.v.id)).size,prods=new Set(rows.map(r=>r.g.production)).size;
  openSheet(name,rows.length?`<div class="cityhead">${rows.length} gemeinsame Einsätze · ${venues} Venue${venues>1?"s":""} · ${prods} Produktion${prods>1?"en":""}</div>
    <ul class="tourlist">${rows.map(r=>`<li data-act="venueDetail" data-id="${esc(r.v.id)}"><span class="d">${r.g.date?fmtDate(r.g.date):"–"}</span><span class="v"><b>${esc(r.v.name)}</b><small>${esc(r.v.city)} · ${esc(r.g.production||"–")}</small></span></li>`).join("")}</ul>`
    :`<div class="empty"><b>Noch nichts zusammen eingetragen</b>Wähle ${esc(name)} beim nächsten Einsatz unter „Mit dabei“ aus.</div>`,"friend");
}
function refreshProdFields(mode){document.querySelectorAll("[data-prodfield]").forEach(el=>{const a=el.dataset.prodfield;const inp=el.querySelector("input:not([type=hidden])");
  const tmp=document.createElement("div");tmp.innerHTML=prodFieldHtml(a,mode,inp?inp.value:"");el.replaceWith(tmp.firstElementChild)})}
document.addEventListener("click",e=>{const b=e.target.closest("[data-pk]");if(!b)return;const el=b.closest("[data-prodfield]");if(!el)return;
  const inp=el.querySelector("input:not([type=hidden])");const tmp=document.createElement("div");tmp.innerHTML=prodFieldHtml(el.dataset.prodfield,b.dataset.pk,inp?inp.value:"");
  const n=tmp.firstElementChild;el.replaceWith(n);const ni=n.querySelector("input:not([type=hidden])");if(ni&&b.dataset.pk==="single"||ni&&!getCurrentTour())ni.focus()});
function renderTourNow(){const el=$("#tourNow");if(!el)return;const t=getCurrentTour();
  el.innerHTML=t?`<div class="tournow"><span>${ic("ticket")} Laufende Tour: <b>${esc(t)}</b></span><button class="btn sm" data-act="endTour">Tour vorbei</button></div>`:"";}
async function endTourDlg(){const t=getCurrentTour();if(!t)return;
  if(!await confirmDlg(`Tour „${t}“ beenden? Neue Einsätze fragen dann wieder nach der Produktion.`,"Tour beenden"))return;
  await setCurrentTour("");setTourCrew([]);
  if(typeof tsCongrats==="function"&&tsCongrats(t))return "share";
  toast("Tour beendet");}

let venueSort=lsGet("vt-vsort","count");
document.addEventListener("click",e=>{const b=e.target.closest("#vSort [data-sort]");if(!b)return;venueSort=b.dataset.sort;lsSet("vt-vsort",venueSort);renderVenues()});
let venuesDirty=false;
function renderVenues(){
  if(tab!=="venues"&&$("#venuesList").childElementCount){venuesDirty=true;return}
  venuesDirty=false;
  renderTourNow();
  const q=norm($("#qVenues").value);
  const all=state.venues;
  const totalGigs=all.reduce((a,v)=>a+(v.gigs||[]).length,0);
  const prods=new Set();all.forEach(v=>(v.gigs||[]).forEach(g=>g.production&&prods.add(g.production.trim())));
  const countries=new Set(all.filter(hasGigs).map(v=>v.country));
  $("#venueStats").innerHTML=all.length?`<div class="stat"><b>${all.filter(hasGigs).length}</b><span>Venues</span></div><div class="stat"><b>${totalGigs}</b><span>Einsätze</span></div><div class="stat"><b>${countries.size}</b><span>Länder</span></div><button class="stat click ${prodOpen?"open":""}" data-act="toggleProds"><b>${prods.size}</b><span>Produktionen</span></button>`:"";
  renderProdPanel();
  if(!all.length){$("#venuesList").innerHTML=`<div class="empty"><b>Noch keine Venues</b>Tippe unten rechts auf das lila <strong>+</strong> – dort trägst du deinen ersten Einsatz ein oder fügst eine ganze vergangene Tour auf einmal ein.<br><br><button class="btn v" onclick="openAddMenu()">+ Jetzt eintragen</button></div>`;return}
  const vs=all.filter(v=>!q||norm([v.name,v.city,v.country,v.notes,...venueAliases(v.name,v.city),...(v.gigs||[]).map(g=>g.production+" "+(g.note||""))].join(" ")).includes(q)
    ||fzScore(q,[v.name,v.city,v.country,...venueAliases(v.name,v.city),...formerOf(v)])<Infinity);
  if(!vs.length){$("#venuesList").innerHTML=`<div class="empty">Nichts gefunden.</div>`;return}
  const byC=new Map();vs.forEach(v=>{if(!byC.has(v.country))byC.set(v.country,[]);byC.get(v.country).push(v)});
  const az=venueSort==="az",cnt=l=>l.reduce((n,v)=>n+(v.gigs||[]).length,0);
  document.querySelectorAll("#vSort [data-sort]").forEach(b=>b.classList.toggle("on",b.dataset.sort===venueSort));
  $("#venuesList").innerHTML=(q||typeof dupHintHtml!=="function"?"":dupHintHtml())+[...byC.entries()].sort((a,b)=>az?a[0].localeCompare(b[0],"de"):(cnt(b[1])-cnt(a[1])||a[0].localeCompare(b[0],"de"))).map(([c,list])=>{
    list.sort((a,b)=>az?(a.name.localeCompare(b.name,"de")||a.city.localeCompare(b.city,"de")):((b.gigs||[]).length-(a.gigs||[]).length||a.name.localeCompare(b.name,"de")));
    const gigs=list.reduce((a,v)=>a+(v.gigs||[]).length,0);
    return `<details class="group" data-country="${esc(c)}" ${openCountries.has(c)||q?"open":""}><summary><span class="caret">▶</span><span class="t">${esc(c)}<small>${list.length} Venue${list.length>1?"s":""}</small></span><span class="badge v">${gigs}×</span></summary>
      <div class="items">${openCountries.has(c)||q?list.map(v=>venueRow(v,false)).join(""):""}</div></details>`}).join("");
  _vGroups=new Map([...byC.entries()]);
}
let _vGroups=new Map();
$("#venuesList").addEventListener("toggle",e=>{const d=e.target;if(!d.matches)return;
  if(d.matches("details.group")){d.open?openCountries.add(d.dataset.country):openCountries.delete(d.dataset.country);
    const it=d.querySelector(":scope > .items");if(d.open&&it&&!it.childElementCount){const l=_vGroups.get(d.dataset.country)||[];it.innerHTML=l.map(v=>venueRow(v,false)).join("")}}
  if(d.matches("details.venue"))d.open?openVenues.add(d.dataset.vid):openVenues.delete(d.dataset.vid);},true);

/* ---------- globale Klick-Aktionen ---------- */
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-act]");if(!b)return;
  const act=b.dataset.act,id=b.dataset.id;
  if(act==="toggleProds"){prodOpen=!prodOpen;renderVenues();return}
  if(act==="openTour"){openTour(b.dataset.p);return}
  if(act==="tourMap"){showTourOnMap(b.dataset.p);return}
  if(act==="tourCity"){openCity({city:b.dataset.city,country:b.dataset.country});return}
  if(act==="editPlace"){openPlaceForm(state.places.find(p=>p.id===id))}
  else if(act==="editVenue"){openVenueForm(state.venues.find(v=>v.id===id))}
  else if(act==="delVenue"){const v=state.venues.find(x=>x.id===id);if(!v)return; // nur eigene Venues stehen in der Liste
    const n=(v.gigs||[]).length;const dups=typeof dupOwnCandidates==="function"?dupOwnCandidates(v):[];
    if(!await confirmDlg(`Venue „${v.name}“ löschen?${n?` Damit verschwinden auch ${n===1?"der Einsatz":"alle "+n+" Einsätze"} dort.`:""}${n&&dups.length?` Tipp: Ist es eine doppelte Venue, nimm lieber „Zusammenführen“ oben im Venues-Tab – dann bleiben die Einsätze erhalten.`:""}`))return;
    removeVenueUndoable(v)}
  else if(act==="visit"){const p=state.places.find(x=>x.id===id);if(!p)return;const n={...p,visits:(+p.visits||1)+1,lastVisit:today()};try{await save("places",n);toast(`${p.name}: ${n.visits}× dort`)}catch(_){}}
  else if(act==="newPlaceIn"&&currentCity){const g=currentCity;openPlaceForm(null,g)}
  else if(act==="newVenueIn"&&currentCity){const g=currentCity;openVenueForm(null,g)}
  else if(act==="openHelp"){openHelp()}
  else if(act==="openRecap"){closeSheet();openRecap()}
  else if(act==="fbCancel"){closeSheet()}
  else if(act==="fbInbox"){openFeedbackInbox()}
  else if(act==="openOnboard"){closeSheet();showOnboarding()}
  else if(act==="endTour"){const wasProfile=sheetMode==="profile";const r=await endTourDlg();if(wasProfile&&r!=="share"&&sheetMode==="profile")openProfile(state.user.id)}
  else if(act==="startTourDlg"){openSheet("Laufende Tour",`<form id="stf"><label class="f">Name der Tour</label><input class="in" name="t" list="prodList" placeholder="z. B. Let's Dance Tour 2026" required autocomplete="off">
      <p class="pfhint">Die Tour steht dann bei jedem neuen Eintrag schon drin und deine Freunde sehen in deinem Profil, dass du unterwegs bist.</p>
      <div class="formbtns"><button type="button" class="btn" data-act="backProfile">Abbrechen</button><button class="btn v" type="submit">Tour starten</button></div></form>`,"form");
    $("#stf").onsubmit=async ev=>{ev.preventDefault();const t=$("#stf").t.value.trim();if(!t)return;await setCurrentTour(t);toast("Gute Tour!");openProfile(state.user.id)}}
  else if(act==="editCrew"){openCrewEdit(id,b.dataset.gid,null)}
  else if(act==="gigEdit"){openGigEdit(id,b.dataset.gid)}
  else if(act==="vnoteEdit"){const v=state.venues.find(x=>x.id===id);if(v)venueNoteEdit(b,v)}
  else if(act==="multiGig"){openMultiGig(id)}
  else if(act==="tourAddShow"){const p=allProductions().find(x=>x.name===b.dataset.p);if(!p)return;
    openVenueForm(null,null,null,{_gdate:p.last?addDays(p.last,1):today(),_gprod:p.name,_kind:"tour",_fixed:true,_crew:[]})}
  else if(act==="tourCrew"){openCrewEdit(null,null,b.dataset.p)}
  else if(act==="prodEdit"){openProdEdit(b.dataset.p)}
  else if(act==="prodDel"){deleteProduction(b.dataset.p)}
  else if(act==="changeName"){openNameSheet(false)}
  else if(act==="changelog"){openChangelog()}
  else if(act==="openFeedTab"){closeSheet();setTab("friends")}
  else if(act==="openFriends"){openFriends()}
  else if(act==="shareInvite"){shareInvite()}
  else if(act==="inviteQR"){showInviteQR()}
  else if(act==="qrSave"){saveInviteQR()}
  else if(act==="openImport"){impText="";impTour="";impOpts={...impOpts,prod:"",crew:[]};if(typeof tpSkipped!=="undefined")tpSkipped=[];openImport()}
  else if(act==="tourImport"){impText="";impTour=b.dataset.p||"";impOpts={...impOpts,prod:impTour,kind:"tour",crew:[]};if(typeof tpSkipped!=="undefined")tpSkipped=[];openImport()}
  else if(act==="quickNew"){openVenueForm(null,null,null,{_gdate:addDays(today(),-1),_kind:"single"})}
  else if(act==="impParse"){parseImport()}
  else if(act==="impBack"){openImport()}
  else if(act==="impExample"){const t=$("#impLines");if(t){t.value="14.03.2025 Hamburg – Barclays Arena\n15.03.2025 Berlin, Uber Arena\nMo 17. März 2025 Köln LANXESS arena\n19.03. München · Olympiahalle";t.focus();toast("Jetzt auf „Termine erkennen“ tippen")}}
  else if(act==="impFlip"){const flip=impFmtUsed==="mdy"?"dmy":"mdy";const y=new Date().getFullYear();
    importRows.forEach(r=>{if(r.skip)return;const d=parseDateIn(r.line,+r.date.slice(0,4)||y,flip);if(d)r.date=d.date});impFmtUsed=flip;impFmt=flip;renderImport()}
  else if(act==="impSave"){saveImport()}
  else if(act==="editProfile"){openProfileEdit()}
  else if(act==="backProfile"){openProfile(state.user.id)}
  else if(act==="deleteAccount")openDeleteAccount();
  else if(act==="renameOther"){const c=state.catalog.find(x=>x.id===id);if(c)openRenameVenue(c,()=>openOtherVenue(c))}
  else if(act==="renameOwn"){const v=state.venues.find(x=>x.id===id);if(v)openRenameVenue(v,()=>openVenueForm(v))}
  else if(act==="trackOther"){const c=state.catalog.find(x=>x.id===id);if(c)openTrackForm({kind:"osm",o:{name:c.name,lat:c.lat,lng:c.lng,address:c.address||"",city:c.city||"",country:c.country||"",cat:true},d:0},null)}
  else if(act==="addGig"){
    const box=b.closest(".addgig");const v=state.venues.find(x=>x.id===id);if(!v)return;
    const date=box.querySelector('[data-f="date"]').value,production=box.querySelector('[data-f="production"]').value.trim(),note=box.querySelector('[data-f="note"]').value.trim();
    if(!production){toast("Bitte die Produktion eintragen");box.querySelector('[data-f="production"]').focus();return}
    openVenues.add(v.id);
    const kind=prodKind(box);
    const crew=readCrew(box);
    const days=gigDays(date,(box.querySelector('[data-f="date2"]')||{}).value);if(days===null){toast("„bis“ muss nach dem Startdatum liegen (max. 31 Tage)");return}
    const add=days.filter(d=>!(v.gigs||[]).some(g=>g.date===d&&g.production===production)).map(d=>({id:uid(),date:d,production,note,kind,with:crew}));
    if(!add.length){toast("Diesen Einsatz gibt es schon");return}
    const n={...v,gigs:[...(v.gigs||[]),...add]};
    afterGigSaved(kind,production,crew,add[add.length-1].date);
    try{await save("venues",n);notifyCrew(n,add[0]);toast(`${v.name}: ${add.length>1?add.length+" Tage eingetragen · ":""}jetzt ${n.gigs.length}×`)}catch(_){}
  }
  else if(act==="delGig"){
    const v=state.venues.find(x=>x.id===id);if(!v)return;
    try{await removeGigUndoable(v,b.dataset.gid)}catch(_){}
  }
});

/* ---------- Formular: Ort ---------- */
const hasStreet=a=>/\p{L}{3,}/u.test(String(a||"")); // Straßenname (in jeder Schrift, auch Kyrillisch/Griechisch/Japanisch), nicht nur PLZ
const exactPoint=f=>f.lat!=null&&isFinite(f.lat)&&(f.coordSrc==="geo"||f.coordSrc==="pick"||f.coordSrc==="here");
function coordHtml(f){if(f.lat!=null&&isFinite(f.lat)&&(f.coordSrc==="list"||(!f.updatedAt&&!exactPoint(f))))return `<span class="no">Nur Stadtmitte – bitte „Genau finden“ oder „Auf Karte“</span>`;
  return f.lat!=null&&isFinite(f.lat)?`<span class="ok">✓ Auf der Karte</span><span style="color:var(--muted)">${(+f.lat).toFixed(3)}, ${(+f.lng).toFixed(3)}</span>`:`<span class="no">Noch kein Kartenpunkt</span>`}
function fillCityLists(){
  const seen=new Set();let h="";
  const add=(c,co)=>{const k=norm(c);if(!c||seen.has(k))return;seen.add(k);h+=`<option value="${esc(c)}">${esc(co||"")}</option>`};
  [...state.places,...state.venues].forEach(x=>add(x.city,x.country));GAZ.forEach(g=>add(g.city,g.country));
  $("#cityList").innerHTML=h;
  const prods=new Set();state.venues.forEach(v=>(v.gigs||[]).forEach(g=>g.production&&prods.add(g.production.trim())));
  $("#prodList").innerHTML=[...prods].sort().map(p=>`<option value="${esc(p)}">`).join("");
}
function wireCityFields(form,f){
  const cityIn=form.querySelector('[name="city"]'),countryIn=form.querySelector('[name="country"]'),co=form.querySelector(".coord .st");
  const upd=()=>{co.innerHTML=coordHtml(f)};
  cityIn.addEventListener("input",()=>{const m=findCity(cityIn.value);
    // Standort-Punkt („Ich bin gerade hier“) gilt nur für die Stadt, in der man steht
    if(f.coordSrc==="here"){const a=norm(cityIn.value),b=norm(f._hereCity||"");if(!(a&&b&&(a===b||a.includes(b)||b.includes(a)))){f.coordSrc=undefined;f.lat=null;f.lng=null}}
    if(m&&f.coordSrc!=="geo"&&f.coordSrc!=="pick"){f.lat=m.lat;f.lng=m.lng;f.coordSrc="list";}if(m){if(!countryIn.value||countryIn.dataset.auto==="1"){countryIn.value=m.country;countryIn.dataset.auto="1"}}
    else if(f.coordSrc!=="pick"&&f.coordSrc!=="geo"){f.lat=null;f.lng=null}
    upd()});
  countryIn.addEventListener("input",()=>countryIn.dataset.auto="0");
  form.querySelector('[data-pick]').onclick=()=>{
    const snapshot=readForm(form);snapshot._kind=prodKind(form);snapshot._crew=readCrew(form).map(c=>c.id);
    startPick(pt=>{
      if(pt){
        f.lat=pt.lat;f.lng=pt.lng;f.coordSrc="pick";
        if(pt.city&&!snapshot.city.trim())snapshot.city=pt.city;
        if(pt.country&&!(snapshot.country||"").trim())snapshot.country=pt.country;
        if(pt.address&&snapshot.address!==undefined&&!hasStreet(snapshot.address))snapshot.address=pt.address;
        toast("Punkt gesetzt"+(pt.city?" – "+pt.city:""));
      }
      Object.assign(f,snapshot,{lat:f.lat,lng:f.lng}); form._reopen(f) },snapshot.city,snapshot.country);
  };
  const geoBtn=form.querySelector('[data-geo]'),geoBox=form.querySelector('.georesults');
  geoBtn.onclick=async()=>{
    const v=readForm(form);const q=[v.name,v.address,v.city,v.country].filter(x=>x&&x.trim()).join(", ");
    if(!q){toast("Erst Name oder Stadt eingeben");return}
    geoBtn.disabled=true;geoBtn.textContent="Suche …";
    try{
      let r=await geocode(q);
      if(!r.length&&v.name&&v.city)r=await geocode(v.name+" "+v.city);
      geoBox.innerHTML=r.length?r.map((x,i)=>`<button type="button" class="geo-item" data-i="${i}"><b>${esc(x.name||x.city)}</b><small>${esc(x.label)}</small></button>`).join(""):`<div class="hint">Nichts gefunden – setz den Punkt einfach auf der Karte.</div>`;
      geoBox.querySelectorAll("[data-i]").forEach(btn=>btn.onclick=()=>{const x=r[+btn.dataset.i];
        f.lat=x.lat;f.lng=x.lng;f.coordSrc="geo";
        const ai=form.querySelector('[name="address"]');if(ai&&!hasStreet(ai.value)&&x.address)ai.value=x.address;if(ai)ai.classList.remove("err");
        if(!cityIn.value.trim()&&x.city)cityIn.value=x.city;
        if(!countryIn.value.trim()&&x.country)countryIn.value=x.country;
        geoBox.innerHTML="";upd();toast("Genau gefunden");});
    }catch(_){geoBox.innerHTML=`<div class="hint">Suche gerade nicht möglich (offline?).</div>`}
    finally{geoBtn.disabled=false;geoBtn.innerHTML=ic("search")+" Genau finden"}
  };
  upd();
}
// Vorschläge aus Verzeichnis & Kollegen-Venues beim Tippen des Namens
function wireNameSuggest(form,f){
  const inp=form.querySelector('[name="name"]'),box=form.querySelector(".namesug");if(!inp||!box)return;
  let tok=0,timer=null;
  const pick=c=>{f._existing=c._own?c.id:null;
    const set=(n,v)=>{const el=form.querySelector(`[name="${n}"]`);if(el&&v)el.value=v};
    set("name",c.name);set("country",c.country);set("address",c.address);
    if(c.lat!=null){f.lat=c.lat;f.lng=c.lng;f.coordSrc="geo"}box.innerHTML="";
    const ci=form.querySelector('[name="city"]');if(ci&&c.city){ci.value=c.city;ci.dispatchEvent(new Event("input"))}
    toast(c._own?"Deine Venue – der Einsatz wird dort eingetragen":"Venue übernommen")};
  const draw=(hits,loading)=>{
    box.innerHTML=(hits.some(c=>!c._online)?`<div class="sughead">Gibt es schon? Dann bitte antippen statt neu anlegen:</div>`:"")+hits.map((c,i)=>`<button type="button" class="geo-item" data-sug="${i}"><b>${esc(c.name)}${c._own?` <span class="owntag">deine Venue · ${(c.gigs||[]).length}×</span>`:c._online?` <span class="owntag web">online</span>`:""}</b><small>${esc([c._was,c.address,c.city,c.country].filter(Boolean).join(" · "))}</small></button>`).join("")
      +(loading?`<div class="sugload">Suche auch online …</div>`:"");
    box.querySelectorAll("[data-sug]").forEach(b=>b.onclick=()=>pick(hits[+b.dataset.sug]))};
  inp.addEventListener("input",()=>{f._existing=null;const raw=inp.value.trim(),q=norm(raw);const my=++tok;clearTimeout(timer);
    if(q.length<3){box.innerHTML="";return}
    // auch „Stadthalle Wien“ → „Wiener Stadthalle“: jedes eingegebene Wort muss (als Wortanfang) vorkommen
    const was=c=>{if(norm(c.name+" "+c.city).includes(q))return "";const a=venueAliases(c.name,c.city).find(x=>norm(x).includes(q));return a?`früher: ${a}`:""};
    const sc=c=>fzScore(q,[c.name,c.city,...venueAliases(c.name,c.city),...altOf(c)]);
    // jede Venue nur einmal bewerten (nicht bei jedem Vergleich im Sortieren erneut)
    const rank=(list,n)=>list.map(c=>[c,sc(c)]).filter(x=>x[1]<Infinity).sort((a,b)=>a[1]-b[1]).slice(0,n).map(x=>x[0]);
    const own=rank(state.venues,4).map(v=>({...v,_own:true,_was:was(v)}));
    const hits=[...own,...rank(otherVenues(),5-Math.min(own.length,3)).map(c=>({...c,_was:was(c)}))];
    const online=q.length>=4&&hits.length<4;draw(hits,online);if(!online)return;
    // Hallen, die die App noch nicht kennt (z. B. im Ausland), online suchen
    timer=setTimeout(async()=>{
      const city=(form.querySelector('[name="city"]')||{}).value||"";let r=[];
      try{r=await geocode(raw+(city.trim()&&!norm(raw).includes(norm(city))?" "+city.trim():""))}catch(_){}
      if(my!==tok)return;
      const add=r.filter(g=>g.name&&!/^\d+\w?$/.test(g.name)&&!hits.some(h=>h.lat!=null&&distKm(h,g)<0.3))
        .filter((g,i,arr)=>arr.findIndex(x=>norm(x.name+x.city)===norm(g.name+g.city))===i).slice(0,4)
        .map(g=>({name:g.name,city:g.city,country:g.country,address:g.address,lat:g.lat,lng:g.lng,_online:true}));
      draw([...hits,...add],false);
      if(!hits.length&&!add.length)box.innerHTML=`<div class="sugload">Nichts gefunden – einfach Name, Stadt und Land eintragen und „Genau finden“ tippen.</div>`;
    },500);
  });
}
function readForm(form){const o={};form.querySelectorAll("[name]").forEach(i=>o[i.name]=i.value);return o}

function openPlaceForm(p,cityPreset,carry){
  const isNew=!p;
  const f=p?{...p}:{id:uid(),cat:"hotel",name:"",city:cityPreset?cityPreset.city:"",country:cityPreset?cityPreset.country:"",address:"",rating:0,again:"",notes:"",lastVisit:today(),visits:1,lat:null,lng:null,createdAt:Date.now()};
  if(isNew&&cityPreset){const m=findCity(cityPreset.city);if(m){f.lat=m.lat;f.lng=m.lng}}
  if(isNew&&carry){f.name=carry.name||"";f.address=carry.address||"";f.notes=carry.notes||"";if(carry.lat!=null){f.lat=carry.lat;f.lng=carry.lng;f.coordSrc=carry.coordSrc||"pick";if(carry.hereCity!=null)f._hereCity=carry.hereCity}}
  fillCityLists();
  const render=()=>{
    openSheet(isNew?"Neuer Ort":"Ort bearbeiten",`<form id="pf" autocomplete="off">
      <label class="f">Kategorie</label>
      <div class="catpick">${Object.entries(CATS).map(([k,c])=>`<button type="button" data-c="${k}" class="${f.cat===k?"on":""}">${c.icon} ${c.label}</button>`).join("")}${isNew?`<button type="button" data-venue style="border-color:rgba(155,107,255,.35);color:var(--vtext)">${ic("mic")} Venue</button>`:""}</div>
      <label class="f">Name *</label><input class="in" name="name" value="${esc(f.name)}" placeholder="z. B. Motel One Hauptbahnhof" required>
      <div class="row"><div><label class="f">Stadt *</label><input class="in" name="city" list="cityList" value="${esc(f.city)}" placeholder="Stadt" required></div>
      <div><label class="f">Land</label><input class="in" name="country" value="${esc(f.country)}" placeholder="Land"></div></div>
      <div class="coord"><span class="st"></span><button type="button" class="btn" data-geo>${ic("search")} Genau finden</button><button type="button" class="btn" data-pick>${ic("pin")} Auf Karte</button></div><div class="georesults"></div>
      <label class="f">Adresse / Lage</label><input class="in" name="address" value="${esc(f.address)}" placeholder="optional, z. B. Straße oder 'neben der Halle'">
      <label class="f">Bewertung</label><div class="starpick">${[1,2,3,4,5].map(i=>`<button type="button" data-s="${i}" class="${i<=f.rating?"on":""}">★</button>`).join("")}</div>
      <label class="f">Würde ich wieder hingehen?</label>
      <div class="seg">${[["ja",ic("thumbup")+" Ja"],["","– offen"],["nein",ic("thumbdown")+" Nein"]].map(([v,l])=>`<button type="button" data-a="${v}" class="${(f.again||"")===v?"on":""}">${l}</button>`).join("")}</div>
      <div class="row"><div><label class="f">Zuletzt dort</label><input class="in" type="date" name="lastVisit" value="${esc(f.lastVisit||"")}"></div>
      <div><label class="f">Wie oft</label><input class="in" type="number" min="1" name="visits" value="${esc(f.visits||1)}"></div></div>
      <label class="f">Bemerkungen</label><textarea class="in" name="notes" placeholder="Was war gut/schlecht? Was hast du dort gemacht? Tipps fürs nächste Mal …">${esc(f.notes)}</textarea>
      <div class="formbtns">${isNew?"":`<button type="button" class="btn danger" data-del>Löschen</button>`}<button type="submit" class="btn primary">Speichern</button></div>
    </form>`);
    const form=$("#pf");form._reopen=nf=>{Object.assign(f,nf);render()};
    form.querySelectorAll("[data-c]").forEach(b=>b.onclick=()=>{f.cat=b.dataset.c;form.querySelectorAll("[data-c]").forEach(x=>x.classList.toggle("on",x===b))});
    form.querySelectorAll("[data-s]").forEach(b=>b.onclick=()=>{const v=+b.dataset.s;f.rating=f.rating===v?0:v;form.querySelectorAll("[data-s]").forEach(x=>x.classList.toggle("on",+x.dataset.s<=f.rating))});
    form.querySelectorAll("[data-a]").forEach(b=>b.onclick=()=>{f.again=b.dataset.a;form.querySelectorAll("[data-a]").forEach(x=>x.classList.toggle("on",x===b))});
    const vb=form.querySelector("[data-venue]");if(vb)vb.onclick=()=>{const v=readForm(form);
      const pre={city:v.city.trim(),country:v.country.trim()};openVenueForm(null,pre.city?pre:null,{name:v.name,address:v.address,notes:v.notes,lat:f.lat,lng:f.lng})};
    wireCityFields(form,f);
    const del=form.querySelector("[data-del]");if(del)del.onclick=async()=>{if(!await confirmDlg(`„${f.name}“ wirklich löschen?`))return;try{await remove("places",f.id);closeSheet();toast("Gelöscht")}catch(_){}};
    form.onsubmit=async ev=>{ev.preventDefault();const v=readForm(form);
      const out={...f,...v,name:v.name.trim(),city:v.city.trim(),country:v.country.trim(),visits:Math.max(1,parseInt(v.visits)||1)};
      if(!out.name||!out.city){toast("Name und Stadt sind Pflicht");return}
      if(out.lat==null&&!isNew){const m=findCity(out.city);if(m){out.lat=m.lat;out.lng=m.lng}}
      try{await save("places",out);toast(out.lat==null?"Gespeichert – ohne Kartenpunkt":"Gespeichert");
        if(currentCity&&norm(currentCity.city)===norm(out.city)){openCity(currentCity)}else closeSheet()}catch(_){}
    };
  };
  render();
}

/* ---------- Formular: Venue ---------- */
function openVenueForm(v,cityPreset,carry,pre){
  const isNew=!v;
  const f=v?{...v}:{id:uid(),name:"",city:cityPreset?cityPreset.city:"",country:cityPreset?cityPreset.country:"",address:"",notes:"",gigs:[],lat:null,lng:null,createdAt:Date.now()};
  if(isNew&&pre)Object.assign(f,pre); // Schnell-Eintrag: Datum, Produktion, Mit dabei vom letzten Eintrag
  if(isNew&&cityPreset){const m=findCity(cityPreset.city);if(m){f.lat=m.lat;f.lng=m.lng}}
  if(isNew&&carry){f.name=carry.name||"";f.address=carry.address||"";f.notes=carry.notes||"";if(carry.lat!=null){f.lat=carry.lat;f.lng=carry.lng;f.coordSrc=carry.coordSrc||"pick";if(carry.hereCity!=null)f._hereCity=carry.hereCity}}
  fillCityLists();
  const render=()=>{
    openSheet(isNew?(f._fixed?"Show hinzufügen":pre?"Nächster Einsatz":"Neue Venue"):"Venue bearbeiten",`<form id="vf" autocomplete="off">
      ${isNew&&SHOW_PLACES?`<label class="f">Kategorie</label><div class="catpick"><button type="button" data-back>${ic("pin")} Anderer Ort …</button><button type="button" class="on" style="background:var(--venue);border-color:var(--vtext)">${ic("mic")} Venue</button></div>`:""}
      <label class="f">Name der Venue *</label><input class="in" name="name" value="${esc(f.name)}" placeholder="z. B. Olympiahalle" required autocomplete="off"><div class="namesug"></div>
      ${isNew?`<p class="hint vhint">Nur den Ort eintragen – Festivals sind Produktionen (außer große Festivals ohne feste Venue).</p>`:""}
      ${!isNew?(renameNote(f.id)||`<button type="button" class="vren-link" data-act="renameOwn" data-id="${esc(f.id)}">Halle hat offiziell einen neuen Namen? Für alle melden</button>`):""}
      <div class="row"><div><label class="f">Stadt *</label><input class="in" name="city" list="cityList" value="${esc(f.city)}" placeholder="Stadt" required></div>
      <div><label class="f">Land *</label><input class="in" name="country" value="${esc(f.country)}" placeholder="Land" required></div></div>
      <div class="coord"><span class="st"></span><button type="button" class="btn" data-geo>${ic("search")} Genau finden</button><button type="button" class="btn" data-pick>${ic("pin")} Auf Karte</button></div><div class="georesults"></div>
      <label class="f">Adresse${isNew?" *":""}</label><input class="in" name="address" value="${esc(f.address||"")}" placeholder="${isNew?"Straße und Hausnummer – oder oben „Genau finden“ tippen":"Straße und Hausnummer"}">
      ${isNew?`<div class="row"><div><label class="f">Datum</label><input class="in" type="date" name="_gdate" value="${esc(f._gdate||today())}"></div><div><label class="f">bis <small>(mehrere Tage)</small> <span class="dinfo" id="vfDays"></span></label><input class="in" type="date" name="_gdate2" value=""></div></div><label class="f">Produktion / Tour</label>${prodFieldHtml('name="_gprod"',f._fixed?"fixed":f._kind,f._gprod)}<label class="f">${ic("users")} Mit dabei</label>${crewFieldHtml(f._crew)}`:""}
      <label class="f">Notizen zur Venue</label><textarea class="in" name="notes" placeholder="Ladezone, Catering, Backstage, Parken, Ansprechpartner …">${esc(f.notes||"")}</textarea>
      <div class="formbtns">${isNew?`<button type="submit" class="btn" data-next>Speichern &amp; nächster</button>`:`<button type="button" class="btn danger" data-del>Löschen</button>`}<button type="submit" class="btn v">Speichern</button></div>
    ${isNew&&f._existing?`<div class="pfhint" style="text-align:center">Wird bei deiner Venue „${esc(f.name)}“ eingetragen.</div>`:""}
    </form>`);
    const form=$("#vf");wireDateRange(form,'[name="_gdate"]','[name="_gdate2"]',"#vfDays");form._reopen=nf=>{Object.assign(f,nf);render()};
    const bk=form.querySelector("[data-back]");if(bk)bk.onclick=()=>{const v=readForm(form);openPlaceForm(null,v.city.trim()?{city:v.city.trim(),country:v.country.trim()}:null,{name:v.name,address:v.address,notes:v.notes,lat:f.lat,lng:f.lng})};
    wireCityFields(form,f);
    if(isNew)wireNameSuggest(form,f);
    const del=form.querySelector("[data-del]");if(del)del.onclick=async()=>{if(!await confirmDlg(`Venue „${f.name}“ mit allen ${(f.gigs||[]).length} Einsätzen löschen?`))return;closeSheet();removeVenueUndoable(state.venues.find(x=>x.id===f.id)||f)};
    let goNext=false;const nb=form.querySelector("[data-next]");if(nb)nb.onclick=()=>{goNext=true};
    form.onsubmit=async ev=>{ev.preventDefault();const val=readForm(form);const next=goNext;goNext=false;
      const days=gigDays(val._gdate,val._gdate2);if(days===null){toast("„bis“ muss nach dem Startdatum liegen (max. 31 Tage)");return}
      const nextPre=()=>({_gdate:addDays(days[days.length-1]||val._gdate||today(),1),_gprod:(val._gprod||"").trim(),_kind:prodKind(form),_crew:readCrew(form).map(c=>c.id),_fixed:f._fixed});
      const after=(kind,prod,crew,date)=>{if(!f._fixed)afterGigSaved(kind,prod,crew,date)};
      const finish=()=>{if(f._fixed&&allProductions().some(p=>p.name===f._gprod))openTour(f._gprod);else closeSheet()};
      if(isNew&&!f._existing&&!exactPoint(f)){toast("Bitte die Halle genau auf der Karte setzen: „Genau finden“ oder „Auf Karte“");
        const c=form.querySelector(".coord");if(c){c.classList.add("err");setTimeout(()=>c.classList.remove("err"),2500)}
        const g=form.querySelector("[data-geo]");if(g&&!form.querySelector(".georesults").childElementCount)g.click();return}
      if(isNew&&!f._existing&&!hasStreet(val.address)){toast("Bitte die Adresse mit Straße eintragen – „Genau finden“ füllt sie meist automatisch");const a=form.querySelector('[name="address"]');if(a){a.classList.add("err");a.focus();a.addEventListener("input",()=>a.classList.remove("err"),{once:true})}return}
      // ähnliche Venue schon vorhanden (andere Schreibweise)? → nachfragen
      if(isNew&&!f._existing&&typeof dupCheckNew==="function"&&val.name.trim()){
        const r=await dupCheckNew({id:f.id,name:val.name.trim(),city:val.city.trim(),country:val.country.trim(),lat:f.lat,lng:f.lng});
        if(r===undefined)return;
        if(r&&r.own)f._existing=r.own.id;
        else if(r&&r.other){const c=r.other;val.name=c.name;val.city=c.city||val.city;val.country=c.country||val.country;if(!val.address&&c.address)val.address=c.address;if(c.lat!=null){f.lat=c.lat;f.lng=c.lng;f.coordSrc="geo"}}
      }
      // eigene, schon vorhandene Venue gewählt → nur Einsatz anhängen
      if(isNew&&f._existing){const ex=state.venues.find(x=>x.id===f._existing);const prod=(val._gprod||"").trim();
        if(ex){if(!prod){toast("Bitte die Produktion eintragen");return}
          const kind=prodKind(form),crew=readCrew(form);
          const add=days.filter(d=>!(ex.gigs||[]).some(g=>g.date===d&&g.production===prod)).map(d=>({id:uid(),date:d,production:prod,note:"",kind,with:crew}));
          if(!add.length){toast("Diesen Einsatz gibt es schon");return}
          const n={...ex,gigs:[...(ex.gigs||[]),...add]};const gig=add[0];
          try{await save("venues",n);if(gig.date>=addDays(today(),-10))notifyCrew(n,gig);after(kind,prod,crew,add[add.length-1].date);toast(`${ex.name}: ${add.length>1?add.length+" Tage eingetragen · ":""}jetzt ${n.gigs.length}×`);
            if(next)openVenueForm(null,null,null,nextPre());else finish()}catch(_){}
          return}}
      const out={...f,name:val.name.trim(),city:val.city.trim(),country:val.country.trim(),address:val.address.trim(),notes:val.notes};delete out._hereCity;
      if(out.coordSrc==="here"){const a=norm(out.city),b=norm(f._hereCity||"");if(a&&b&&(a===b||a.includes(b)||b.includes(a)))out.coordSrc="pick";else{out.lat=null;out.lng=null;delete out.coordSrc}}
      delete out._gprod;delete out._gdate;delete out._kind;delete out._crew;delete out._existing;delete out._fixed;delete out._gdate2;
      if(!out.name||!out.city||!out.country){toast("Name, Stadt und Land sind Pflicht");return}
      if(isNew&&val._gprod&&val._gprod.trim()){const kind=prodKind(form),crew=readCrew(form);out.gigs=days.map(d=>({id:uid(),date:d,production:val._gprod.trim(),note:"",kind,with:crew}));after(kind,val._gprod.trim(),crew,days[days.length-1])}
      if(out.lat==null){const m=findCity(out.city);if(m){out.lat=m.lat;out.lng=m.lng}}
      try{await save("venues",out);if(isNew&&(out.gigs||[]).length&&out.gigs[0].date>=addDays(today(),-10))notifyCrew(out,out.gigs[0]);openVenues.add(out.id);openCountries.add(out.country);toast(isNew&&!(out.gigs||[]).length?"Venue gespeichert – ohne Einsatz (keine Produktion eingetragen)":"Venue gespeichert");
        if(next&&isNew)openVenueForm(null,null,null,nextPre());
        else if(isNew&&f._fixed)finish();
        else if(currentCity&&norm(currentCity.city)===norm(out.city))openCity(currentCity);else closeSheet()}catch(_){}
    };
  };
  render();
}

/* ---------- Mehrere Einzeltermine in einer Venue auf einmal nachtragen ---------- */
let mgRows=[],mgVid=null;
let mgDraft=null; // Venue aus der App, die man selbst noch nicht hat (wird erst beim Speichern angelegt)
const mgVenue=()=>state.venues.find(x=>x.id===mgVid)||(mgDraft&&mgDraft.id===mgVid?mgDraft:null);
let mgMode="range";
function openMultiGig(vid,draft){
  if(draft){mgDraft=draft;vid=draft.id}else mgDraft=null;
  const v=state.venues.find(x=>x.id===vid)||mgDraft;if(!v)return;mgVid=vid;
  mgRows=[{date:"",production:""},{date:"",production:""},{date:"",production:""}];
  const prods=allProductions().map(p=>p.name).filter(n=>n!=="ohne Produktion");
  openSheet("Einsatz eintragen",`<div id="mg">
    <div class="trk-head"><div class="ico" style="background:#7b3fd11f">${ic("arena")}</div><div><b>${esc(v.name)}</b><small>${esc([v.address,v.city,v.country].filter(Boolean).join(", "))}${(v.gigs||[]).length?` · bisher ${(v.gigs||[]).length}×`:""}</small></div></div>
    <div class="seg mgmode" id="mgMode"><button type="button" data-mm="range" class="${mgMode==="range"?"on":""}">${ic("ticket")} Eine Produktion, mehrere Tage</button><button type="button" data-mm="rows" class="${mgMode==="rows"?"on":""}">${ic("inbox")} Mehrere Produktionen</button></div>
    <div id="mgRange" ${mgMode==="range"?"":"hidden"}>
      <div class="row"><div><label class="f">Datum</label><input class="in" type="date" id="mgFrom" value="${today()}"></div><div><label class="f">bis <small>(optional)</small></label><input class="in" type="date" id="mgTo" title="bis (mehrere Tage, optional)"></div></div><div class="dinfo" id="mgDinfo"></div>
      <label class="f">Produktion / Tour</label>${prodFieldHtml('name="mgprod"')}
    </div>
    <div id="mgList" ${mgMode==="rows"?"":"hidden"}>
      <p class="hint">Jeder Termin mit eigenem Datum und eigener Produktion – z. B. verschiedene Shows in derselben Halle. Leere Zeilen werden ignoriert.</p>
      <datalist id="mgProds">${prods.map(p=>`<option value="${esc(p)}">`).join("")}</datalist>
      <div id="mgRows"></div>
      <div class="formbtns" style="margin:6px 0 10px"><button type="button" class="btn" data-mg="add">${ic("plus")} Termin</button><button type="button" class="btn" data-mg="paste">${ic("inbox")} Liste einfügen</button></div>
      <div id="mgPaste" hidden><textarea class="in" id="mgText" rows="5" placeholder="12.03.2025 Musical X&#10;14.03.2025 Firmengala&#10;03/21/26 Konzert Y"></textarea>
        <div class="formbtns" style="margin-top:6px"><button type="button" class="btn sm v" data-mg="parse">Übernehmen</button></div></div>
      <label class="f">Art</label><div class="seg" id="mgKind"><button type="button" data-k="single" class="on">${ic("mic")} Einzeljob</button><button type="button" data-k="tour">${ic("ticket")} Tour</button></div>
    </div>
    <label class="f">${ic("users")} Mit dabei</label>${crewFieldHtml([])}
    <label class="f">Notiz (optional)</label><input class="in" id="mgNote" placeholder="z. B. Aufbau, Probe, Show">
    <div class="formbtns" style="margin-top:12px"><button type="button" class="btn" data-mg="cancel">Abbrechen</button><button type="button" class="btn v" data-mg="save">✓ Einsatz speichern</button></div>
  </div>`,"form");
  wireDateRange($("#mg"),"#mgFrom","#mgTo","#mgDinfo");
  $("#mgMode").onclick=e=>{const b=e.target.closest("[data-mm]");if(!b)return;mgMode=b.dataset.mm;
    $("#mgMode").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b));$("#mgRange").hidden=mgMode!=="range";$("#mgList").hidden=mgMode!=="rows";mgRender()};
  mgRender();
}
function mgRender(){
  const box=$("#mgRows");if(!box)return;
  box.innerHTML=mgRows.map((r,i)=>`<div class="mgrow" data-i="${i}"><input class="in" type="date" data-mf="date" value="${esc(r.date)}"><input class="in" data-mf="production" list="mgProds" placeholder="Produktion" value="${esc(r.production)}"><button type="button" class="mgdel" data-mg="del" aria-label="Zeile entfernen">✕</button></div>`).join("");
  const n=mgRows.filter(r=>r.date&&r.production.trim()).length;const s=document.querySelector('[data-mg="save"]');if(s)s.textContent=mgMode==="rows"&&n?`✓ ${n} Termin${n>1?"e":""} speichern`:"✓ Einsatz speichern";
}
document.addEventListener("input",e=>{const r=e.target.closest(".mgrow");if(!r)return;const i=+r.dataset.i;mgRows[i][e.target.dataset.mf]=e.target.value;
  const n=mgRows.filter(x=>x.date&&x.production.trim()).length;const s=document.querySelector('[data-mg="save"]');if(s)s.textContent=n?`✓ ${n} Termin${n>1?"e":""} speichern`:"✓ Einsatz speichern"});
document.addEventListener("click",async e=>{const b=e.target.closest("[data-mg]");if(!b)return;const a=b.dataset.mg;
  if(a==="add"){const l=mgRows[mgRows.length-1]||{date:"",production:""};mgRows.push({date:l.date?addDays(l.date,1):"",production:""});mgRender();
    const ins=$("#mgRows").querySelectorAll('[data-mf="production"]');ins[ins.length-1].focus()}
  else if(a==="del"){const i=+b.closest(".mgrow").dataset.i;mgRows.splice(i,1);if(!mgRows.length)mgRows.push({date:"",production:""});mgRender()}
  else if(a==="paste"){const p=$("#mgPaste");p.hidden=!p.hidden;if(!p.hidden)$("#mgText").focus()}
  else if(a==="parse"){const lines=$("#mgText").value.split(/\n/).map(x=>x.trim()).filter(Boolean);const y=new Date().getFullYear();const fmt=detectDateFmt(lines);let ok=0;
    const fallback="";
    mgRows=mgRows.filter(r=>r.date);
    for(const l of lines){const d=parseDateIn(l,y,fmt);if(!d)continue;const prod=(d.src||l).replace(d.raw," ").replace(/^[\s–—\-|,:;]+|[\s–—\-|,:;]+$/g,"").trim();mgRows.push({date:d.date,production:prod||fallback});ok++}
    if(!mgRows.length)mgRows.push({date:"",production:fallback});
    mgRender();$("#mgPaste").hidden=true;$("#mgText").value="";toast(ok?`${ok} Termin${ok>1?"e":""} übernommen`:"Kein Datum erkannt")}
  else if(a==="cancel"){const v=state.venues.find(x=>x.id===mgVid);closeSheet();if(v)openVenueDetail(v.id)}
  else if(a==="save"){const v=mgVenue();if(!v)return;
    const crew=readCrew($("#mg"));const note=($("#mgNote")||{value:""}).value.trim();let kind,rows;
    if(mgMode==="range"){
      const pi=$("#mg").querySelector('[name="mgprod"]');const p=(pi&&pi.value||"").trim();if(!p){toast("Bitte die Produktion eintragen");if(pi&&pi.type!=="hidden")pi.focus();return}
      const days=gigDays($("#mgFrom").value,$("#mgTo").value);if(days===null){toast("„bis“ muss nach dem Startdatum liegen (max. 31 Tage)");return}
      kind=prodKind($("#mgRange"));rows=days.map(d=>({date:d,production:p}));
    }else{
      kind=($("#mgKind .on")||{dataset:{k:"single"}}).dataset.k;
      rows=mgRows.filter(r=>r.date&&r.production.trim());if(!rows.length){toast("Bitte mindestens ein Datum mit Produktion eintragen");return}}
    const add=[];for(const r of rows){const p=r.production.trim();if((v.gigs||[]).some(g=>g.date===r.date&&g.production===p)||add.some(g=>g.date===r.date&&g.production===p))continue;
      add.push({id:uid(),date:r.date,production:p,note,kind,with:crew})}
    if(add.length)afterGigSaved(kind,add[0].production,crew,add[add.length-1].date);
    if(!add.length){toast("Diese Termine gibt es schon");return}
    b.disabled=true;b.textContent="Speichere …";
    try{const n={...v,gigs:[...(v.gigs||[]),...add]};await save("venues",n);mgDraft=null;
      const recent=add.filter(g=>g.date>=addDays(today(),-10));if(crew.length&&recent.length)notifyCrew(n,recent[0]); // mehrere Tage = eine Benachrichtigung
      openVenues.add(v.id);closeSheet();toast(`${v.name}: ${add.length} Termin${add.length>1?"e":""} eingetragen · jetzt ${n.gigs.length}×`)}
    catch(_){b.disabled=false;b.textContent="Speichern"}}
  else if(e.target.closest("#mgKind [data-k]")){}
});
document.addEventListener("click",e=>{const b=e.target.closest("#mgKind [data-k]");if(!b)return;$("#mgKind").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b))});

/* ---------- Einzelnen Einsatz bearbeiten (Datum, Halle, Produktion, Notiz) ---------- */
function openGigEdit(vid,gid){
  const v=state.venues.find(x=>x.id===vid);const g=v&&(v.gigs||[]).find(x=>x.id===gid);if(!g){toast("Einsatz nicht gefunden");return}
  const back=currentTour&&$("#sheet").classList.contains("on")?currentTour:null;
  const vs=[...state.venues].sort((a,b)=>(a.city||"").localeCompare(b.city||"","de")||a.name.localeCompare(b.name,"de"));
  const prods=allProductions().map(p=>p.name).filter(n=>n!=="ohne Produktion");
  openSheet("Einsatz bearbeiten",`<form id="ge" autocomplete="off">
    <label class="f">Datum</label><input class="in" type="date" name="date" value="${esc(g.date||"")}" required>
    <label class="f">Halle</label><select class="in" name="vid">${vs.map(x=>`<option value="${esc(x.id)}" ${x.id===vid?"selected":""}>${esc(x.city)} · ${esc(x.name)}</option>`).join("")}</select>
    <label class="f">Produktion / Tour</label><input class="in" name="production" list="geProds" value="${esc(g.production||"")}" required>
    <datalist id="geProds">${prods.map(p=>`<option value="${esc(p)}">`).join("")}</datalist>
    <div class="seg" id="geKind" style="margin-top:6px"><button type="button" data-k="tour" class="${g.kind!=="single"?"on":""}">${ic("ticket")} Tour</button><button type="button" data-k="single" class="${g.kind==="single"?"on":""}">${ic("mic")} Einzeljob</button></div>
    <label class="f">Notiz</label><input class="in" name="note" value="${esc(g.note||"")}" placeholder="optional">
    <div class="formbtns"><button type="button" class="btn danger" data-del>Löschen</button><button type="button" class="btn" data-cancel>Abbrechen</button><button type="submit" class="btn v">Speichern</button></div>
  </form>`,"form");
  const form=$("#ge");
  $("#geKind").onclick=e=>{const b=e.target.closest("[data-k]");if(!b)return;$("#geKind").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b))};
  const done=()=>{if(back&&allProductions().some(p=>p.name===back))openTour(back);else closeSheet()};
  form.querySelector("[data-cancel]").onclick=done;
  form.querySelector("[data-del]").onclick=async()=>{done();try{await removeGigUndoable(v,gid)}catch(_){}};
  form.onsubmit=async e=>{e.preventDefault();const val=readForm(form);
    const date=val.date,production=(val.production||"").trim();if(!date||!production){toast("Datum und Produktion sind Pflicht");return}
    const kind=($("#geKind .on")||{dataset:{k:"tour"}}).dataset.k;
    const ng={...g,date,production,note:(val.note||"").trim(),kind};
    const target=state.venues.find(x=>x.id===val.vid)||v;
    if(target.id!==v.id&&(target.gigs||[]).some(x=>x.date===date&&x.production===production)){toast("Diesen Einsatz gibt es dort schon");return}
    try{
      if(target.id===v.id)await save("venues",{...v,gigs:v.gigs.map(x=>x.id===gid?ng:x)});
      else{await save("venues",{...target,gigs:[...(target.gigs||[]),ng]});const cur=state.venues.find(x=>x.id===v.id)||v;await save("venues",{...cur,gigs:(cur.gigs||[]).filter(x=>x.id!==gid)})}
      toast("Gespeichert");done();
    }catch(_){toast("Speichern fehlgeschlagen")}
  };
}

/* ---------- Produktion bearbeiten (Name, Tour/Einzeljob) ---------- */
function openProdEdit(name){
  const refs=tourGigRefs(name);if(!refs.length)return;
  const isTour=refs.length>1||refs.some(r=>r.g.kind==="tour");
  const others=allProductions().map(p=>p.name).filter(n=>n!==name&&n!=="ohne Produktion");
  openSheet("Produktion bearbeiten",`<form id="pe" autocomplete="off">
    <div class="cityhead">${refs.length} Einsätze · ${fmtRange(refs.map(r=>r.g.date).sort()[0],refs.map(r=>r.g.date).sort().pop())}</div>
    <label class="f">Name</label><input class="in" name="n" value="${esc(name)}" list="prodListOther" required maxlength="120">
    <datalist id="prodListOther">${others.map(o=>`<option value="${esc(o)}">`).join("")}</datalist>
    <div class="pfhint" id="peHint">Heißt die Produktion schon anders? Gib den Namen einer bestehenden Produktion ein, dann werden beide zusammengelegt.</div>
    <label class="f">Art</label>
    <div class="seg" id="peKind"><button type="button" data-k="tour" class="${isTour?"on":""}">${ic("ticket")} Tour</button><button type="button" data-k="single" class="${isTour?"":"on"}">${ic("mic")} Einzeljob${refs.length>1?"s":""}</button></div>
    <div class="formbtns"><button type="button" class="btn danger" data-act="prodDel" data-p="${esc(name)}">Alle löschen</button><button type="button" class="btn" data-act="openTour" data-p="${esc(name)}">Abbrechen</button><button type="submit" class="btn v">Speichern</button></div></form>`,"form");
  const form=$("#pe");
  $("#peKind").onclick=e=>{const b=e.target.closest("[data-k]");if(!b)return;$("#peKind").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b))};
  form.n.oninput=()=>{const n=form.n.value.trim();const ex=others.find(o=>norm(o)===norm(n));
    $("#peHint").innerHTML=ex?`<b style="color:#e0b45a">„${esc(ex)}“ gibt es schon – beim Speichern werden beide Produktionen zu einer zusammengelegt.</b>`:"Heißt die Produktion schon anders? Gib den Namen einer bestehenden Produktion ein, dann werden beide zusammengelegt."};
  form.onsubmit=async e=>{e.preventDefault();
    let nn=form.n.value.trim();if(!nn)return;const ex=others.find(o=>norm(o)===norm(nn));if(ex)nn=ex;
    const kind=$("#peKind .on").dataset.k;
    if(ex&&!await confirmDlg(`„${name}“ mit „${ex}“ zusammenlegen?`,"Zusammenlegen"))return;
    const byVenue=new Map();
    for(const r of refs){const v=byVenue.get(r.v.id)||{...r.v,gigs:(r.v.gigs||[]).map(x=>({...x}))};const g=v.gigs.find(x=>x.id===r.g.id);
      if(g){g.production=nn;g.kind=kind}byVenue.set(v.id,v)}
    for(const v of byVenue.values()){try{await save("venues",v)}catch(_){}}
    if(getCurrentTour()===name)await setCurrentTour(nn);
    toast(ex?"Produktionen zusammengelegt":"Produktion gespeichert");openTour(nn);
  };
}
async function deleteProduction(name){
  const refs=tourGigRefs(name);
  if(!await confirmDlg(`Alle ${refs.length} Einsätze von „${name}“ löschen? Die Venues selbst bleiben erhalten.`,"Alle löschen"))return;
  const byVenue=new Map();
  for(const r of refs){const v=byVenue.get(r.v.id)||{...r.v,gigs:[...(r.v.gigs||[])]};v.gigs=v.gigs.filter(x=>x.id!==r.g.id);byVenue.set(v.id,v)}
  for(const v of byVenue.values()){try{await save("venues",v)}catch(_){}}
  if(getCurrentTour()===name)await setCurrentTour("");
  closeSheet();toast("Einsätze gelöscht");
}

/* ---------- Kollegen nachträglich hinzufügen (eine Show oder ganze Tour) ---------- */
function tourGigRefs(production){const out=[];for(const v of state.venues)for(const g of (v.gigs||[]))if((g.production||"").trim()===production)out.push({v,g});return out}
function openCrewEdit(vid,gid,production){
  const fr=acceptedFriends();
  if(!fr.length){openSheet("Kollegen hinzufügen",`<div class="empty"><b>Noch keine Freunde</b>Lade zuerst Kollegen ein – tippe oben auf deinen Namen und dann auf „Freunde einladen“.</div>`,"form");return}
  let one=null;if(vid){const v=state.venues.find(x=>x.id===vid);const g=v&&(v.gigs||[]).find(x=>x.id===gid);if(!g)return;one={v,g};production=(g.production||"").trim()}
  const tour=(production?tourGigRefs(production):[]).sort((a,b)=>(a.g.date||"").localeCompare(b.g.date||""));
  // Auswahl pro Person: friendId -> Set(gigIds)
  const sel=new Map(fr.map(f=>[f.other_id,new Set(tour.filter(r=>(r.g.with||[]).some(c=>c.id===f.other_id)).map(r=>r.g.id))]));
  if(one&&!tour.some(r=>r.g.id===one.g.id))tour.push(one);
  let scope=one?"one":"tour",active=fr[0].other_id;
  const render=()=>{
    const head=`<div class="cityhead">${scope==="one"?`${esc(one.v.name)} · ${fmtDate(one.g.date)}`:`${ic("ticket")} ${esc(production)} · ${tour.length} Shows`}</div>
      ${one&&tour.length>1?`<div class="seg" id="crewScope"><button type="button" data-sc="one" class="${scope==="one"?"on":""}">Nur diese Show</button><button type="button" data-sc="tour" class="${scope==="tour"?"on":""}">Ganze Tour</button></div>`:""}`;
    let body;
    if(scope==="one"){
      body=`<label class="f">${ic("users")} Wer war bei dieser Show dabei?</label><div class="crew-field">${fr.map(f=>`<button type="button" class="cchip pick ${sel.get(f.other_id).has(one.g.id)?"on":""}" data-one="${f.other_id}">${esc(f.username)}</button>`).join("")}</div>`;
    }else{
      const A=sel.get(active);
      body=`<label class="f">${ic("users")} 1. Kollegen wählen</label>
        <div class="crew-field">${fr.map(f=>{const n=sel.get(f.other_id).size;return `<button type="button" class="cchip person ${f.other_id===active?"act":""} ${n?"has":""}" data-person="${f.other_id}">${esc(f.username)} <small>${n}/${tour.length}</small></button>`}).join("")}</div>
        <label class="f">2. Bei welchen Shows war <b style="color:#c9a7ff">${esc(fr.find(f=>f.other_id===active).username)}</b> dabei? <span class="crewall"><a href="#" data-cs="all">alle</a> · <a href="#" data-cs="none">keine</a></span></label>
        <div class="crewshows">${tour.map(r=>`<label class="crewshow"><input type="checkbox" data-cgid="${esc(r.g.id)}" ${A.has(r.g.id)?"checked":""}><span class="d">${r.g.date?fmtDate(r.g.date):"–"}</span><span class="v"><b>${esc(r.v.name)}</b><small>${esc(r.v.city)}</small></span></label>`).join("")}</div>
        <div class="pfhint">Erst einen Kollegen antippen, dann seine Shows abhaken – dann den nächsten. Zahl am Namen = Shows dabei.</div>`;
    }
    openSheet("Kollegen eintragen",head+body+`<div class="formbtns"><button class="btn" data-act="crewCancel">Abbrechen</button><button class="btn v" id="crewSave">Speichern</button></div>`,"form");
    const sb2=$("#sheetBody");
    const sc=$("#crewScope");if(sc)sc.onclick=e=>{const b=e.target.closest("[data-sc]");if(b){scope=b.dataset.sc;render()}};
    sb2.querySelectorAll("[data-one]").forEach(b=>b.onclick=e=>{e.stopPropagation();const S=sel.get(b.dataset.one);S.has(one.g.id)?S.delete(one.g.id):S.add(one.g.id);b.classList.toggle("on",S.has(one.g.id))});
    sb2.querySelectorAll("[data-person]").forEach(b=>b.onclick=e=>{e.stopPropagation();active=b.dataset.person;const st=sb2.scrollTop;render();$("#sheetBody").scrollTop=st});
    sb2.querySelectorAll("[data-cgid]").forEach(x=>x.onchange=()=>{const A=sel.get(active);x.checked?A.add(x.dataset.cgid):A.delete(x.dataset.cgid);
      const chip=sb2.querySelector(`[data-person="${active}"] small`);if(chip)chip.textContent=`${A.size}/${tour.length}`;sb2.querySelector(`[data-person="${active}"]`).classList.toggle("has",A.size>0)});
    const ca=sb2.querySelector(".crewall");if(ca)ca.onclick=e=>{const a=e.target.closest("[data-cs]");if(!a)return;e.preventDefault();const A=sel.get(active);
      tour.forEach(r=>a.dataset.cs==="all"?A.add(r.g.id):A.delete(r.g.id));const st=sb2.scrollTop;render();$("#sheetBody").scrollTop=st};
    $("#crewSave").onclick=async()=>{
      const refs=scope==="one"?[one]:tour;const byVenue=new Map();let changedGigs=0;const fresh=[];
      for(const r of refs){const v=byVenue.get(r.v.id)||{...r.v,gigs:(r.v.gigs||[]).map(x=>({...x}))};const g=v.gigs.find(x=>x.id===r.g.id);if(!g)continue;
        const before=(g.with||[]).map(c=>c.id).sort().join(",");
        // Freunde laut Auswahl setzen, andere Einträge (z. B. ehemalige Freunde) unverändert lassen
        let w=(g.with||[]).filter(c=>!sel.has(c.id));
        for(const f of fr)if(sel.get(f.other_id).has(g.id)){w.push({id:f.other_id,name:f.username});if(!(r.g.with||[]).some(c=>c.id===f.other_id))fresh.push({v,g,c:{id:f.other_id,name:f.username}})}
        g.with=w;if(w.map(c=>c.id).sort().join(",")!==before)changedGigs++;byVenue.set(v.id,v)}
      if(!changedGigs){closeSheet();toast("Nichts geändert");return}
      $("#crewSave").disabled=true;
      for(const v of byVenue.values()){try{await save("venues",v)}catch(_){}}
      const recent=fresh.filter(x=>x.g.date>=addDays(today(),-10));const byFriend=new Map();recent.forEach(x=>{if(!byFriend.has(x.c.id))byFriend.set(x.c.id,x)});
      byFriend.forEach(x=>notifyCrew(x.v,{...x.g,with:[x.c]}));
      closeSheet();toast(`Kollegen bei ${changedGigs} Show${changedGigs>1?"s":""} aktualisiert`);
    };
  };
  render();
}
document.addEventListener("click",e=>{if(e.target.closest('[data-act="crewCancel"]'))closeSheet()});

/* ---------- Mehrere Termine auf einmal (Text einfügen) ---------- */
const MONTHS={jan:1,januar:1,january:1,feb:2,februar:2,february:2,mar:3,mrz:3,maerz:3,marz:3,march:3,apr:4,april:4,mai:5,may:5,jun:6,juni:6,june:6,jul:7,juli:7,july:7,aug:8,august:8,sep:9,sept:9,september:9,okt:10,oct:10,oktober:10,october:10,nov:11,november:11,dez:12,dec:12,dezember:12,december:12};
const WEEKDAYS=/\b(mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun|montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b\.?/gi;
/* Datum erkennen – deutsch, ISO, englisch und US (MM/DD/YY).
   fmt: "dmy" (31.12. / 31/12), "mdy" (US: 12/31) – nur für Zahlen-Daten mit / oder - relevant */
function parseDateIn(line,defYear,fmt){
  const pad=n=>String(n).padStart(2,"0");const fy=y=>{y=+y;return y<100?2000+y:y};
  const ok=(y,mo,d)=>{y=+y;mo=+mo;d=+d;if(mo<1||mo>12||d<1||d>31)return null;const dt=new Date(Date.UTC(y,mo-1,d));return dt.getUTCMonth()===mo-1?`${y}-${pad(mo)}-${pad(d)}`:null};
  const mon=s=>MONTHS[norm(s).replace(/[^a-z]/g,"")];
  const L=line.replace(/(\d)(st|nd|rd|th)\b/gi,"$1"); // 5th → 5
  let m,d;
  // ISO 2026-12-05 / 2026/12/05 / 2026.12.05
  if((m=L.match(/\b(\d{4})[-\/.](\d{1,2})[-\/.](\d{1,2})\b/))&&(d=ok(m[1],m[2],m[3])))return {date:d,raw:m[0],src:L};
  // 05.12.2026 / 5.12.26 (Punkt = immer Tag.Monat)
  if((m=L.match(/\b(\d{1,2})\.(\d{1,2})\.(\d{2,4})\b/))&&(d=ok(fy(m[3]),m[2],m[1])))return {date:d,raw:m[0],src:L};
  // 12/05/2026, 12-05-26, 12/05 – Reihenfolge nach fmt, eindeutige Fälle (Wert >12) immer richtig
  m=L.match(/\b(\d{1,2})([\/-])(\d{1,2})(?:\2(\d{2,4}))?\b(?![\/-]\d)/);
  if(m&&(m[4]!==undefined||m[2]==="/")){m=[m[0],m[1],m[3],m[4]];
    const a1=+m[1],a2=+m[2],y=m[3]?fy(m[3]):defYear;let mdy=fmt==="mdy";
    if(a1>12&&a2<=12)mdy=false;else if(a2>12&&a1<=12)mdy=true;
    d=mdy?ok(y,a1,a2):ok(y,a2,a1);if(d)return {date:d,raw:m[0],src:L};
  }
  // 5. Dezember 2026 / 5 Dec 2026 / 5 December, 2026
  // (alle Treffer prüfen: „2 Tue | 25-Apr-23“ – das erste „2 Tue“ ist kein Datum)
  for(const m of L.matchAll(/\b(\d{1,2})(?:[-\/]|\.?\s*)([A-Za-zÄäéû]{3,10})\.?(?:[-\/]|,?\s*)(\d{4}|'?\d{2}(?![\d:.]))?(?![\d:])/g))
    if(mon(m[2])&&(d=ok(m[3]?fy(m[3].replace("'","")):defYear,mon(m[2]),m[1])))return {date:d,raw:m[0].replace(/[\s,]+$/,""),src:L};
  // Dec 5, 2026 / December 5 2026 / Dec. 5 / Sat, Dec 5
  for(const m of L.matchAll(/\b([A-Za-zÄäéû]{3,10})\.?\s+(\d{1,2})(?!\d|:|\.\d)(?:,?\s*(\d{4}|'\d{2}))?/g))
    if(mon(m[1])&&(d=ok(m[3]?fy(m[3].replace("'","")):defYear,mon(m[1]),m[2])))return {date:d,raw:m[0],src:L};
  // 5.12. (ohne Jahr)
  if((m=L.match(/\b(\d{1,2})\.(\d{1,2})\.(?!\d)/))&&(d=ok(defYear,m[2],m[1])))return {date:d,raw:m[0],src:L};
  return null;
}
// Bei Schrägstrich-Daten das Format für den ganzen Text bestimmen: eindeutige Zeilen entscheiden, sonst Hinweise auf US-Tourpläne
function detectDateFmt(lines){
  let dmy=0,mdy=0;
  for(const l of lines){const m=l.match(/\b(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?\b/);if(!m)continue;
    if(+m[1]>12&&+m[2]<=12)dmy++;else if(+m[2]>12&&+m[1]<=12)mdy++}
  if(dmy||mdy)return dmy>=mdy?"dmy":"mdy";
  const txt=lines.join(" ");
  const slash=/\b\d{1,2}\/\d{1,2}(\/\d{2,4})?\b/.test(txt);
  if(!slash)return "dmy";
  const us=/\b(USA|US|Canada|[A-Z]{2}\s*$)|,\s*(AL|AK|AZ|AR|CA|CO|CT|DE|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY|ON|QC|BC|AB)\b/m;
  // UK, Europa: Tag/Monat – nur bei Hinweisen auf USA/Kanada Monat/Tag
  return us.test(lines.join("\n"))?"mdy":"dmy";
}
function importPool(){
  const own=state.venues.filter(v=>v.lat!=null).map(v=>({kind:"own",v,name:v.name,city:v.city,country:v.country,al:venueAliases(v.name,v.city)}));
  const oth=otherVenues().filter(c=>c.lat!=null&&isFinite(c.lat)).map(c=>({kind:"other",c,name:c.name,city:c.city,country:c.country,al:venueAliases(c.name,c.city)})); // nur mit Kartenpunkt
  return [...own,...oth];
}
// Allerweltsnamen wie „Arena“, „Stadthalle“ oder „Theater“ sagen ohne passende Stadt nichts aus
const GENERIC_VENUE_WORDS=new Set("arena halle hall stadthalle festhalle sporthalle mehrzweckhalle kongresshalle stadion stadium theater theatre club konzerthaus kulturhaus kulturzentrum philharmonie music musik live center centre zentrum forum saal grosser kleiner the der die das am an im in und and of".split(" "));
function isGenericName(name){const w=norm(name).replace(/[^a-z0-9]+/g," ").trim().split(" ").filter(Boolean);return !w.length||w.every(x=>GENERIC_VENUE_WORDS.has(x)||x.length<=2)}
function matchLine(rest,pool,lineCity){
  const t=" "+norm(rest).replace(/[^a-z0-9]+/g," ")+" ";
  const has=s=>{const n=norm(s).replace(/[^a-z0-9]+/g," ").trim();return n.length>=3&&t.includes(" "+n+" ")};
  const lc=lineCity?norm(lineCity):"";
  // „Frankfurt“ in der Zeile passt auch zu Venues in „Frankfurt am Main“ (nicht bei Allerweltswörtern wie „Halle“)
  const hasCity=c=>{if(has(c))return true;const b=cityBase(c);return b.length>=4&&b!==norm(c)&&!GENERIC_VENUE_WORDS.has(b)&&has(b)};
  const lineHasCity=!!lineCity||pool.some(p=>hasCity(p.city));
  const scored=pool.map(p=>{const cityHit=hasCity(p.city)||(!!lc&&(norm(p.city)===lc||cityBase(p.city)===cityBase(lineCity)&&!GENERIC_VENUE_WORDS.has(cityBase(lineCity))));
    // alter Name zählt nur, wenn die Stadt passt (oder gar keine Stadt in der Zeile steht) – „O2 World“ gab es z. B. in Berlin und Hamburg
    let nameHit=has(p.name)||((p.al||[]).some(has)&&(cityHit||!lineHasCity));
    // „Arena · Krasnodar“ darf nicht auf „Nordhessen Arena, Kassel“ passen: Allerweltsname nur mit gleicher Stadt
    if(nameHit&&!cityHit&&isGenericName(p.name))nameHit=false;
    // steht eine andere Stadt in der Zeile, zählt der Name nur, wenn er eindeutig ist
    if(nameHit&&!cityHit&&lineHasCity&&norm(p.name).length<8)nameHit=false;
    return {p,score:(nameHit?(norm(p.name).length>=6?4:3):0)+(cityHit?2:0)+(cityHit&&lc&&norm(p.city)===lc?0.3:0)+(p.kind==="own"?0.5:0),nameHit,cityHit}}).filter(x=>x.score>=2).sort((a,b)=>b.score-a.score);
  return scored;
}
function guessNew(rest){
  // „Stadt – Halle“ oder „Halle, Stadt“: den Teil, der eine bekannte Stadt ist, als Stadt nehmen
  const parts=rest.split(/\s+[–—-]\s+|\s*[|,;\/]\s*|\s{2,}|\t/).map(x=>x.trim()).filter(Boolean);
  let city="",country="",name="";
  for(const p of parts){const m=findCity(p);if(m&&!city){city=m.city;country=m.country}else name=name?name+" "+p:p}
  if(!city&&parts.length){ // Stadt vielleicht im Text: erstes Wort prüfen
    const w=parts[0].split(" ");for(let i=w.length;i>0&&!city;i--){const m=findCity(w.slice(0,i).join(" "));if(m){city=m.city;country=m.country;name=[w.slice(i).join(" "),...parts.slice(1)].join(" ").trim()}}
    // … oder am Ende („Stadthalle Kassel“)
    if(!city){const l=parts[parts.length-1].split(" ");for(let i=1;i<l.length&&!city;i++){const m=findCity(l.slice(i).join(" "));if(m){city=m.city;country=m.country;name=[...parts.slice(0,-1),l.slice(0,i).join(" ")].join(" ").trim()}}}}
  if(!city){for(const p of parts){if(p.split(" ").length>3||/halle|arena|hall|club|theat|stadion|stadium|park|dome|zentrum|cent|saal|haus|house|forum|messe|kirche|church|bühne|buhne|garten|platz/i.test(p))continue;const m=findCityFuzzy(p);if(m){city=m.city;country=m.country;name=parts.filter(x=>x!==p).join(" ");break}}}
  return {name:name||"",city,country};
}
let importRows=[];
let impText="",impFmt="auto";
const impSaveLbl=n=>n===1?"1 Einsatz speichern":`${n} Einsätze speichern`;
let impTour=""; // gesetzt, wenn Termine zu einer schon eingetragenen Tour nachgeladen werden
function impHaveDates(){const d=new Set();const p=(impOpts.prod||"").trim();if(!p)return d;
  for(const v of state.venues)for(const g of v.gigs||[])if((g.production||"").trim()===p&&g.date)d.add(g.date);return d}
function openImport(){
  openSheet(impTour?`Termine zu „${impTour}“ hinzufügen`:"Vergangene Tour hinzufügen",`${impTour?`<div class="imptour">${ic("ticket")}<span>Lade den neuen Tourplan hoch oder füge die neuen Termine ein. <b>Termine, die du schon eingetragen hast, werden automatisch übersprungen.</b></span></div>`:""}<p class="hint">Kopiere Tourdaten (z. B. von der Tour-Webseite, aus einer Mail oder dem Tourplan) hier hinein – <b>eine Zeile pro Termin</b>, mit Datum, Stadt und Halle in beliebiger Reihenfolge.</p>
    ${typeof tpButtonHtml==="function"?tpButtonHtml():""}
    <textarea class="in" id="impLines" style="min-height:150px;font-size:13.5px" placeholder="15.03.2025 Hamburg – Barclays Arena&#10;16.03.2025 Berlin, Uber Arena&#10;Sa 18. März 2025 München Olympiahalle&#10;03/21/26 Glasgow – OVO Hydro&#10;Mar 22, 2026 Cardiff Utilita Arena">${esc(impText)}</textarea>
    <div class="row" style="margin-top:8px"><div><label class="f">Jahr, falls nicht angegeben</label><input class="in" id="impYear" type="number" value="${new Date().getFullYear()}"></div>
      <div><label class="f">Datumsformat</label><select class="in" id="impFmt"><option value="auto" ${impFmt==="auto"?"selected":""}>Automatisch</option><option value="dmy" ${impFmt==="dmy"?"selected":""}>TT.MM. / TT/MM (DE)</option><option value="mdy" ${impFmt==="mdy"?"selected":""}>MM/TT/JJ (US)</option></select></div></div>
    <small class="pfhint">Erkannt werden z. B. 05.12.2026 · 5.12. · 2026-12-05 · 12/05/26 · 5. Dez. · Dec 5, 2026 · 5th December</small>
    <details class="impex"><summary>${ic("inbox")} Beispiel ansehen</summary>
      <pre>14.03.2025 Hamburg – Barclays Arena
15.03.2025 Berlin, Uber Arena
Mo 17. März 2025 Köln LANXESS arena
19.03. München · Olympiahalle</pre>
      <small class="pfhint">Eine Zeile pro Termin. Reihenfolge egal, Trennzeichen egal – einfach so einfügen, wie es auf der Tour-Webseite oder im Tourplan steht.</small>
      <button type="button" class="btn sm" data-act="impExample">Beispiel ausprobieren</button></details>
    <div class="formbtns"><button class="btn v" data-act="impParse">Termine erkennen</button></div>`,"import");
}
let impFmtUsed="dmy";
function parseImport(){
  impText=$("#impLines").value;impFmt=($("#impFmt")||{value:"auto"}).value;
  const lines=impText.split(/\n/).map(x=>x.trim()).filter(Boolean);const y=+$("#impYear").value||new Date().getFullYear();
  const fmt=impFmt==="auto"?detectDateFmt(lines):impFmt;impFmtUsed=fmt;
  const pool=importPool();
  importRows=lines.map(line=>impRowFromLine(line,y,fmt,pool));
  // Jahreswechsel ohne Jahreszahl (… 28.12. · 30.12. · 02.01. …): ab dem Sprung ins nächste Jahr
  let shift=0,prev=null;
  for(const r of importRows){if(r.skip||!r.date)continue;
    if(r.noYear){let dt=r.date;if(shift)dt=(+dt.slice(0,4)+shift)+dt.slice(4);
      if(prev&&dt<prev&&(Date.parse(prev)-Date.parse(dt))>150*864e5){shift++;dt=(+dt.slice(0,4)+1)+dt.slice(4)}
      if(/-02-29$/.test(dt)&&isNaN(Date.parse(dt.slice(0,4)+"-02-29T00:00:00Z")))dt=dt.slice(0,8)+"28";
      r.date=dt}
    prev=r.date}
  const have=impHaveDates();if(have.size)for(const r of importRows)if(!r.skip&&r.date&&have.has(r.date)){r.have=true;r.on=false}
  renderImport();
}
function impRowFromLine(line,y,fmt,pool){const d=parseDateIn(line,y,fmt);if(!d)return {line,skip:true};
    const rw=d.raw.trim();const noYear=!/\d{4}/.test(rw)&&!/^\d{1,2}[.\/-]\d{1,2}[.\/-]\d{2}$/.test(rw)&&!/'\d{2}/.test(rw)&&!/^\d{1,2}\.?\s*\p{L}+\.?,?\s*\d{2}$/u.test(rw);
    let rest=(d.src||line).replace(d.raw," ").replace(WEEKDAYS," ").replace(/\b(\d{1,2}[:.]\d{2})\s*(uhr|h)?\b/gi," ").replace(/\s+/g," ").trim();
    rest=rest.replace(/^[\s–—\-|,:;]+|[\s–—\-|,:;]+$/g,"");
    const g0=guessNew(rest);const cands=matchLine(rest,pool,g0.city);const best=cands[0];
    const sure=best&&best.nameHit;
    return {line,date:d.date,noYear,rest,cands:cands.slice(0,6),sel:sure?0:(best&&best.cityHit?0:-1),guess:g0,on:true,unsure:!sure}}
// eine übersprungene Zeile aus dem Tourplan doch übernehmen (ohne die anderen Zuordnungen zu verlieren)
function impAddLine(line){const y=+($("#impYear")||{}).value||new Date().getFullYear();
  const r=impRowFromLine(line,y,impFmtUsed||"dmy",importPool());if(r.skip)return false;
  captureImpOpts();importRows.push(r);impText=(impText?impText.replace(/\s+$/,"")+"\n":"")+line;return true}
function impVenueLabel(c){return `${c.p.name} · ${c.p.city}${c.p.kind==="own"?" (deine)":""}`}
let impOpts={prod:"",kind:"tour",crew:[]};
function captureImpOpts(){const p=$("#impProd");if(!p)return;impOpts={prod:p.value,kind:($("#impKind .on")||{dataset:{ik:"tour"}}).dataset.ik,crew:readCrew($("#sheetBody")).map(c=>c.id)}}
function renderImport(){
  captureImpOpts();
  const ok=importRows.filter(r=>!r.skip);const skipped=importRows.length-ok.length;
  // Neue Hallen aus anderen Zeilen – damit man sie bei den Folgeterminen direkt auswählen kann
  const newSrc=impNewSources();
  ok.forEach(r=>{if(r.sel===-3){const s=importRows[r.link];if(!s||s.sel!==-1){r.sel=-1;r.guess={...r.guess,...(s?impGuessCopy(s.guess):{})}}}});
  const rows=ok.map(r=>{const i=importRows.indexOf(r);
    const city=norm(impCity(r));
    const nopts=newSrc.filter(s=>s.i!==i).sort((x,y)=>(norm(y.city)===city)-(norm(x.city)===city))
      .map(s=>`<option value="L${s.i}" ${r.sel===-3&&impSrcKey(importRows[r.link]||{guess:{}})===s.key?"selected":""}>➕ ${esc(s.name)} · ${esc(s.city)} (neu)</option>`).join("");
    const opts=nopts+r.cands.map((c,k)=>`<option value="${k}" ${r.sel===k?"selected":""}>${esc(impVenueLabel(c))}</option>`).join("")+`<option value="-2">🔍 Andere Halle${impCity(r)?" in "+esc(impCity(r)):""} suchen …</option><option value="-1" ${r.sel===-1?"selected":""}>➕ Neue Venue anlegen …</option>`;
    const sameCity=r.sel===-1&&r.guess.name&&r.guess.city?ok.filter(o=>impLinkable(o,i,r.guess.city)):[];
    return `<div class="improw ${r._need&&r.on?"need":""} ${r.on?"":"off"} ${r.unsure&&r.sel!==-1&&r.sel!==-3?"unsure":""} ${r.sel===-3?"linked":""}" data-ir="${i}">
      <label class="impchk"><input type="checkbox" data-irf="on" ${r.on?"checked":""}></label>
      <div class="impbody"><div class="row"><input class="in" type="date" data-irf="date" value="${r.date}"><select class="in" data-irf="sel">${opts}</select></div>
      ${r.sel===-1?`<div class="impnew"><div class="impnewttl">${ic("plus")} Neue Venue</div>
        <div class="row"><input class="in" data-irf="nname" placeholder="Name der Halle *" value="${esc(r.guess.name)}"><input class="in" data-irf="ncity" placeholder="Stadt *" value="${esc(r.guess.city)}"></div>
        <input class="in" data-irf="naddr" placeholder="Adresse * (Straße und Hausnummer)" value="${esc(r.guess.address||"")}" style="margin-top:6px">
        <div class="impgeo">${r.guess.lat!=null?`<span class="ok">✓ Kartenpunkt: ${esc(r.guess.address||[r.guess.name,r.guess.city].filter(Boolean).join(", "))}</span>`:`<span class="no">Noch kein genauer Kartenpunkt – wird beim Speichern gesucht (Straße eintragen hilft)</span>`}<button type="button" class="btn sm" data-irgeo="${i}">${ic("search")} Genau finden</button><button type="button" class="btn sm" data-irmap="${i}">${ic("pin")} Auf Karte</button></div>
        ${r.geoRes?`<div class="impfind">${r.geoRes}</div>`:""}
        ${sameCity.length?`<button type="button" class="btn sm v" data-irall="${i}" style="margin-top:8px">${ic("check")} Auch für ${sameCity.length} weitere${sameCity.length>1?"":"n"} Termin${sameCity.length>1?"e":""} in ${esc(r.guess.city)} übernehmen</button>`:""}
        ${(()=>{const n=ok.filter(o=>o.sel===-3&&o.link===i).length;return n?`<small class="impok">✓ Wird auch für ${n} weitere${n>1?"":"n"} Termin${n>1?"e":""} verwendet</small>`:""})()}</div>`
      :r.sel===-3?`<small class="impok">✓ Neue Halle aus einem anderen Termin – wird nur einmal angelegt</small>`
      :(r.unsure||!r.cands.length?`<button type="button" class="btn sm impnewbtn" data-irnew="${i}">${ic("plus")} Halle fehlt? Neu anlegen</button>`:"")}
      ${r.find?`<div class="impfind">${r.find}</div>`:""}
      <small class="impline">${r.have?`<b class="imphave">✓ Schon in „${esc(impOpts.prod)}“ eingetragen</b> `:""}${esc(r.line)}${r.unsure&&r.sel!==-1&&!r.have?" – bitte Halle prüfen":""}</small></div></div>`}).join("");
  $("#sheetTitle").textContent=`${ok.length} Termine erkannt`;
  const slashy=ok.some(r=>/\b\d{1,2}[\/-]\d{1,2}\b/.test(r.line)&&!/\b\d{4}[\/-]/.test(r.line));
  $("#sheetBody").innerHTML=`${skipped?`<div class="trk-warn">${skipped} Zeile${skipped>1?"n":""} ohne erkennbares Datum übersprungen.</div>`:""}
    ${slashy?`<div class="impfmt">Datum gelesen als <b>${impFmtUsed==="mdy"?"Monat/Tag (US)":"Tag/Monat"}</b> <button type="button" class="btn sm" data-act="impFlip">Andersrum lesen</button></div>`:""}
    <label class="f">Produktion / Tour für alle *</label><input class="in" id="impProd" list="prodList" placeholder="z. B. Eisbrecher – Kaltfront 2025" value="${esc(impOpts.prod)}">
    <div class="seg" id="impKind" style="margin-top:6px"><button type="button" data-ik="tour" class="${impOpts.kind==="tour"?"on":""}">${ic("ticket")} Tour</button><button type="button" data-ik="single" class="${impOpts.kind==="single"?"on":""}">${ic("mic")} Einzeljobs</button></div>
    ${acceptedFriends().length?`<label class="f">${ic("users")} Mit dabei (für alle)</label>${crewFieldHtml(impOpts.crew)}`:""}
    <div class="secttl">Termine</div><div id="impList">${rows}</div>
    ${typeof tpSkipped!=="undefined"&&tpSkipped.length?`<details class="impskip"><summary>${tpSkipped.length} Tag${tpSkipped.length>1?"e":""} aus dem Tourplan übersprungen (frei, Reise, Aufbau, Probe …) – ansehen</summary>
      <small class="pfhint">War doch eine Show dabei? Einfach übernehmen.</small>
      ${tpSkipped.map((l,k)=>`<div class="impskiprow"><span>${esc(l)}</span><button type="button" class="btn sm" data-tpadd="${k}">${ic("plus")} Übernehmen</button></div>`).join("")}</details>`:""}
    <div class="formbtns"><button class="btn" data-act="impBack">Zurück</button><button class="btn v" data-act="impSave">${impSaveLbl(ok.filter(r=>r.on).length)}</button></div>`;
  $("#impKind").onclick=e=>{const b=e.target.closest("[data-ik]");if(!b)return;$("#impKind").querySelectorAll("button").forEach(x=>x.classList.toggle("on",x===b))};
  $("#impList").onchange=e=>{const row=e.target.closest("[data-ir]");if(!row)return;const r=importRows[+row.dataset.ir];const f=e.target.dataset.irf;if(f!=="on"&&f!=="date"){r._need=false;row.classList.remove("need")}
    if(f==="on"){r.on=e.target.checked;row.classList.toggle("off",!r.on)}else if(f==="date")r.date=e.target.value;
    else if(f==="sel"&&e.target.value[0]==="L"){r.sel=-3;r.link=+e.target.value.slice(1);r.unsure=false;r.find=null;renderImport()}
    else if(f==="sel"){const v=+e.target.value;
      if(v===-2){const city=impCity(r);if(!city){toast("Keine Stadt erkannt – bitte „Neue Venue anlegen“ wählen und die Stadt eintragen");e.target.value=String(r.sel);return}
        if(!r.guess.city)r.guess.city=city;r.find=impFindHtml(+row.dataset.ir,venuesInCity(city),null);renderImport();return}
      r.sel=v;r.unsure=false;r.find=null;
      // gleiche Zeile an anderen Tagen (z. B. zweimal „Riesa“): dieselbe Halle gleich mit übernehmen
      if(v>=0&&r.cands[v]){const pick=r.cands[v].p;let n=0;
        importRows.forEach(o=>{if(o===r||o.skip||!o.unsure||norm(o.rest)!==norm(r.rest))return;const k=o.cands.findIndex(c=>c.p===pick||(norm(c.p.name)===norm(pick.name)&&norm(c.p.city)===norm(pick.city)));
          if(k>=0){o.sel=k;o.unsure=false;o.find=null;n++}});
        if(n)toast(`Auch für ${n} weitere${n>1?"":"n"} Termin${n>1?"e":""} übernommen`)}
      renderImport()}
    else if(f==="nname"||f==="ncity"||f==="naddr"){const k={nname:"name",ncity:"city",naddr:"address"}[f];if(r.guess[k]!==e.target.value){r.guess[k]=e.target.value;if(r.guess.lat!=null){r.guess.lat=r.guess.lng=null;r.guess.country=r.guess.country||""}renderImport();return}}
    const n=importRows.filter(x=>!x.skip&&x.on).length;const sb2=document.querySelector('[data-act="impSave"]');if(sb2)sb2.textContent=impSaveLbl(n)};
}
// Venues in der Stadt zeigen (eigene, Kollegen, Verzeichnis) + Online-Suche, falls der Name veraltet ist
function impCity(r){return r.guess.city||(r.sel>=0&&r.cands[r.sel]?r.cands[r.sel].p.city:"")||(r.cands[0]?r.cands[0].p.city:"")}
function venuesInCity(city){const m=findCity(city);const n=norm(city);const b=cityBase(city);
  return importPool().filter(p=>norm(p.city)===n||(b.length>=4&&!GENERIC_VENUE_WORDS.has(b)&&cityBase(p.city)===b)||(m&&(p.v||p.c)&&(p.v||p.c).lat!=null&&distKm(m,p.v||p.c)<15))
    .filter((p,i,a)=>a.findIndex(q=>norm(q.name)===norm(p.name)&&norm(q.city)===norm(p.city))===i)}
function impFindHtml(i,list,online){const r=importRows[i];
  const btn=(lab,sub,k)=>`<button type="button" class="geo-item" data-irpick="${i}" data-k="${k}"><b>${esc(lab)}</b><small>${esc(sub)}</small></button>`;
  r._found=[...list.map(p=>({p})),...(online||[]).map(o=>({p:{kind:"other",c:o,name:o.name,city:o.city,country:o.country}}))];
  let h=r._found.map((x,k)=>btn(x.p.name,[x.p.kind==="own"?"deine Venue":(x.p.c&&x.p.c.src==="dir"?"Verzeichnis":(online&&k>=list.length?"online gefunden":"Kollegen")),x.p.city].filter(Boolean).join(" · "),k)).join("");
  if(!r._found.length)h=`<div class="fempty">In ${esc(r.guess.city)} kennt die App noch keine Halle.</div>`;
  if(!online)h+=`<button type="button" class="btn sm" data-iron="${i}" style="margin-top:4px">${ic("globe")} Online nach „${esc(r.guess.name||"Halle")}“ in ${esc(r.guess.city)} suchen</button>`;
  h+=`<button type="button" class="btn sm" data-irnew="${i}" style="margin-top:4px">${ic("plus")} Nicht dabei? Neu anlegen</button>`;
  return h;
}
document.addEventListener("click",async e=>{
  const s1=e.target.closest("[data-irs]"),s2=e.target.closest("[data-iron]"),pk=e.target.closest("[data-irpick]");
  if(s1){const i=+s1.dataset.irs;const r=importRows[i];if(!r.guess.city){toast("Bitte zuerst die Stadt eintragen");return}
    r.find=impFindHtml(i,venuesInCity(r.guess.city),null);renderImport()}
  else if(s2){const i=+s2.dataset.iron;const r=importRows[i];s2.disabled=true;s2.textContent="Suche …";
    let res=[];try{res=(await geocode([r.guess.name,r.guess.city].filter(Boolean).join(" "))).filter(x=>x.name).map(x=>({name:x.name,city:x.city||r.guess.city,country:x.country,address:x.address,lat:x.lat,lng:x.lng}))}catch(_){}
    if(!res.length&&r.guess.name){try{res=(await geocode(r.guess.city+" Arena")).concat(await geocode(r.guess.city+" Halle")).filter(x=>x.name).map(x=>({name:x.name,city:x.city||r.guess.city,country:x.country,address:x.address,lat:x.lat,lng:x.lng}))}catch(_){}}
    r.find=impFindHtml(i,venuesInCity(r.guess.city),res.slice(0,6));renderImport()}
  else if(e.target.closest("[data-irnew]")){const i=+e.target.closest("[data-irnew]").dataset.irnew;const r=importRows[i];
    if(!r.guess.city)r.guess.city=impCity(r);r.sel=-1;r.unsure=false;r.find=null;renderImport();
    setTimeout(()=>{const el=document.querySelector(`[data-ir="${i}"] [data-irf="nname"]`);if(el){el.scrollIntoView({block:"center",behavior:"smooth"});if(!el.value)el.focus()}},50)}
  else if(e.target.closest("[data-irall]")){const i=+e.target.closest("[data-irall]").dataset.irall;const r=importRows[i];let n=0;
    importRows.forEach((o,k)=>{if(!o.skip&&impLinkable(o,i,r.guess.city)){o.sel=-3;o.link=i;o.unsure=false;o.find=null;n++}});
    renderImport();toast(`${n} Termin${n>1?"e":""} übernommen`)}
  else if(e.target.closest("[data-irgeo]")){const b=e.target.closest("[data-irgeo]");const i=+b.dataset.irgeo;const r=importRows[i];
    if(!r.guess.name||!r.guess.city){toast("Bitte Name und Stadt eintragen");return}
    b.disabled=true;b.textContent="Suche …";r.geoRes=await impGeoHtml(i);renderImport()}
  else if(e.target.closest("[data-irmap]")){const i=+e.target.closest("[data-irmap]").dataset.irmap;const r=importRows[i];captureImpOpts();
    startPick(pt=>{openSheet("Vergangene Tour hinzufügen","","import");
      if(pt){Object.assign(r.guess,{lat:pt.lat,lng:pt.lng,address:hasStreet(r.guess.address)?r.guess.address:(pt.address||r.guess.address),city:r.guess.city||pt.city||"",country:r.guess.country||pt.country||""});r._need=false;r.geoRes=null;toast("Punkt gesetzt")}
      renderImport();setTimeout(()=>{const el=document.querySelector(`[data-ir="${i}"]`);if(el)el.scrollIntoView({block:"center"})},60)},r.guess.city,r.guess.country)}
  else if(e.target.closest("[data-irskip]")){const r=importRows[+e.target.closest("[data-irskip]").dataset.irskip];r.on=false;r._need=false;r.geoRes=null;renderImport();toast("Termin wird ausgelassen")}
  else if(e.target.closest("[data-irgp]")){const b=e.target.closest("[data-irgp]");const r=importRows[+b.dataset.irgp];const x=(r._geo||[])[+b.dataset.k];if(!x)return;
    Object.assign(r.guess,{lat:x.lat,lng:x.lng,address:hasStreet(r.guess.address)?r.guess.address:(x.address||r.guess.address),country:x.country||r.guess.country,city:x.city||r.guess.city});r.geoRes=null;r._need=false;renderImport();toast("Kartenpunkt übernommen")}
  else if(pk){const i=+pk.dataset.irpick;const r=importRows[i];const x=r._found[+pk.dataset.k];if(!x)return;
    r.cands=[{p:x.p,score:9,nameHit:true},...r.cands.filter(c=>c.p!==x.p)].slice(0,6);r.sel=0;r.unsure=false;r.find=null;r._need=false;r.geoRes=null;renderImport();toast("Halle übernommen")}
});
async function impGeoSearch(g){
  const q=[g.address,g.name,g.city].filter(Boolean);let res=[];
  try{res=await geocode(q.join(" "))}catch(_){}
  if(!res.length&&g.address){try{res=await geocode([g.address,g.city].join(" "))}catch(_){}}
  if(!res.length){try{res=await geocode([g.name,g.city].join(" "))}catch(_){}}
  return res;
}
async function impGeoHtml(i,quiet){const r=importRows[i];const res=await impGeoSearch(r.guess);r._geo=res.slice(0,5);
  if(!r._geo.length)return quiet?"":`<div class="fempty">Nichts gefunden – setz den Punkt auf der Karte oder ergänze die Adresse.</div>`;
  return r._geo.map((x,k)=>`<button type="button" class="geo-item" data-irgp="${i}" data-k="${k}"><b>${esc(x.name||x.address||x.city)}</b><small>${esc([x.address,x.city,x.country].filter(Boolean).join(", "))}</small></button>`).join("");
}
/* Beim Speichern fehlt bei einer neuen Halle der genaue Ort → nichts verwerfen, sondern nachfragen */
async function impAskMissing(list){
  importRows.forEach(r=>r._need=false);list.forEach(r=>{r._need=true;r.sel=-1});
  // gleiche neue Halle an mehreren Terminen wieder verknüpfen – dann reicht es, sie einmal festzulegen
  const first=new Map();list.forEach(r=>{const k=norm(r.guess.name)+"|"+norm(r.guess.city);
    if(first.has(k)){r.sel=-3;r.link=importRows.indexOf(first.get(k));r._need=false}else first.set(k,r)});
  list=[...first.values()];
  const r=list[0],i=importRows.indexOf(r);
  // „Meintest du …?“: eigene/Kollegen-Hallen (mit Kartenpunkt) in derselben Stadt + Online-Treffer
  const pool=importPool().filter(p=>(p.kind==="own"?p.v.lat!=null:p.c&&p.c.lat!=null)&&norm(p.city||"")===norm(r.guess.city||""));
  const scored=pool.map(p=>({p,sim:(typeof dupNameSimilar==="function"&&dupNameSimilar(p.name,r.guess.name||""))?2:dupTokens(p.name).some(t=>dupTokens(r.guess.name||"").includes(t))?1:0})).sort((a,b)=>b.sim-a.sim).slice(0,4);
  r._found=scored.map(x=>({p:x.p}));
  const own=r._found.map((x,k)=>`<button type="button" class="geo-item" data-irpick="${i}" data-k="${k}"><b>${esc(x.p.name)}</b><small>${esc(x.p.city)}${x.p.kind==="own"?" · deine Venue":" · von Kollegen"}</small></button>`).join("");
  let online="";try{online=await impGeoHtml(i,true)}catch(_){}
  r.geoRes=`<div class="impask"><b>Wo genau ist „${esc(r.guess.name||"?")}“?</b><small>Ohne genauen Kartenpunkt können wir die Halle nicht anlegen. Meintest du eine davon?</small></div>${own}${online}
    <div class="formbtns" style="margin-top:6px"><button type="button" class="btn sm v" data-irmap="${i}">${ic("pin")} Auf Karte setzen</button><button type="button" class="btn sm" data-irskip="${i}">Termin auslassen</button></div>`;
  renderImport();
  setTimeout(()=>{const el=document.querySelector(`[data-ir="${i}"]`);if(el)el.scrollIntoView({block:"center",behavior:"smooth"})},60);
  toast(list.length>1?`Bei ${new Set(list.map(x=>norm(x.guess.name)+"|"+norm(x.guess.city))).size} neuen Hallen fehlt der genaue Ort – bitte auswählen oder auf der Karte setzen`:"Bitte den genauen Ort der Halle auswählen oder auf der Karte setzen");
}
let impSaving=false;
async function saveImport(){
  if(impSaving)return; // Doppeltippen während der Kartenpunkt-Suche hat Hallen mehrfach angelegt
  const production=($("#impProd").value||"").trim();if(!production){toast("Bitte die Produktion / Tour eintragen");$("#impProd").focus();return}
  impSaving=true;const sbtn=document.querySelector('[data-act="impSave"]');if(sbtn){sbtn.disabled=true;sbtn.textContent="Speichere …"}
  try{await saveImportInner(production)}finally{impSaving=false;const b2=document.querySelector('[data-act="impSave"]');if(b2&&b2.isConnected){b2.disabled=false;b2.textContent=impSaveLbl(importRows.filter(x=>!x.skip&&x.on).length)}}
}
// Termin, der die neue Halle aus Zeile i übernehmen kann: gleiche Stadt, Halle unsicher/unbekannt, nicht selbst Quelle für andere
function impLinkable(o,i,city){const k=importRows.indexOf(o);if(k===i||!o.on||o.skip)return false;
  if(o.sel===-3&&o.link===i)return false;
  if(o.sel===-1&&importRows.some(x=>x.sel===-3&&x.link===k))return false;
  if(!(o.sel===-1||o.unsure||!o.cands.length))return false;
  return norm(o.sel===-1?(o.guess.city||impCity(o)):impCity(o))===norm(city)}
function impGuessCopy(g){return {name:g.name,city:g.city,country:g.country,address:g.address,lat:g.lat,lng:g.lng}}
function impSrcKey(r){return norm((r.guess.name||"").trim())+"|"+norm((r.guess.city||"").trim())}
function impNewSources(){const seen=new Set(),out=[];
  importRows.forEach((r,i)=>{if(r.skip||r.sel!==-1||!(r.guess.name||"").trim()||!(r.guess.city||"").trim())return;const key=impSrcKey(r);if(seen.has(key))return;seen.add(key);
    out.push({i,key,name:r.guess.name.trim(),city:r.guess.city.trim()})});return out}
async function saveImportInner(production){
  const kind=$("#impKind .on").dataset.ik;const crew=readCrew($("#sheetBody"));
  const rows=importRows.filter(r=>!r.skip&&r.on);if(!rows.length){toast("Keine Termine ausgewählt");return}
  // verknüpfte Termine übernehmen die neue Halle ihrer Quellzeile (wird dann nur einmal angelegt)
  for(const r of rows)if(r.sel===-3){const s=importRows[r.link];if(s)r.guess={...r.guess,...impGuessCopy(s.guess)};r.sel=-1}
  const changed=new Map(); // venueId -> venue
  const getOwn=id=>changed.get(id)||state.venues.find(v=>v.id===id);
  let added=0,dup=0;const bad=[],noAddr=[];
  for(const r of rows){
    let v=null;
    if(r.sel>=0){const c=r.cands[r.sel].p;
      if(c.kind==="own")v=getOwn(c.v.id);
      else{const o=c.c;v=[...changed.values()].find(x=>x.lat!=null&&distKm(x,o)<0.15)||state.venues.find(x=>x.lat!=null&&distKm(x,o)<0.15);
        if(!v){if(o.lat==null||!isFinite(o.lat)){r.sel=-1;r.guess={...r.guess,name:o.name,city:o.city||r.guess.city,country:o.country||r.guess.country};noAddr.push(r);continue}
          let addr=o.address||"";if(!hasStreet(addr)){try{const rg=await withTimeout(reverseGeocode(o.lat,o.lng),5000);if(hasStreet(rg.address))addr=rg.address}catch(_){}}
          v={id:uid(),name:o.name,city:o.city,country:o.country,address:addr,notes:"",gigs:[],lat:o.lat,lng:o.lng,coordSrc:"geo",createdAt:Date.now()};changed.set(v.id,v)}}}
    else{const name=(r.guess.name||"").trim(),city=(r.guess.city||"").trim();if(!name||!city){bad.push(r);continue}
      const known=()=>[...changed.values(),...state.venues];
      v=known().find(x=>norm(x.name)===norm(name)&&norm(x.city)===norm(city));
      if(!v){const g=r.guess;
        if(g.lat==null){const btn=document.querySelector('[data-act="impSave"]');if(btn)btn.textContent=`Suche Kartenpunkt für ${name} …`;
          const res=await impGeoSearch({name,city,address:g.address});const m0=findCity(city);
          const hit=res.find(x=>!m0||distKm(m0,x)<40);if(hit)Object.assign(g,{lat:hit.lat,lng:hit.lng,address:hasStreet(g.address)?g.address:(hit.address||g.address),country:g.country||hit.country});}
        if(g.lat!=null&&!hasStreet(g.address)){try{const rg=await withTimeout(reverseGeocode(g.lat,g.lng),5000);if(hasStreet(rg.address))g.address=rg.address}catch(_){}}
        const m=findCity(city);
        // gleiche Halle schon vorhanden (anderer Schreibweise, gleicher Punkt)? Dann die nehmen
        // (nur wenn auch der Name ähnlich ist – Porsche-Arena und Schleyer-Halle liegen z. B. nur 100 m auseinander)
        const words=s=>norm(s).split(/[^a-z0-9]+/).filter(w=>w.length>=4&&!["arena","halle","hall","stadion","theater","club","the"].includes(w));
        const similar=(x)=>{const A=words(x.name),B=words(name);return norm(x.name).includes(norm(name))||norm(name).includes(norm(x.name))||A.some(w=>B.includes(w))};
        if(g.lat!=null)v=known().find(x=>x.lat!=null&&isFinite(x.lat)&&x.coordSrc!=="list"&&distKm(x,{lat:g.lat,lng:g.lng})<0.3&&similar(x));
        if(!v&&(g.lat==null||!hasStreet(g.address))){noAddr.push(r);continue}
        if(!v)v={id:uid(),name,city:m?m.city:city,country:g.country||(m?m.country:"Deutschland"),address:(g.address||"").trim(),notes:"",gigs:[],
           lat:g.lat!=null?g.lat:(m?m.lat:null),lng:g.lng!=null?g.lng:(m?m.lng:null),coordSrc:g.lat!=null?"geo":(m?"list":undefined),createdAt:Date.now()}}}
    v={...v,gigs:[...(v.gigs||[])]};
    if(v.gigs.some(g=>g.date===r.date&&g.production===production)){dup++;changed.set(v.id,v);continue}
    v.gigs.push({id:uid(),date:r.date,production,note:"",kind,with:crew});added++;changed.set(v.id,v);
  }
  if(bad.length){importRows.forEach(r=>r._need=bad.includes(r));renderImport();
    const el=document.querySelector(".improw.need");if(el)el.scrollIntoView({behavior:"smooth",block:"center"});
    toast(`Bei ${bad.length} Termin${bad.length>1?"en":""} fehlt noch ${bad.some(r=>!(r.guess.city||"").trim())?"Halle oder Stadt":"der Hallenname"} – rot markiert`);return}
  if(noAddr.length){await impAskMissing(noAddr);return}
  const btn=document.querySelector('[data-act="impSave"]');if(btn)btn.textContent="Speichere …";
  for(const v of changed.values()){try{await save("venues",v)}catch(_){}}
  closeSheet();setTab("venues");toast(`${added} Einsätze eingetragen${dup?` · ${dup} gab es schon`:""}`);
  // „Wer war noch dabei?“ – nur wenn beim Import niemand markiert wurde
  if(added&&!crew.length&&typeof cwAfterImport==="function")setTimeout(()=>cwAfterImport(production),1200);
}

/* ---------- Produktionen / Touren ---------- */
let prodOpen=false, tourFilter=null;
/* „bis“-Feld: beim Antippen ist der Folgetag schon eingetragen (Kalender öffnet im richtigen Monat),
   früher als das Startdatum geht nicht, und daneben steht, wie viele Tage es werden */
function wireDateRange(root,startSel,endSel,infoSel){
  const s=root.querySelector(startSel),e=root.querySelector(endSel),info=infoSel?root.querySelector(infoSel):null;if(!s||!e)return;
  const upd=()=>{if(s.value)e.min=s.value;if(e.value&&s.value&&e.value<s.value)e.value="";
    const n=e.value&&s.value?Math.round((new Date(e.value)-new Date(s.value))/864e5)+1:1;
    if(info)info.innerHTML=n>1?`<b>${n} Tage</b> <button type="button" class="dclr" aria-label="Zurück auf einen Tag">✕</button>`:"";
    e.classList.toggle("set",n>1)};
  const pre=()=>{if(!e.value&&s.value){e.value=addDays(s.value,1);upd()}};
  e.addEventListener("pointerdown",pre);e.addEventListener("focus",pre);
  s.addEventListener("change",()=>{if(e.value&&e.value<=s.value)e.value="";upd()});s.addEventListener("input",upd);
  e.addEventListener("change",upd);e.addEventListener("input",upd);
  if(info)info.addEventListener("click",ev=>{if(ev.target.closest(".dclr")){e.value="";upd()}});
  upd();
}
// Tage von … bis (inkl.); ohne „bis“ nur der eine Tag; null bei ungültigem Zeitraum
function gigDays(from,to){if(!from)return [today()];if(!to||to===from)return [from];if(to<from)return null;
  const out=[];let d=from;while(d<=to&&out.length<=31){out.push(d);d=addDays(d,1)}return out.length>31?null:out}
function allProductions(){
  const m=new Map();
  for(const v of state.venues)for(const g of (v.gigs||[])){
    const p=(g.production||"").trim()||"ohne Produktion";
    if(!m.has(p))m.set(p,[]);
    m.get(p).push({date:g.date||"",note:g.note||"",kind:g.kind||"",gid:g.id,vid:v.id,venue:v.name,city:v.city,country:v.country,lat:v.lat,lng:v.lng});
  }
  return [...m.entries()].map(([name,gigs])=>{gigs.sort((a,b)=>a.date.localeCompare(b.date));
    // wie bei der Touren-Zahl: Tour, wenn ein Eintrag „Tour“ ist – oder (alte Einträge ohne Art) mehrere Shows, die nicht alle Einzeljobs sind
    const isTour=gigs.some(g=>g.kind==="tour")||(gigs.length>=2&&!gigs.every(g=>g.kind==="single"));
    return {name,gigs,isTour,first:gigs[0].date,last:gigs[gigs.length-1].date,venues:new Set(gigs.map(g=>g.vid)).size,countries:new Set(gigs.map(g=>g.country)).size}})
    .sort((a,b)=>b.last.localeCompare(a.last));
}
/* ---------- Tour-Kilometer ---------- */
// Luftlinie sofort; echte Straßenkilometer (OSRM) im Hintergrund, im Gerät zwischengespeichert
function tourPts(gigs,upTo){return gigs.filter(g=>g.lat!=null&&isFinite(g.lat)&&(!upTo||!g.date||g.date<=upTo)).map(g=>({lat:+g.lat,lng:+g.lng}))
  .filter((p,i,a)=>i===0||distKm(a[i-1],p)>0.2)}
function airKm(pts){let s=0;for(let i=1;i<pts.length;i++)s+=distKm(pts[i-1],pts[i]);return Math.round(s)}
const roadKmMem={};
function roadKey(pts){return "vt-road-"+pts.map(p=>p.lat.toFixed(3)+","+p.lng.toFixed(3)).join(";").length+"-"+pts.reduce((h,p)=>(h*31+Math.round(p.lat*1000)*7+Math.round(p.lng*1000))%1e9,7)}
function roadKmCached(pts){if(pts.length<2)return 0;const k=roadKey(pts);if(k in roadKmMem)return roadKmMem[k];const v=lsGet(k,null);if(v!=null)roadKmMem[k]=v;return v}
async function roadKm(pts){
  if(pts.length<2)return 0;const k=roadKey(pts);const c=roadKmCached(pts);if(c!=null)return c;
  if(roadKmMem[k+"…"])return roadKmMem[k+"…"];
  const job=(async()=>{let m=0;
    for(let i=0;i<pts.length-1;i+=24){const seg=pts.slice(i,i+25);if(seg.length<2)break;
      const r=await fetch(`https://router.project-osrm.org/route/v1/driving/${seg.map(p=>p.lng.toFixed(5)+","+p.lat.toFixed(5)).join(";")}?overview=false`);
      const d=await r.json();if(d.code!=="Ok"||!d.routes||!d.routes[0])throw new Error(d.code||"osrm");m+=d.routes[0].distance}
    const km=Math.round(m/1000);roadKmMem[k]=km;lsSet(k,km);return km})();
  roadKmMem[k+"…"]=job;try{return await job}catch(e){delete roadKmMem[k+"…"];throw e}
}
const fmtKm=n=>Number(n).toLocaleString(typeof LANG!=="undefined"&&LANG==="en"?"en-GB":"de-DE");
// Text wie „2.345 km gefahren“; fällt auf Luftlinie zurück, solange die Straßenroute noch lädt
function kmLabel(gigs,running){const pts=tourPts(gigs,running?today():null);if(pts.length<2)return "";
  const r=roadKmCached(pts);return r!=null?`${fmtKm(r)} km ${running?"bisher":"gefahren"}`:`ca. ${fmtKm(Math.round(airKm(pts)*1.25))} km ${running?"bisher":"gefahren"}`}
function fillKm(el,gigs,running){if(!el)return;const pts=tourPts(gigs,running?today():null);if(pts.length<2)return;
  if(roadKmCached(pts)!=null)return;roadKm(pts).then(()=>{if(el.isConnected)el.textContent=kmLabel(gigs,running)}).catch(()=>{})}
function tourGigs(name){const p=allProductions().find(x=>x.name===name);return p?p.gigs:[]}
function fmtRange(a,b){if(!a)return"";if(a===b)return fmtDate(a);const A=a.split("-"),B=b.split("-");
  return A[0]===B[0]?`${A[2]}.${A[1]}.–${fmtDate(b)}`:`${fmtDate(a)}–${fmtDate(b)}`}
let prodFilter=lsGet("vt-pfilter","all");
document.addEventListener("click",e=>{const b=e.target.closest("[data-pf]");if(!b)return;prodFilter=b.dataset.pf;lsSet("vt-pfilter",prodFilter);renderProdPanel()});
function renderProdPanel(){
  const el=$("#prodPanel");el.classList.toggle("open",prodOpen);
  if(!prodOpen){el.innerHTML="";return}
  const all=allProductions();const nt=all.filter(p=>p.isTour).length,ns=all.length-nt;
  const ps=prodFilter==="tour"?all.filter(p=>p.isTour):prodFilter==="single"?all.filter(p=>!p.isTour):all;
  const seg=`<div class="seg prodseg">${[["all","Alle",all.length],["tour","Touren",nt],["single","Einzeljobs",ns]].map(([k,l,n])=>`<button type="button" data-pf="${k}" class="${prodFilter===k?"on":""}">${k==="tour"?ic("ticket")+" ":k==="single"?ic("mic")+" ":""}${l} <small>${n}</small></button>`).join("")}</div>`;
  el.innerHTML=seg+ps.map(p=>`<button class="prodrow" data-act="openTour" data-p="${esc(p.name)}">
    <div class="ico" style="background:#7b3fd11f">${ic(p.isTour?"ticket":"mic")}</div>
    <span class="t"><b>${esc(p.name)}</b><small>${fmtRange(p.first,p.last)} · ${p.countries>1?p.countries+" Länder":esc(p.gigs[0].country)}${p.gigs.length>1&&tourPts(p.gigs).length>1?` · <span class="kmtxt" data-kmp="${esc(p.name)}">${kmLabel(p.gigs,p.name===getCurrentTour())}</span>`:""}</small></span>
    <span class="badge v">${p.isTour?`${p.gigs.length} Show${p.gigs.length>1?"s":""}`:`${p.gigs.length} Tag${p.gigs.length>1?"e":""}`}</span></button>`).join("")||`<div class="empty">${all.length?"Keine Produktionen in diesem Filter.":"Noch keine Produktionen."}</div>`;
  el.querySelectorAll("[data-kmp]").forEach(s=>{const p=ps.find(x=>x.name===s.dataset.kmp);if(p)fillKm(s,p.gigs,p.name===getCurrentTour())});
}
function openTour(name){
  const p=allProductions().find(x=>x.name===name);if(!p)return;
  let lastYear="";
  const rows=p.gigs.map((g,i)=>{const y=(g.date||"").slice(0,4);let h="";
    if(y&&y!==lastYear&&p.first.slice(0,4)!==p.last.slice(0,4)){h+=`<li class="yr">${y}</li>`}lastYear=y;
    return h+`<li data-act="tourCity" data-city="${esc(g.city)}" data-country="${esc(g.country)}"><span class="n">${i+1}</span><span class="d">${g.date?fmtDate(g.date):"–"}</span>
      <span class="v"><b>${esc(g.venue)}</b><small>${esc(g.city)}, ${esc(g.country)}${g.note?" · "+esc(g.note):""}</small></span>${g.gid?`<button class="gedit" data-act="gigEdit" data-id="${esc(g.vid)}" data-gid="${esc(g.gid)}" aria-label="Einsatz bearbeiten" title="Datum, Halle oder Produktion ändern">${ic("edit")}</button>`:""}</li>`}).join("");
  const running=p.name===getCurrentTour();const kl=kmLabel(p.gigs,running);
  openSheet(p.name,`<div class="cityhead">${fmtRange(p.first,p.last)} · ${p.gigs.length} Shows · ${p.venues} Venues · ${p.countries} Land${p.countries>1?"/Länder":""}</div>
    ${kl?`<div class="tourkm">${ic("route")}<b id="tourKm">${kl}</b>${running?`<small>Tour läuft noch</small>`:""}</div>`:""}
    <div class="formbtns" style="margin:4px 0 6px"><button class="btn" data-act="tourAddShow" data-p="${esc(p.name)}">${ic("plus")} Show</button><button class="btn" data-act="prodEdit" data-p="${esc(p.name)}">${ic("edit")} Bearbeiten</button><button class="btn" data-act="tourCrew" data-p="${esc(p.name)}">${ic("users")} Kollegen</button></div><div class="formbtns" style="margin:0 0 6px"><button class="btn" data-act="tourImport" data-p="${esc(p.name)}">${ic("folder")} Weitere Termine aus Datei / Liste</button></div><div class="formbtns" style="margin:0 0 14px"><button class="btn v" data-act="tourMap" data-p="${esc(p.name)}">${ic("map")} Tour auf der Karte zeigen</button></div>
    ${!running&&typeof tsCanShare==="function"&&tsCanShare(p)?tsButtonsHtml(p.name):""}
    <ul class="tourlist">${rows}</ul>`,"tour");
  currentTour=p.name;fillKm($("#tourKm"),p.gigs,running);
}
let currentTour=null;

function showTourOnMap(name){
  tourFilter=name;closeSheet();setTab("map");
  const tg=tourGigs(name),run=name===getCurrentTour(),kl=kmLabel(tg,run);
  $("#tourbarText").innerHTML=ic("ticket")+" "+esc(name)+(kl?` · <small id="tbKm">${kl}</small>`:"");$("#tourbar").classList.add("on");fillKm($("#tbKm"),tg,run);
  renderMap();
  if(!map)return;
  const pts=tourGigs(name).filter(g=>g.lat!=null).map(g=>[g.lat,g.lng]);if(!pts.length)return;
  setTimeout(()=>{map.invalidateSize();map.flyToBounds(L.latLngBounds(pts),{paddingTopLeft:[30,120],paddingBottomRight:[30,90],maxZoom:10,duration:.8})},40);
}
function showRoute(){return lsGet("vt-showroute",true)!==false}
function setShowRoute(on){lsSet("vt-showroute",!!on);tglSet($("#routeTgl"),on);setTimeout(renderMap,30)}
function renderCurTourChip(ct,cg){const el=$("#curTour");if(!el)return;
  if(!ct||!cg||!cg.length||tab!=="map"){el.classList.remove("on");return}
  const on=showRoute();el.classList.toggle("off",!on);
  if(!on){el.innerHTML=`<i class="ctmain">${ic("route")}</i><i class="cteye" data-ct="eye" title="Tourroute einblenden">${ic("eyeoff")}</i>`;el.classList.add("on");return}
  const kl=kmLabel(cg,true);el.innerHTML=`<i class="ctmain">${ic("route")}</i><span class="ctmain"><b>${esc(ct)}</b><small id="ctKm">${kl||`${cg.length} Show${cg.length>1?"s":""}`}</small></span><i class="cteye" data-ct="eye" title="Tourroute ausblenden">${ic("eye")}</i>`;el.classList.add("on");fillKm($("#ctKm"),cg,true)}
$("#curTour").onclick=e=>{if(e.target.closest("[data-ct=eye]")){const on=!showRoute();setShowRoute(on);toast(on?"Tourroute eingeblendet":"Tourroute ausgeblendet");return}
  if(!showRoute()){setShowRoute(true);toast("Tourroute eingeblendet");return}
  const ct=getCurrentTour();if(ct)showTourOnMap(ct)};
function clearTour(){tourFilter=null;$("#tourbar").classList.remove("on");renderMap()}
$("#tourbarClose").onclick=clearTour;
$("#tourbarList").onclick=()=>{if(tourFilter)openTour(tourFilter)};

/* ---------- Detail aus Karte / Nähe ---------- */
function openVenueDetail(id){const v=state.venues.find(x=>x.id===id);if(!v)return;openVenues.add(id);openCity({city:v.city,country:v.country})}
function openPlaceDetail(id){const p=state.places.find(x=>x.id===id);if(!p)return;openCity({city:p.city,country:p.country})}
document.addEventListener("click",async e=>{
  const b=e.target.closest("[data-act]");if(!b)return;
  const act=b.dataset.act;
  if(act==="venueDetail")openVenueDetail(b.dataset.id);
  else if(act==="placeDetail")openPlaceDetail(b.dataset.id);
  else if(act==="newPlaceHere"){
    const lat=+b.dataset.lat,lng=+b.dataset.lng;let r={};try{r=await reverseGeocode(lat,lng)}catch(_){}
    openPlaceForm(null,r.city?{city:r.city,country:r.country}:null,{lat,lng,address:r.address||""});
  }
});

/* ---------- Einstellungen ---------- */
$("#settingsBtn").onclick=()=>{
  setTimeout(()=>{if(typeof renderPushBox==="function")renderPushBox()},0);
  openSheet("Einstellungen",`
    <div class="cityhead">Angemeldet als <b>${esc(getUsername()||"–")}</b> · ${esc(state.user&&state.user.email||"")}</div>
    <div class="secttl">Darstellung</div>
    <div class="langrow"><span>Sprache</span><div class="seg" id="langSeg"><button type="button" data-lang="de" class="${LANG==="de"?"on":""}" data-noi18n>Deutsch</button><button type="button" data-lang="en" class="${LANG==="en"?"on":""}" data-noi18n>English</button></div></div>
    <div class="langrow"><span>Tourroute auf der Karte</span>${tglHtml("routeTgl",showRoute(),"Tourroute auf der Karte")}</div>
    <div class="langrow"><span>Meine Länder auf der Karte hervorheben</span>${tglHtml("cntTgl",showCountries(),"Meine Länder auf der Karte hervorheben")}</div>
    <div class="secttl">Mitteilungen aufs Handy</div>
    <div id="pushBox"></div>
    <div class="secttl">Hilfe</div>
    <div class="formbtns" style="margin:0 0 6px"><button class="btn v" data-act="openHelp">${ic("inbox")} Anleitung</button><button class="btn" data-act="openOnboard">Einführung ansehen</button></div>
    <div class="formbtns" style="margin:0 0 6px"><button class="btn" data-act="changelog">Was ist neu · Version ${APP_VERSION}</button></div>
    ${recapEntryHtml()}
    <div class="secttl">Konto</div>
    <div class="formbtns" style="margin:0 0 6px"><button class="btn" data-act="changeName">Benutzernamen ändern</button><button class="btn" data-safety="list">${ic("ban")} Blockierte Nutzer</button></div>
    ${state.user&&state.user.id===ADMIN_ID?`<div class="formbtns" style="margin:0 0 6px"><button class="btn" data-act="fbInbox">${ic("inbox")} Feedback-Postfach</button><button class="btn" data-act="venueAdmin">${ic("arena")} Admin: Venues${window._reviewCount?` <span class="revcount">${window._reviewCount}</span>`:""}</button></div>`:""}
    <details class="more"><summary>Mehr: Backup, App installieren</summary>
    <div class="secttl">Backup-Datei einspielen</div>
    <p class="hint">Füge hier die Daten aus deinem alten Tour-Atlas ein (Text kopieren & einfügen) oder wähle eine Backup-Datei.</p>
    <textarea class="in" id="impText" placeholder='{"venues":[…],"places":[…]}' style="min-height:90px;font-family:monospace;font-size:12px"></textarea>
    <div class="authmsg" id="impErr"></div>
    <div class="formbtns"><label class="btn" style="justify-content:center">${ic("folder")} Datei wählen<input type="file" id="impFile" accept=".json,application/json" hidden></label><button class="btn primary" id="impGo">Importieren</button></div>
    <div class="secttl">Backup</div>
    <p class="hint">Lädt alle deine Venues und Orte als Datei herunter.</p>
    <div class="formbtns"><button class="btn" id="expGo">${ic("download")} Backup herunterladen</button></div>
    <div class="secttl">App installieren</div>
    <p class="hint">iPhone: In Safari auf „Teilen“ → „Zum Home-Bildschirm“. Android: Im Chrome-Menü „App installieren“.</p>
    </details>
    <div class="formbtns" style="margin-top:14px"><button class="btn danger" id="logoutGo">Abmelden</button></div>
    <div class="legalrow"><a href="impressum.html" target="_blank" rel="noopener">Impressum</a><a href="privacy.html" target="_blank" rel="noopener">Datenschutz</a><a href="terms.html" target="_blank" rel="noopener">Nutzungsbedingungen</a><button type="button" class="linkbtn" data-act="deleteAccount">Konto löschen</button></div>`,"settings");
  $("#impFile").onchange=async ev=>{const f=ev.target.files[0];if(f)$("#impText").value=await f.text()};
  $("#impGo").onclick=async()=>{let obj;const raw=$("#impText").value.trim();
    try{obj=JSON.parse(raw)}catch(err){$("#impErr").textContent="Der Text ist unvollständig oder kein Daten-Text ("+raw.length+" Zeichen). Bitte nochmal komplett kopieren.";return}
    $("#impErr").textContent="";$("#impGo").disabled=true;$("#impGo").textContent="Importiere …";
    let ok=false;try{ok=await importData(obj)}catch(err){$("#impErr").textContent="Import-Fehler: "+(err.message||err)}
    $("#impGo").disabled=false;$("#impGo").textContent="Importieren";if(ok)closeSheet()};
  $("#expGo").onclick=exportData;
  $("#logoutGo").onclick=async()=>{await sb.auth.signOut();location.reload()};
};

/* ---------- Konto löschen (Recht auf Löschung, Pflicht im App Store) ---------- */
function openDeleteAccount(){
  const name=getUsername()||"";
  openSheet("Konto löschen",`<div id="delAcc">
    <p class="hint" style="font-size:14.5px">Damit werden <b>alle deine Daten endgültig gelöscht</b>: Venues, Einsätze, Touren, Profil und Profilbild, Freundschaften, Benachrichtigungen, Erfolge und dein Feedback. Das kann nicht rückgängig gemacht werden.</p>
    <p class="hint">Tipp: Lade vorher ein Backup herunter – dann kannst du deine Daten später wieder einspielen.</p>
    <div class="formbtns" style="margin:0 0 12px"><button type="button" class="btn" id="delBackup">${ic("download")} Backup herunterladen</button></div>
    <label class="f">Zur Bestätigung deinen Benutzernamen eingeben: <b>${esc(name)}</b></label>
    <input class="in" id="delName" autocomplete="off" autocapitalize="off" placeholder="${esc(name)}">
    <div class="authmsg" id="delMsg"></div>
    <div class="formbtns" style="margin-top:12px"><button type="button" class="btn" id="delCancel">Abbrechen</button><button type="button" class="btn danger" id="delGo" disabled>Konto endgültig löschen</button></div></div>`,"form");
  const go=$("#delGo"),inp=$("#delName");
  inp.oninput=()=>{go.disabled=inp.value.trim().toLowerCase()!==name.toLowerCase()};
  $("#delBackup").onclick=exportData;$("#delCancel").onclick=closeSheet;
  go.onclick=async()=>{if(!navigator.onLine){$("#delMsg").textContent="Dafür brauchst du Internet.";return}
    go.disabled=true;go.textContent="Lösche …";
    try{
      try{const {data}=await sb.storage.from("avatars").list(state.user.id);if(data&&data.length)await sb.storage.from("avatars").remove(data.map(f=>`${state.user.id}/${f.name}`))}catch(_){}
      const {error}=await sb.rpc("delete_my_account");if(error)throw error;
      try{for(const k of Object.keys(localStorage))if(/^vt-|^sb-/.test(k)||k.includes(state.user.id))localStorage.removeItem(k)}catch(_){}
      try{await sb.auth.signOut({scope:"local"})}catch(_){}
      try{if("caches" in window)for(const k of await caches.keys())if(/data|api/i.test(k))await caches.delete(k)}catch(_){}
      lsSet("vt-deleted","1");location.replace(location.pathname+"?deleted=1");
    }catch(e){go.disabled=false;go.textContent="Konto endgültig löschen";
      $("#delMsg").textContent=/function|not find|does not exist/i.test(String(e&&e.message))?"Das Löschen ist auf dem Server noch nicht eingerichtet – bitte melde dich beim Support.":"Löschen fehlgeschlagen: "+((e&&e.message)||e)}};
}
if(/[?&]deleted=1/.test(location.search)){history.replaceState(null,"",location.pathname);setTimeout(()=>toast(typeof LANG!=="undefined"&&LANG==="en"?"Your account and all your data have been deleted.":"Dein Konto und alle deine Daten wurden gelöscht."),600)}

/* ---------- Login ---------- */
const MOVED_IN=/[?&]moved=1/.test(location.search); // vor dem Einladungs-Code lesen, der die Adresse aufräumt
/* ---------- Einladungslinks ---------- */
// ?invite=CODE in der Adresse merken (auch über Registrierung & E-Mail-Bestätigung hinweg)
(function(){const q=new URLSearchParams(location.search);const c=q.get("invite");
  if(c&&/^[a-z0-9]{6,20}$/i.test(c)){lsSet("vt-invite",c);history.replaceState(null,"",location.pathname)}})();
let inviter=null; // {id,username} der Person, deren Link geöffnet wurde
async function resolvePendingInvite(){const c=lsGet("vt-invite",null);if(!c)return null;
  const {data,error}=await sb.rpc("resolve_invite",{code:c});if(error||!data||!data.length){lsSet("vt-invite",null);return null}
  inviter=data[0];return inviter}
async function handleInvite(){
  const c=lsGet("vt-invite",null);if(!c||!state.user)return;
  const inv=inviter||await resolvePendingInvite();if(!inv)return;
  if(inv.id===state.user.id){lsSet("vt-invite",null);return}
  const already=friends.some(f=>f.other_id===inv.id&&f.status==="accepted");
  openSheet("Einladung",`<div class="profilecard"><span class="fav big">${esc(inv.username.slice(0,1).toUpperCase())}</span>
    <div class="pname">${esc(inv.username)}</div><div class="psub">${already?"Ihr seid schon befreundet.":"lädt dich in den Venue Tracker ein"}</div>
    ${already?"":`<div class="formbtns"><button class="btn" data-inv="no">Später</button><button class="btn v" data-inv="yes">${ic("users")} Als Freund hinzufügen</button></div>`}</div>`,"invite");
  if(already)lsSet("vt-invite",null);
}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-inv]");if(!b)return;const c=lsGet("vt-invite",null);lsSet("vt-invite",null);
  if(b.dataset.inv==="no"){closeSheet();maybeOnboard();return}
  b.disabled=true;const {data,error}=await sb.rpc("accept_invite",{code:c});
  if(error){toast("Hat nicht geklappt: "+error.message);b.disabled=false;return}
  toast(data==="accepted"?`Du und ${inviter?inviter.username:"dein Kollege"} seid jetzt Freunde`:data==="already"?"Ihr seid schon befreundet":data==="self"?"Das ist dein eigener Link":"Der Einladungslink ist ungültig");
  closeSheet();await loadFriends();maybeOnboard();
});
async function myInviteLink(){
  const {data,error}=await sb.from("profiles").select("invite_code").eq("id",state.user.id).maybeSingle();
  if(error||!data||!data.invite_code)return null;
  return location.origin+location.pathname+"?invite="+data.invite_code;
}
async function shareInvite(){
  const url=await myInviteLink();if(!url){toast("Einladungslinks sind in der Datenbank noch nicht eingerichtet");return}
  const text=`Komm in den Venue Tracker – dort sehen wir, wer wann in welcher Halle war. Mein Name dort: ${getUsername()}`;
  if(navigator.share){try{await navigator.share({title:"Venue Tracker",text,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  try{await navigator.clipboard.writeText(text+"\n"+url);toast("Link kopiert – jetzt einfach verschicken")}catch(_){}
  const box=$("#invBox");if(box)box.innerHTML=`<input class="in" readonly value="${esc(url)}" onclick="this.select()">`;
}
/* QR-Code zum Einladen: Kollege scannt mit der Handykamera und landet direkt auf deinem Einladungslink */
async function showInviteQR(){
  const url=await myInviteLink();if(!url){toast("Einladungslinks sind in der Datenbank noch nicht eingerichtet");return}
  if(typeof qrSvg!=="function"){toast("QR-Code gerade nicht verfügbar");return}
  const me=getUsername();
  openSheet("QR-Code zum Einladen",`<div class="qrwrap">
    <div class="qrcard">${qrSvg(url,{quiet:3})}<div class="qrname">${ic("arena")} <b>${esc(me)}</b></div><small>Venue Tracker</small></div>
    <p class="qrhint">Lass deinen Kollegen den Code mit der <b>Handykamera</b> scannen. Er landet direkt bei deiner Einladung – nach dem Registrieren seid ihr Freunde.</p>
    <div class="formbtns"><button class="btn" data-act="qrSave">${ic("camera")} Als Bild</button><button class="btn v" data-act="shareInvite">Link teilen</button></div></div>`,"form");
  // Bildschirm hell halten, damit die Kamera den Code gut erkennt
  try{if(navigator.wakeLock)navigator.wakeLock.request("screen").catch(()=>{})}catch(_){}
}
async function saveInviteQR(){
  const url=await myInviteLink();if(!url)return;const me=getUsername();
  const W=1080,H=1350,c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"#1a0f2e");g.addColorStop(1,"#0d1824");x.fillStyle=g;x.fillRect(0,0,W,H);
  const F="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  x.textAlign="center";x.fillStyle="#e9ddff";x.font=`700 56px ${F}`;x.fillText("Venue Tracker",W/2,150);
  x.fillStyle="#cdb3ff";x.font=`500 40px ${F}`;x.fillText(`Einladung von ${me}`,W/2,215);
  const m=qrMatrix(url),n=m.length,q=3,size=760,cell=Math.floor(size/(n+2*q)),qs=cell*(n+2*q),ox=(W-qs)/2,oy=290;
  x.fillStyle="#fff";x.beginPath();x.roundRect?x.roundRect(ox-20,oy-20,qs+40,qs+40,36):x.rect(ox-20,oy-20,qs+40,qs+40);x.fill();
  x.fillStyle="#111";for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(m[r][k])x.fillRect(ox+(k+q)*cell,oy+(r+q)*cell,cell,cell);
  x.fillStyle="#b9a6dc";x.font=`500 34px ${F}`;x.fillText("Mit der Handykamera scannen",W/2,oy+qs+110);
  const blob=await new Promise(r=>c.toBlob(r,"image/png"));const file=new File([blob],"venue-tracker-einladung.png",{type:"image/png"});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:"Venue Tracker"});return}}catch(e){if(e&&e.name==="AbortError")return}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=file.name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);toast("Bild gespeichert");
}
let authMode="login";
function renderAuth(msg){
  $("#auth").classList.add("on");
  $("#authTitle").textContent=authMode==="login"?"Anmelden":authMode==="signup"?"Konto erstellen":"Passwort zurücksetzen";
  const ib=$("#authInvite");if(ib)ib.innerHTML=inviter?`<b>${esc(inviter.username)}</b> hat dich eingeladen. ${authMode==="signup"?"Erstell dir ein Konto – danach seid ihr direkt Freunde.":"Melde dich an, um die Einladung anzunehmen."}`:"";
  $("#authPw").style.display=authMode==="reset"?"none":"";
  $("#authUser").style.display=authMode==="signup"?"":"none";$("#authUser").required=authMode==="signup";const uh=$("#authUserHint");if(uh)uh.style.display=authMode==="signup"?"":"none";const at=$("#authTerms");if(at)at.style.display=authMode==="signup"?"":"none";
  $("#authGo").textContent=authMode==="login"?"Anmelden":authMode==="signup"?"Registrieren":"Link senden";
  $("#authSwitch").innerHTML=authMode==="login"?'Noch kein Konto? <a href="#" data-m="signup">Registrieren</a> · <a href="#" data-m="reset">Passwort vergessen</a>':'<a href="#" data-m="login">Zurück zur Anmeldung</a>';
  $("#authMsg").textContent=msg||"";
}
$("#authSwitch").addEventListener("click",e=>{const a=e.target.closest("[data-m]");if(!a)return;e.preventDefault();authMode=a.dataset.m;renderAuth()});
$("#authForm").onsubmit=async e=>{
  e.preventDefault();
  const email=$("#authEmail").value.trim(),pw=$("#authPw").value;
  const redirect=location.origin+location.pathname;
  $("#authGo").disabled=true;
  try{
    if(authMode==="login"){const {error}=await sb.auth.signInWithPassword({email,password:pw});if(error)throw error}
    else if(authMode==="signup"){
      const username=$("#authUser").value.trim();const bad=checkUsername(username);if(bad)throw new Error(bad);
      if(pw.length<8)throw new Error("Passwort bitte mit mindestens 8 Zeichen");
      if(!await usernameFree(username))throw new Error("Der Benutzername ist leider schon vergeben.");
      const {data,error}=await sb.auth.signUp({email,password:pw,options:{emailRedirectTo:redirect+(lsGet("vt-invite",null)?"?invite="+lsGet("vt-invite",null):""),data:{username}}});if(error)throw /database error/i.test(error.message||"")?new Error("Der Benutzername ist leider schon vergeben."):error;
      if(!data.session){authMode="login";renderAuth("Fast geschafft! Bestätige deine E-Mail über den Link, den wir dir gerade geschickt haben – danach hier anmelden.")}}
    else{const {error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:redirect});if(error)throw error;authMode="login";renderAuth("Wir haben dir einen Link zum Zurücksetzen geschickt.")}
  }catch(err){
    const m=String(err.message||err);
    $("#authMsg").textContent=/Invalid login/i.test(m)?"E-Mail oder Passwort falsch.":/not confirmed/i.test(m)?"Bitte bestätige zuerst deine E-Mail-Adresse.":/banned/i.test(m)?"Dieses Konto wurde gesperrt. Bei Fragen: venuetrackerapp@gmx.de":m;
  }finally{$("#authGo").disabled=false}
};
/* ---------- Benutzername ---------- */
function getUsername(){const m=state.user&&state.user.user_metadata;return (m&&m.username)||""}
function renderUname(){const el=$("#uname");if(!el)return;const n=getUsername();
  // Bild (oder Anfangsbuchstabe) immer zeigen, den Namen nur wenn Platz ist
  el.innerHTML=n?(myProfile&&myProfile.avatar_url?`<img class="hav" src="${esc(myProfile.avatar_url)}" alt="">`:`<span class="hav hletter">${esc(n.slice(0,1).toUpperCase())}</span>`)+`<span class="unametext">${esc(n)}</span>`:""}
async function loadMyProfile(){if(!state.user)return;const p=await fetchProfile(state.user.id);if(p){myProfile=p;setTimeout(()=>typeof renderStarter==="function"&&renderStarter(),0);renderUname();
  // ältere Konten: laufende Tour einmalig ins Profil übernehmen
  const t=getCurrentTour();if("current_tour" in p&&(p.current_tour||"")!==t)sb.from("profiles").update({current_tour:t}).eq("id",state.user.id).then(()=>{})}
  checkRenameNeeded()}
/* Doppelte Benutzernamen: vorübergehend umbenannt → beim nächsten Login um einen eigenen Namen bitten */
let _renameAsked=false;
async function checkRenameNeeded(){
  if(!state.user||_renameAsked)return;
  try{const {data,error}=await sb.from("profiles").select("username,must_rename").eq("id",state.user.id).maybeSingle();if(error||!data)return;
    if(data.username&&data.username!==getUsername())await setUsernameMeta(data.username); // Name im Konto angleichen
    if(data.must_rename){_renameAsked=true;openNameSheet(false,true)}}catch(_){}
}
async function usernameFree(name){const {data,error}=await sb.rpc("username_available",{name});if(error){console.warn(error);return true}return data!==false}
async function ensureUsername(){
  if(getUsername())return;
  // evtl. schon im Profil gespeichert (z. B. anderes Gerät)
  try{const {data}=await sb.from("profiles").select("username").eq("id",state.user.id).maybeSingle();
    if(data&&data.username){await setUsernameMeta(data.username);return}}catch(_){}
  openNameSheet(true);
}
async function setUsernameMeta(name){
  state.user={...state.user,user_metadata:{...(state.user.user_metadata||{}),username:name}};renderUname();
  await sb.auth.updateUser({data:{username:name}}).catch(()=>{});
}
function openNameSheet(first,forced){
  openSheet(first?"Wähle deinen Benutzernamen":forced?"Bitte neuen Benutzernamen wählen":"Benutzernamen ändern",`<form id="nf" autocomplete="off">
    ${first?`<p class="hint">Neu: Jeder hat jetzt einen Benutzernamen. Er erscheint oben neben den Einstellungen.</p>`:""}
    ${forced?`<p class="hint" data-noi18n>${LANG==="en"?`Every username now exists only once, so your colleagues can find you for sure. Someone else already had your name, so you are temporarily called <b>${esc(getUsername())}</b>. Please pick a name of your own.`:`Jeden Benutzernamen gibt es jetzt nur noch einmal, damit dich deine Kollegen eindeutig finden. Deinen Namen hatte schon jemand anderes, deshalb heißt du vorübergehend <b>${esc(getUsername())}</b>. Bitte such dir einen eigenen Namen aus.`}</p>`:""}
    <label class="f">Benutzername</label><input class="in" name="u" value="${esc(getUsername())}" placeholder="z. B. max.mustermann" maxlength="20" autocapitalize="off" required>
    <p class="hint" style="margin:4px 0 0">Tipp: Wähl einen Namen, unter dem dich Kollegen erkennen – z. B. Vor- und Nachname wie „max.mustermann“ statt nur „Max“. So finden dich deine Freunde leichter.</p>
    <small class="pfhint">3–20 Zeichen: Buchstaben, Zahlen, Punkt, Binde- und Unterstrich.</small>
    <div class="authmsg" id="nfErr"></div>
    <div class="formbtns"><button type="submit" class="btn v">Speichern</button></div></form>`,"form");
  const form=$("#nf");form.onsubmit=async e=>{e.preventDefault();const u=form.u.value.trim();const err=$("#nfErr");err.textContent="";
    const bad=checkUsername(u);if(bad){err.textContent=bad;return}
    if(u.toLowerCase()!==getUsername().toLowerCase()&&!await usernameFree(u)){err.textContent="Der Benutzername ist leider schon vergeben.";return}
    const {error}=await sb.from("profiles").upsert({id:state.user.id,username:u});
    if(!error)sb.from("profiles").update({must_rename:false}).eq("id",state.user.id).then(()=>{},()=>{});
    if(error){err.textContent=/duplicate|unique/i.test(error.message)?"Der Benutzername ist leider schon vergeben.":/relation|does not exist|schema cache/i.test(error.message)?"Benutzernamen sind in der Datenbank noch nicht eingerichtet.":error.message;return}
    await setUsernameMeta(u);closeSheet();toast("Hallo "+u+"!");};
}

/* ---------- Sprache ---------- */
document.addEventListener("click",e=>{const b=e.target.closest("[data-lang]");if(!b)return;if(b.dataset.lang!==LANG)setLang(b.dataset.lang)});
document.querySelectorAll(".authlang [data-lang]").forEach(b=>b.classList.toggle("on",b.dataset.lang===LANG));

/* ---------- Version & Neuigkeiten ---------- */
const APP_VERSION="0.10.29";
const CHANGELOG=[
 {v:"0.10.29",d:"01.01.2027",items:["Karte: Ländergrenzen wieder scharf wie vorher, ohne Schatten"]},
 {v:"0.10.25",d:"01.01.2027",items:["Karte: Länder, in denen du gearbeitet hast, leuchten heller – je mehr Einsätze, desto heller (abschaltbar in den Einstellungen)"]},
 {v:"0.10.24",d:"30.12.2026",items:["Bessere Suche: genaue Treffer zuerst, keine Zufallstreffer mitten im Wort, Kürzel wie FFM, HH oder NYC"]},
 {v:"0.10.23",d:"27.12.2026",items:["Errungenschaft im Profil schließen führt zurück ins Profil"]},
 {v:"0.10.22",d:"27.12.2026",items:["Verschiedene Hallen am selben Ort (z. B. Stadthalle D und F) werden nicht mehr zusammengelegt"]},
 {v:"0.10.21",d:"27.12.2026",items:["Einstellungen: Auswahl der Mitteilungen zum Ausklappen"]},
 {v:"0.10.20",d:"22.12.2026",items:["Nutzungsbedingungen – zu finden in den Einstellungen ganz unten"]},
 {v:"0.10.19",d:"22.12.2026",items:["Kleine Verbesserungen bei Meldungen"]},
 {v:"0.10.18",d:"22.12.2026",items:["Nutzer melden und blockieren – unten im Profil der Person","Blockierte Nutzer verwalten unter Einstellungen → Konto"]},
 {v:"0.10.17",d:"22.12.2026",items:["Neues Profil-Design als Visitenkarte: Banner passend zu deinem Gewerk, Zahlen auf einen Blick","Banner selbst aussuchen unter „Profil bearbeiten“"]},
 {v:"0.10.16",d:"22.12.2026",items:["Weiche Übergänge beim Wechsel zwischen den Reitern unten"]},
 {v:"0.10.15",d:"22.12.2026",items:["Neue Schalter für Tourroute und Mitteilungen"]},
 {v:"0.10.14",d:"22.12.2026",items:["Mitteilungen: Einstellungen laden zuverlässig"]},
 {v:"0.10.13",d:"22.12.2026",items:["Mitteilungen aufs Handy: in den Einstellungen an- und ausschalten und auswählen, wofür (Freundschaftsanfragen, eingetragen, Freund in deiner Stadt, alles andere)"]},
 {v:"0.10.12",d:"22.12.2026",items:["Offline-Hinweis: ohne Netz siehst du oben, dass deine Einträge gespeichert werden, sobald du wieder online bist"]},
 {v:"0.10.11",d:"22.12.2026",items:["Handy: große Fenster bleiben unter der Statusleiste und über der Reiter-Leiste"]},
 {v:"0.10.10",d:"22.12.2026",items:["Scrollbalken in Lila passend zum Design"]},
 {v:"0.10.9",d:"22.12.2026",items:["Auch am PC: Kopfzeile ohne Versionsnummer und Benutzername"]},
 {v:"0.10.8",d:"22.12.2026",items:["Profilbild oben so groß wie Glocke und Einstellungen"]},
 {v:"0.10.7",d:"22.12.2026",items:["Handy: Kopfzeile aufgeräumt – ohne Versionsnummer und Benutzername. „Was ist neu“ findest du jetzt in den Einstellungen"]},
 {v:"0.10.6",d:"22.12.2026",items:["iPhone: Kopfzeile sitzt etwas tiefer und ist nicht mehr unter dem Unschärfe-Streifen von iOS"]},
 {v:"0.10.5",d:"22.12.2026",items:["Fenster tauchen nach dem Schließen nicht mehr kurz als Schatten auf"]},
 {v:"0.10.4",d:"22.12.2026",items:["Fenster schließen jetzt flüssig"]},
 {v:"0.10.3",d:"22.12.2026",items:["Feedback-Knopf und Legende links unten überlappen nicht mehr"]},
 {v:"0.10.2",d:"22.12.2026",items:["Fenster blitzen beim Schließen nicht mehr kurz auf"]},
 {v:"0.10.1",d:"22.12.2026",items:["Fenster öffnen und schließen jetzt deutlich weicher"]},
 {v:"0.10.0",d:"22.12.2026",items:["Neues Fenster-Design: alle Fenster schweben jetzt als Karte in der Mitte und wachsen aus dem Knopf, den du angetippt hast"]},
 {v:"0.9.99",d:"22.12.2026",items:["Das „+“-Menü klappt jetzt direkt aus dem Plus auf und verschwindet wieder darin"]},
 {v:"0.9.98",d:"22.12.2026",items:["Legende auf der Karte nicht mehr von der Leiste verdeckt"]},
 {v:"0.9.97",d:"22.12.2026",items:["Neue Leiste unten: der aktive Reiter sitzt in einer Pille, die beim Wechseln gleitet – oder mit dem Finger über die Leiste wischen"]},
 {v:"0.9.96",d:"21.12.2026",items:["Der Hinweis „Willkommen auf venuetracker.de“ erscheint nur noch ein einziges Mal"]},
 {v:"0.9.95",d:"18.12.2026",items:["Keine doppelten Benachrichtigungen mehr: Errungenschaften nur einmal (auch mit Handy + PC), mehrtägige Einsätze nur eine Meldung, alte Doppelte werden zusammengefasst"]},
 {v:"0.9.94",d:"18.12.2026",items:["Schnellerer Start: Kollegen-Venues werden nur noch geladen, wenn sie neu sind oder sich geändert haben"]},
 {v:"0.9.93",d:"18.12.2026",items:["Kollegen-Venues laden schneller: alle Teile gleichzeitig statt nacheinander"]},
 {v:"0.9.92",d:"18.12.2026",items:["Tour-Import: Speichern-Knopf zählt nur angehakte Termine"]},
 {v:"0.9.90",d:"18.12.2026",items:["Touren: „Weitere Termine aus Datei / Liste“ – neuen Tourplan hochladen, schon eingetragene Termine werden übersprungen"]},
 {v:"0.9.89",d:"18.12.2026",items:["Admin-Bereich auf dem Handy: nichts mehr abgeschnitten"]},
 {v:"0.9.88",d:"17.12.2026",items:["Karte flüssiger auf dem Handy: Küstenschatten braucht viel weniger Grafikspeicher"]},
 {v:"0.9.87",d:"17.12.2026",items:["Neue Venue: deutlicher Hinweis, wenn es die Venue schon gibt – so landet jede Halle nur einmal auf der Karte"]},
 {v:"0.9.86",d:"17.12.2026",items:["Freunde-Reiter: „Kollegen, die du kennen könntest“ – Vorschläge aus den Freunden deiner Freunde","Wird eine Venue nicht freigegeben, bekommst du jetzt eine Nachricht mit dem Grund"]},
 {v:"0.9.85",d:"17.12.2026",items:["Graue Punkte erscheinen schon eine Zoomstufe früher"]},
 {v:"0.9.84",d:"17.12.2026",items:["Karte aufgeräumt: graue Punkte (hier waren Kollegen) erscheinen erst, wenn du weiter reinzoomst"]},
 {v:"0.9.83",d:"17.12.2026",items:["Einstellungen: doppelter „Freunde“-Knopf entfernt – Freunde gibt’s im eigenen Reiter"]},
 {v:"0.9.82",d:"17.12.2026",items:["Profil aufgeräumt: Freunde, Einladen und QR-Code findest du jetzt im Reiter „Freunde“ unten"]},
 {v:"0.9.81",d:"17.12.2026",items:["iPhone: zweiter Anlauf gegen die verschwommene Kopfzeile"]},
 {v:"0.9.80",d:"17.12.2026",items:["iPhone: Kopfzeile nicht mehr verschwommen – der Unschärfe-Schleier von iOS oben ist weg"]},
 {v:"0.9.79",d:"17.12.2026",items:["Beim Wischen auf der Karte wackelt die App am iPhone nicht mehr mit"]},
 {v:"0.9.78",d:"17.12.2026",items:["Icons oben (Glocke, Einstellungen, Karten-Buttons) auf dem Handy gestochen scharf"]},
 {v:"0.9.77",d:"17.12.2026",items:["Suchleiste auf der Karte klar statt milchig – kein verschwommener Glas-Effekt mehr"]},
 {v:"0.9.76",d:"17.12.2026",items:["Reiter „Freunde“ am Computer mittig ausgerichtet"]},
 {v:"0.9.75",d:"17.12.2026",items:["Neuer Reiter „Freunde“ unten in der Leiste: Freundesliste, Anfragen, Suche und Einladen auf einen Tipp"]},
 {v:"0.9.74",d:"17.12.2026",items:["Einmaliger Hinweis: ein Benutzername, unter dem dich Kollegen erkennen, hilft beim Finden von Freunden"]},
 {v:"0.9.73",d:"17.12.2026",items:["Tipp zum Benutzernamen auch unter „Profil bearbeiten“"]},
 {v:"0.9.72",d:"17.12.2026",items:["Tipp beim Benutzernamen: ein Name, unter dem dich Kollegen erkennen, hilft beim Finden von Freunden"]},
 {v:"0.9.71",d:"17.12.2026",items:["Bei Freunden siehst du jetzt alle Errungenschaften – mit Stufe und Fortschritt, genau wie bei dir"]},
 {v:"0.9.70",d:"17.12.2026",items:["Errungenschaften von Kollegen sehen jetzt aus wie die eigenen: mit Name, Stufe und Fortschritt – antippen zeigt die Stufen"]},
 {v:"0.9.69",d:"17.12.2026",items:["Namen antippen öffnet das Profil – in den Benachrichtigungen und bei „Freunde unterwegs“"]},
 {v:"0.9.68",d:"17.12.2026",items:["Admin: neuer Reiter „Gleicher Ort“ – verschieden benannte Venues fast am selben Punkt prüfen"]},
 {v:"0.9.67",d:"17.12.2026",items:["Karte beim Zoomen und Verschieben deutlich flüssiger (Städtenamen werden ohne Neuberechnung der Seite gezeichnet)","Tippen in der Suche reagiert sofort – die Vorschläge kommen direkt danach","Venues der Kollegen laden schneller"]},
 {v:"0.9.66",d:"16.12.2026",items:["Hinweis beim Anlegen neuer Venues: nur den Ort eintragen – Festivals sind Produktionen"]},
 {v:"0.9.65",d:"16.12.2026",items:["Admin: Hallen von Hand ins Verzeichnis eintragen, bearbeiten und löschen"]},
 {v:"0.9.64",d:"16.12.2026",items:["App startet viel schneller – vor allem bei schlechtem Netz in der Halle: sie lädt sich jetzt direkt aus dem Speicher des Handys","Neue Versionen werden im Hintergrund geladen; ein kleiner Hinweis zeigt, wenn eine bereitsteht"]},
 {v:"0.9.63",d:"15.12.2026",items:["Hat eine Halle einen neuen Namen? Jetzt direkt bei der Venue melden – nach der Prüfung heißt sie für alle so","Die Suche findet Hallen auch unter ihrem früheren Namen"]},
 {v:"0.9.62",d:"14.12.2026",items:["Admin: neuer Reiter „Schreibweise“ – Ortsnamen mit Tippfehlern, Kleinschreibung oder Leerzeichen prüfen"]},
 {v:"0.9.61",d:"14.12.2026",items:["Suche deutlich schneller (vor allem auf dem Handy)","„münc“ findet jetzt München – halb getippte Wörter mit c wurden nicht gefunden","Passt eine Stadt genau, werden ähnlich geschriebene nicht mehr daneben angezeigt (Hamburg ≠ Homburg)"]},
 {v:"0.9.60",d:"14.12.2026",items:["Vorbereitung für den Umzug auf die neue Adresse venuetracker.de: Hinweis in der App, automatische Weiterleitung, nichts geht verloren"]},
 {v:"0.9.59",d:"14.12.2026",items:["Tourplan einlesen: Daten wie „17-Apr-23“, Pläne mit Wochentag vor dem Datum, Wochen-/Shownummern, Musical-Pläne (Preview, Premiere, One Day Load-in) und Feiertage werden jetzt richtig erkannt"]},
 {v:"0.9.58",d:"14.12.2026",items:["Venue noch aufgeräumter: Notiz oben, darunter „Vergangene Produktionen“, „Einsätze“ und „Einsatz eintragen“ zum Aufklappen"]},
 {v:"0.9.56",d:"14.12.2026",items:["Venues übersichtlicher: die Produktionen einer Halle sind unter „Vergangene Produktionen“ zugeklappt"]},
 {v:"0.9.55",d:"14.12.2026",items:["Notiz zur Venue: direkt in der Venue unter „Notiz zur Venue“ schreiben – Ladezone, Parken, Catering … Zugeklappt nur eine Zeile"]},
 {v:"0.9.54",d:"14.12.2026",items:["Neue Venues von Kollegen erscheinen jetzt auch ohne Neuladen – beim Zurückkehren in die App und alle 10 Minuten"]},
 {v:"0.9.53",d:"14.12.2026",items:["Impressum ergänzt","Schriften werden jetzt direkt mit der App geladen (nicht mehr von Google) – besser für den Datenschutz"]},
 {v:"0.9.52",d:"14.12.2026",items:["Datenschutzerklärung in den Einstellungen und beim Anmelden","Konto löschen: Einstellungen → ganz unten – entfernt alle deine Daten (vorher Backup möglich)"]},
 {v:"0.9.51",d:"13.12.2026",items:["„Viele Termine in einer Halle“ sieht jetzt aus wie das normale Eintragen – du wählst: eine Produktion über mehrere Tage oder mehrere Produktionen"]},
 {v:"0.9.50",d:"13.12.2026",items:["Weniger doppelte Venues: beim Tracken vor Ort stehen Venues aus der App vor Kartentreffern, und vor dem Anlegen fragt die App, ob es die Halle schon gibt"]},
 {v:"0.9.49",d:"13.12.2026",items:["„Einsatz hier eintragen“ auf der Karte: jetzt auch von–bis für mehrere Tage"]},
 {v:"0.9.48",d:"13.12.2026",items:["Dein Jahr 2026 ist da: der Jahresrückblick ist jetzt immer ab 1. Dezember verfügbar"]},
 {v:"0.9.47",d:"12.12.2026",items:["Mit dabei: Kollegen, die noch nicht in der App sind, als Namen eintragen und direkt einladen – treten sie bei, verknüpfst du eure Shows mit einem Tipp","Freunde: Vorschläge für Kollegen, die du kennen könntest (gemeinsame Freunde, gleiche Firma, gleiches Gewerk)","Nach dem Tourplan-Import: „Wer war noch dabei?“","Erste Schritte: „Finde 3 Kollegen“ · neuer Erfolg „Talentscout“ für eingeladene Kollegen"]},
 {v:"0.9.46",d:"12.12.2026",items:["Neue Gewerke: Kostüm & Styling (Kostüm, Make Up Artist, Hairstyle), Setbau, Stagehand, Steadicam Operator, Regie Techniker, Projektleitung, Örtlicher Technischer Leiter, Producer, Regisseur, Regieassistent, Choreograph, Künstlerbetreuung"]},
 {v:"0.9.45",d:"12.12.2026",items:["Gewerke neu sortiert und genauer: z. B. Licht Operator, Audio FOH, UHF, Playback Operator, Bildmischer, Medienserver & Zuspielung, Technischer Leiter, Veranstalter"]},
 {v:"0.9.43",d:"12.12.2026",items:["Gewerke im Profil nach Bereichen sortiert (Licht, Audio, Video, Rigging & Bühne …) – antippen zum Aufklappen"]},
 {v:"0.9.42",d:"12.12.2026",items:["Neue Gewerke: Licht Systemer und Audio Systemer"]},
 {v:"0.9.41",d:"12.12.2026",items:["Tourplan einlesen: auch Kalender-Ansichten (Monat als Überschrift, „1 THU …“, mehrere Monate nebeneinander) und dunkle Screenshots","„STADT | HALLE #1“ wird aus Notizen herausgelesen, Load In, Production, Rehearsal, Pre Rigging und Feiertage werden übersprungen"]},
 {v:"0.9.40",d:"12.12.2026",items:["Jahresrückblick im Story-Format: füllt bei Instagram den ganzen Bildschirm – mit der Karte deiner Route","Als Post (4:5) kannst du ihn weiterhin teilen"]},
 {v:"0.9.39",d:"11.12.2026",items:["Tourplan einlesen: auch eingescannte PDFs und Excel-/CSV-Listen","Übersprungene Tage (frei, Reise, Aufbau …) kannst du ansehen und mit einem Tipp doch übernehmen","Englische Städtenamen (Munich, Vienna …), „Frankfurt“ ohne „am Main“ und Lesefehler im Foto werden erkannt","Halle einmal ausgewählt – gilt automatisch für weitere Tage in derselben Stadt","Tour über Silvester ohne Jahreszahl: Januar-Termine landen im neuen Jahr"]},
 {v:"0.9.38",d:"11.12.2026",items:["Tourplan als PDF, Excel-Liste oder Foto einlesen: „Vergangene Tour hinzufügen“ → „Tourplan einlesen“ – Show-Termine werden erkannt, freie Tage, Reise und Aufbau weggelassen","Versehentlich gelöscht? Nach dem Löschen eines Einsatzes oder einer Venue gibt es 6 Sekunden lang „Rückgängig“","Bessere Suche: zuletzt gesucht, Treffer hervorgehoben, eigene Touren findbar, Hilfe, wenn nichts gefunden wird"]},
 {v:"0.9.37",d:"08.12.2026",items:["Neue Venues kannst du sofort nutzen – für alle anderen erscheinen sie, sobald sie geprüft sind. So bleibt die gemeinsame Karte sauber","Vorschläge finden Hallen jetzt auch in anderer Wortreihenfolge („Stadthalle Wien“ → „Wiener Stadthalle“)"]},
 {v:"0.9.36",d:"08.12.2026",items:["Neue Venues brauchen jetzt eine Adresse mit Straße und einen genauen Kartenpunkt – damit alle Hallen an der richtigen Stelle sitzen","Adresssuche funktioniert auch, wenn der Kartendienst mal ausfällt","Venue löschen direkt in der Venue"]},
 {v:"0.9.35",d:"07.12.2026",items:["Doppelte Venues: beim Anlegen fragt die App, ob du eine schon vorhandene Venue (andere Schreibweise) meinst","Doppelt angelegte Venues im Venues-Tab zusammenführen","Gewerk: Props und Kinetik (Automation), Qualifikationen: SQQ2 Level 1–3, Fachkundige für Veranstaltungsrigging","Freund-Profil schließen führt zurück zur Freundesliste"]},
 {v:"0.9.34",d:"07.12.2026",items:["Tour geschafft: beendete Touren mit Route, Shows, Städten, Ländern und Kilometern als Bild teilen – als Post oder Story","Anleitung auf den neuesten Stand gebracht","Erste Schritte: Anleitung ansehen statt Tour und Freund"]},
 {v:"0.9.33",d:"07.12.2026",items:["Alle Wege zum Eintragen gesammelt unter dem lila + (die Knöpfe im Venues-Reiter sind umgezogen)"]},
 {v:"0.9.32",d:"07.12.2026",items:["Plus-Knopf mit Auswahl: Ich bin gerade hier, Einsatz nachtragen, ganze Tour einfügen, viele Termine in einer Halle","„Erste Schritte“-Checkliste für neue Nutzer","Kurze Tipps beim ersten Besuch eines Bereichs","Profil-Fortschritt im eigenen Profil","Beispiel beim Tour-Import, Einstellungen übersichtlicher"]},
 {v:"0.9.31",d:"07.12.2026",items:["Schnellere Karte bei vielen Kollegen-Venues","Weniger Datenverbrauch bei Updates: Kartendaten und Bibliotheken bleiben gespeichert","Profil-Abzeichen „App-Entwickler“ und „Pionier“"]},
 {v:"0.9.30",d:"06.12.2026",items:["Mehrere Termine in einer Venue auf einmal nachtragen – jeder mit eigenem Datum und eigener Produktion, auch als Liste zum Einfügen"]},
 {v:"0.9.29",d:"06.12.2026",items:["„Neu im Venue Tracker“: kurzer Überblick über neue Funktionen nach einem Update"]},
 {v:"0.9.28",d:"06.12.2026",items:["Produktionen filtern: Alle, Touren oder Einzeljobs","Mehrtägige Einsätze: mit „bis“-Datum z. B. ein Festival über mehrere Tage auf einmal eintragen"]},
 {v:"0.9.27",d:"06.12.2026",items:["Errungenschaften erscheinen bei Freunden in „Freunde unterwegs“ – mit Daumen hoch, der als Benachrichtigung ankommt"]},
 {v:"0.9.26",d:"06.12.2026",items:["Neue Stufen bei Errungenschaften erscheinen auch als Benachrichtigung"]},
 {v:"0.9.25",d:"06.12.2026",items:["Errungenschaften im Profil: Abzeichen in bis zu 6 Stufen für Venues, Einsätze, Touren, Länder, Städte, Freunde, Kilometer und mehr – mit Meldung, sobald du eine neue erreichst"]},
 {v:"0.9.24",d:"06.12.2026",items:["Schneller: Venue-Liste baut Details erst beim Aufklappen, Seite lädt schneller, weniger doppelte Abfragen"]},
 {v:"0.9.23",d:"06.12.2026",items:["Venues ohne Einsatz (z. B. nach dem Löschen des letzten Eintrags) werden auf der Karte grau und zählen nicht mehr in deinen Zahlen"]},
 {v:"0.9.22",d:"06.12.2026",items:["Tour-Import: Hallen mit Allerweltsnamen (z. B. „Arena“) werden nicht mehr in der falschen Stadt vorgeschlagen"]},
 {v:"0.9.21",d:"06.12.2026",items:["QR-Code zum Freunde-Einladen: Kollege scannt mit der Handykamera und landet direkt bei deiner Einladung (auch als Bild zum Teilen)"]},
 {v:"0.9.20",d:"06.12.2026",items:["Feedback: Du bekommst eine Nachricht in der App, sobald dein Feedback erledigt ist"]},
 {v:"0.9.19",d:"06.12.2026",items:["„Leaflet“-Hinweis auf der Karte entfernt, Kartenquelle nur noch als kleines ⓘ"]},
 {v:"0.9.18",d:"06.12.2026",items:["Zoom-Knöpfe auf der Karte entfernt (überlappten mit dem +)"]},
 {v:"0.9.17",d:"05.12.2026",items:["Profil: Anzahl der Touren als vierte Kennzahl"]},
 {v:"0.9.16",d:"05.12.2026",items:["Tastatur: mit Tab von Feld zu Feld springen (Shift+Tab zurück), der Fokus bleibt im offenen Fenster"]},
 {v:"0.9.15",d:"05.12.2026",items:["Kartensuche: Land eingeben (auch UK, USA, England …) zeigt alle Venues des Landes alphabetisch"]},
 {v:"0.9.14",d:"05.12.2026",items:["Tour-Import: eine neu angelegte Halle kann bei den Folgeterminen direkt ausgewählt werden – oder mit einem Tipp für alle Termine in der Stadt übernommen"]},
 {v:"0.9.13",d:"05.12.2026",items:["Tour-Import erkennt mehr Datumsformate: US-Datum (MM/TT/JJ), ISO, „Dec 5, 2026“, „5th December“ – mit Umschalter Tag/Monat"]},
 {v:"0.9.12",d:"05.12.2026",items:["Touren nachträglich bearbeiten: „+ Show“ fügt auch beendeten Touren weitere Shows hinzu"]},
 {v:"0.9.11",d:"05.12.2026",items:["Einzelnen Einsatz bearbeiten: Datum, Halle, Produktion und Notiz ändern (Stift-Symbol in der Tour und bei der Venue)"]},
 {v:"0.9.10",d:"05.12.2026",items:["Einsatz nachtragen: Hallen, die die App noch nicht kennt (z. B. Cardiff, Glasgow), werden jetzt online gefunden"]},
 {v:"0.9.9",d:"05.12.2026",items:["Schnelleres Zoomen und Verschieben der Karte","Tour-Import legt neue Hallen nicht mehr doppelt an"]},
 {v:"0.9.8",d:"05.12.2026",items:["Laufende Tour wird auf der Karte als Route angezeigt (gefahren durchgezogen, kommende Shows gestrichelt)","Gefahrene Kilometer bei jeder Produktion (Straßenroute)","Tourroute ein- und ausblendbar (Auge-Symbol auf der Karte oder in den Einstellungen)"]},
 {v:"0.9.7",d:"05.12.2026",items:["Jahresrückblick „Dein Jahr“: Shows, Kilometer, Halle des Jahres, Crew, stärkster Monat – als Bild zum Teilen. Das laufende Jahr gibt es ab 25. Dezember, frühere Jahre jederzeit (Profil & Einstellungen)"]},
 {v:"0.9.6",d:"05.12.2026",items:["Tour-Import: fehlende Venue direkt beim Prüfen neu anlegen – mit Adresse und genauem Kartenpunkt"]},
 {v:"0.9.5",d:"05.12.2026",items:["Kartensuche: eigene Vorschlagsliste mit Städten, Venues und Adressen – funktioniert jetzt in allen Browsern"]},
 {v:"0.9.4",d:"05.12.2026",items:["Profil: selbstständig und/oder bei einer Firma (mit Firmenname)"]},
 {v:"0.9.3",d:"05.12.2026",items:["Sprachauswahl: Deutsch und Englisch (Einstellungen)"]},
 {v:"0.9.2",d:"05.12.2026",items:["Kollegen pro Person und Show eintragen: z. B. Fabian die ganze Tour, Simon nur 2 Shows"]},
 {v:"0.9.1",d:"05.12.2026",items:["Kollegen bei einer Tour nur für einzelne Shows eintragen – Häkchen pro Show"]},
 {v:"0.9.0",d:"05.12.2026",items:["Versionsnummer und diese Neuigkeiten-Liste oben neben dem Namen","Feedback-Knopf auf der Karte – mit Text und Screenshot","Instagram-Name im Profil","Produktionen bearbeiten: umbenennen, zusammenlegen, Tour/Einzeljob, löschen","Freunde von Freunden im Profil sehen und anfragen","Anleitung in den Einstellungen und Einführung für neue Nutzer","Gemeinsame Einsätze nach Touren zusammengefasst","„Gerade auf Tour“ im Profil und in der Freundesliste","„Mit dabei“ markiert niemanden mehr automatisch"]},
 {v:"0.8.0",d:"05.12.2026",items:["Mehrere Termine auf einmal einfügen – Tourdaten als Text","Schnell-Eintrag mit „Speichern & nächster“","Über 115 Hallen auch unter alten Namen auffindbar (z. B. O2 World, Sparkassen-Arena)","Kollegen nachträglich für eine Show oder die ganze Tour eintragen","Venues sortieren: meiste Einsätze oder A–Z","Hallensuche direkt im Import"]},
 {v:"0.7.0",d:"05.12.2026",items:["Profile mit Bild, Gewerk, Qualifikationen, Herkunft und „Über mich“","Profile von Freunden mit gemeinsamen Einsätzen","Einladungslinks: ein Tipp und ihr seid befreundet","Streifen auf der Atlas-Karte behoben"]},
 {v:"0.6.0",d:"05.12.2026",items:["Verzeichnis mit 269 großen Hallen in ganz Europa","Städtenamen erst beim Reinzoomen","Benachrichtigungen mit „Bei mir eintragen“","Einfarbige Symbole statt Emojis"]},
 {v:"0.5.0",d:"05.12.2026",items:["Benutzernamen","Freunde suchen und Freundschaftsanfragen","„Mit dabei“: Kollegen beim Einsatz markieren","Tab „Freunde unterwegs“","Venues der Kollegen als graue Punkte auf der Karte"]},
 {v:"0.4.0",d:"05.12.2026",items:["Venue tracken per Standort mit dem +","Laufende Tour, die bei jedem Eintrag drinsteht","Einzeljob oder Tour","Genaue Adresspunkte für alle Venues"]},
 {v:"0.3.0",d:"05.12.2026",items:["Atlas-Karte wie in der ersten Version, Straßen beim Reinzoomen","Durchgehend dunkles Design"]},
 {v:"0.2.0",d:"05.12.2026",items:["Import der bisherigen Daten und Backup-Download","Genaue Fehlermeldungen beim Import","Kartenkacheln von OpenStreetMap"]},
 {v:"0.1.0",d:"05.12.2026",items:["Erste Version als Web-App: Karte, Venues, Touren, Login, offline nutzbar"]}
];
function renderVerBadge(){const b=$("#verBadge");if(!b)return;b.textContent="Beta "+APP_VERSION.replace(/\.0$/,"");b.classList.toggle("new",lsGet("vt-seen-version",null)!==APP_VERSION)}
function openChangelog(){
  lsSet("vt-seen-version",APP_VERSION);renderVerBadge();
  openSheet("Neuigkeiten",`<div class="betanote">${ic("bell")}<div><b>Beta-Phase</b>Der Venue Tracker wird gerade aufgebaut. Es kann noch hier und da haken – über den Feedback-Knopf auf der Karte hilfst du, ihn besser zu machen.</div></div>
    ${CHANGELOG.map((c,i)=>`<div class="cl ${i===0?"cur":""}"><div class="clh"><b>Version ${c.v}</b>${i===0?`<span class="tag">aktuell</span>`:""}<small>${c.d}</small></div><ul data-noi18n>${((LANG==="en"&&CHANGELOG_EN[c.v])||c.items).map(x=>`<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}`,"form");
}
$("#verBadge").onclick=()=>openChangelog();
renderVerBadge();

/* ---------- Feedback ---------- */
// E-Mail-Weiterleitung über FormSubmit mit geheimem Alias – die echte Adresse steht nirgends im Code.
const FEEDBACK_ALIAS="70afce137d598cf28e29b3ee06738f2d"; // FormSubmit-Alias (die echte Adresse steht nicht im Code)
const ADMIN_ID="5186785d-03ec-49e9-abd7-cce104db65a8";
function openFeedback(){
  openSheet("Feedback",`<form id="fbf"><p class="hint">Was fehlt, was nervt, was ist kaputt? Schreib's uns – gern mit Screenshot.</p>
    <textarea class="in" name="msg" maxlength="4000" required style="min-height:140px" placeholder="Deine Nachricht …"></textarea>
    <label class="fbfile"><input type="file" accept="image/*" id="fbImg" hidden><span id="fbImgLbl">${ic("camera")} Screenshot anhängen (optional)</span></label>
    <div id="fbPrev"></div>
    <div class="formbtns"><button type="button" class="btn" data-act="fbCancel">Abbrechen</button><button type="submit" class="btn v">Senden</button></div></form>`,"form");
  const fi=$("#fbImg");fi.onchange=()=>{const f=fi.files[0];if(!f)return;$("#fbImgLbl").innerHTML=`${ic("check")} ${esc(f.name.slice(0,40))}`;
    $("#fbPrev").innerHTML=`<img src="${URL.createObjectURL(f)}" style="max-width:100%;max-height:220px;border-radius:12px;margin-top:8px">`};
  $("#fbf").onsubmit=async e=>{e.preventDefault();const msg=$("#fbf").msg.value.trim();if(!msg){toast("Bitte eine Nachricht schreiben");return}
    const btn=$("#fbf").querySelector('[type=submit]');btn.disabled=true;btn.textContent="Sende …";
    let url=null;
    try{const f=fi.files[0];
      if(f){const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(f)});
        const M=1600,sc=Math.min(1,M/Math.max(img.width,img.height)),c=document.createElement("canvas");c.width=Math.round(img.width*sc);c.height=Math.round(img.height*sc);
        c.getContext("2d").drawImage(img,0,0,c.width,c.height);const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));
        const path=`${state.user.id}/${Date.now()}-${Math.random().toString(36).slice(2,10)}.jpg`;
        const up=await sb.storage.from("feedback").upload(path,blob,{contentType:"image/jpeg"});if(up.error)throw up.error;
        url=sb.storage.from("feedback").getPublicUrl(path).data.publicUrl}
      const info=`${navigator.userAgent.slice(0,180)} · ${innerWidth}×${innerHeight}`;
      const {error}=await sb.from("feedback").insert({username:getUsername(),message:msg,screenshot_url:url,info});if(error)throw error;
      if(FEEDBACK_ALIAS){fetch("https://formsubmit.co/ajax/"+FEEDBACK_ALIAS,{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},
        body:JSON.stringify({_subject:"Venue Tracker Feedback von "+getUsername(),_template:"table",_captcha:"false",Benutzer:getUsername(),Nachricht:msg,Screenshot:url||"–",Geraet:info})}).catch(()=>{})}
      closeSheet();toast("Danke für dein Feedback!");
    }catch(err){console.warn(err);toast("Senden fehlgeschlagen: "+(err.message||err));btn.disabled=false;btn.textContent="Senden"}
  };
}
async function openFeedbackInbox(){
  const {data,error}=await sb.from("feedback").select("*").order("created_at",{ascending:false}).limit(100);
  if(error){toast("Feedback konnte nicht geladen werden");return}
  const open=data.filter(f=>f.status!=="done"&&!String(f.message||"").startsWith("[Fehler]")).length,errs=data.filter(f=>String(f.message||"").startsWith("[Fehler]")).length;
  const isErr=f=>String(f.message||"").startsWith("[Fehler]");
  const repBtn=f=>{if(!String(f.message||"").startsWith("[Meldung]"))return "";let j=null;try{j=JSON.parse(f.info||"")}catch(_){}
    return j&&j.reported_id?`<div class="formbtns" style="margin:8px 0 0"><button class="btn sm" data-prof="${esc(j.reported_id)}">Profil von ${esc(j.reported_name||"?")} ansehen</button></div>`:""};
  const item=f=>`<div class="note fbitem ${f.status==="done"?"done":""} ${isErr(f)?"fberr":""}" data-fbid="${f.id}"><div class="nbody"><b>${esc(f.username||"?")}</b> <small class="nt">${new Date(f.created_at).toLocaleString("de-DE")}</small>
    <div style="white-space:pre-wrap;margin-top:4px">${esc(f.message)}</div>${f.screenshot_url?`<a href="${esc(f.screenshot_url)}" target="_blank" rel="noopener"><img src="${esc(f.screenshot_url)}" style="max-width:100%;max-height:200px;border-radius:10px;margin-top:8px"></a>`:""}
    ${f.status==="done"?`<div class="fbdone">${ic("check")} Erledigt gemeldet${f.resolved_at?` · ${new Date(f.resolved_at).toLocaleDateString("de-DE")}`:""}${f.reply?`<span>„${esc(f.reply)}“</span>`:""}</div>`
      :isErr(f)?`<pre class="fbinfo">${esc(f.info||"")}</pre>`:`${repBtn(f)}<div class="fbreply"><button class="btn sm v" data-fbres="${f.id}">${ic("check")} Als erledigt melden</button></div>`}</div>
    <button class="ndel" data-fbdel="${f.id}" aria-label="Löschen">✕</button></div>`;
  openSheet(`Feedback (${open} offen${errs?` · ${errs} Fehler`:""})`,data.length?data.map(item).join(""):`<div class="empty">Noch kein Feedback.</div>`,"form");
}
document.addEventListener("click",async e=>{const d=e.target.closest("[data-fbdel]");if(!d)return;
  if(!await confirmDlg("Feedback löschen?","Löschen"))return;await sb.from("feedback").delete().eq("id",+d.dataset.fbdel);d.closest(".note").remove()});
document.addEventListener("click",async e=>{
  const r=e.target.closest("[data-fbres]");
  if(r){const box=r.closest(".fbreply");const isRep=/^\[Meldung\]/.test(r.closest(".fbitem")?.querySelector("[style*='pre-wrap']")?.textContent||"");
    box.innerHTML=`<textarea class="in" rows="3" maxlength="1000" data-fbtxt>${isRep?"Danke für deine Meldung! Wir haben uns darum gekümmert.":"Danke für dein Feedback! Das ist jetzt behoben – lade die App einmal neu, dann ist es da."}</textarea>
      <div class="formbtns" style="margin-top:6px"><button class="btn sm" data-fbcancel>Abbrechen</button><button class="btn sm v" data-fbsend="${r.dataset.fbres}">Senden</button></div>`;
    const t=box.querySelector("textarea");t.focus();t.select();return}
  if(e.target.closest("[data-fbcancel]")){openFeedbackInbox();return}
  const s=e.target.closest("[data-fbsend]");if(!s)return;
  const msg=s.closest(".fbreply").querySelector("[data-fbtxt]").value.trim();s.disabled=true;s.textContent="Sende …";
  const {error}=await sb.rpc("resolve_feedback",{fid:+s.dataset.fbsend,msg});
  if(error){console.warn(error);toast(/function|schema cache/i.test(error.message)?"Bitte zuerst feedback_reply.sql in Supabase ausführen":"Senden fehlgeschlagen");s.disabled=false;s.textContent="Senden";return}
  toast("Nutzer benachrichtigt");openFeedbackInbox();
});
$("#fbBtn").onclick=()=>openFeedback();

/* ---------- Anleitung & Einführung ---------- */
const HELP=[
 {i:"plus",t:"Das lila +",d:"Unten rechts ist das lila <b>+</b> – dort findest du <b>alle Wege zum Eintragen</b>: <b>Ich bin gerade hier</b>, <b>Einzelnen Einsatz nachtragen</b> (auch mehrtägig), <b>Ganze Tour einfügen</b> und <b>Viele Termine in einer Halle</b>."},
 {i:"arena",t:"Ich bin gerade hier",d:"Lila <b>+</b> → <b>Ich bin gerade hier</b>: Die App sucht über deinen Standort die Halle, in der du gerade bist, und fragt: „Venue tracken: Olympiahalle“. Mit <b>Track</b> landest du auf der Eintragsseite – Datum ist schon heute, du bestätigst nur noch die Produktion. Erlaube dafür einmal den Standortzugriff."},
 {i:"ticket",t:"Tour oder Einzeljob",d:"Beim Eintragen wählst du <b>Einzeljob</b> (gilt nur für diesen Termin) oder <b>Tour starten</b>. Eine laufende Tour steht bei jedem weiteren Eintrag automatisch drin – bis du <b>Tour vorbei</b> drückst. Deine laufende Tour siehst du auch im Profil."},
 {i:"inbox",t:"Alte Termine nachtragen",d:"Lila <b>+</b> → <b>Ganze Tour einfügen</b> – Tourdaten von Webseite, Mail oder Tourplan als Text hineinkopieren, die App erkennt Datum, Stadt und Halle (auch unter alten Hallennamen). Für einzelne Jobs: <b>Einsatz nachtragen</b> und <b>Speichern &amp; nächster</b>. Viele einzelne Termine in derselben Halle (z. B. Theater oder Hausjob): <b>Viele Termine in einer Halle</b> (oder Venue aufklappen → <b>Mehrere Termine</b>) – jede Zeile mit eigenem Datum und eigener Produktion, oder eine Liste einfügen. Neue Venues kannst du sofort nutzen; für alle anderen erscheinen sie erst, wenn sie geprüft sind (Schutz vor falschen Einträgen). Neue Venues brauchen eine Adresse mit Straße und einen genauen Kartenpunkt („Genau finden“ oder „Auf Karte“). Hast du den Tourplan als PDF, Excel-Liste oder Foto, tippe auf <b>Tourplan einlesen</b> – freie Tage, Reise- und Aufbautage werden automatisch weggelassen. Legst du eine Venue an, die es (in anderer Schreibweise) schon gibt, fragt die App nach; doppelte Venues in deiner Liste kannst du im Venues-Tab zusammenführen. Datumsformate wie 15.03.2026, 03/15/26 oder „Mar 15“ werden erkannt; fehlt eine Halle, legst du sie beim Prüfen direkt an."},
 {i:"map",t:"Karte",d:"Lila Punkte sind deine Venues, die Zahl zeigt wie viele es in der Stadt sind. <b>Graue Punkte</b> sind Hallen, in denen du noch nicht warst – von Kollegen oder aus dem Verzeichnis großer Hallen. Beim Reinzoomen siehst du Straßen und die genaue Lage. Oben: Suche (Stadt, Venue oder ein ganzes Land – zeigt alle Venues des Landes A–Z), Kartenstil und „In der Nähe“."},
 {i:"arena",t:"Venues-Liste",d:"Alle deine Venues nach Land, sortierbar nach <b>meiste Einsätze</b> oder <b>A–Z</b>. Aufklappen zeigt jeden Einsatz; über das Personen-Symbol trägst du Kollegen auch nachträglich ein – für eine Show oder die ganze Tour. Unter <b>Produktionen</b> siehst du jede Tour und kannst sie auf der Karte anzeigen."},
 {i:"users",t:"Freunde & Mit dabei",d:"Ist ein Kollege noch nicht in der App, tippe unter <b>Mit dabei</b> auf <b>Kollege ist noch nicht in der App</b> und lade ihn direkt ein – tritt er bei, verknüpfst du eure Shows mit einem Tipp. Unter <b>Freunde</b> findest du Vorschläge für Kollegen, die du kennen könntest. Tippe oben auf deinen Namen → <b>Freunde einladen</b> schickt deinen persönlichen Link (oder zeig den <b>QR-Code</b>), z. B. per WhatsApp. Beim Eintragen wählst du unter <b>Mit dabei</b>, wer dabei war – dein Kollege bekommt einen Hinweis und kann den Einsatz mit einem Tipp übernehmen. Jeder trägt in seiner eigenen Liste ein."},
 {i:"users",t:"Freunde unterwegs",d:"Der dritte Tab zeigt, wo deine Freunde in den letzten 10 Tagen gearbeitet haben. Antippen springt auf der Karte zur Halle."},
 {i:"edit",t:"Einsätze bearbeiten",d:"Jede Show hat einen <b>Stift</b>: Datum, Halle, Produktion oder Notiz ändern oder löschen. In einer Tour fügt <b>+ Show</b> weitere Termine hinzu – auch wenn die Tour schon vorbei ist. Mehrtägige Einsätze wie Festivals trägst du mit dem <b>bis</b>-Datum auf einmal ein."},
 {i:"route",t:"Tourroute & Kilometer",d:"Die laufende Tour erscheint als Linie auf der Karte (gespielt durchgezogen, kommend gestrichelt) – über das Auge ein- und ausblendbar. Bei jeder Produktion stehen die gefahrenen Straßenkilometer. Produktionen lassen sich nach <b>Touren</b> und <b>Einzeljobs</b> filtern. Ist eine Tour vorbei, kannst du sie mit Route und Zahlen <b>als Bild teilen</b> (Post oder Story) – direkt nach „Tour vorbei“ oder später in der Tour unter Produktionen."},
 {i:"star",t:"Errungenschaften",d:"Im Profil unter <b>Errungenschaften</b>: Abzeichen für Venues, Shows, Touren, Länder, Städte, Freunde, Kilometer und mehr – in bis zu 6 Stufen. Neue Stufen erscheinen bei deinen Freunden in <b>Freunde unterwegs</b>, dort kann man <b>Daumen hoch</b> geben."},
 {i:"clock",t:"Jahresrückblick",d:"Ab dem 1. Dezember gibt es im Profil <b>Dein Jahr</b>: Shows, Kilometer, Halle des Jahres, Crew und stärkster Monat – auch als Bild zum Teilen. Frühere Jahre jederzeit."},
 {i:"bell",t:"Benachrichtigungen",d:"Die Glocke oben zeigt Freundschaftsanfragen, wenn dich jemand als „mit dabei“ einträgt, neue Errungenschaften und Antworten auf dein Feedback. Einzelne Hinweise löschst du mit ✕."},
 {i:"inbox",t:"Feedback & Neuigkeiten",d:"Über den <b>Feedback</b>-Knopf auf der Karte schickst du Ideen oder Fehler, gern mit Screenshot – ist es erledigt, bekommst du eine Nachricht. Was neu ist, siehst du über die <b>Versionsnummer</b> oben neben dem Namen."},
 {i:"camera",t:"Profil",d:"Tippe oben auf deinen Namen: Profilbild, Gewerk, Qualifikationen, Beschäftigung (selbstständig, Firma oder beides), Herkunft, Instagram und „Über mich“. Der Balken zeigt, was noch fehlt. Freunde sehen dein Profil, deine Zahlen und eure gemeinsamen Touren – Fremde nur Name und Bild."},
 {i:"settings",t:"Privatsphäre & Daten",d:"Andere sehen von deinen Venues nur Name und Ort als grauen Punkt. Einsätze, Produktionen und Notizen sehen nur bestätigte Freunde (Freunde unterwegs, gemeinsame Einsätze) – Notizen niemand. In den Einstellungen kannst du ein Backup herunterladen."},
 {i:"globe",t:"Als App installieren",d:"iPhone: in Safari auf <b>Teilen → Zum Home-Bildschirm</b>. Android: im Chrome-Menü <b>App installieren</b>. Die App funktioniert auch offline – Einträge werden gespeichert, sobald du wieder Netz hast."}
];
function openHelp(){
  try{if(state.user){lsSet("vt-help-"+state.user.id,1);if(typeof renderStarter==="function")renderStarter()}}catch(_){}
  openSheet("Anleitung",`<div class="helplist" data-noi18n>${(LANG==="en"?HELP_EN:HELP).map((h,k)=>`<details class="helpitem" ${k===0?"open":""}><summary><span class="stic">${ic(h.i)}</span><b>${h.t}</b></summary><p>${h.d}</p></details>`).join("")}</div>
    <div class="formbtns"><button class="btn" data-act="openOnboard">Einführung nochmal ansehen</button></div>`,"help");
}
const ONBOARD=[
 {i:"arena",t:"Willkommen beim Venue Tracker",d:"Hier sammelst du jede Halle, in der du gearbeitet hast – mit Tour, Datum und Kollegen. Ein kurzer Überblick in ein paar Schritten."},
 {i:"pin",t:"Einsatz in Sekunden",d:"Vor Ort einfach auf das lila <b>+</b> tippen. Die App erkennt die Halle über deinen Standort – du bestätigst nur noch. Festival über mehrere Tage? Einfach ein <b>bis</b>-Datum wählen."},
 {i:"ticket",t:"Tour starten",d:"Wähle beim ersten Eintrag <b>Tour starten</b>. Danach steht die Tour bei jedem Eintrag schon drin, bis du <b>Tour vorbei</b> drückst. Deine Route siehst du auf der Karte, die gefahrenen Kilometer bei der Produktion."},
 {i:"inbox",t:"Alte Touren nachtragen",d:"Lila <b>+</b> → <b>Ganze Tour einfügen</b>: Tourdaten als Text hineinkopieren – die App erkennt Datum, Stadt und Halle. Fehlt eine Halle, legst du sie einmal an und übernimmst sie für alle Termine dort.<br><br>Viele einzelne Termine in <b>derselben Halle</b>? Venue antippen und aufklappen → <b>Mehrere Termine</b>: Datum und Produktion Zeile für Zeile eintragen und alles auf einmal speichern."},
 {i:"edit",t:"Alles bleibt änderbar",d:"Mit dem <b>Stift</b> bei jeder Show änderst du Datum, Halle oder Produktion. Mit <b>+ Show</b> ergänzt du Touren auch später noch."},
 {i:"search",t:"Karte & Suche",d:"Lila Punkte sind deine Venues, graue die deiner Kollegen. Oben suchst du nach Stadt, Halle, Adresse oder <b>Land</b> – unbekannte Hallen findet die App auch online."},
 {i:"users",t:"Kollegen dazuholen",d:"Im Profil: <b>Freunde einladen</b> per Link oder <b>QR-Code</b>. Unter <b>Mit dabei</b> markierst du, wer mit dir unterwegs war – <b>Freunde unterwegs</b> zeigt, wo deine Freunde gerade arbeiten."},
 {i:"star",t:"Errungenschaften",d:"Für Venues, Shows, Touren, Länder und mehr bekommst du Abzeichen – von Bronze bis Legende. Deine Freunde sehen neue Stufen und können dir <b>Daumen hoch</b> geben. Ab 25. Dezember wartet dein <b>Jahresrückblick</b>."},
 {i:"camera",t:"Fast fertig!",d:"Füll noch kurz dein <b>Profil</b> aus – Bild, Gewerk und Qualifikationen. Die ganze Anleitung findest du jederzeit in den Einstellungen."}
];
let obStep=0;
function showOnboarding(){obStep=0;renderOnboarding();$("#onboard").classList.add("on")}
function renderOnboarding(){
  const OB=LANG==="en"?ONBOARD_EN:ONBOARD;const s=OB[obStep],last=obStep===OB.length-1;
  $("#onboard").innerHTML=`<div class="obcard"><button class="obskip" data-ob="skip">Überspringen</button>
    <div class="obicon">${ic(s.i)}</div><h2 data-noi18n>${s.t}</h2><p data-noi18n>${s.d}</p>
    <div class="obdots">${OB.map((_,k)=>`<i class="${k===obStep?"on":""}"></i>`).join("")}</div>
    <div class="formbtns">${obStep?`<button class="btn" data-ob="back">Zurück</button>`:""}${last?`<button class="btn" data-ob="profile">Profil ausfüllen</button><button class="btn v" data-ob="done">Los geht's</button>`:`<button class="btn v" data-ob="next">Weiter</button>`}</div></div>`;
}
function finishOnboarding(){$("#onboard").classList.remove("on");lsSet("vt-onboarded-"+(state.user?state.user.id:""),1);
  if(state.user&&!(state.user.user_metadata||{}).onboarded){state.user={...state.user,user_metadata:{...(state.user.user_metadata||{}),onboarded:true}};sb.auth.updateUser({data:{onboarded:true}}).catch(()=>{})}}
document.addEventListener("click",e=>{const b=e.target.closest("[data-ob]");if(!b)return;const a=b.dataset.ob;
  if(a==="next"){obStep=Math.min(obStep+1,ONBOARD.length-1);renderOnboarding()}
  else if(a==="back"){obStep=Math.max(obStep-1,0);renderOnboarding()}
  else{finishOnboarding();if(a==="profile"&&state.user)openProfile(state.user.id)}});
// nur einmal pro Konto, direkt nach der Registrierung (Benutzername wählen hat Vorrang)
function maybeOnboard(){if(!state.user)return;const m=state.user.user_metadata||{};
  if(m.onboarded||lsGet("vt-onboarded-"+state.user.id,null))return;
  // bestehende Konten mit vielen Einträgen nicht mehr damit überraschen
  setTimeout(()=>{if(state.venues.length>20){finishOnboarding();return}if(!lsGet("vt-invite",null))showOnboarding()},1500)}

/* ---------- Profile ---------- */
const TRADE_GROUPS=[
  ["Licht & Pyro",["Licht Techniker","Licht Systemer","Laser Techniker","Licht Operator","Pyro/SFX Techniker","Pyro/SFX Operator"]],
  ["Audio",["Audio Techniker","Audio Systemer","Audio FOH","Audio Fly Tech","Audio Monitor","UHF","Playback Operator"]],
  ["Video",["LED Techniker","Kamera Operator","Steadicam Operator","Bildmischer","Regie Techniker","Medienserver & Zuspielung","Streaming Operator"]],
  ["Rigging & Bühne",["Rigging","Kinetik (Automation)","Bühnenbau","Setbau","Stagehand","Props","Backline","Strom / Elektrik"]],
  ["Produktion & Management",["Stage Management","Produktionsleitung","Projektleitung","Tourmanagement","Technischer Leiter","Örtlicher Technischer Leiter","Producer","Regisseur","Regieassistent","Choreograph","Künstlerbetreuung","Veranstalter"]],
  ["Kostüm & Styling",["Kostüm","Make Up Artist","Hairstyle"]],
  ["Transport & Crew-Service",["Transport / Trucking","Nightliner-Fahrer/in","Catering","Feelgood Management","Physio","Security","Merch"]]];
/* alte Gewerk-Namen → neue (bestehende Profile behalten ihre Auswahl) */
const TRADE_RENAME={"Licht":"Licht Techniker","Laser":"Laser Techniker","Pyro / SFX":"Pyro/SFX Techniker","Audio":"Audio Techniker","FOH":"Audio FOH","Monitor":"Audio Monitor","Fly Tech":"Audio Fly Tech","LED":"LED Techniker","Video / LED":"LED Techniker","Kamera":"Kamera Operator"};
const normTrades=a=>[...new Set((a||[]).map(t=>TRADE_RENAME[t]||t))];
const TRADES=TRADE_GROUPS.flatMap(g=>g[1]);
/* Gewerke nach Bereichen: Bereich antippen → klappt auf; Bereiche mit Auswahl sind offen und zeigen die Anzahl */
function tradeGroupsHtml(sel){sel=normTrades(sel);const extra=sel.filter(t=>!TRADES.includes(t));
  const OLD={"Video":"Video"};
  // „Sonstiges“ gibt es nicht mehr zur Auswahl – nur wer schon etwas Eigenes/Altes hat, sieht es noch (zum Abwählen)
  const rest=extra.filter(t=>!OLD[t]);const groups=rest.length?[...TRADE_GROUPS,["Sonstiges",[]]]:TRADE_GROUPS;
  return `<div class="tradecats">${groups.map(([name,list])=>{const old=extra.filter(t=>OLD[t]===name);
    const items=name==="Sonstiges"?rest:[...old,...list];const n=items.filter(t=>sel.includes(t)).length;
    return `<details class="tradecat"${n?" open":""}><summary><span>${esc(name)}</span><b class="tcount"${n?"":" hidden"}>${n}</b></summary>
      <div class="crew-field" data-multi="trades">${items.map(t=>`<button type="button" class="cchip ${sel.includes(t)?"on":""}" data-v="${esc(t)}">${esc(t)}</button>`).join("")}</div></details>`}).join("")}</div>`}
document.addEventListener("click",e=>{const c=e.target.closest(".tradecat .cchip");if(!c)return;
  setTimeout(()=>{const d=c.closest(".tradecat");const n=d.querySelectorAll(".cchip.on").length;const b=d.querySelector(".tcount");b.textContent=n;b.hidden=!n},0)});
const QUALS=["Fachkraft für Veranstaltungstechnik","Meister für Veranstaltungstechnik","Elektrofachkraft","EFKffT","Sachkundiger Traversen","SQQ2 Level 1","SQQ2 Level 2","SQQ2 Level 3","Fachkundige für Veranstaltungsrigging","Höhenrettung","Hubarbeitsbühne / IPAF","PASMA","Staplerschein","Erste Hilfe","Brandschutzhelfer","Führerschein C/CE","Pyrotechnik (Befähigungsschein)","Laserschutzbeauftragter"];
let myProfile=null;
function avatarHtml(url,name,cls){return url?`<img class="fav${cls?" "+cls:""}" src="${esc(url)}" alt="">`:`<span class="fav${cls?" "+cls:""}">${esc((name||"?").slice(0,1).toUpperCase())}</span>`}
async function fetchProfile(uid){const {data,error}=await sb.rpc("get_profile",{uid});if(error){console.warn(error);return null}return (data&&data[0])||null}
// Tour = Produktion mit mindestens einem Tour-Eintrag, oder (alte Einträge ohne Art) mit mehreren Shows, die nicht alle Einzeljobs sind
function tourCount(){const m=new Map();
  for(const v of state.venues)for(const g of (v.gigs||[])){const p=(g.production||"").trim();if(!p)continue;const e=m.get(p)||{n:0,t:false,s:true};e.n++;if(g.kind==="tour")e.t=true;if(g.kind!=="single")e.s=false;m.set(p,e)}
  return [...m.values()].filter(e=>e.t||(e.n>=2&&!e.s)).length}
function ownStats(){const gigs=state.venues.reduce((a,v)=>a+(v.gigs||[]).length,0);return {venues:state.venues.filter(hasGigs).length,gigs,countries:new Set(state.venues.filter(hasGigs).map(v=>v.country)).size,tours:tourCount()}}
function chipsHtml(list){return (list||[]).length?`<div class="pchips">${list.map(x=>`<span class="pchip">${esc(x)}</span>`).join("")}</div>`:""}
/* Besondere Profil-Abzeichen (von Hand vergeben) */
const SPECIAL_BADGES={
  "5186785d-03ec-49e9-abd7-cce104db65a8":[{k:"dev",de:"App-Entwickler",en:"App developer"}],
  // Pioniere: die ersten drei Nutzer der App
  "18883406-1db7-449e-a565-2129ee9b5e14":[{k:"pioneer",de:"Pionier",en:"Pioneer",ic:"star"}], // Fabian
  "892f3d8a-eff1-4a2c-a237-1778a568cbd6":[{k:"pioneer",de:"Pionier",en:"Pioneer",ic:"star"}], // henne
  "ff19f9c1-6239-4356-9ba4-7bf78a7981d7":[{k:"pioneer",de:"Pionier",en:"Pioneer",ic:"star"}]  // Pagi
};
function specialBadgesHtml(uid){const l=SPECIAL_BADGES[uid];if(!l||!l.length)return "";const en=typeof LANG!=="undefined"&&LANG==="en";
  return `<div class="sbadges" data-noi18n>${l.map(b=>`<span class="sbadge ${b.k}" title="${b.k==="pioneer"?(en?"One of the first three users – thank you!":"Einer der ersten drei Nutzer – danke!"):""}">${b.ic?ic(b.ic)+" ":""}${esc(en?b.en:b.de)}</span>`).join("")}</div>`}
let _profUid=null;
async function openProfile(uid){
  if(!uid)return;_profUid=uid;const mine=uid===state.user.id;
  openSheet(mine?"Mein Profil":"Profil",`<div class="fempty">Lade …</div>`,"profile");
  const [p,achSt]=await Promise.all([fetchProfile(uid),!mine&&typeof achFetchFriend==="function"?achFetchFriend(uid):null]);
  if(!mine&&typeof loadBlocks==="function"){await loadBlocks();if(isBlockedByMe(uid)){const bl=(window._blockList||[]).find(x=>x.id===uid);
    $("#sheetTitle").textContent=bl?bl.username:"Profil";$("#sheetBody").innerHTML=blockedProfileHtml(uid,bl&&bl.username);return}}
  if(!p){$("#sheetBody").innerHTML=`<div class="empty">${mine?"Profile sind in der Datenbank noch nicht eingerichtet.":"Dieses Profil ist nicht verfügbar."}</div>`;return}
  if(achSt)p.achStats=achSt;
  if(mine)myProfile=p;
  const st=mine?ownStats():{venues:p.venues,gigs:p.gigs,countries:p.countries,tours:p.tours};
  const full=mine||p.is_friend;
  const bk=full&&typeof bannerKey==="function"?bannerKey(p):"stars";
  let h=`<div class="profilecard vcard">${typeof bannerHtml==="function"?bannerHtml(bk):""}
    <div class="pav">${avatarHtml(p.avatar_url,p.username,"big")}${mine?`<label class="pavbtn" title="Profilbild ändern">${ic("camera")}<input type="file" accept="image/*" id="avFile" hidden></label>`:""}</div>
    <div class="pname">${esc(p.username)}</div>${specialBadgesHtml(uid)}
    <div class="psubs">${full&&p.hometown?`<div class="psub">${ic("pin")} aus ${esc(p.hometown)}</div>`:""}
    ${full&&p.employment?`<div class="psub">${ic("briefcase")} ${p.employment==="freelance"?"Selbstständig":(p.company?`bei <b>${esc(p.company)}</b>`:"Bei einer Firma angestellt")+(p.employment==="both"?" · nebenbei selbstständig":"")}</div>`:""}</div>
    ${full&&p.instagram?`<a class="insta" href="https://www.instagram.com/${encodeURIComponent(p.instagram)}/" target="_blank" rel="noopener">${ic("instagram")} @${esc(p.instagram)}</a>`:""}
    ${full?`<div class="pstats"><div><b>${st.venues??"–"}</b><span>Venues</span></div><div><b>${st.gigs??"–"}</b><span>Einsätze</span></div><div><b>${st.countries??"–"}</b><span>Länder</span></div><div><b>${st.tours??"–"}</b><span>Touren</span></div></div>`:""}</div>`;
  const ct=mine?getCurrentTour():(p.current_tour||"");
  if(full&&ct)h+=`<div class="ontour">${ic("ticket")}<div style="flex:1;min-width:0"><small>${mine?"Du bist gerade auf Tour":"Gerade auf Tour"}</small><b>${esc(ct)}</b></div>${mine?`<button class="btn sm" data-act="endTour">Tour vorbei</button>`:""}</div>`;
  if(mine)h+=recapEntryHtml();
  if(mine&&!ct)h+=`<div class="formbtns" style="margin:0 0 10px"><button class="btn" data-act="startTourDlg">${ic("ticket")} Ich bin gerade auf Tour …</button></div>`;
  if(mine&&typeof profileProgressHtml==="function")h+=profileProgressHtml(p);
  if(full&&typeof achSectionHtml==="function")h+=achSectionHtml(mine,{...p,...st});
  if(full){
    h+=`<div class="secttl">Gewerk</div>${chipsHtml(normTrades(p.trades))||`<div class="fempty">${mine?"Noch nichts eingetragen.":"–"}</div>`}`;
    h+=`<div class="secttl">Qualifikationen</div>${chipsHtml(p.quals)||`<div class="fempty">${mine?"Noch nichts eingetragen.":"–"}</div>`}`;
    if(p.bio)h+=`<div class="secttl">Über mich</div><div class="pbio">${esc(p.bio)}</div>`;
  }else h+=`<div class="fempty" style="text-align:center">Nur Freunde sehen das ganze Profil.</div>`;
  if(mine)h+=`<div class="formbtns"><button class="btn v" data-act="editProfile">Profil bearbeiten</button></div>`; // Freunde/Einladen/QR stehen jetzt im Reiter „Freunde“
  else if(p.is_friend)h+=`<div class="secttl">${ic("users")} Gemeinsame Einsätze</div>${sharedGigsHtml(uid,p.username)}<div id="fof"></div>`;
  if(!mine&&typeof safetyBtnsHtml==="function")h+=safetyBtnsHtml(uid,p.username);
  $("#sheetTitle").textContent=mine?"Mein Profil":p.username;$("#sheetBody").innerHTML=h;
  if(mine&&typeof tipOnce==="function")setTimeout(()=>tipOnce("ach",".achsec","Deine Errungenschaften – antippen zum Aufklappen. Für Venues, Shows, Touren und mehr gibt es Abzeichen.","Your achievements – tap to expand. Earn badges for venues, shows, tours and more."),600);
  const fi=$("#avFile");if(fi)fi.onchange=()=>{if(fi.files[0])uploadAvatar(fi.files[0])};
  if(!mine&&p.is_friend)loadFof(uid,p.username);
}
// Freunde des Freundes – um Kollegen zu finden
async function loadFof(uid,name){
  const box=$("#fof");if(!box)return;
  const {data,error}=await sb.rpc("friends_of",{uid});if(error||!$("#fof")){console.warn(error);return}
  if(!data.length){box.innerHTML="";return}
  const btn=u=>{if(u.my_status==="friend")return `<span class="ftag">✓ Freund</span>`;if(u.my_status==="sent")return `<span class="ftag">Angefragt</span>`;
    if(u.my_status==="received"){const f=friends.find(x=>x.other_id===u.id&&x.status==="pending");return f?`<button class="btn sm v" data-fr="accept" data-fid="${f.friendship_id}">Annehmen</button>`:`<span class="ftag">fragt dich an</span>`}
    return `<button class="btn sm v" data-fr="add" data-uid="${u.id}">+ Anfrage</button>`};
  const known=data.filter(u=>u.my_status==="friend").length;
  box.innerHTML=`<div class="secttl">${ic("users")} Freunde von ${esc(name)} (${data.length})</div>
    ${known?`<div class="fempty" style="padding-bottom:6px">${known} davon kennst du schon.</div>`:""}
    <div class="flist foflist">${data.map(u=>`<div class="frow">${avatarHtml(u.avatar_url,u.username)}<span class="fn" data-friend="${u.id}" style="cursor:pointer">${esc(u.username)}</span>${btn(u)}</div>`).join("")}</div>`;
}
async function uploadAvatar(file){
  toast("Bild wird hochgeladen …");
  try{
    const img=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=URL.createObjectURL(file)});
    const S=320,c=document.createElement("canvas");c.width=c.height=S;const x=c.getContext("2d");
    const m=Math.min(img.width,img.height);x.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,S,S); // quadratisch zuschneiden
    const blob=await new Promise(r=>c.toBlob(r,"image/jpeg",.85));
    const path=`${state.user.id}/avatar.jpg`;
    const {error}=await sb.storage.from("avatars").upload(path,blob,{upsert:true,contentType:"image/jpeg"});if(error)throw error;
    const url=sb.storage.from("avatars").getPublicUrl(path).data.publicUrl+"?v="+Date.now();
    const {error:e2}=await sb.from("profiles").update({avatar_url:url}).eq("id",state.user.id);if(e2)throw e2;
    myProfile={...(myProfile||{}),avatar_url:url};renderUname();toast("Profilbild gespeichert");openProfile(state.user.id);
  }catch(e){console.warn(e);toast("Hochladen fehlgeschlagen: "+(e.message||e))}
}
function openProfileEdit(){
  const p=myProfile||{trades:[],quals:[],hometown:"",bio:""};
  // alte Auswahl „Video / LED“ auf die zwei neuen Knöpfe aufteilen
  if((p.trades||[]).includes("Video / LED"))p.trades=[...p.trades.filter(t=>t!=="Video / LED"),"Video","LED"];
  const extra=(p.quals||[]).filter(q=>!QUALS.includes(q));
  openSheet("Profil bearbeiten",`<form id="pf2" autocomplete="off">
    <label class="f">Benutzername</label>
    <div class="row"><input class="in" value="${esc(getUsername())}" disabled style="opacity:.8"><button type="button" class="btn" data-act="changeName" style="flex:none">Ändern</button></div>
    <p class="hint" style="margin:4px 0 0">Tipp: Wähl einen Namen, unter dem dich Kollegen erkennen – z. B. Vor- und Nachname wie „max.mustermann“ statt nur „Max“. So finden dich deine Freunde leichter.</p>
    <label class="f">Gewerk <small class="pfhint" style="display:inline">(mehrere möglich)</small></label>
    ${tradeGroupsHtml(p.trades)}
    <label class="f">Profil-Banner</label>
    <div class="bnpick" id="bnPick">${typeof BANNER_KEYS!=="undefined"?[["",`Automatisch`],...BANNER_KEYS.map(k=>[k,bannerLabel(k)])].map(([k,l])=>`<button type="button" class="bnopt ${(p.banner||"")===k?"on":""}" data-bn="${k}">${bannerHtml(k||bannerAuto(p.trades))}<span>${esc(l)}</span></button>`).join(""):""}</div>
    <small class="pfhint">„Automatisch“ passt sich deinem ersten Gewerk an.</small>
    <label class="f">Qualifikationen</label>
    <div class="crew-field" data-multi="quals">${[...QUALS,...extra].map(t=>`<button type="button" class="cchip ${(p.quals||[]).includes(t)?"on":""}" data-v="${esc(t)}">${esc(t)}</button>`).join("")}</div>
    <div class="row" style="margin-top:8px"><input class="in" id="qualNew" placeholder="Andere Qualifikation …" maxlength="40"><button type="button" class="btn" id="qualAdd" style="flex:none">Hinzufügen</button></div>
    <label class="f">Beschäftigung</label>
    <div class="crew-field" data-single="employment">${[["employed","Bei einer Firma"],["freelance","Selbstständig"]].map(([k,l])=>`<button type="button" class="cchip ${p.employment===k||p.employment==="both"?"on":""}" data-v="${k}">${l}</button>`).join("")}</div>
    <small class="pfhint">Beides möglich, z. B. angestellt und nebenbei selbstständig.</small>
    <div id="companyWrap" ${p.employment==="employed"||p.employment==="both"?"":"hidden"}><input class="in" name="company" value="${esc(p.company||"")}" maxlength="60" placeholder="Bei welcher Firma? (optional)" style="margin-top:8px"></div>
    <label class="f">Instagram <small class="pfhint" style="display:inline">(optional)</small></label>
    <div class="instafield"><span>@</span><input class="in" name="instagram" value="${esc(p.instagram||"")}" maxlength="30" placeholder="dein.name" autocapitalize="off" autocorrect="off" spellcheck="false"></div>
    <label class="f">Wo kommst du her?</label><input class="in" name="hometown" value="${esc(p.hometown||"")}" maxlength="60" placeholder="z. B. Leipzig">
    <label class="f">Über mich <small class="pfhint" style="display:inline">(optional)</small></label><textarea class="in" name="bio" maxlength="400" placeholder="z. B. seit 2015 on the road, Schwerpunkt Arenatouren …">${esc(p.bio||"")}</textarea>
    <div class="formbtns"><button type="button" class="btn" data-act="backProfile">Abbrechen</button><button type="submit" class="btn v">Speichern</button></div></form>`,"form");
  const form=$("#pf2");
  form.querySelectorAll(".bnopt").forEach(b=>b.addEventListener("click",()=>{form.querySelectorAll(".bnopt").forEach(x=>x.classList.toggle("on",x===b))}));
  const bnAutoUpd=()=>{const a=form.querySelector('.bnopt[data-bn=""] .pban');if(!a||typeof bannerAuto!=="function")return;
    const k=bannerAuto([...form.querySelectorAll('[data-multi="trades"] .cchip.on')].map(b=>b.dataset.v));a.outerHTML=bannerHtml(k)};
  form.querySelectorAll('[data-multi="trades"] .cchip').forEach(b=>b.addEventListener("click",()=>setTimeout(bnAutoUpd)));
  const empSel=()=>[...form.querySelectorAll('[data-single="employment"] .cchip.on')].map(b=>b.dataset.v);
  form.querySelectorAll('[data-single="employment"] .cchip').forEach(b=>b.addEventListener("click",()=>setTimeout(()=>{
    $("#companyWrap").hidden=!empSel().includes("employed")})));
  $("#qualAdd").onclick=()=>{const v=$("#qualNew").value.trim();if(!v)return;const box=form.querySelector('[data-multi="quals"]');
    const b=document.createElement("button");b.type="button";b.className="cchip on";b.dataset.v=v;b.textContent=v;box.appendChild(b);$("#qualNew").value=""};
  form.onsubmit=async e=>{e.preventDefault();const val=readForm(form);
    const pick=k=>[...form.querySelectorAll(`[data-multi="${k}"] .cchip.on`)].map(b=>b.dataset.v);
    let insta=(val.instagram||"").trim().replace(/^@/,"").replace(/^https?:\/\/(www\.)?instagram\.com\//i,"").replace(/[\/?#].*$/,"");
    if(insta&&!/^[A-Za-z0-9._]{1,30}$/.test(insta)){toast("Instagram-Name: nur Buchstaben, Zahlen, Punkt und Unterstrich");return}
    const upd={trades:pick("trades"),quals:pick("quals"),hometown:(val.hometown||"").trim(),bio:(val.bio||"").trim(),instagram:insta};
    {const b=form.querySelector(".bnopt.on");if(b)upd.banner=b.dataset.bn;}
    {const e=empSel();upd.employment=e.length===2?"both":(e[0]||"");}
    upd.company=upd.employment==="employed"||upd.employment==="both"?(val.company||"").trim():"";
    const bad=[upd.hometown,upd.bio,upd.company,...upd.quals].map(t=>t&&typeof checkUsername==="function"?offensive(t):false).some(Boolean);
    if(bad){toast("Bitte keine beleidigenden oder diskriminierenden Begriffe");return}
    const {error}=await sb.from("profiles").update(upd).eq("id",state.user.id);
    if(error){toast("Speichern fehlgeschlagen: "+error.message);return}
    toast("Profil gespeichert");openProfile(state.user.id)};
}
// gleicher Filter wie beim Benutzernamen, aber für freien Text
function offensive(t){const words=String(t).split(/[\s,;\/]+/).filter(w=>w.length>=3);return words.some(w=>{const m=checkUsername(w.replace(/[^A-Za-zÄÖÜäöüß0-9._-]/g,"").slice(0,20));return /nicht erlaubt/.test(m)})||/nicht erlaubt/.test(checkUsername(String(t).replace(/[^A-Za-zÄÖÜäöüß0-9]/g,"").slice(0,20)))}

/* ---------- Freunde ---------- */
let friends=[]; // {friendship_id,other_id,username,status,incoming}
async function loadFriends(){_lfAt=Date.now();setTimeout(()=>{typeof checkAchievements==="function"&&checkAchievements();typeof renderStarter==="function"&&renderStarter()},2000);
  const {data,error}=await sb.rpc("my_friends");
  if(error){console.warn(error);friends=[];return false}
  const before=JSON.stringify(friends);friends=data||[];renderFriendBadge();if(before!==JSON.stringify(friends)&&state.venues.length)renderVenues();return true;
}
function renderFriendBadge(){const n=friends.filter(f=>f.status==="pending"&&f.incoming).length;const el=$("#uname");if(el)el.classList.toggle("req",n>0);
  const tb=$("#tabBuddies");if(tb)tb.classList.toggle("req",n>0)}
function friendRow(f){
  const btns=f.status==="accepted"?`<button class="btn sm" data-fr="remove" data-fid="${f.friendship_id}">Entfernen</button>`
    :f.incoming?`<button class="btn sm" data-fr="decline" data-fid="${f.friendship_id}">Ablehnen</button><button class="btn sm v" data-fr="accept" data-fid="${f.friendship_id}">Annehmen</button>`
    :`<button class="btn sm" data-fr="cancel" data-fid="${f.friendship_id}">Zurückziehen</button>`;
  const n=f.status==="accepted"?(()=>{let c=0;for(const v of state.venues)for(const g of (v.gigs||[]))if((g.with||[]).some(x=>x.id===f.other_id))c++;return c})():0;
  return `<div class="frow">${avatarHtml(f.avatar_url,f.username)}<span class="fn" ${f.status==="accepted"?`data-friend="${f.other_id}" style="cursor:pointer"`:""}>${esc(f.username)}${f.status==="accepted"?`<small class="fsub">${n?`${n}× zusammen gearbeitet ›`:"noch keine gemeinsamen Einsätze ›"}</small>${f.current_tour?`<small class="fsub ontourtag">${ic("ticket")} auf Tour: ${esc(f.current_tour)}</small>`:""}`:""}</span>${btns}</div>`;
}
function friendsHtml(){
  const inc=friends.filter(f=>f.status==="pending"&&f.incoming),out=friends.filter(f=>f.status==="pending"&&!f.incoming),acc=friends.filter(f=>f.status==="accepted");
  return `${inc.length?`<div class="secttl">${ic("inbox")} Anfragen an dich</div><div class="flist">${inc.map(friendRow).join("")}</div>`:""}
    <div class="secttl">${ic("users")} Freunde${acc.length?` (${acc.length})`:""}</div><div class="flist">${acc.map(friendRow).join("")||`<div class="fempty">Noch keine Freunde – such oben nach einem Benutzernamen.</div>`}</div>
    ${out.length?`<div class="secttl">${ic("clock")} Gesendete Anfragen</div><div class="flist">${out.map(friendRow).join("")}</div>`:""}`;
}
/* Freundesliste: eigener Reiter „Freunde“ unten in der Leiste (früher ein Fenster) */
async function openFriends(){closeSheet();setTab("buddies")}
async function renderBuddies(){
  const el=$("#buddiesView");if(!el)return;
  const q=($("#fq")||{}).value||"";
  el.innerHTML=`<div class="feedhead"><b>Freunde</b><small>Dein Benutzername: <b>${esc(getUsername()||"–")}</b></small></div>
    <div class="buddies">
    <div class="formbtns invrow"><button class="btn v invbtn" data-act="shareInvite">${ic("users")} Freunde einladen</button><button class="btn" data-act="inviteQR">${ic("qr")} QR-Code</button></div><div id="invBox"></div>
    <input class="in" id="fq" placeholder="Benutzer suchen …" autocomplete="off" autocapitalize="off" value="${esc(q)}">
    <div id="fres"></div><div id="fsug"></div><div id="fbox"><div class="fempty">Lade …</div></div></div>`;
  let tm=null;$("#fq").oninput=()=>{clearTimeout(tm);tm=setTimeout(searchUsers,300)};if(q.trim())searchUsers();
  if(friends.length&&$("#fbox"))$("#fbox").innerHTML=friendsHtml(); // sofort aus dem Speicher, dann frisch
  const ok=await loadFriends();
  if($("#fbox"))$("#fbox").innerHTML=ok?friendsHtml():`<div class="fempty">Freunde sind in der Datenbank noch nicht eingerichtet.</div>`;
  loadSuggest();
}
/* „Kollegen, die du kennen könntest“: Freunde deiner Freunde, sortiert nach gemeinsamen Freunden */
let _sug=null,_sugAll=false;
const sugHidden=()=>new Set(lsGet("vt-sughide-"+(state.user&&state.user.id),[]));
async function loadSuggest(){
  if(!state.user||!$("#fsug"))return;
  const {data,error}=await sb.rpc("friend_suggestions",{lim:20});
  if(error){_sug=null;if($("#fsug"))$("#fsug").innerHTML="";return}
  _sug=data||[];drawSuggest();
}
function drawSuggest(){
  const box=$("#fsug");if(!box||!_sug)return;
  const hid=sugHidden();const list=_sug.filter(u=>!hid.has(u.id)&&!friends.some(f=>f.other_id===u.id));
  if(!list.length){box.innerHTML="";return}
  const show=_sugAll?list.slice(0,20):list.slice(0,3);
  const why=u=>{const n=(u.names||[]).filter(Boolean),rest=u.mutual-n.length;
    return `${u.mutual} gemeinsame${u.mutual===1?"r":""} Freund${u.mutual===1?"":"e"}: ${esc(n.join(", "))}${rest>0?` +${rest}`:""}`};
  box.innerHTML=`<div class="secttl">${ic("users")} Kollegen, die du kennen könntest</div><div class="flist sugl">${show.map(u=>`<div class="frow">${avatarHtml(u.avatar_url,u.username)}<span class="fn" data-friend="${u.id}" style="cursor:pointer">${esc(u.username)}<small class="fsub">${why(u)}</small></span><button class="btn sm v" data-fr="add" data-uid="${u.id}">+ Anfrage</button><button class="sugx" data-sugx="${u.id}" aria-label="Ausblenden">✕</button></div>`).join("")}</div>
    ${list.length>3?`<button class="btn sm sugmore" data-sugmore>${_sugAll?"Weniger anzeigen":`Alle ${Math.min(list.length,20)} anzeigen`}</button>`:""}`;
}
document.addEventListener("click",e=>{
  const x=e.target.closest("[data-sugx]");if(x){const s=sugHidden();s.add(x.dataset.sugx);lsSet("vt-sughide-"+state.user.id,[...s].slice(-300));drawSuggest();return}
  if(e.target.closest("[data-sugmore]")){_sugAll=!_sugAll;drawSuggest()}
});
async function searchUsers(){
  const q=$("#fq").value.trim();const box=$("#fres");if(!box)return;
  if(q.length<2){box.innerHTML="";return}
  const {data,error}=await sb.rpc("search_users",{q});
  if(error){box.innerHTML=`<div class="fempty">Suche nicht möglich.</div>`;return}
  if(!data.length){box.innerHTML=`<div class="fempty">Niemand mit „${esc(q)}“ gefunden.</div>`;return}
  box.innerHTML=`<div class="flist">`+data.map(u=>{const f=friends.find(x=>x.other_id===u.id);
    const b=!f?`<button class="btn sm v" data-fr="add" data-uid="${u.id}">+ Anfrage</button>`
      :f.status==="accepted"?`<span class="ftag">✓ Freund</span>`
      :f.incoming?`<button class="btn sm v" data-fr="accept" data-fid="${f.friendship_id}">Annehmen</button>`:`<span class="ftag">Angefragt</span>`;
    return `<div class="frow"><span class="fav">${esc(u.username.slice(0,1).toUpperCase())}</span><span class="fn">${esc(u.username)}</span>${b}</div>`}).join("")+`</div>`;
}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-fr]");if(!b)return;const a=b.dataset.fr,fid=+b.dataset.fid;b.disabled=true;let error;
  if(a==="add"){({error}=await sb.from("friendships").insert({requester:state.user.id,addressee:b.dataset.uid}));if(!error)toast("Anfrage gesendet")}
  else if(a==="accept"){({error}=await sb.from("friendships").update({status:"accepted"}).eq("id",fid));if(!error)toast("Ihr seid jetzt befreundet")}
  else{const f=friends.find(x=>x.friendship_id===fid);
    if(a==="remove"&&!await confirmDlg(`${f?f.username:"Freund"} wirklich aus deinen Freunden entfernen?`,"Entfernen")){b.disabled=false;return}
    ({error}=await sb.from("friendships").delete().eq("id",fid));}
  if(error){toast(/duplicate|unique/i.test(error.message)?"Es gibt schon eine Anfrage zwischen euch":"Fehler: "+error.message);b.disabled=false;return}
  const inFof=b.closest(".foflist");
  await loadFriends();if($("#fbox"))$("#fbox").innerHTML=friendsHtml();if($("#fq")&&$("#fq").value.trim())searchUsers();
  if($("#fsug"))drawSuggest();
  if(inFof&&b.isConnected)b.outerHTML=a==="add"?`<span class="ftag">Angefragt</span>`:`<span class="ftag">✓ Freund</span>`;
});
$("#uname").onclick=()=>openProfile(state.user&&state.user.id);
document.addEventListener("click",e=>{const el=e.target.closest("[data-friend]");if(!el)return;
  const from=sheetMode,stack=sheetBack.slice();
  if(from==="friends"){const sc=$("#sheetBody").scrollTop;stack.push(async()=>{await openFriends();$("#sheetBody").scrollTop=sc})}
  else if(from==="profile"&&_profUid){const u=_profUid,sc=$("#sheetBody").scrollTop;stack.push(async()=>{await openProfile(u);$("#sheetBody").scrollTop=sc})}
  openProfile(el.dataset.friend);sheetBack=stack});
// neue Anfragen auch ohne Neuladen bemerken
let _lfAt=0;document.addEventListener("visibilitychange",()=>{if(!document.hidden&&state.user&&Date.now()-_lfAt>30000)loadFriends()});
setInterval(()=>{if(state.user&&!document.hidden)loadFriends()},60000);

/* ---------- Freunde unterwegs ---------- */
const FEED_DAYS=10;
let feed=[];
function dayLabel(d){const t=today();const y=new Date(Date.now()-864e5);const ys=y.getFullYear()+"-"+String(y.getMonth()+1).padStart(2,"0")+"-"+String(y.getDate()).padStart(2,"0");
  if(d===t)return "Heute";if(d===ys)return "Gestern";
  const dt=new Date(d+"T12:00:00");return dt.toLocaleDateString(LANG==="en"?"en-GB":"de-DE",{weekday:"long",day:"2-digit",month:"2-digit"})}
async function loadFeed(){
  const el=$("#feed");if(!el||!state.user)return;
  if(!feed.length)el.innerHTML=`<div class="fempty">Lade …</div>`;
  if(!friends.length)await loadFriends();
  if(!acceptedFriends().length){el.innerHTML=`<div class="empty"><b>Noch keine Freunde</b>Tippe oben auf deinen Namen, such nach Kollegen und schick ihnen eine Anfrage. Danach siehst du hier, wo sie unterwegs sind.</div>`;return}
  const [{data,error},ach]=await Promise.all([sb.rpc("friend_activity",{days:FEED_DAYS}),sb.rpc("friend_achievements",{days:FEED_DAYS})]);
  if(error){console.warn(error);el.innerHTML=`<div class="empty">${/function|schema cache/i.test(error.message)?"„Freunde unterwegs“ ist in der Datenbank noch nicht eingerichtet.":"Konnte nicht geladen werden – bist du offline?"}</div>`;return}
  feed=data||[];achFeed=ach&&!ach.error?(ach.data||[]):[];renderFeed();
}
let achFeed=[];
function achFeedCard(e,ix){
  const def=typeof ACH_DEFS!=="undefined"&&ACH_DEFS.find(x=>x.k===e.k);if(!def)return "";
  const a={...def,lvl:e.lvl,max:def.steps.length};const mine=e.user_id===state.user.id;
  const others=(e.likers||[]).filter(n=>n!==getUsername());
  return `<div class="fcard achcard">${achBadge(a,true,true)}
    <div class="fbody"><div class="ft">${mine?"<b>Du</b>":profLink(e.user_id,e.username)} ${mine?"hast":"hat"} <b>${esc(achName(def))}</b>${a.max>1||def.label?` · ${esc(achTier(e.lvl-1,def))}`:""} erreicht</div>
      <div class="fm">${esc(achDesc(def,e.val!=null?e.val:def.steps[e.lvl-1]))}</div>
      ${e.likes?`<div class="fm likers">${ic("thumbup")} ${esc(others.slice(0,3).join(", "))}${e.liked?(others.length?" und du":"du"):""}${others.length>3?` +${others.length-3}`:""}</div>`:""}</div>
    ${mine?(e.likes?`<span class="likecnt">${ic("thumbup")} ${e.likes}</span>`:""):`<button class="likebtn ${e.liked?"on":""}" data-achlike="${ix}" aria-label="Daumen hoch">${ic("thumbup")}${e.likes?` <span>${e.likes}</span>`:""}</button>`}</div>`;
}
function renderFeed(){
  const el=$("#feed");if(!el)return;
  if(!feed.length&&!achFeed.length){el.innerHTML=`<div class="empty"><b>Gerade ruhig</b>In den letzten ${FEED_DAYS} Tagen hat keiner deiner Freunde einen Einsatz eingetragen.</div>`;return}
  const byDay=new Map();const put=(d,x)=>{if(!byDay.has(d))byDay.set(d,[]);byDay.get(d).push(x)};
  feed.forEach(a=>put(a.gig_date,a));
  achFeed.forEach((e,i)=>{const dt=new Date(e.created_at);const d=`${dt.getFullYear()}-${String(dt.getMonth()+1).padStart(2,"0")}-${String(dt.getDate()).padStart(2,"0")}`;put(d,{_ach:i})});
  el.innerHTML=[...byDay.entries()].sort((x,y)=>y[0].localeCompare(x[0])).map(([d,list])=>`<div class="secttl">${esc(dayLabel(d))}</div>`+list.map((a,i)=>{
    if(a._ach!=null)return achFeedCard(achFeed[a._ach],a._ach);
    const ix=feed.indexOf(a);const isToday=d===today();
    return `<div class="fcard" data-feed="${ix}"><span class="fav" data-prof="${esc(a.user_id)}" role="button">${esc((a.username||"?").slice(0,1).toUpperCase())}</span>
      <div class="fbody"><div class="ft">${profLink(a.user_id,a.username)} ${isToday?"ist heute":"war"} ${isToday?"in":"in"} <b>${esc(a.venue_name||"?")}</b></div>
      <div class="fm">${esc([a.city,a.country].filter(Boolean).join(", "))}</div>
      <div class="ftags">${a.production?`<span class="ftg">${a.kind==="tour"?ic("ticket"):ic("mic")} ${esc(a.production)}</span>`:""}${a.with_me?`<span class="ftg me">${ic("users")} mit dir</span>`:""}</div></div>
      ${a.lat!=null?`<span class="fgo">${ic("map")}</span>`:""}</div>`}).join("")).join("");
}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-achlike]");if(!b)return;e.stopPropagation();
  const ev=achFeed[+b.dataset.achlike];if(!ev||b.disabled)return;b.disabled=true;
  const res=ev.liked?await sb.from("achievement_likes").delete().eq("event_id",ev.id).eq("user_id",state.user.id)
    :await sb.from("achievement_likes").insert({event_id:ev.id,user_id:state.user.id});
  b.disabled=false;if(res.error){console.warn(res.error);toast("Hat nicht geklappt");return}
  ev.liked=!ev.liked;ev.likes+=ev.liked?1:-1;const me=getUsername();ev.likers=ev.liked?[...(ev.likers||[]),me]:(ev.likers||[]).filter(n=>n!==me);renderFeed()});
document.addEventListener("click",e=>{const c=e.target.closest("[data-feed]");if(!c)return;const a=feed[+c.dataset.feed];if(!a||a.lat==null)return;
  setTab("map");setTimeout(()=>{flyTo({lat:a.lat,lng:a.lng},15)},80)});

/* ---------- Benachrichtigungen ---------- */
let notes=[];
async function loadNotes(){_lnAt=Date.now();
  if(!state.user)return;
  const {data,error}=await sb.rpc("my_notifications");if(error){console.warn(error);return}
  notes=dedupeNotes(data||[]);renderBell();maybeVenueCheckPopup();
  // Umbenennung bestätigt/abgelehnt → eigene Daten und Meldungen einmal neu laden
  const k="vt-renseen-"+state.user.id,seen=new Set(lsGet(k,[]));const fresh=notes.filter(x=>x.type==="venue_rename"&&!seen.has(x.id));
  if(fresh.length){fresh.forEach(x=>seen.add(x.id));lsSet(k,[...seen].slice(-100));loadRenames();if(fresh.some(x=>x.data&&x.data.ok))loadAll()}
}
/* Doppelte Meldungen nur einmal zeigen: gleiche Art, gleicher Absender, gleicher Inhalt
   (beim Eintragen: gleiche Venue + Produktion innerhalb von 30 Minuten, z. B. mehrere Tage eines Festivals) */
function dedupeNotes(list){
  const seen=new Map(),out=[];
  for(const n of [...list].sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)))){
    const d=n.data||{};let k;
    if(n.type==="tagged")k=["t",n.actor,norm(d.venue_name||""),norm(d.city||""),d.production||""].join("|");
    else k=[n.type,n.actor,JSON.stringify(d)].join("|");
    const prev=seen.get(k);
    if(prev&&(n.type!=="tagged"||Math.abs(Date.parse(n.created_at)-Date.parse(prev.created_at))<30*60e3)){if(!n.read_at&&prev.read_at)prev.read_at=null;continue}
    seen.set(k,n);out.push(n)}
  return out.reverse();
}
/* Admin bittet um Überprüfung einer Venue → einmal als Pop-up zeigen */
function maybeVenueCheckPopup(){
  const k="vt-vcheck-"+state.user.id,seen=new Set(lsGet(k,[]));
  const n=notes.find(x=>x.type==="venue_check"&&!x.read_at&&!seen.has(x.id));if(!n)return;
  const t=setInterval(()=>{
    if(document.querySelector(".sheet.on")||document.getElementById("onboard")?.classList.contains("on")||document.getElementById("recap")?.classList.contains("on"))return;
    clearInterval(t);seen.add(n.id);lsSet(k,[...seen]);showVenueCheck(n)},800);setTimeout(()=>clearInterval(t),10*60*1000);
}
function showVenueCheck(n){
  const d=n.data||{},en=LANG==="en",v=state.venues.find(x=>x.id===d.venue_id);
  openSheet(en?"Please check your venue":"Bitte prüf deine Venue",`<div class="adminmsg" data-noi18n>
    <p>${en?"Maximilian (Venue Tracker) asks you to double-check this venue:":"Maximilian (Venue Tracker) bittet dich, diese Venue noch einmal zu prüfen:"}</p>
    <div class="vcbox"><b>${esc(d.venue_name||"?")}</b><small>${esc([d.address,d.city].filter(Boolean).join(", "))}</small></div>
    ${d.msg?`<p class="fbmsg">${esc(d.msg)}</p>`:""}
    <p class="hint">${en?"Are name, city, address and the map point right? Maybe the production name ended up in the venue field?":"Stimmen Name, Stadt, Adresse und Kartenpunkt? Vielleicht ist aus Versehen die Produktion im Feld für die Venue gelandet?"}</p>
    <div class="formbtns"><button class="btn" data-vc="later">${en?"Later":"Später"}</button>${v?`<button class="btn v" data-vc="open" data-id="${esc(v.id)}" data-n="${n.id}">${en?"Check now":"Jetzt prüfen"}</button>`:""}</div></div>`,"form");
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-vc]");if(!b)return;
  if(b.dataset.vc==="later"){closeSheet();return}
  const v=state.venues.find(x=>x.id===b.dataset.id);if(!v)return;
  sb.from("notifications").update({read_at:new Date().toISOString()}).eq("id",+b.dataset.n).then(()=>{},()=>{});
  const nn=notes.find(x=>x.id===+b.dataset.n);if(nn)nn.read_at=new Date().toISOString();renderBell();
  openVenueForm(v)});
function renderBell(){const n=notes.filter(x=>!x.read_at).length;const b=$("#bellCnt");if(b){b.textContent=n>9?"9+":n;b.style.display=n?"":"none"}}
function timeAgo(ts){const m=Math.round((Date.now()-new Date(ts))/60000);if(m<1)return "gerade eben";if(m<60)return `vor ${m} Min.`;const h=Math.round(m/60);if(h<24)return `vor ${h} Std.`;const d=Math.round(h/24);return d===1?"gestern":`vor ${d} Tagen`}
/* Benutzername antippbar → Profil (Benachrichtigungen, Freunde unterwegs) */
const profLink=(uid,name)=>uid?`<b class="plink" data-prof="${esc(uid)}" role="button" tabindex="0">${esc(name||"?")}</b>`:`<b>${esc(name||"?")}</b>`;
document.addEventListener("click",e=>{const p=e.target.closest("[data-prof]");if(!p)return;e.preventDefault();e.stopPropagation();openProfile(p.dataset.prof)},true);
function noteHtml(n,i){
  const who=n.actor&&n.username?profLink(n.actor,n.username):`<b>${esc(n.username||"Jemand")}</b>`,d=n.data||{};let txt="",btn="";
  if(n.type==="tagged"){txt=`${who} hat dich bei <b>${esc(d.venue_name||"?")}</b>${d.city?` in ${esc(d.city)}`:""} als „mit dabei“ eingetragen.`;
    const mine=(state.venues||[]).find(v=>v.lat!=null&&d.lat!=null&&(distKm(v,d)<0.15||(norm(v.name)===norm(d.venue_name)&&norm(v.city)===norm(d.city))));
    const have=mine&&(mine.gigs||[]).some(g=>g.date===d.date);
    btn=have?`<span class="ftag">✓ Bei dir eingetragen</span>`:"";
    txt+=`<small class="nsub">${d.date?fmtDate(d.date):""}${d.production?` · ${esc(d.production)}`:""}</small>`}
  else if(n.type==="friend_request"){txt=`${who} möchte mit dir befreundet sein.`;btn=`<button class="btn sm v" data-act="openFriends">Ansehen</button>`}
  else if(n.type==="friend_accepted"){txt=`${who} hat deine Freundschaftsanfrage angenommen.`}
  else if(n.type==="nearby"){txt=`${who} ist gerade auch in <b>${esc(d.city||"?")}</b> – ${esc(d.venue_name||"")}.`;btn=`<button class="btn sm" data-act="openFeedTab">Ansehen</button>`;
    txt+=`<small class="nsub">${d.date?fmtDate(d.date):""}${d.production?` · ${esc(d.production)}`:""}</small>`}
  else if(n.type==="achievement_like"){const def=typeof ACH_DEFS!=="undefined"&&ACH_DEFS.find(x=>x.k===d.k);
    txt=`${who} gefällt deine Errungenschaft <b>${def?esc(achName(def)):"?"}</b>${def&&(def.steps.length>1||def.label)?` · ${esc(achTier((d.lvl||1)-1,def))}`:""} ${ic("thumbup")}`}
  else if(n.type==="achievement"){txt=typeof achNoteHtml==="function"?achNoteHtml(d):"Neue Errungenschaft"}
  else if(n.type==="user_report"){txt=`<b>Meldung</b>: ${who} hat <b>${esc(d.reported_name||"?")}</b> gemeldet – ${esc(d.reason||"")}`;btn=`<button class="btn sm v" data-act="fbInbox">Postfach</button>`}
  else if(n.type==="venue_check"){const v=state.venues.find(x=>x.id===d.venue_id);
    txt=`<b>Venue Tracker</b>: Bitte prüf deine Venue <b>${esc(d.venue_name||"?")}</b>${d.city?` in ${esc(d.city)}`:""} – stimmen Name, Adresse und Kartenpunkt?${d.msg?`<span class="fbmsg">${esc(d.msg)}</span>`:""}`;
    btn=v?`<button class="btn sm v" data-vc="open" data-id="${esc(v.id)}" data-n="${n.id}">Prüfen</button>`:""}
  else if(n.type==="venue_rejected"){const v=state.venues.find(x=>x.id===d.venue_id);
    txt=`<b>Venue Tracker</b>: Deine Venue <b>${esc(d.venue_name||"?")}</b>${d.city?` in ${esc(d.city)}`:""} wurde nicht für alle freigegeben – sie bleibt nur für dich sichtbar.${d.msg?`<span class="fbmsg">${esc(d.msg)}</span>`:""}`;
    btn=v?`<button class="btn sm v" data-vc="open" data-id="${esc(v.id)}" data-n="${n.id}">Bearbeiten</button>`:""}
  else if(n.type==="venue_rename"){
    txt=d.ok?`<b>Venue Tracker</b>: <b>${esc(d.old||"?")}</b>${d.city?` in ${esc(d.city)}`:""} heißt jetzt <b>${esc(d.new||"?")}</b> – danke für deine Meldung!${d.asked&&d.asked!==d.new?`<small class="nsub">Dein Vorschlag: „${esc(d.asked)}“</small>`:""}`
      :`<b>Venue Tracker</b>: Dein neuer Name „${esc(d.new||"?")}“ für <b>${esc(d.old||"?")}</b> wurde nicht übernommen.${d.msg?`<span class="fbmsg">${esc(d.msg)}</span>`:""}`}
  else if(n.type==="feedback"){txt=`<b>Venue Tracker</b>: Dein Feedback ist erledigt.${d.reply?`<span class="fbmsg">${esc(d.reply)}</span>`:""}${d.feedback?`<small class="nsub">Dein Feedback: „${esc(d.feedback.length>120?d.feedback.slice(0,120)+"…":d.feedback)}“</small>`:""}`}
  return `<div class="note ${n.read_at?"":"new"} ${n.type==="achievement"?"achn":""}">${n.type==="achievement"?"":(n.type==="feedback"||n.type==="venue_check"||n.type==="venue_rename"||n.type==="venue_rejected")?`<span class="fav vt">${ic("check")}</span>`:`<span class="fav"${n.actor?` data-prof="${esc(n.actor)}" role="button"`:""}>${esc((n.username||"?").slice(0,1).toUpperCase())}</span>`}<div class="nbody"><div>${txt}</div><small class="nt">${timeAgo(n.created_at)}</small></div>${btn?`<div class="nbtn">${btn}</div>`:""}<button class="ndel" data-note-del="${n.id}" aria-label="Benachrichtigung löschen">✕</button></div>`;
}
function notesHtml(){return notes.length?notes.map(noteHtml).join("")+(notes.length>1?`<div class="formbtns"><button class="btn" data-note-clear>Alle löschen</button></div>`:""):`<div class="empty"><b>Alles ruhig</b>Hier erscheint es, wenn dich ein Freund als „mit dabei“ einträgt oder dir eine Anfrage schickt.</div>`}
document.addEventListener("click",async e=>{
  const d=e.target.closest("[data-note-del]"),all=e.target.closest("[data-note-clear]");if(!d&&!all)return;
  const ids=d?[+d.dataset.noteDel]:notes.map(n=>n.id);
  if(all&&!await confirmDlg("Alle Benachrichtigungen löschen?","Alle löschen"))return;
  const {error}=await sb.from("notifications").delete().in("id",ids);
  if(error){toast("Löschen fehlgeschlagen");return}
  notes=notes.filter(n=>!ids.includes(n.id));renderBell();
  if(sheetMode==="notes")$("#sheetBody").innerHTML=notesHtml();
});
async function openNotes(){
  await loadNotes();
  openSheet("Benachrichtigungen",notesHtml(),"notes");
  const unread=notes.filter(x=>!x.read_at).map(x=>x.id);
  if(unread.length){await sb.from("notifications").update({read_at:new Date().toISOString()}).in("id",unread);notes=notes.map(x=>({...x,read_at:x.read_at||new Date().toISOString()}));renderBell()}
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-note-copy]");if(!b)return;const n=notes[+b.dataset.noteCopy];if(!n)return;const d=n.data||{};
  const mine=state.venues.find(v=>v.lat!=null&&d.lat!=null&&(distKm(v,d)<0.15||(norm(v.name)===norm(d.venue_name)&&norm(v.city)===norm(d.city))));
  const opt=mine?{kind:"known",v:mine,d:0}:{kind:"osm",o:{name:d.venue_name,lat:d.lat,lng:d.lng,address:d.address||"",city:d.city||"",country:d.country||""},d:0};
  openTrackForm(opt,null,{date:d.date,production:d.production,crew:n.actor&&acceptedFriends().some(f=>f.other_id===n.actor)?[n.actor]:[]});
});
$("#bellBtn").onclick=()=>openNotes();
let _lnAt=0;document.addEventListener("visibilitychange",()=>{if(!document.hidden&&state.user&&Date.now()-_lnAt>30000)loadNotes()});
setInterval(()=>{if(state.user&&!document.hidden)loadNotes()},60000);

async function onSession(session){
  if(session&&session.user){
    const first=!state.user||state.user.id!==session.user.id;
    state.user=session.user;$("#auth").classList.remove("on");renderUname();
    if(first){state.places=[];state.venues=[];loadAll();ensureUsername();loadFriends().then(handleInvite);loadNotes();loadMyProfile();maybeOnboard();if(typeof maybeWhatsNew==="function")maybeWhatsNew();if(typeof maybePlusInfo==="function")maybePlusInfo();if(typeof maybeAdminMsg==="function")maybeAdminMsg();if(typeof maybeRecapPopup==="function")maybeRecapPopup();maybeMovedWelcome();maybeVenueHint();maybeNameHint()}
    if(first&&typeof maybePushAsk==="function")maybePushAsk();
    if(first)maybeTermsInfo(session.user);
  }else{state.user=null;renderUname();renderAuth();
    if(lsGet("vt-invite",null)&&!inviter)resolvePendingInvite().then(i=>{if(i&&!state.user){authMode="signup";renderAuth()}});}
}
sb.auth.onAuthStateChange(async(ev,session)=>{
  if(ev==="PASSWORD_RECOVERY"){const pw=prompt("Neues Passwort (mind. 8 Zeichen):");if(pw&&pw.length>=8){const {error}=await sb.auth.updateUser({password:pw});toast(error?error.message:"Passwort geändert")}}
  onSession(session);
});

/* ---------- Render ---------- */
function renderAll(){renderMap();renderLegend();renderCatFilter();renderPlaces();renderVenues();refreshCitySheet();refreshTourSheet();if(typeof checkAchievements==="function")checkAchievements();if(typeof renderStarter==="function")renderStarter()}

/* ---------- Start ---------- */
initMap();
renderAll();
sb.auth.getSession().then(({data})=>onSession(data.session)).then(()=>moveCheck());
/* Offline-Speicher: Die App startet aus dem Speicher (schnell, auch mit schlechtem Netz). Neue Versionen lädt
   der Service Worker im Hintergrund – danach kurz nach dem Start still neu laden, sonst Hinweis zum Antippen. */
const _swStart=Date.now();
if("serviceWorker" in navigator){
  const hadCtl=!!navigator.serviceWorker.controller;let _updShown=false;
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").then(reg=>{
    let last=Date.now();document.addEventListener("visibilitychange",()=>{if(!document.hidden&&Date.now()-last>30*60000){last=Date.now();reg.update().catch(()=>{})}})
  }).catch(()=>{}));
  navigator.serviceWorker.addEventListener("controllerchange",()=>{
    if(!hadCtl||_updShown)return;_updShown=true;
    const busy=sheetBusy()||document.querySelector(".mvover")||/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement||{}).tagName||"");
    if(Date.now()-_swStart<10000&&!busy){location.reload();return}
    const b=document.createElement("button");b.type="button";b.className="updbar";b.textContent=tr("↻ Neue Version da – tippen zum Aktualisieren");
    b.onclick=()=>location.reload();document.body.appendChild(b)});
}

/* ---------- Umzug auf venuetracker.de ----------
   Alte Adresse (github.io): sobald venuetracker.de per HTTPS erreichbar ist, erst offline gespeicherte
   Einträge hochladen, dann weiterleiten. Vorher einmalig ein Hinweis, dass der Umzug kommt.
   Neue Adresse: Willkommens-Hinweis (neu anmelden, App neu zum Home-Bildschirm hinzufügen). */
const NEW_ORIGIN="https://venuetracker.de";
const ON_OLD_HOST=/\.github\.io$/i.test(location.hostname);
const mvEn=()=>typeof LANG!=="undefined"&&LANG==="en";
// Nur weiterleiten, wenn dort wirklich diese App läuft (nicht etwa eine Park- oder Fehlerseite des Domain-Anbieters)
async function moveProbe(){try{const r=await fetch(NEW_ORIGIN+"/manifest.webmanifest?p="+Date.now(),{cache:"no-store"});
  if(!r.ok||new URL(r.url).origin!==NEW_ORIGIN)return false;const m=await r.json();return m&&m.name==="Venue Tracker"&&m.start_url==="./"}catch(_){return false}}
const homeHowto=()=>mvEn()
  ?`<ul class="mvlist"><li><b>iPhone:</b> in Safari tap <b>Share → Add to Home Screen</b></li><li><b>Android:</b> Chrome menu <b>⋮ → Install app</b></li></ul><p class="hint">You can delete the old icon afterwards.</p>`
  :`<ul class="mvlist"><li><b>iPhone:</b> in Safari auf <b>Teilen → Zum Home-Bildschirm</b></li><li><b>Android:</b> im Chrome-Menü <b>⋮ → App installieren</b></li></ul><p class="hint">Das alte Symbol kannst du danach löschen.</p>`;
// Bestehende Konten: einmal auf die neuen Nutzungsbedingungen hinweisen
function maybeTermsInfo(u){try{const k="vt-terms-"+u.id;if(lsGet(k,null))return;lsSet(k,1);
  if(!u.created_at||new Date(u.created_at)>new Date("2026-12-22T18:00:00+01:00"))return; // Neue haben beim Registrieren zugestimmt
  setTimeout(()=>mvSheet(mvEn()?"Terms of use":"Nutzungsbedingungen",mvEn()
    ?`<p>Venue Tracker now has terms of use – mainly: treat each other with respect. Insults, harassment and fake profiles are not allowed; you can report or block people from their profile.</p><p><a href="terms.html" target="_blank" rel="noopener">Read the terms of use</a></p><p class="hint">By continuing to use the app you accept them.</p>`
    :`<p>Venue Tracker hat jetzt Nutzungsbedingungen – im Kern: respektvoll miteinander umgehen. Beleidigungen, Belästigung und Fake-Profile sind nicht erlaubt; über das Profil kannst du Leute melden oder blockieren.</p><p><a href="terms.html" target="_blank" rel="noopener">Nutzungsbedingungen lesen</a></p><p class="hint">Wenn du die App weiter nutzt, akzeptierst du sie.</p>`),6000)}catch(_){}}
function mvSheet(title,html){const go=()=>{if(sheetBusy()){setTimeout(go,4000);return}openSheet(title,html+`<div class="formbtns"><button class="btn v" type="button" onclick="closeSheet()">${mvEn()?"Got it":"Alles klar"}</button></div>`,"info")};setTimeout(go,2500)}
let _mvBusy=false,_mvAt=0;
async function moveCheck(){
  if(!ON_OLD_HOST||_mvBusy)return;_mvBusy=true;_mvAt=Date.now();
  try{
    if(await moveProbe()){
      const ov=document.createElement("div");ov.className="mvover";
      ov.innerHTML=`<div><b>${mvEn()?"Venue Tracker has moved":"Venue Tracker ist umgezogen"}</b><span>${mvEn()?"Saving your entries and switching to":"Deine Einträge werden gesichert, gleich geht's weiter auf"} venuetracker.de …</span></div>`;
      document.body.appendChild(ov);
      if(state.user){await Promise.race([flushOutbox(),new Promise(r=>setTimeout(r,10000))]);
        if(lsGet(outboxKey(),[]).length){ // offline: nichts verlieren, auf Netz warten
          ov.querySelector("span").textContent=mvEn()?"You have entries that aren't uploaded yet. As soon as you're online again, they'll be saved and you'll be forwarded.":"Du hast noch Einträge, die nicht hochgeladen sind. Sobald du wieder Netz hast, werden sie gespeichert und du wirst weitergeleitet.";
          window.addEventListener("online",()=>{ov.remove();_mvBusy=false;moveCheck()},{once:true});return}}
      const inv=lsGet("vt-invite",null);
      location.replace(NEW_ORIGIN+"/?moved=1"+(inv?"&invite="+encodeURIComponent(inv):""));return;
    }
    if(state.user&&!lsGet("vt-move-info",null)){lsSet("vt-move-info",1);
      mvSheet(mvEn()?"We're moving":"Wir ziehen um",mvEn()
        ?`<p>Venue Tracker is getting its own address: <b>venuetracker.de</b>. In a few days you'll be forwarded automatically – nothing gets lost.</p><p>After that, please <b>log in once</b> and add the app to your home screen again:</p>`+homeHowto()
        :`<p>Venue Tracker bekommt eine eigene Adresse: <b>venuetracker.de</b>. In ein paar Tagen wirst du automatisch weitergeleitet – es geht nichts verloren.</p><p>Danach bitte <b>einmal neu anmelden</b> und die App neu zum Home-Bildschirm hinzufügen:</p>`+homeHowto())}
  }finally{if(!document.querySelector(".mvover"))_mvBusy=false}
}
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&ON_OLD_HOST&&Date.now()-_mvAt>30*60000)moveCheck()});
if(MOVED_IN){lsSet("vt-moved-welcome",1);
  const q=new URLSearchParams(location.search);q.delete("moved");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:""))}
(function(){const el=document.getElementById("authMoved");if(el&&lsGet("vt-moved-welcome",null)&&!lsGet("vt-moved-shown",null))el.innerHTML=mvEn()
  ?"<b>Welcome to venuetracker.de!</b> Venue Tracker has a new address. Please log in once – all your data is still here."
  :"<b>Willkommen auf venuetracker.de!</b> Venue Tracker hat eine neue Adresse. Bitte melde dich einmal neu an – deine Daten sind alle noch da."})();
/* ---------- Einmaliger Hinweis: Venue = Ort, Festival = Produktion (Dezember 2026) ---------- */
function maybeVenueHint(){
  const k="vt-hint-venue1-"+state.user.id;
  if(lsGet(k,null)||(state.user.user_metadata||{}).hint_venue1)return;
  const done=()=>{lsSet(k,1);sb.auth.updateUser({data:{hint_venue1:true}}).then(({data})=>{if(data&&data.user)state.user={...state.user,user_metadata:data.user.user_metadata}}).catch(()=>{})};
  const html=LANG==="en"
    ?`<p>Please only add the <b>place</b> as a venue: the arena, the club, the open-air stage or the grounds.</p>
      <p>A festival or an event is <b>not a venue</b> but a <b>production</b> at that venue.</p>
      <p><b>Example:</b><br>✅ Venue: <b>Ballonfabrik</b> · Production: <b>Musterfestival Open Air</b><br>❌ Venue: Musterfestival Open Air</p>
      <p><b>Exception:</b> big festivals on a field or meadow that have no fixed venue, e.g. <b>Summer Breeze</b>. Here the festival itself may be added as the venue.</p>
      <p>Tip: before adding a venue, quickly search whether it already exists – that way we avoid duplicates.</p><p>Thanks! 💜</p>`
    :`<p>Bitte legt als Venue nur den <b>Ort</b> an: die Halle, den Club, die Freilichtbühne oder das Gelände.</p>
      <p>Ein Festival oder eine Veranstaltung ist <b>keine Venue</b>, sondern eine <b>Produktion</b> in dieser Venue.</p>
      <p><b>Beispiel:</b><br>✅ Venue: <b>Ballonfabrik</b> · Produktion: <b>Musterfestival Open Air</b><br>❌ Venue: Musterfestival Open Air</p>
      <p><b>Ausnahme:</b> Große Festivals auf einer Wiese oder einem Acker, die keine feste Venue haben, zum Beispiel das <b>Summer Breeze</b>. Hier darf das Festival selbst als Venue eingetragen werden.</p>
      <p>Tipp: Sucht vor dem Anlegen kurz, ob es die Venue schon gibt. So vermeiden wir doppelte Einträge.</p><p>Danke! 💜</p>`;
  const go=()=>{if(!state.user)return;if(sheetBusy()||document.querySelector(".mvover")){setTimeout(go,4000);return}
    openSheet(LANG==="en"?"A quick note on new venues":"Kurzer Hinweis zu neuen Venues",`<div class="vhintpop">${html}</div><div class="formbtns"><button class="btn v" type="button" id="vhOk">${LANG==="en"?"Got it":"Alles klar"}</button></div>`,"info");
    done();$("#vhOk").onclick=()=>closeSheet()};
  setTimeout(go,3500);
}
/* ---------- Einmaliger Hinweis: Benutzername, unter dem Kollegen dich finden (Dezember 2026) ---------- */
function maybeNameHint(){
  const k="vt-hint-name1-"+state.user.id;
  if(lsGet(k,null)||(state.user.user_metadata||{}).hint_name1)return;
  const done=()=>{lsSet(k,1);sb.auth.updateUser({data:{hint_name1:true}}).then(({data})=>{if(data&&data.user)state.user={...state.user,user_metadata:data.user.user_metadata}}).catch(()=>{})};
  // wer sich gerade erst registriert hat, hat den Tipp beim Namen eben gesehen
  if(state.user.created_at&&Date.now()-new Date(state.user.created_at).getTime()<2*864e5){done();return}
  const go=()=>{if(!state.user)return;const name=getUsername();
    if(!name||sheetBusy()||document.querySelector(".mvover")){setTimeout(go,4000);return}
    const en=LANG==="en";
    const html=en
      ?`<p>Your username is currently: <b>${esc(name)}</b></p>
        <p>To help colleagues find you in the app and add you as a friend, use a name they recognise you by – e.g. <b>first and last name</b> like “max.mustermann” instead of just “Max”.</p>
        <p>You can change your username at any time. Your venues, shows and friends stay as they are.</p>`
      :`<p>Dein Benutzername ist gerade: <b>${esc(name)}</b></p>
        <p>Damit dich Kollegen in der App finden und als Freund hinzufügen können, hilft ein Name, unter dem sie dich erkennen. Zum Beispiel <b>Vor- und Nachname</b> wie „max.mustermann“ statt nur „Max“.</p>
        <p>Du kannst deinen Benutzernamen jederzeit ändern. Deine Venues, Einsätze und Freunde bleiben dabei erhalten.</p>`;
    openSheet(en?"Can your colleagues find you?":"Finden dich deine Kollegen?",`<div class="vhintpop" data-noi18n>${html}</div><div class="formbtns"><button class="btn" type="button" id="nhOk">${en?"Keep it":"Passt so"}</button><button class="btn v" type="button" data-act="changeName">${en?"Change username":"Benutzernamen ändern"}</button></div>`,"info");
    done();$("#nhOk").onclick=()=>closeSheet()};
  setTimeout(go,5000);
}
function maybeMovedWelcome(){if(!lsGet("vt-moved-welcome",null))return;try{localStorage.removeItem("vt-moved-welcome")}catch(_){}
  // nur ein einziges Mal pro Gerät – auch wenn jemand weiter das alte Symbol benutzt (das leitet jedes Mal mit ?moved=1 um)
  if(lsGet("vt-moved-shown",null))return;lsSet("vt-moved-shown",1);
  const el=document.getElementById("authMoved");if(el)el.innerHTML="";
  if(matchMedia("(display-mode: standalone)").matches||navigator.standalone)return;
  mvSheet(mvEn()?"Welcome to venuetracker.de":"Willkommen auf venuetracker.de",(mvEn()
    ?`<p>Done – you're on the new address. Please add the app to your home screen once more so it opens as an app again:</p>`
    :`<p>Geschafft – du bist auf der neuen Adresse. Füg die App bitte noch einmal zum Home-Bildschirm hinzu, damit sie wieder als App startet:</p>`)+homeHowto())}

/* ---------- Fehler automatisch an den Admin melden (Feedback-Postfach) ----------
   gedrosselt: höchstens 3 pro Sitzung, jede Meldung höchstens einmal am Tag; Netzwerk- und Fremdfehler werden ignoriert */
(function(){
  let sent=0;
  const ignore=/ResizeObserver|Script error|Failed to fetch|Load failed|NetworkError|network|AbortError|The user aborted|cancell?ed|chrome-extension|moz-extension|safari-extension|Non-Error promise rejection|QuotaExceeded|play\(\) request/i;
  async function report(msg,stack,src){
    try{
      if(typeof sb==="undefined"||typeof state==="undefined"||!state.user||sent>=3)return;
      msg=String(msg||"").slice(0,300);if(!msg||ignore.test(msg)||ignore.test(String(src||"")))return;
      if(src&&!String(src).includes(location.host)&&!/^\s*$/.test(src))return;   // nur Fehler aus unserer App
      const day=new Date().toISOString().slice(0,10),key="vt-err-"+day+"-"+msg.slice(0,80);
      if(lsGet(key,null))return;lsSet(key,1);sent++;
      const info=[`Version ${typeof APP_VERSION!=="undefined"?APP_VERSION:"?"}`,`Ansicht: ${typeof tab!=="undefined"?tab:"?"}${typeof sheetMode!=="undefined"&&sheetMode?" / "+sheetMode:""}`,
        navigator.userAgent,String(stack||"").split("\n").slice(0,6).join("\n")].join("\n").slice(0,1500);
      await sb.from("feedback").insert({username:getUsername(),message:"[Fehler] "+msg,info});
    }catch(_){}
  }
  window.addEventListener("error",e=>report(e.message,e.error&&e.error.stack,e.filename));
  window.addEventListener("unhandledrejection",e=>{const r=e.reason;report(r&&r.message?r.message:String(r),r&&r.stack,"")});
  window.reportAppError=report;
})();
