/* Venue Tracker – doppelte Venues erkennen (andere Schreibweise, Bindestriche, Tippfehler) */
const dupKey=s=>norm(s).replace(/ß/g,"ss").replace(/[^a-z0-9]+/g,"");
const dupTokens=s=>norm(s).replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim().split(" ").filter(w=>w.length>2&&!(typeof GENERIC_VENUE_WORDS!=="undefined"&&GENERIC_VENUE_WORDS.has(w)));
function dupLev(a,b){if(a===b)return 0;const m=a.length,n=b.length;if(!m||!n)return m||n;let p=Array.from({length:n+1},(_,i)=>i);
  for(let i=1;i<=m;i++){const c=[i];for(let j=1;j<=n;j++)c[j]=Math.min(p[j]+1,c[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=c}return p[n]}
const dupDigits=s=>(norm(s).match(/\d+/g)||[]).join(",");
const dupTail=x=>{const m=norm(x).match(/(?:^|[\s\-])([a-z])$/);return m?m[1]:""};
const dupHallLetter=(a,b)=>{const x=dupTail(a),y=dupTail(b);return !!(x&&y&&x!==y)};
// Stadtname aus dem Hallennamen entfernen: „Stadthalle Wien“ / „Wiener Stadthalle“ → „stadthalle“
function dupStripCity(name,city){let n=" "+norm(name).replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ")+" ";const c=norm(city||"").replace(/ß/g,"ss").replace(/[^a-z0-9]+/g," ").trim();
  if(c&&c.length>=3){n=n.replace(new RegExp(" "+c+"(er|ner)? ","g")," ")}return n.trim()}
function dupNameSimilar(a,b){
  const ka=dupKey(a),kb=dupKey(b);if(!ka||!kb)return false;
  if(dupDigits(a)!==dupDigits(b))return false;           // „Halle 1“ ≠ „Halle 2“
  if(dupHallLetter(a,b))return false;                    // „Stadthalle D“ ≠ „Stadthalle F“
  if(ka===kb)return true;                               // „Olympia-Halle“ = „Olympiahalle“
  const L=Math.max(ka.length,kb.length);
  if(L>=5&&1-dupLev(ka,kb)/L>=0.82)return true;         // Tippfehler
  const ta=dupTokens(a),tb=dupTokens(b);
  if(ta.length&&tb.length){const sh=ta.filter(t=>tb.some(u=>u===t||(t.length>=5&&u.length>=5&&1-dupLev(t,u)/Math.max(t.length,u.length)>=0.8)));
    if(sh.length&&sh.length/Math.min(ta.length,tb.length)>=0.99)return true}  // alle markanten Wörter des kürzeren Namens stecken im längeren
  if(Math.min(ka.length,kb.length)>=6&&(ka.includes(kb)||kb.includes(ka)))return true;
  return false;
}
function dupSamePlace(a,b){
  const ca=norm(a.city),cb=norm(b.city);
  if(ca&&cb&&(ca===cb||ca.includes(cb)||cb.includes(ca)))return true;
  return a.lat!=null&&b.lat!=null&&isFinite(a.lat)&&isFinite(b.lat)&&distKm(a,b)<3;
}
function isDupVenue(a,b){
  if(!a.name||!b.name)return false;
  if(!dupSamePlace(a,b)||dupHallLetter(a.name,b.name)||dupDigits(a.name)!==dupDigits(b.name))return false; // „Westfalenhalle 2“ ≠ „Westfalenhalle“
  if(dupNameSimilar(a.name,b.name))return true;
  {const sa=dupStripCity(a.name,a.city),sb2=dupStripCity(b.name,b.city||a.city);
   if(sa&&sb2&&(sa===sb2||dupNameSimilar(sa,sb2)||(Math.min(sa.length,sb2.length)>=6&&(sa.includes(sb2)||sb2.includes(sa)))))return true}
  // umbenannte Hallen (z. B. „Mercedes-Benz Arena“ → „Uber Arena“)
  if(typeof venueAliases==="function"){const ka=dupKey(a.name),kb=dupKey(b.name);
    if(venueAliases(a.name,a.city).some(x=>dupKey(x)===kb)||venueAliases(b.name,b.city).some(x=>dupKey(x)===ka))return true}
  // gleicher Kartenpunkt (< 120 m) und mindestens ein gemeinsames markantes Wort
  if(a.lat!=null&&b.lat!=null&&isFinite(a.lat)&&isFinite(b.lat)&&distKm(a,b)<0.12&&dupDigits(a.name)===dupDigits(b.name)){
    const ta=dupTokens(a.name),tb=dupTokens(b.name);if(ta.some(t=>tb.includes(t)))return true}
  return false;
}
function dupOwnCandidates(v){return state.venues.filter(x=>x.id!==v.id&&isDupVenue(v,x)).sort((a,b)=>(b.gigs||[]).length-(a.gigs||[]).length).slice(0,3)}
function dupOtherCandidates(v){return (typeof otherVenues==="function"?otherVenues():[]).filter(x=>!x.mine&&isDupVenue(v,x)&&norm(x.name)!==norm(v.name)).slice(0,3)}

/* Auswahl-Dialog: „Meinst du diese Venue?“ */
function dupChoice(title,text,cands,label,newLabel,pickLabel){return new Promise(res=>{
  const en=typeof LANG!=="undefined"&&LANG==="en";
  let el=document.getElementById("dupDlg");if(!el){el=document.createElement("div");el.id="dupDlg";document.body.appendChild(el)}
  el.innerHTML=`<div class="dupcard warn" data-noi18n><div class="dupwarn">!</div><h3>${esc(title)}</h3><p>${text}</p>
    ${cands.map((c,i)=>`<button type="button" class="dupopt" data-d="${i}"><b>${esc(c.name)}</b><small>${esc([c.city,c.country].filter(Boolean).join(", "))}${label?" · "+esc(label(c)):""}</small><span>${esc(pickLabel||(en?"Use this":"Die ist es"))} ›</span></button>`).join("")}
    <button type="button" class="dupnew" data-d="new">${esc(newLabel)}</button></div>`;
  el.classList.add("on");
  el.onclick=e=>{const b=e.target.closest("[data-d]");if(!b&&e.target!==el)return;el.classList.remove("on");el.onclick=null;
    if(!b){res(undefined);return}res(b.dataset.d==="new"?null:cands[+b.dataset.d])};
})}
/* „Ist eine andere Halle“ merken (im Konto, gilt auf allen Geräten) */
const dupNameKey=x=>norm(x.name)+"@"+norm(x.city);
function dupNoSet(){const m=(state.user&&state.user.user_metadata&&state.user.user_metadata.dup_no)||[];return new Set([...lsGet("vt-dupno-"+state.user.id,[]),...m])}
function dupRemember(keys){const s=dupNoSet();keys.forEach(k=>s.add(k));const arr=[...s].slice(-800);lsSet("vt-dupno-"+state.user.id,arr);
  sb.auth.updateUser({data:{dup_no:arr}}).then(({data})=>{if(data&&data.user)state.user={...state.user,user_metadata:data.user.user_metadata}}).catch(()=>{})}
const dupPairKey=(a,b)=>[dupNameKey(a),dupNameKey(b)].sort().join("|");
/* Beim Anlegen: gibt's die schon? Rückgabe: {own:venue} | {other:catalogVenue} | null (neu anlegen) | undefined (abgebrochen) */
async function dupCheckNew(v){
  const en=typeof LANG!=="undefined"&&LANG==="en";
  const no=dupNoSet();
  const own=dupOwnCandidates(v).filter(c=>!no.has(dupPairKey(v,c)));
  if(own.length){const c=await dupChoice(en?"You already have this one!":"Die hast du schon!",
      en?`„${esc(v.name)}“ looks like a venue that is already in your list. Tap it and your gig is added there:`:`„${esc(v.name)}“ sieht aus wie eine Venue, die schon in deiner Liste ist. Tipp sie an, dann wird dein Einsatz dort eingetragen:`,
      own,c=>`${(c.gigs||[]).length}×`,en?"No, this really is a different venue":"Nein, das ist wirklich eine andere Venue");
    if(c===undefined)return undefined;if(c)return {own:c};dupRemember(own.map(o=>dupPairKey(v,o)))}
  const oth=dupOtherCandidates(v).filter(c=>!no.has(dupPairKey(v,c)));
  if(oth.length){const c=await dupChoice(en?"This venue already exists!":"Diese Venue gibt es schon!",
      en?`Colleagues already added it – maybe under a slightly different name. Please tap the right one so the venue exists only once on the map:`:`Kollegen haben sie schon angelegt – vielleicht mit etwas anderem Namen. Bitte tipp die richtige an, damit es die Venue nur einmal auf der Karte gibt:`,
      oth,null,en?"No, this really is a different venue":"Nein, das ist wirklich eine andere Venue");
    if(c===undefined)return undefined;if(c)return {other:c};dupRemember(oth.map(o=>dupPairKey(v,o)))}
  return null;
}

/* Doppelte in der eigenen Liste: Hinweis im Venues-Tab + Zusammenführen */
let _dupMemo={sig:null,pairs:[]};
function dupPairs(){
  const vs=state.venues;let sig=vs.length+"|";for(const v of vs)sig+=v.id.slice(-4)+(v.name||"").length+(v.city||"").length+(v.gigs||[]).length;
  if(_dupMemo.sig===sig)return _dupMemo.pairs;
  const ok=new Set(lsGet("vt-dupok-"+state.user.id,[]));const no=dupNoSet();const out=[];
  for(let i=0;i<vs.length;i++)for(let j=i+1;j<vs.length;j++){const a=vs[i],b=vs[j];
    const k=[a.id,b.id].sort().join("|");if(ok.has(k)||no.has(dupPairKey(a,b)))continue;
    if(isDupVenue(a,b))out.push([a,b])}
  _dupMemo={sig,pairs:out};return out;
}
function dupHintHtml(){
  if(!state.user||!state.venues.length)return "";const p=dupPairs();if(!p.length)return "";
  const en=typeof LANG!=="undefined"&&LANG==="en";const [a,b]=p[0];
  const row=v=>`<b>${esc(v.name)}</b> <small>${esc(v.city)} · ${(v.gigs||[]).length}×</small>`;
  return `<div class="duphint" data-noi18n><div class="dh-t">${en?"Same venue twice?":"Doppelt angelegt?"}${p.length>1?` <small>(${p.length})</small>`:""}</div>
    <div class="dh-r">${row(a)}<br>${row(b)}</div>
    <div class="formbtns"><button class="btn sm" data-dup="ok" data-a="${a.id}" data-b="${b.id}">${en?"Different venues":"Sind verschiedene"}</button><button class="btn sm v" data-dup="merge" data-a="${a.id}" data-b="${b.id}">${en?"Merge":"Zusammenführen"}</button><button class="btn sm danger" data-dup="del" data-a="${a.id}" data-b="${b.id}">${en?"Delete one":"Eine löschen"}</button></div></div>`;
}
async function dupMerge(aId,bId){
  const en=typeof LANG!=="undefined"&&LANG==="en";
  const a=state.venues.find(v=>v.id===aId),b=state.venues.find(v=>v.id===bId);if(!a||!b)return;
  const keep=await dupChoice(en?"Which name should stay?":"Welcher Name soll bleiben?",
    en?"All shows are moved to this venue, the other one is removed.":"Alle Einsätze landen bei dieser Venue, die andere wird entfernt.",
    [a,b],c=>`${(c.gigs||[]).length}×`,en?"Cancel":"Abbrechen",en?"Keep":"Behalten");
  if(!keep)return;const gone=keep===a?b:a;
  const gigs=[...(keep.gigs||[])];
  (gone.gigs||[]).forEach(g=>{if(!gigs.some(x=>x.date===g.date&&norm(x.production)===norm(g.production)))gigs.push(g)});
  const notes=[keep.notes,gone.notes].filter(x=>x&&x.trim()).filter((x,i,arr)=>arr.indexOf(x)===i).join("\n\n");
  const n={...keep,gigs,notes,address:keep.address||gone.address||"",lat:keep.lat!=null?keep.lat:gone.lat,lng:keep.lng!=null?keep.lng:gone.lng};
  try{await save("venues",n);await remove("venues",gone.id);toast(en?`Merged – ${gigs.length} shows at ${keep.name}`:`Zusammengeführt – ${gigs.length} Einsätze bei ${keep.name}`)}catch(_){}
}
async function dupDelete(aId,bId){
  const en=typeof LANG!=="undefined"&&LANG==="en";
  const a=state.venues.find(v=>v.id===aId),b=state.venues.find(v=>v.id===bId);if(!a||!b)return; // nur eigene Venues
  const gone=await dupChoice(en?"Which one should be deleted?":"Welche soll gelöscht werden?",
    en?"The venue is removed together with its shows. To keep the shows, use „Merge“ instead.":"Die Venue wird mit ihren Einsätzen gelöscht. Willst du die Einsätze behalten, nimm lieber „Zusammenführen“.",
    [a,b],c=>`${(c.gigs||[]).length}×`,en?"Cancel":"Abbrechen",en?"Delete":"Löschen");
  if(!gone)return;
  removeVenueUndoable(gone)
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-dup]");if(!b)return;
  if(b.dataset.dup==="ok"){const k="vt-dupok-"+state.user.id;const l=lsGet(k,[]);l.push([b.dataset.a,b.dataset.b].sort().join("|"));lsSet(k,l);
    const va=state.venues.find(v=>v.id===b.dataset.a),vb=state.venues.find(v=>v.id===b.dataset.b);if(va&&vb)dupRemember([dupPairKey(va,vb)]);
    _dupMemo.sig=null;renderVenues()}
  else if(b.dataset.dup==="del")dupDelete(b.dataset.a,b.dataset.b);
  else dupMerge(b.dataset.a,b.dataset.b);
});
