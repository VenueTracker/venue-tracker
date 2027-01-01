/* Venue Tracker – Admin: Venues aller Nutzer bearbeiten und zusammenführen (nur ADMIN_ID; der Server prüft das ebenfalls) */
const isAdmin=()=>!!(state.user&&state.user.id===ADMIN_ID);
let _va={rows:[],q:"",sel:new Set(),loading:false,mode:"dup",basket:[],sort:lsGet("vt-vasort","rel")};
/* Sortierung: Relevanz (Einsätze + Nutzer), angelegt von (Nutzer A–Z), Name A–Z, Stadt A–Z */
const vaUserKey=u=>[...(u.users||[u.username||""])].map(x=>x==="du"?"MaximilianZobel":x).sort((a,b)=>a.localeCompare(b,"de"))[0]||"";
const vaCmp={
  rel:(a,b)=>(b.gigs+3*(b.ids||[1]).length)-(a.gigs+3*(a.ids||[1]).length)||a.name.localeCompare(b.name,"de"),
  user:(a,b)=>vaUserKey(a).localeCompare(vaUserKey(b),"de")||a.name.localeCompare(b.name,"de"),
  name:(a,b)=>a.name.localeCompare(b.name,"de")||a.city.localeCompare(b.city,"de"),
  city:(a,b)=>(a.city||"").localeCompare(b.city||"","de")||a.name.localeCompare(b.name,"de")};
const vaGroupCmp={
  rel:(a,b)=>b.reduce((s,u)=>s+u.gigs,0)-a.reduce((s,u)=>s+u.gigs,0),
  user:(a,b)=>vaUserKey([...a].sort(vaCmp.user)[0]).localeCompare(vaUserKey([...b].sort(vaCmp.user)[0]),"de"),
  name:(a,b)=>a[0].name.localeCompare(b[0].name,"de"),
  city:(a,b)=>(a[0].city||"").localeCompare(b[0].city||"","de")};
const vaNoAddr=r=>!/\p{L}{2,}/u.test(r.address||"")||r.lat==null; // keine Straße (leer oder nur PLZ) oder kein Kartenpunkt

/* gleiche Venue bei mehreren Nutzern (gleicher Name, Ort, Punkt) = eine Zeile */
function vaUnits(rows){const m=new Map();
  for(const r of rows){const k=norm(r.name)+"|"+norm(r.city)+"|"+(r.lat!=null?r.lat.toFixed(4)+","+r.lng.toFixed(4):"-")+(r.approved===false?"|p"+(r.rejected?"r":""):"");
    if(!m.has(k))m.set(k,{...r,ids:[],users:[],gigs:0});const u=m.get(k);u.ids.push(r.id);u.users.push(r.user_id===state.user.id?"du":r.username);u.gigs+=r.gigs}
  return [...m.values()]}
async function vaLoad(q){
  const out=[];let from=0;
  for(;;){const {data,error}=await sb.rpc("admin_venue_list",{q:q||""}).order("id").range(from,from+999);
    if(error)throw error;out.push(...(data||[]));if(!data||data.length<1000)break;from+=1000}
  return out.map(r=>({...r,username:r.username||"?"}));
}
// Paare, die der Admin als „verschieden“ markiert hat (auch: beim Zusammenführen abgewählte)
const vaPair=(a,b)=>a<b?a+"|"+b:b+"|"+a;
let _vaNot=new Set(lsGet("vt-vanot",[]));
function vaNotLoad(){try{const m=(state.user&&state.user.user_metadata&&state.user.user_metadata.va_not)||[];m.forEach(x=>_vaNot.add(x))}catch(_){}}
function vaMarkDifferent(idsA,idsB){idsA.forEach(a=>idsB.forEach(b=>{if(a!==b)_vaNot.add(vaPair(a,b))}));const arr=[..._vaNot];lsSet("vt-vanot",arr);
  // geräteübergreifend merken (Handy + Rechner)
  sb.auth.updateUser({data:{va_not:arr}}).then(({data})=>{if(data&&data.user)state.user={...state.user,user_metadata:data.user.user_metadata}}).catch(()=>{})}
/* ---------- Systemzustand: warnt den Admin, bevor die Kopie-pro-Nutzer-Struktur zum Problem wird ---------- */
const HEALTH=[ // [Kennzahl, gelb ab, rot ab, Text]
  ["rows",3000,6000,"Venue-Einträge in der Datenbank"],
  ["load",2500,5000,"ms Ladezeit der Kollegen-Venues"],
  ["render",400,900,"ms zum Zeichnen der Karte"],
  ["store",2500,4000,"KB Zwischenspeicher im Handy"]];
function healthData(){let store=0;try{store=Math.round((localStorage.getItem("vt-catalog-"+state.user.id)||"").length/1024)}catch(_){}
  return {rows:window._catRows||0,load:window._catLoadMs||0,render:window._mapRenderMs||0,store}}
function healthLevel(d){let lvl=0;const hits=[];for(const [k,y,r,t] of HEALTH){const v=d[k]||0;const l=v>=r?2:v>=y?1:0;if(l){hits.push(`${v.toLocaleString("de-DE")} ${t}`)}lvl=Math.max(lvl,l)}return {lvl,hits}}
function healthHtml(){const d=healthData(),{lvl,hits}=healthLevel(d);
  const cls=["ok","warn","bad"][lvl];
  return `<div class="health ${cls}" data-noi18n><b>${lvl===0?"✅ System läuft rund":lvl===1?"⚠️ Bald umbauen":"🛑 Umbau nötig"}</b>
    <small>${d.rows.toLocaleString("de-DE")} Venue-Einträge · Laden ${d.load} ms${window._catLoadLast&&window._catLoadLast!==d.load?` (zuletzt ${window._catLoadLast} ms)`:""} · Karte ${d.render} ms · Speicher ${d.store} KB</small>
    ${lvl?`<small>${esc(hits.join(" · "))} – Zeit für die gemeinsame Hallen-Liste (ein Eintrag pro Halle statt einer Kopie pro Nutzer).</small>`:""}</div>`}
function healthCheck(){if(!isAdmin())return;const {lvl,hits}=healthLevel(healthData());if(!lvl)return;
  const k="vt-health-"+lvl+"-"+new Date().toISOString().slice(0,7);if(lsGet(k,null))return;lsSet(k,1); // höchstens einmal pro Monat und Stufe
  toast(lvl===2?"🛑 Venue Tracker wird langsam – Umbau auf gemeinsame Hallen-Liste nötig (Admin: Venues)":"⚠️ Viele Venue-Einträge – Umbau auf gemeinsame Hallen-Liste bald einplanen (Admin: Venues)")}
/* vom Admin geprüfte Venues („abgenommen“) – verschwinden aus „Ohne genaue Adresse“, geräteübergreifend gemerkt */
let _vaOk=new Set(lsGet("vt-vaok2",[]));
function vaOkLoad(){try{((state.user&&state.user.user_metadata&&state.user.user_metadata.va_ok)||[]).forEach(x=>_vaOk.add(x))}catch(_){}}
function vaApprove(ids){ids.forEach(x=>_vaOk.add(x));const arr=[..._vaOk];lsSet("vt-vaok2",arr);
  sb.auth.updateUser({data:{va_ok:arr}}).then(({data})=>{if(data&&data.user)state.user={...state.user,user_metadata:data.user.user_metadata}}).catch(()=>{})}
/* ---------- Schreibweise: Städtenamen mit Tippfehlern, falscher Groß-/Kleinschreibung oder Leerzeichen ----------
   Vergleich nur mit den gepflegten Listen (Ortsverzeichnis + Hallen-Verzeichnis), nicht mit Nutzereinträgen –
   sonst würde ein mehrfach gemachter Fehler („Wiener Neutsadt“) als richtig gelten. */
function vaDam(a,b){ // Tippfehler-Abstand; vertauschte Buchstaben zählen als 1 (Neutsadt ↔ Neustadt)
  const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 3;const d=[];for(let i=0;i<=m;i++){d[i]=[i];for(let j=1;j<=n;j++)d[i][j]=i?0:j}
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++){const c=a[i-1]===b[j-1]?0:1;d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+c);
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1)}return d[m][n]}
let _vaSpellRef=null;
function vaSpellRef(){if(_vaSpellRef)return _vaSpellRef;
  const cities=new Map(),words=new Map(); // normiert → Schreibweise aus der Liste
  for(const g of [...GAZ,...(state.directory||[])]){const c=String(g.city||"").trim();if(!c)continue;
    if(!cities.has(norm(c)))cities.set(norm(c),c);
    for(const w of c.split(/[\s\-\/]+/))if(w.length>=4&&!words.has(norm(w)))words.set(norm(w),w)}
  return _vaSpellRef={cities,words}}
const _vaCityOk=new Set(lsGet("vt-vacityok",[]));
function vaCityOkLoad(){try{((state.user&&state.user.user_metadata&&state.user.user_metadata.va_cityok)||[]).forEach(x=>_vaCityOk.add(x))}catch(_){}}
function vaCityApprove(city){_vaCityOk.add(city);const arr=[..._vaCityOk];lsSet("vt-vacityok",arr);
  sb.auth.updateUser({data:{va_cityok:arr}}).then(({data})=>{if(data&&data.user)state.user={...state.user,user_metadata:data.user.user_metadata}}).catch(()=>{})}
// → {fix, why} oder null
function vaCityIssue(city,names){
  const raw=String(city||"");if(!raw.trim())return null;
  const {cities,words}=vaSpellRef();const t=raw.trim().replace(/\s{2,}/g," ");
  if(t!==raw)return {fix:t,why:"überflüssige Leerzeichen"};
  const known=cities.get(norm(t));
  if(known){if(known!==t)return {fix:known,why:"andere Schreibweise als im Ortsverzeichnis"};return null}
  if(/^\p{Ll}/u.test(t))return {fix:t.replace(/(^|[\s\-])(\p{Ll})/gu,(m,a,b)=>a+b.toUpperCase()),why:"klein geschrieben"};
  if(t.length>3&&t===t.toUpperCase()&&/\p{L}{4}/u.test(t))return {fix:t.toLowerCase().replace(/(^|[\s\-])(\p{Ll})/gu,(m,a,b)=>a+b.toUpperCase()),why:"nur Großbuchstaben"};
  // einzelnes Wort mit Tippfehler gegenüber einem bekannten Ortsnamen-Wort
  const parts=t.split(/([\s\-\/]+)/);let changed=false;
  const out=parts.map(p=>{if(p.length<6||/[\s\-\/]/.test(p))return p;const k=norm(p);if(words.has(k))return p;
    let best=null;for(const [wk,w] of words){if(w.length<6||wk[0]!==k[0])continue;if(vaDam(k,wk)===1){best=w;break}}
    if(best){changed=true;return best}return p});
  if(changed&&(names||[]).some(n=>norm(n).includes(norm(t))))changed=false; // steht so auch im Hallennamen → vermutlich richtig
  if(changed){const fix=out.join("");if(cities.has(norm(fix)))return {fix:cities.get(norm(fix)),why:"vermutlich Tippfehler"};return {fix,why:"vermutlich Tippfehler"}}
  return null}
/* ---------- Verzeichnis: Hallen von Hand anlegen (für alle in Suche und Karte sichtbar, nur der Admin pflegt) ---------- */
function vaDirRender(){
  const body=$("#vaBody");if(!body)return;const dir=(state.directory||[]).slice().sort((a,b)=>(a.city||"").localeCompare(b.city||"","de")||(a.name||"").localeCompare(b.name||"","de"));
  $("#vaInfo").textContent=`${dir.length} Hallen im Verzeichnis. Sie erscheinen für alle in der Suche und – ab Stadt-Zoom – auf der Karte. Wer dort einen Einsatz einträgt, bekommt die Halle als eigene Venue.`;
  const f=_va.dirQ||"";
  body.innerHTML=`<div class="formbtns" style="margin:0 0 8px"><input class="in" id="vaDirQ" placeholder="Verzeichnis filtern (Name oder Stadt) …" value="${esc(f)}" style="flex:1"><button type="button" class="btn v" data-va-dirnew>+ Venue anlegen</button></div><div id="vaDirList"></div>`;
  const draw=()=>{const q=norm(_va.dirQ||"");const list=q?dir.filter(d=>norm([d.name,d.city,d.country].join(" ")).includes(q)):dir;
    $("#vaDirList").innerHTML=list.slice(0,300).map(d=>`<div class="varow"><span class="vat"><b>${esc(d.name)}</b><small>${esc([d.city,d.country].filter(Boolean).join(", "))}${d.address?" · "+esc(d.address):""}</small></span><button type="button" class="btn sm" data-va-diredit="${esc(d.id)}">Bearbeiten</button></div>`).join("")
      +(list.length>300?`<p class="hint">… und ${list.length-300} weitere – bitte filtern.</p>`:"")+(!list.length?`<p class="hint">Nichts gefunden.</p>`:"")};
  draw();$("#vaDirQ").oninput=e=>{_va.dirQ=e.target.value;draw()};
}
// gleiche Halle schon vorhanden? (Verzeichnis + freigegebene Kollegen-Venues, bis ~600 m, ähnlicher Name)
function vaDirSimilar(f){if(f.lat==null)return [];const n=norm(f.name);
  return [...(state.directory||[]).map(d=>({...d,_src:"Verzeichnis"})),...(state.catalog||[]).map(c=>({...c,_src:"Kollegen"}))]
    .filter(x=>x.id!==f.id&&x.lat!=null&&distKm(f,x)<0.6&&(typeof isDupVenue==="function"?isDupVenue(x,f):norm(x.name)===n))
    .filter((x,i,a)=>a.findIndex(y=>norm(y.name)===norm(x.name)&&y._src===x._src)===i).slice(0,4)}
function vaDirEdit(id,keep){
  const d=id?(state.directory||[]).find(x=>x.id===id):null;
  const f=keep||{id:d?d.id:null,name:d?d.name:"",city:d?d.city:"",country:d?d.country:"Deutschland",address:d?d.address||"":"",lat:d?d.lat:null,lng:d?d.lng:null};
  const sim=vaDirSimilar(f);
  openSheet(f.id?"Verzeichnis: Venue bearbeiten":"Verzeichnis: Venue anlegen",`<form id="vdF" autocomplete="off">
    <p class="hint">Für alle sichtbar in Suche und Karte. Bitte offiziellen Namen und genauen Kartenpunkt verwenden.</p>
    <label class="f">Name der Halle *</label><input class="in" name="name" value="${esc(f.name)}" required maxlength="120" placeholder="z. B. Loreley Freilichtbühne">
    <div class="row"><div><label class="f">Stadt *</label><input class="in" name="city" value="${esc(f.city)}" required></div><div><label class="f">Land *</label><input class="in" name="country" value="${esc(f.country)}" required></div></div>
    <label class="f">Adresse</label><input class="in" name="address" value="${esc(f.address)}" placeholder="Straße und Hausnummer">
    <div class="coord"><span class="st">${f.lat!=null?`<span class="ok">✓ Kartenpunkt ${(+f.lat).toFixed(4)}, ${(+f.lng).toFixed(4)}</span>`:`<span class="no">Noch kein Kartenpunkt</span>`}</span><button type="button" class="btn" data-geo>${ic("search")} Genau finden</button><button type="button" class="btn" data-pick>${ic("pin")} Auf Karte</button></div><div class="georesults"></div>
    ${sim.length?`<div class="vren" style="display:block">⚠️ Am selben Ort gibt es schon: ${sim.map(x=>`<b>${esc(x.name)}</b> (${x._src})`).join(", ")} – bitte prüfen, ob das dieselbe Halle ist.</div>`:""}
    <div class="formbtns">${f.id?`<button type="button" class="btn" id="vdDel" style="color:var(--red,#ff6b6b)">Löschen</button>`:`<button type="button" class="btn" id="vdBack">Zurück</button>`}<button class="btn v" type="submit">Speichern</button></div></form>`,"vaask");
  const form=$("#vdF");const read=()=>({...f,name:form.name.value.trim().replace(/\s+/g," "),city:form.city.value.trim(),country:form.country.value.trim(),address:form.address.value.trim()});
  const back=$("#vdBack");if(back)back.onclick=()=>openVenueAdmin("");
  form.querySelector("[data-pick]").onclick=()=>{const v=read();startPick(pt=>{if(pt){v.lat=pt.lat;v.lng=pt.lng;if(pt.city&&!v.city)v.city=pt.city;if(pt.country&&!v.country)v.country=pt.country;if(pt.address&&!v.address)v.address=pt.address}vaDirEdit(v.id,v)},v.city,v.country)};
  const gb=form.querySelector("[data-geo]"),box=form.querySelector(".georesults");
  gb.onclick=async()=>{const v=read();const q=[v.name,v.address,v.city,v.country].filter(Boolean).join(", ");if(!q){toast("Erst Name oder Stadt eingeben");return}
    gb.disabled=true;gb.textContent="Suche …";
    try{let r=await geocode(q);if(!r.length&&v.name&&v.city)r=await geocode(v.name+" "+v.city);
      box.innerHTML=r.length?r.map((x,i)=>`<button type="button" class="geo-item" data-i="${i}"><b>${esc(x.name||x.city)}</b><small>${esc(x.label)}</small></button>`).join(""):`<div class="hint">Nichts gefunden – setz den Punkt auf der Karte.</div>`;
      box.querySelectorAll("[data-i]").forEach(b=>b.onclick=()=>{const x=r[+b.dataset.i];const w=read();w.lat=x.lat;w.lng=x.lng;if(!w.address&&x.address)w.address=x.address;if(!w.city&&x.city)w.city=x.city;if(!w.country&&x.country)w.country=x.country;vaDirEdit(w.id,w)})}
    catch(_){box.innerHTML=`<div class="hint">Suche gerade nicht möglich.</div>`}finally{gb.disabled=false;gb.innerHTML=ic("search")+" Genau finden"}};
  const del=$("#vdDel");if(del)del.onclick=async()=>{if(!await confirmDlg(`„${f.name}“ aus dem Verzeichnis löschen? Eigene Venues der Nutzer bleiben unberührt.`,"Löschen"))return;
    const {error}=await sb.from("venue_directory").delete().eq("id",f.id);if(error){toast("Fehler: "+error.message);return}
    state.directory=(state.directory||[]).filter(x=>x.id!==f.id);lsSet("vt-directory",state.directory);renderMap();toast("Gelöscht");_va.mode="dir";openVenueAdmin("")};
  form.onsubmit=async ev=>{ev.preventDefault();const v=read();
    if(v.name.length<2||!v.city||!v.country){toast("Bitte Name, Stadt und Land eintragen");return}
    if(v.lat==null||!isFinite(v.lat)){toast("Bitte den Kartenpunkt setzen: „Genau finden“ oder „Auf Karte“");return}
    const s2=vaDirSimilar(v);if(!v.id&&s2.length&&!await confirmDlg(`Am selben Ort gibt es schon „${s2[0].name}“ (${s2[0]._src}). Trotzdem anlegen?`,"Trotzdem anlegen"))return;
    const row={id:v.id||("adm-"+Date.now().toString(36)+Math.random().toString(36).slice(2,6)),name:v.name,city:v.city,country:v.country,address:v.address,lat:+v.lat,lng:+v.lng,kind:"venue",updated_at:new Date().toISOString()};
    const b=form.querySelector('[type="submit"]');b.disabled=true;
    const {error}=await sb.from("venue_directory").upsert(row);if(error){b.disabled=false;toast("Fehler: "+error.message);return}
    state.directory=[...(state.directory||[]).filter(x=>x.id!==row.id),{id:row.id,name:row.name,city:row.city,country:row.country,address:row.address,lat:row.lat,lng:row.lng}];
    lsSet("vt-directory",state.directory);_ovMemo={key:null,out:[]};renderMap();toast(v.id?"Gespeichert":"Im Verzeichnis angelegt – für alle sichtbar");_va.mode="dir";openVenueAdmin("")};
}
/* ---------- Neue Namen: Nutzer melden Umbenennungen, der Admin bestätigt ---------- */
async function vaRenameRender(){
  const body=$("#vaBody");if(!body)return;$("#vaInfo").textContent="Lade gemeldete Namen …";body.innerHTML="";
  const {data,error}=await sb.rpc("admin_rename_list");
  if(_va.mode!=="rename"||!$("#vaBody"))return;
  if(error){$("#vaInfo").textContent=/admin_rename_list|function|schema cache/i.test(error.message)?"Bitte zuerst supabase/venue_rename.sql in Supabase ausführen.":"Fehler: "+error.message;return}
  const list=data||[];_va.renames=list;window._renameCount=list.length;
  const mb=document.querySelector('#vaMode [data-va-mode="rename"]');if(mb)mb.textContent="Neue Namen"+(list.length?` (${list.length})`:"");
  $("#vaInfo").textContent=list.length?`${list.length} gemeldete${list.length>1?"":"r"} neue${list.length>1?"":"r"} Name${list.length>1?"n":""}. „Übernehmen“ benennt die Halle bei allen Nutzern um – der alte Name bleibt in der Suche auffindbar, Einsätze bleiben unverändert. Den Namen kannst du vorher noch anpassen.`:"Keine gemeldeten Namen. 🎉";
  body.innerHTML=list.map((r,i)=>{const same=list.filter(x=>x!==r&&norm(x.old_name)===norm(r.old_name)&&norm(x.city||"")===norm(r.city||""));
    return `<div class="vagroup" data-rn="${i}"><div class="varow" style="border:0"><span class="vat"><b>${esc(r.old_name)} → ${esc(r.new_name)}</b><small>${esc([r.city,r.country].filter(Boolean).join(", "))} · gemeldet von ${esc(r.username||"?")} · ${timeAgo(r.created_at)} · betrifft ${r.affected} Eintr${r.affected===1?"ag":"äge"}${same.length?` · auch gemeldet von ${esc(same.map(x=>x.username||"?").join(", "))}`:""}</small></span>
      ${r.lat!=null?`<a class="btn sm" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${r.lat}&mlon=${r.lng}#map=17/${r.lat}/${r.lng}">Karte</a>`:""}</div>
      ${r.note?`<p class="hint revnote">💬 ${esc(r.note)}</p>`:""}
      <label class="f" style="margin-top:4px">Neuer Name</label><input class="in" data-rn-name value="${esc(r.new_name)}" maxlength="120">
      <div class="formbtns"><button type="button" class="btn sm" data-rn-no="${i}">Ablehnen</button><a class="btn sm" target="_blank" rel="noopener" href="https://www.google.com/search?q=${encodeURIComponent(r.new_name+" "+(r.city||""))}">Googeln</a><button type="button" class="btn sm v" data-rn-ok="${i}">Übernehmen</button></div></div>`}).join("");
}
async function vaRenameApply(i,btn){const r=(_va.renames||[])[i];if(!r)return;
  const box=btn.closest("[data-rn]");const nn=(box.querySelector("[data-rn-name]").value||"").trim().replace(/\s+/g," ");
  if(nn.length<2){toast("Bitte einen Namen eingeben");return}
  if(!await confirmDlg(`„${r.old_name}“${r.city?` in ${r.city}`:""} bei ${r.affected} Eintr${r.affected===1?"ag":"ägen"} in „${nn}“ umbenennen?`,"Übernehmen"))return;
  btn.disabled=true;const {data,error}=await sb.rpc("admin_rename_apply",{p_id:r.id,p_name:nn});
  if(error){btn.disabled=false;toast("Fehler: "+error.message);return}
  toast(`Umbenannt: ${data||0} Eintr${data===1?"ag":"äge"} · Melder benachrichtigt`);
  try{await loadAll()}catch(_){}try{state.catalog=[];await loadCatalog()}catch(_){}
  if(sheetMode==="vadmin")vaRenameRender()}
function vaRenameReject(i){const r=(_va.renames||[])[i];if(!r)return;
  openSheet("Namen ablehnen",`<p class="hint"><b>${esc(r.old_name)} → ${esc(r.new_name)}</b> – ${esc(r.username||"?")} bekommt eine Benachrichtigung.</p>
    <form id="rnNo"><label class="f">Begründung (optional)</label><textarea class="in" name="msg" rows="3" maxlength="400" placeholder="z. B. Der Name gilt erst ab 2027."></textarea>
    <div class="formbtns"><button type="button" class="btn" id="rnNoBack">Zurück</button><button class="btn v" type="submit">Ablehnen</button></div></form>`,"vaask");
  $("#rnNoBack").onclick=()=>openVenueAdmin("");
  $("#rnNo").onsubmit=async ev=>{ev.preventDefault();const {error}=await sb.rpc("admin_rename_reject",{p_id:r.id,p_msg:$("#rnNo").msg.value.trim()});
    if(error){toast("Fehler: "+error.message);return}toast("Abgelehnt");openVenueAdmin("")}}
const vaNotPair=(a,b)=>a.ids.some(x=>b.ids.some(y=>_vaNot.has(vaPair(x,y))));
/* Gleicher Ort: verschieden benannte Einträge fast am selben Punkt (bis 100 m) – z. B. umbenannte Halle,
   Festival als Venue eingetragen, oder mehrere Säle in einem Haus. „Doppelte“ findet nur ähnliche Namen. */
function vaSameSpot(rows0){const rows=vaUnits(rows0.filter(r=>r.lat!=null&&!r.rejected));
  const parent=new Map(rows.map(r=>[r.id,r.id]));const find=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x)}return x};
  const byLat=rows.slice().sort((a,b)=>a.lat-b.lat);
  for(let i=0;i<byLat.length;i++){const a=byLat[i];
    for(let j=i+1;j<byLat.length&&byLat[j].lat-a.lat<0.001;j++){const b=byLat[j];
      if(Math.abs(a.lng-b.lng)>0.0016||norm(a.name)===norm(b.name)||distKm(a,b)>=0.1)continue;
      if(isDupVenue(a,b)||vaNotPair(a,b))continue; // ähnliche Namen zeigt schon „Doppelte“
      parent.set(find(a.id),find(b.id))}}
  const g=new Map();rows.forEach(r=>{const k=find(r.id);if(!g.has(k))g.set(k,[]);g.get(k).push(r)});
  return [...g.values()].filter(l=>l.length>1&&new Set(l.map(r=>norm(r.name))).size>1)}
function vaGroups(rows0){const rows=vaUnits(rows0);
  // nur innerhalb derselben Stadt bzw. derselben ~5-km-Zelle vergleichen
  const buckets=new Map();const put=(k,r)=>{if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push(r)};
  rows.forEach(r=>{if(r.city)put("c:"+norm(r.city),r);if(r.lat!=null)put("g:"+Math.floor(r.lat*20)+":"+Math.floor(r.lng*20),r)});
  const parent=new Map(rows.map(r=>[r.id,r.id]));const find=x=>{while(parent.get(x)!==x){parent.set(x,parent.get(parent.get(x)));x=parent.get(x)}return x};
  for(const list of buckets.values()){if(list.length<2||list.length>400)continue;
    for(let i=0;i<list.length;i++)for(let j=i+1;j<list.length;j++){const a=list[i],b=list[j];
      if(find(a.id)===find(b.id)||vaNotPair(a,b))continue;
      if(norm(a.name)===norm(b.name)&&norm(a.city)===norm(b.city)&&a.lat!=null&&b.lat!=null&&distKm(a,b)<0.15)continue; // schon einheitlich
      if(isDupVenue(a,b))parent.set(find(a.id),find(b.id))}}
  const g=new Map();rows.forEach(r=>{const k=find(r.id);if(!g.has(k))g.set(k,[]);g.get(k).push(r)});
  return [...g.values()].filter(l=>l.length>1)
    .sort((a,b)=>b.length-a.length||a[0].name.localeCompare(b[0].name,"de"));
}
const vaWho=u=>u.users.length>3?`${u.users.length} Nutzer`:esc(u.users.join(", "));
const vaRow=(r,checked,noBox)=>`<label class="varow">${noBox?"":`<input type="checkbox" data-va-sel="${esc(r.ids.join(","))}" ${checked?"checked":""}>`}
  <span class="vat"><b>${esc(r.name||"–")}</b><small>${esc([r.city,r.country].filter(Boolean).join(", "))} · ${r.gigs}× · ${vaWho(r)}${r.lat==null?" · ohne Punkt":""}</small></span>
  ${noBox?`<button type="button" class="btn sm" data-va-rej="${esc(r.ids.join(","))}" data-name="${esc(r.name)}">Ablehnen</button>`:""}<button type="button" class="btn sm" data-va-edit="${esc(r.id)}">Bearbeiten</button></label>`;

async function openVenueAdmin(q){
  if(!isAdmin())return;vaNotLoad();vaOkLoad();vaCityOkLoad();
  _va.q=q||"";_va.sel=new Set();
  openSheet("Admin: Venues",`<div class="vahead"><input class="in" id="vaQ" placeholder="Venue oder Stadt suchen …" value="${esc(_va.q)}"><button class="btn v" id="vaGo">Suchen</button></div>
    <div class="seg" id="vaMode" style="margin:0 0 8px"><button type="button" data-va-mode="halls" class="${_va.mode==="halls"?"on":""}">Hallen</button><button type="button" data-va-mode="dup" class="${_va.mode==="dup"?"on":""}">Doppelte</button><button type="button" data-va-mode="spot" class="${_va.mode==="spot"?"on":""}">Gleicher Ort</button><button type="button" data-va-mode="addr" class="${_va.mode==="addr"?"on":""}">Ohne genaue Adresse</button><button type="button" data-va-mode="merge" class="${_va.mode==="merge"?"on":""}">Von Hand zusammenführen</button><button type="button" data-va-mode="dir" class="${_va.mode==="dir"?"on":""}">Verzeichnis</button><button type="button" data-va-mode="spell" class="${_va.mode==="spell"?"on":""}">Schreibweise</button><button type="button" data-va-mode="rename" class="${_va.mode==="rename"?"on":""}">Neue Namen${window._renameCount?` (${window._renameCount})`:""}</button><button type="button" data-va-mode="review" class="${_va.mode==="review"?"on":""}">Zu prüfen${window._reviewCount?` (${window._reviewCount})`:""}</button></div>
    <div class="vasort"><label class="f" style="margin:0">Sortieren</label><select class="in" id="vaSort">
      <option value="rel" ${_va.sort==="rel"?"selected":""}>Relevanz (meiste Einsätze/Nutzer)</option>
      <option value="user" ${_va.sort==="user"?"selected":""}>Angelegt von (Nutzer A–Z)</option>
      <option value="name" ${_va.sort==="name"?"selected":""}>Name A–Z</option>
      <option value="city" ${_va.sort==="city"?"selected":""}>Stadt A–Z</option></select></div>
    ${healthHtml()}
    <p class="hint" id="vaInfo">Lade alle Venues …</p><div id="vaBody"></div>`,"vadmin");
  $("#vaSort").onchange=e=>{_va.sort=e.target.value;lsSet("vt-vasort",_va.sort);vaRender()};
  const go=()=>_va.mode==="merge"?vaRender():_va.mode==="halls"?(_vh.q=$("#vaQ").value.trim(),vaRender()):openVenueAdmin($("#vaQ").value.trim());
  $("#vaGo").onclick=go;
  $("#vaQ").onkeydown=e=>{if(e.key==="Enter"){e.preventDefault();go()}};
  $("#vaQ").oninput=()=>{if(_va.mode==="merge")vaRender();else if(_va.mode==="halls"){_vh.q=$("#vaQ").value.trim();vaRender()}};
  if(_va.mode==="halls"){_va.q="";vaRender();return} // Hallen brauchen die Nutzer-Liste nicht
  try{_va.rows=await vaLoad(_va.mode==="merge"?"":_va.q)}catch(e){$("#vaInfo").textContent="Fehler: "+(e.message||e)+" – ist supabase/admin_venues.sql schon ausgeführt?";return}
  if(sheetMode!=="vadmin")return;
  vaRender();
}
function vaRender(){
  if(_va.mode==="halls"&&typeof vaHallsRender==="function"){vaHallsRender();return}
  const rows=_va.rows;const body=$("#vaBody");if(!body)return;
  if(rows.length&&"approved" in rows[0]){window._reviewCount=rows.filter(r=>r.approved===false&&!r.rejected).length; // Zähler im Reiter immer frisch
    const tb=document.querySelector('[data-va-mode="review"]');if(tb)tb.textContent=window._reviewCount?`Zu prüfen (${window._reviewCount})`:"Zu prüfen"}
  if(_va.mode==="review"){
    if(rows.length&&!("approved" in rows[0])){$("#vaInfo").textContent="Bitte zuerst supabase/venue_review.sql in Supabase ausführen.";body.innerHTML="";return}
    const pend=vaUnits(rows.filter(r=>r.approved===false&&!r.rejected)).sort(vaCmp[_va.sort]||vaCmp.rel);
    const okUnits=vaUnits(rows.filter(r=>r.approved!==false));
    window._reviewCount=pend.reduce((n,u)=>n+u.ids.length,0);
    $("#vaInfo").textContent=pend.length?`${pend.length} neue Venue${pend.length>1?"s":""} warten auf Prüfung. Erst nach „Freigeben“ sehen andere Nutzer sie.`:"Nichts zu prüfen. 🎉";
    _va.review=pend;
    body.innerHTML=pend.map((u,i)=>{const sim=okUnits.filter(o=>isDupVenue(u,o)).sort((a,b)=>b.gigs-a.gigs).slice(0,3);
      return `<div class="vagroup"><div class="varow" style="border:0"><span class="vat"><b>${esc(u.name)}</b><small>${esc([u.address,u.city,u.country].filter(Boolean).join(", "))} · ${u.gigs}× · ${vaWho(u)}${u.lat==null?" · ohne Punkt":""}</small></span>
        ${u.lat!=null?`<a class="btn sm" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${u.lat}&mlon=${u.lng}#map=17/${u.lat}/${u.lng}">Karte</a>`:""}</div>
        ${u.review_note?`<p class="hint revnote">🔎 ${esc(u.review_note)}</p>`:""}
        ${sim.length?`<p class="hint" style="margin:2px 0 6px">⚠️ Gibt es vermutlich schon:</p>${sim.map(o=>`<div class="varow"><span class="vat"><b>${esc(o.name)}</b><small>${esc(o.city)} · ${o.gigs}× · ${vaWho(o)}</small></span><button type="button" class="btn sm v" data-va-rmerge="${i}" data-o="${esc(o.ids[0])}">Zusammenführen</button></div>`).join("")}`:""}
        <div class="formbtns"><button type="button" class="btn sm" data-va-ask="${esc(u.ids.join(","))}" data-name="${esc(u.name)}">Nachfragen</button><button type="button" class="btn sm" data-va-reject="${i}">Ablehnen</button><button type="button" class="btn sm" data-va-edit="${esc(u.ids[0])}">Bearbeiten</button><button type="button" class="btn sm v" data-va-approve="${i}">Freigeben</button></div></div>`}).join("");
    return;
  }
  if(_va.mode==="merge"){
    const q=norm(($("#vaQ")||{value:""}).value.trim());const qw=q.split(/\s+/).filter(Boolean);
    const inB=u=>_va.basket.some(b=>b.ids[0]===u.ids[0]);
    const us=vaUnits(rows).filter(u=>!inB(u)&&qw.length&&qw.every(w=>norm([u.name,u.city,u.country,u.address,...u.users].join(" ")).includes(w))).sort(vaCmp[_va.sort]||vaCmp.rel).slice(0,80);
    $("#vaInfo").textContent=_va.basket.length<2?"Such oben nach den Hallen (Name, Stadt oder Nutzer) und tippe bei jeder auf „+“. Ab zwei Hallen kannst du zusammenführen.":"Alles drin? Dann „Zusammenführen“ – du wählst danach, welche Schreibweise bleibt.";
    const bRow=u=>`<div class="varow"><span class="vat"><b>${esc(u.name)}</b><small>${esc([u.city,u.country].filter(Boolean).join(", "))} · ${u.gigs}× · ${vaWho(u)}${u.lat==null?" · ohne Punkt":""}</small></span><button type="button" class="btn sm" data-va-rem="${esc(u.ids[0])}">✕</button></div>`;
    const lRow=u=>`<div class="varow"><span class="vat"><b>${esc(u.name)}</b><small>${esc([u.city,u.country].filter(Boolean).join(", "))} · ${u.gigs}× · ${vaWho(u)}${u.lat==null?" · ohne Punkt":""}</small></span><button type="button" class="btn sm v" data-va-add="${esc(u.ids[0])}">+</button></div>`;
    body.innerHTML=`<div class="vagroup vabasket"><div class="secttl" style="margin:2px 0 6px">Auswahl (${_va.basket.length})</div>${_va.basket.length?_va.basket.map(bRow).join(""):`<p class="hint" style="margin:4px 0">Noch nichts ausgewählt.</p>`}
      <div class="formbtns"><button type="button" class="btn sm" data-va-bclear ${_va.basket.length?"":"disabled"}>Leeren</button><button type="button" class="btn sm v" data-va-bmerge ${_va.basket.length>1?"":"disabled"}>Zusammenführen</button></div></div>
      ${qw.length?(us.length?us.map(lRow).join(""):`<div class="empty">Nichts gefunden.</div>`):""}`;
    return;
  }
  if(!_va.q&&_va.mode==="rename"){vaRenameRender();return}
  if(!_va.q&&_va.mode==="dir"){vaDirRender();return}
  if(!_va.q&&_va.mode==="spell"){
    const by=new Map();for(const r of rows){if(r.rejected||!r.city||_vaCityOk.has(r.city))continue;if(!by.has(r.city))by.set(r.city,[]);by.get(r.city).push(r)}
    const list=[];for(const [city,rs] of by){const i=vaCityIssue(city,rs.map(r=>r.name));if(i)list.push({city,...i,units:vaUnits(rs).sort(vaCmp[_va.sort]||vaCmp.rel)})}
    list.sort((a,b)=>b.units.length-a.units.length||a.city.localeCompare(b.city,"de"));
    _va.spell=list;
    $("#vaInfo").textContent=list.length?`${list.length} Ortsnamen sehen nach Tippfehler, falscher Groß-/Kleinschreibung oder überflüssigen Leerzeichen aus. „Bearbeiten“ öffnet die Venue mit dem Vorschlag – erst „Speichern“ ändert etwas. Echte Orte mit „Ist richtig“ ausblenden.`:"Keine auffälligen Ortsnamen. 🎉";
    body.innerHTML=list.map((x,i)=>`<div class="vagroup"><div class="varow" style="border:0"><span class="vat"><b>„${esc(x.city)}“ → „${esc(x.fix)}“</b><small>${esc(x.why)} · ${x.units.length} Venue${x.units.length>1?"s":""}</small></span><button type="button" class="btn sm" data-va-cityok="${i}">Ist richtig</button></div>
      ${x.units.map(u=>`<div class="varow"><span class="vat"><b>${esc(u.name||"–")}</b><small>${esc([u.city,u.country].filter(Boolean).join(", "))} · ${u.gigs}× · ${vaWho(u)}</small></span><button type="button" class="btn sm v" data-va-cityfix="${i}" data-id="${esc(u.ids[0])}">Bearbeiten</button></div>`).join("")}</div>`).join("");
    return;
  }
  if(!_va.q&&_va.mode==="addr"){
    const list=vaUnits(rows.filter(r=>vaNoAddr(r)&&!_vaOk.has(r.id)&&!r.rejected)).sort(vaCmp[_va.sort]||vaCmp.rel);
    $("#vaInfo").textContent=`${list.length} von ${rows.length} Venues ohne genaue Adresse oder ohne Kartenpunkt · „Bearbeiten“ sucht die Adresse gleich mit, nach „Speichern“ ist die Venue erledigt`;
    body.innerHTML=list.length?list.slice(0,300).map(r=>vaRow(r,false,true)).join("")+(list.length>300?`<p class="hint">… und ${list.length-300} weitere – über die Suche findest du sie.</p>`:""):`<div class="empty">Alle Venues haben eine Adresse. 🎉</div>`;
    return;
  }
  if(!_va.q&&_va.mode==="spot"){
    const groups=vaSameSpot(rows).sort(vaGroupCmp[_va.sort]||vaGroupCmp.rel);
    $("#vaInfo").textContent=groups.length?`${groups.length} Orte, an denen Venues mit verschiedenen Namen fast am selben Punkt liegen (bis 100 m). Oft sind das mehrere Säle in einem Haus – dann „Sind verschiedene“. Ist es dieselbe Halle (umbenannt, oder ein Festival als Venue eingetragen), die richtigen ankreuzen und zusammenführen, oder den Nutzer per „Bearbeiten“ → „Nachfragen“ bitten.`:"Keine verschieden benannten Venues am selben Ort. 🎉";
    body.innerHTML=groups.map((g,i)=>{const far=Math.max(...g.flatMap(a=>g.map(b=>distKm(a,b))));
      return `<div class="vagroup" data-g="${i}"><p class="hint" style="margin:0 0 4px">📍 ${Math.round(far*1000)} m auseinander${g[0].lat!=null?` · <a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${g[0].lat}&mlon=${g[0].lng}#map=18/${g[0].lat}/${g[0].lng}">Karte</a>`:""}</p>${g.sort((a,b)=>b.gigs-a.gigs).map(r=>vaRow(r,false)).join("")}
      <div class="formbtns"><button class="btn sm" data-va-skip="${i}">Sind verschiedene</button><button class="btn sm v" data-va-merge="${i}">Angekreuzte zusammenführen</button></div></div>`}).join("");
    _va.groups=groups;return;
  }
  if(!_va.q){
    const groups=vaGroups(rows).sort(vaGroupCmp[_va.sort]||vaGroupCmp.rel);
    $("#vaInfo").textContent=`${rows.length} Venues von allen Nutzern · ${groups.length} mögliche Doppelte`;
    body.innerHTML=groups.length?groups.slice(0,60).map((g,i)=>`<div class="vagroup" data-g="${i}">${g.sort(_va.sort==="user"?vaCmp.user:(a,b)=>b.gigs-a.gigs).map(r=>vaRow(r,true)).join("")}
      <div class="formbtns"><button class="btn sm" data-va-skip="${i}">Sind verschiedene</button><button class="btn sm v" data-va-merge="${i}">Zusammenführen</button></div></div>`).join("")
      :`<div class="empty">Keine Doppelten gefunden. Über die Suche kannst du jede Venue bearbeiten.</div>`;
    _va.groups=groups;
  }else{
    $("#vaInfo").textContent=`${rows.length} Treffer · Häkchen setzen und zusammenführen`;
    const us=vaUnits(rows);
    body.innerHTML=us.length?us.sort(vaCmp[_va.sort]||vaCmp.name).map(r=>vaRow(r,r.ids.every(x=>_va.sel.has(x)))).join("")
      +`<div class="formbtns" style="margin-top:10px"><button class="btn v" data-va-merge="sel">Ausgewählte zusammenführen</button></div>`:`<div class="empty">Nichts gefunden.</div>`;
  }
}
async function vaMerge(list,off){ // list: Zeilen (Units mit ids)
  if(list.length<2){toast("Mindestens zwei verschiedene Venues auswählen");return}
  const master=await dupChoice("Welche Schreibweise soll bleiben?",
    "Alle ausgewählten Venues bekommen Name, Ort und Kartenpunkt dieser Venue. Die Einsätze bleiben bei den jeweiligen Nutzern; hat jemand die Venue doppelt, werden seine Einsätze in eine übernommen.",
    list,r=>`${r.gigs}× · ${r.users?r.users.length>3?r.users.length+" Nutzer":r.users.join(", "):r.username}${r.lat==null?" · ohne Punkt":""}`,"Abbrechen","Behalten");
  if(!master)return;
  const others=list.flatMap(u=>u.ids).filter(x=>x!==master.ids[0]);
  const {data,error}=await sb.rpc("admin_venue_merge",{p_master:master.ids[0],p_others:others});
  if(error){toast("Fehler: "+error.message);return}
  if(off&&off.length)vaMarkDifferent(off,list.flatMap(u=>u.ids)); // abgewählte gehören nicht dazu – nicht wieder vorschlagen
  try{await sb.rpc("admin_venue_review",{p_ids:master.ids,p_ok:true})}catch(_){} // zusammengeführt = geprüft
  _va.basket=[];
  toast(`Zusammengeführt: ${data&&data.renamed||0} angeglichen${data&&data.removed?`, ${data.removed} doppelte entfernt`:""}`);
  await vaAfterChange();
}
/* Nutzer per Benachrichtigung + Pop-up bitten, seine Venue zu prüfen */
/* Ablehnen mit Begründung – geht als Benachrichtigung an den Nutzer */
function vaReject(ids,name){
  const back=sheetMode==="vaedit"?null:_va.q;
  openSheet("Venue ablehnen",`<p class="hint"><b>${esc(name)}</b> wird nicht für alle freigegeben und bleibt nur beim Nutzer sichtbar. ${ids.length>1?ids.length+" Nutzer bekommen":"Der Nutzer bekommt"} deine Nachricht in der Glocke.</p>
    <form id="vaRejF"><label class="f">Begründung an den Nutzer</label>
    <textarea class="in" name="msg" rows="4" maxlength="600">Deine Venue ist für die Karte leider nicht geeignet. Bitte prüf, ob hier vielleicht ein Festival oder eine Produktion statt der Halle eingetragen ist.</textarea>
    <div class="formbtns"><button type="button" class="btn" id="vaRejBack">Abbrechen</button><button class="btn v" type="submit">Ablehnen &amp; senden</button></div></form>`,"vaask");
  $("#vaRejBack").onclick=()=>openVenueAdmin(back??_va.q);
  $("#vaRejF").onsubmit=async ev=>{ev.preventDefault();const b=ev.submitter||$("#vaRejF").querySelector('[type="submit"]');if(b)b.disabled=true;
    const {data,error}=await sb.rpc("admin_venue_reject",{p_ids:ids,p_msg:$("#vaRejF").msg.value.trim()});
    if(error){if(b)b.disabled=false;toast(/admin_venue_reject|function|schema cache/i.test(error.message)?"Bitte zuerst supabase/reject_and_suggest.sql ausführen":"Fehler: "+error.message);return}
    ids.forEach(id=>{const r=_va.rows.find(x=>x.id===id);if(r){r.approved=false;r.rejected=true}});
    toast(`„${name}“ abgelehnt – Nachricht an ${data||0} Nutzer`);openVenueAdmin(back??_va.q)};
}
function vaAsk(ids,name){
  const back=sheetMode==="vaedit"?null:_va.q;
  openSheet("Nutzer um Prüfung bitten",`<p class="hint">Geht an ${ids.length>1?ids.length+" Nutzer":"den Nutzer"} von <b>${esc(name)}</b> – als Benachrichtigung in der Glocke und einmal als Pop-up beim nächsten Öffnen. Er kann die Venue dort direkt bearbeiten.</p>
    <form id="vaAskF"><label class="f">Deine Nachricht (optional)</label>
    <textarea class="in" name="msg" rows="4" maxlength="600">Ich kann die Venue leider nicht richtig zuordnen. Bitte prüf noch einmal Name, Stadt und Adresse – vielleicht ist aus Versehen die Produktion statt der Halle eingetragen?</textarea>
    <div class="formbtns"><button type="button" class="btn" id="vaAskBack">Abbrechen</button><button class="btn v" type="submit">Senden</button></div></form>`,"vaask");
  $("#vaAskBack").onclick=()=>openVenueAdmin(back??_va.q);
  $("#vaAskF").onsubmit=async ev=>{ev.preventDefault();const msg=$("#vaAskF").msg.value.trim();
    const {data,error}=await sb.rpc("admin_venue_check",{p_ids:ids,p_msg:msg});
    if(error){toast(/admin_venue_check|function/i.test(error.message)?"Bitte zuerst supabase/venue_check.sql ausführen":"Fehler: "+error.message);return}
    toast(`Gesendet an ${data||0} Nutzer`);openVenueAdmin(_va.q)};
}
async function vaAfterChange(){
  try{await loadAll()}catch(_){}
  try{state.catalog=[];if(typeof loadCatalog==="function")await loadCatalog()}catch(_){}
  if(sheetMode==="vadmin"||sheetMode==="vaedit")openVenueAdmin(_va.q);
}
function vaEdit(id,over){
  const r0=_va.rows.find(x=>x.id===id);if(!r0)return;
  const r=vaUnits(_va.rows).find(u=>u.ids.includes(id))||{...r0,ids:[id],users:[r0.username]};
  const f={name:r.name||"",city:r.city||"",country:r.country||"",address:r.address||"",lat:r.lat,lng:r.lng,...(over||{})};
  openSheet("Venue bearbeiten (Admin)",`<p class="hint">${r.ids.length>1?`Gilt für <b>${r.ids.length} Nutzer</b> (${esc(r.users.join(", "))})`:`Angelegt von <b>${r.user_id===state.user.id?"dir":esc(r.username)}</b>`} · ${r.gigs} Einsätze. Geändert werden nur Name, Ort und Kartenpunkt.</p>
    <form id="vaForm" class="form">
      <label class="f">Name</label><input class="in" name="name" value="${esc(f.name)}">
      <div class="row"><div><label class="f">Stadt</label><input class="in" name="city" value="${esc(f.city)}"></div><div><label class="f">Land</label><input class="in" name="country" value="${esc(f.country)}"></div></div>
      <label class="f">Adresse</label><input class="in" name="address" value="${esc(f.address)}">
      <div class="row"><div><label class="f">Breite</label><input class="in" name="lat" inputmode="decimal" value="${f.lat??""}"></div><div><label class="f">Länge</label><input class="in" name="lng" inputmode="decimal" value="${f.lng??""}"></div></div>
      <div class="formbtns"><button type="button" class="btn" id="vaGeo">${ic("search")} Punkt aus Adresse & Stadt suchen</button><button type="button" class="btn v" id="vaPin">${ic("pin")} Auf Karte setzen</button></div>
      <p class="hint" id="vaGeoInfo"></p>
      <div class="formbtns"><button type="button" class="btn" data-va-ask="${esc(r.ids.join(","))}" data-name="${esc(r.name)}">Nutzer um Prüfung bitten</button></div>
      <div class="formbtns"><button type="button" class="btn" id="vaBack">Zurück</button><button class="btn v" type="submit">Speichern</button></div>
    </form>`,"vaedit");
  const form=$("#vaForm");
  $("#vaBack").onclick=()=>openVenueAdmin(_va.q);
  $("#vaPin").onclick=()=>{const snap=readForm(form);
    const cur={lat:parseFloat(String(snap.lat).replace(",",".")),lng:parseFloat(String(snap.lng).replace(",","."))};
    let ref=null;if(isFinite(cur.lat)&&isFinite(cur.lng)){try{ref=L.circleMarker([cur.lat,cur.lng],{radius:9,color:"#ff9f43",weight:3,fillOpacity:.15,interactive:false}).addTo(map).bindTooltip("bisher",{permanent:true,direction:"right",className:"vt-label small"})}catch(_){}}
    startPick(async pt=>{if(ref)ref.remove();const o={name:snap.name,city:snap.city,country:snap.country,address:snap.address,lat:snap.lat===""?null:cur.lat,lng:snap.lng===""?null:cur.lng};
      if(pt){o.lat=+pt.lat.toFixed(6);o.lng=+pt.lng.toFixed(6);if(pt.address&&!hasStreet(o.address))o.address=pt.address;if(!o.city&&pt.city)o.city=pt.city;if(!o.country&&pt.country)o.country=pt.country;toast("Punkt gesetzt – jetzt speichern")}
      vaEdit(id,{...o,_picked:!!pt})},snap.city);
    if(isFinite(cur.lat)&&isFinite(cur.lng))setTimeout(()=>{try{map.setView([cur.lat,cur.lng],17)}catch(_){}},250)};
  if(!over&&vaNoAddr(r))setTimeout(()=>{const b=$("#vaGeo");if(b&&sheetMode==="vaedit")b.click()},50);
  $("#vaGeo").onclick=async()=>{const v=readForm(form);$("#vaGeoInfo").textContent="Suche …";
    try{// zuerst Adresse + Stadt; ohne Straße ersatzweise Name + Stadt
      const tries=hasStreet(v.address)?[[v.address,v.city],[v.address,v.city,v.country]]:[[v.name,v.city],[v.name,v.city,v.country]];
      const street=norm((v.address.match(/[A-Za-zÄÖÜäöüßéèàáóòúç.\- ]{3,}/)||[""])[0]).trim(),cn=norm(v.city);
      // passenden Treffer bevorzugen: gleiche Stadt und (bei Adresse) gleiche Straße
      const ok=x=>(!cn||norm(x.city).includes(cn.slice(0,5))||norm(x.label).includes(cn))&&(!hasStreet(v.address)||!street||norm(x.address||x.label).includes(street.split(" ")[0]));
      let x=null,how=hasStreet(v.address)?"Adresse":"Name";
      for(const t of tries){const res=await geocode(t.filter(Boolean).join(", "));x=res.find(ok)||null;if(x)break}
      if(!x){$("#vaGeoInfo").textContent=`Nichts gefunden (gesucht nach ${how} & Stadt) – Adresse prüfen oder „Auf Karte setzen“.`;return}
      form.lat.value=x.lat.toFixed(6);form.lng.value=x.lng.toFixed(6);if(x.address&&!hasStreet(form.address.value))form.address.value=x.address;
      $("#vaGeoInfo").textContent=`Gefunden über ${how}: `+x.label}catch(_){$("#vaGeoInfo").textContent="Suche nicht erreichbar."}};
  form.onsubmit=async ev=>{ev.preventDefault();const v=readForm(form);
    const lat=v.lat===""?null:parseFloat(String(v.lat).replace(",",".")),lng=v.lng===""?null:parseFloat(String(v.lng).replace(",","."));
    if(!v.name.trim()||!v.city.trim()){toast("Name und Stadt sind Pflicht");return}
    if((lat==null)!==(lng==null)||(lat!=null&&(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180))){toast("Koordinaten prüfen");return}
    const p={name:v.name.trim(),city:v.city.trim(),country:v.country.trim(),address:v.address.trim(),lat,lng};
    if(lat!=null&&(lat!==r.lat||lng!==r.lng))p.coordSrc="pick";
    for(const vid of r.ids){const {error}=await sb.rpc("admin_venue_update",{p_id:vid,p});if(error){toast("Fehler: "+error.message);return}}
    vaApprove(r.ids); // gespeichert = abgenommen
    toast("Gespeichert");await vaAfterChange()};
}
document.addEventListener("click",e=>{
  if(!isAdmin())return;
  const t=e.target;
  const ed=t.closest("[data-va-edit]");if(ed){e.preventDefault();vaEdit(ed.dataset.vaEdit);return}
  const mg=t.closest("[data-va-merge]");if(mg){const k=mg.dataset.vaMerge;
    const ids=k==="sel"?[..._va.sel]:[...document.querySelectorAll(`.vagroup[data-g="${k}"] [data-va-sel]:checked`)].flatMap(x=>x.dataset.vaSel.split(","));
    const off=k==="sel"?[]:[...document.querySelectorAll(`.vagroup[data-g="${k}"] [data-va-sel]:not(:checked)`)].flatMap(x=>x.dataset.vaSel.split(","));
    vaMerge(vaUnits(_va.rows.filter(r=>ids.includes(r.id))),off);return}
  const sk=t.closest("[data-va-skip]");if(sk){const g=_va.groups&&_va.groups[+sk.dataset.vaSkip];if(g){const ids=g.flatMap(r=>r.ids);vaMarkDifferent(ids,ids)}sk.closest(".vagroup").remove();return}
  const rjr=t.closest("[data-va-reject]");if(rjr){const u=_va.review&&_va.review[+rjr.dataset.vaReject];if(u)vaReject(u.ids,u.name);return}
  const ap=t.closest("[data-va-approve],[data-va-reject]");if(ap){const ok=!!ap.dataset.vaApprove;const u=_va.review&&_va.review[+(ap.dataset.vaApprove||ap.dataset.vaReject)];if(!u)return;
    ap.disabled=true;sb.rpc("admin_venue_review",{p_ids:u.ids,p_ok:ok}).then(({error})=>{if(error){toast("Fehler: "+error.message);ap.disabled=false;return}
      toast(ok?`„${u.name}“ freigegeben – jetzt für alle sichtbar`:`„${u.name}“ abgelehnt – bleibt nur beim Nutzer`);
      u.ids.forEach(id=>{const r=_va.rows.find(x=>x.id===id);if(r){r.approved=ok;r.rejected=!ok}});vaRender()});return}
  const rmg=t.closest("[data-va-rmerge]");if(rmg){const u=_va.review[+rmg.dataset.vaRmerge];const o=vaUnits(_va.rows.filter(r=>r.approved!==false)).find(x=>x.ids[0]===rmg.dataset.o);if(u&&o)vaMerge([o,u]);return}
  const rj=t.closest("[data-va-rej]");if(rj){e.preventDefault();vaReject(rj.dataset.vaRej.split(","),rj.dataset.name);return}
  const ask=t.closest("[data-va-ask]");if(ask){e.preventDefault();vaAsk(ask.dataset.vaAsk.split(","),ask.dataset.name);return}
  const ad2=t.closest("[data-va-add]");if(ad2){const u=vaUnits(_va.rows).find(x=>x.ids[0]===ad2.dataset.vaAdd);if(u)_va.basket.push(u);vaRender();return}
  const rm=t.closest("[data-va-rem]");if(rm){_va.basket=_va.basket.filter(x=>x.ids[0]!==rm.dataset.vaRem);vaRender();return}
  if(t.closest("[data-va-bclear]")){_va.basket=[];vaRender();return}
  if(t.closest("[data-va-bmerge]")){const b=_va.basket.slice();vaMerge(b).then(()=>{});return}
  if(t.closest("[data-va-dirnew]")){vaDirEdit(null);return}
  const de=t.closest("[data-va-diredit]");if(de){vaDirEdit(de.dataset.vaDiredit);return}
  const rok=t.closest("[data-rn-ok]");if(rok){vaRenameApply(+rok.dataset.rnOk,rok);return}
  const rno=t.closest("[data-rn-no]");if(rno){vaRenameReject(+rno.dataset.rnNo);return}
  const cf=t.closest("[data-va-cityfix]");if(cf){const x=(_va.spell||[])[+cf.dataset.vaCityfix];if(x)vaEdit(cf.dataset.id,{city:x.fix});return}
  const co=t.closest("[data-va-cityok]");if(co){const x=(_va.spell||[])[+co.dataset.vaCityok];if(x){vaCityApprove(x.city);vaRender();toast(`„${x.city}“ wird nicht mehr angezeigt`)}return}
  const md=t.closest("[data-va-mode]");if(md){const was=_va.mode;_va.mode=md.dataset.vaMode;document.querySelectorAll("#vaMode [data-va-mode]").forEach(b=>b.classList.toggle("on",b===md));if(_va.q||(was==="halls"&&!_va.rows.length)){openVenueAdmin("")}else{if(was==="halls"&&$("#vaQ"))$("#vaQ").value="";vaRender()}return}
  const ad=t.closest("[data-act='venueAdmin']");if(ad){if(!ad.dataset.q&&window._reviewCount>0)_va.mode="review";openVenueAdmin(ad.dataset.q||"")} // offene Prüfungen → gleich dort öffnen
});
document.addEventListener("change",e=>{const c=e.target.closest&&e.target.closest("[data-va-sel]");if(!c)return;c.dataset.vaSel.split(",").forEach(x=>c.checked?_va.sel.add(x):_va.sel.delete(x))});
