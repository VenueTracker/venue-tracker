/* Crew-Notizen: Infos von Kolleg*innen für Kolleg*innen */
const CREW_FIELDS=[
  {k:"ladezone",g:"laden",l:"Ladezone",o:["Rampe","LKW-Docks","Ebenerdig","Lastenaufzug","Kran"]},
  {k:"docks",g:"laden",l:"Anzahl Docks",o:["1","2","3","4+"]},
  {k:"sattelzug",g:"laden",l:"Sattelzug bis ans Tor",o:["Ja","Nein"]},
  {k:"nl_park",g:"nl",l:"Nightliner-Parkplatz",o:["Ja","Nein","Nur nach Absprache"]},
  {k:"nl_strom",g:"nl",l:"Stromanschlüsse für Nightliner",o:["Keiner","16 A","32 A","63 A"]},
  {k:"strom",g:"strom",l:"Größter Stromanschluss",o:["32 A","63 A","125 A","250 A","Powerlock"]},
  {k:"rigging",g:"strom",l:"Rigging-Punkte",o:["Ja","Nein"]},
  {k:"rig_hoehe",g:"strom",l:"Max. Rigging-Höhe",num:true},
  {k:"catering",g:"crew",l:"Catering",o:["Vor Ort","Extern","Keins"]},
  {k:"duschen",g:"crew",l:"Duschen",o:["Ja","Nein"]},
  {k:"wlan",g:"crew",l:"WLAN für die Crew",o:["Ja","Nein"]}];
const CREW_GROUPS=[["laden","truck","Anfahrt & Laden"],["nl","bus","Nightliner"],["strom","bolt","Strom & Rigging"],["crew","cup","Für die Crew"]];
const CREW_IC={truck:'<path d="M3 7h11v9H3zM14 10h4l3 3v3h-7"/><circle cx="7" cy="17.5" r="1.6"/><circle cx="17" cy="17.5" r="1.6"/>',bus:'<rect x="4" y="4" width="16" height="13" rx="2"/><path d="M4 11h16M8 20v-3M16 20v-3"/>',
  bolt:'<path d="M13 3 5 14h6l-1 7 8-11h-6z"/>',cup:'<path d="M5 8h11v6a5 5 0 0 1-10 0z"/><path d="M16 10h2a2 2 0 0 1 0 4h-2M8 3v2M11 3v2"/>',tip:'<path d="M9 18h6M10 21h4M12 3a6 6 0 0 1 3.5 10.9V16h-7v-2.1A6 6 0 0 1 12 3z"/>',
  check:'<path d="M5 12l4 4 10-10"/>',lock:'<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'};
const cic=k=>`<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${CREW_IC[k]||""}</svg>`;
function crewEnabled(){return !!state.user}
function crewBtnHtml(attrs){return crewEnabled()?`<button type="button" class="btn crewbtn" ${attrs}>${cic("tip")} Crew-Notizen</button>`:""}
// eigene Venue mit Einsatz in der Nähe → darf schreiben und abstimmen
// Crew-Notizen gehören fest zu EINER Halle – nie zu einer anderen in der Nähe.
// Welche Halle gehört zu meinen Venues? (aus der Datenbank, Spalte hall_id)
let _crewOwnHall=new Map(),_crewOwnAt=0;
async function crewOwnHalls(force){if(!state.user)return _crewOwnHall;if(!force&&Date.now()-_crewOwnAt<5*60e3)return _crewOwnHall;
  try{const {data,error}=await sb.from("venues").select("id,hall_id").eq("user_id",state.user.id);
    if(!error){_crewOwnHall=new Map((data||[]).filter(x=>x.hall_id).map(x=>[x.id,x.hall_id]));_crewOwnAt=Date.now()}}catch(_){}
  return _crewOwnHall}
// eigene Venue mit Einsatz in GENAU dieser Halle → darf schreiben und abstimmen
function crewWasThere(p){if(!p||!p.hallId)return null;let best=null;
  for(const v of state.venues){if(!(v.gigs||[]).length||_crewOwnHall.get(v.id)!==p.hallId)continue;
    const d=(v.gigs||[]).map(g=>g.date||"").sort().pop();if(!best||d>best)best=d}return best}
function crewSamePlace(f,p){return distKm(f,p)<0.2&&!(dupHallLetter(f.name||"",p.name||"")||dupDigits(f.name||"")!==dupDigits(p.name||""))}
const m2ft=m=>{let tin=Math.round(m/0.0254);return `${Math.floor(tin/12)}′ ${tin%12}″`};
const crewVal=f=>{if(f.field!=="rig_hoehe")return f.value;const m=+f.value;const ms=(Math.round(m*100)/100).toLocaleString("de-DE")+" m";return LANG==="en"?`${m2ft(m)} (${ms})`:`${ms} (${m2ft(m)})`};
// gleiche Angaben zusammenfassen (Höhen bis 10 cm Unterschied gelten als gleich)
const crewKey=f=>f.field==="rig_hoehe"?String(Math.round(+f.value*10)):f.value;
function crewGroups(list){const m=new Map();for(const f of list){const k=crewKey(f);if(!m.has(k))m.set(k,[]);m.get(k).push(f)}
  return [...m.values()].map(fs=>{const ok=fs.reduce((a,f)=>a+f.ok,0),no=fs.reduce((a,f)=>a+f.no,0);const newest=fs.reduce((a,f)=>f.created_at>a.created_at?f:a);
    const mine=fs.find(f=>f.mine);const rep=fs.filter(f=>!f.mine).sort((a,b)=>b.ok-a.ok)[0]||mine;
    return {fs,ok,no,score:ok+fs.length-no,newest,mine,rep,my:fs.find(f=>f.my_vote)?.my_vote||0}}).sort((a,b)=>b.score-a.score||(b.newest.created_at>a.newest.created_at?1:-1))}
const crewMon=d=>{const x=new Date(d);return x.toLocaleDateString(LANG==="en"?"en-GB":"de-DE",{month:"short",year:"numeric"})};

/* ---------- Laden & Darstellen ---------- */
let _crewPlace=null,_crewBack=null,_crewCache=new Map(),_crewCtx="sheet"; // _crewCtx: "sheet" (eigenes Fenster) oder "venue" (Reiter)
const crewPKey=p=>"h:"+(p.hallId||"");
async function crewLoad(p,force){const k=crewPKey(p);if(!force&&_crewCache.has(k))return _crewCache.get(k);
  if(!p.hallId)return [];
  const {data,error}=await sb.rpc("crew_facts_hall",{p_hall:p.hallId});if(error)throw error;
  const facts=data||[];_crewCache.set(k,facts);return facts}
function crewCount(facts){return new Set(facts.filter(f=>f.field!=="tip").map(f=>f.field)).size+facts.filter(f=>f.field==="tip").length}
function crewHtml(p,facts){
  const there=crewWasThere(p);
  const who=g=>{const names=[...new Set(g.fs.map(f=>f.username||"?"))];return `<span class="cwho">${esc(names[0])}</span>${names.length>1?` + ${names.length-1} weitere`:""}`};
  const gvotes=g=>g.mine&&g.fs.length===1?`<button type="button" class="vb del" data-crdel="${g.mine.id}">Löschen</button>`
    :`<button type="button" class="vb up${g.my===1?" on":""}" data-crv="${g.rep.id}" data-v="1" ${there&&!g.mine?"":"disabled"}>${cic("check")}<em>${g.ok+g.fs.length-1}</em></button><button type="button" class="vb dn${g.my===-1?" on":""}" data-crv="${g.rep.id}" data-v="-1" ${there&&!g.mine?"":"disabled"}>${ic("x")}<em>${g.no}</em></button>${g.mine?`<button type="button" class="vb del" data-crdel="${g.mine.id}" title="Deine Angabe löschen">${ic("x")}</button>`:""}`;
  const row=(lab,list)=>{const gs=crewGroups(list);const t=gs[0];
    return `<div class="cfact${t.no>=2&&t.no>t.ok?" warn":""}"><div class="cfl"><span class="lab">${esc(lab)}</span><b>${esc(crewVal(t.newest))}</b><small>${who(t)} · ${crewMon(t.newest.created_at)}${t.mine?(LANG==="en"?" · incl. you":" · inkl. dir"):""}</small></div><div class="cvote">${gvotes(t)}</div></div>`
      +gs.slice(1).map(g=>`<div class="cfact alt"><div class="cfl"><span class="lab">Andere Angabe</span><b>${esc(crewVal(g.newest))}</b><small>${who(g)} · ${crewMon(g.newest.created_at)}</small></div><div class="cvote">${gvotes(g)}</div></div>`).join("")};
  let h=`<div class="cfhint">${cic("lock")} Von Kolleg*innen, die hier gearbeitet haben. Deine privaten Notizen sieht nur du.</div>`;let any=false;
  for(const [g,icn,title] of CREW_GROUPS){const rows=CREW_FIELDS.filter(x=>x.g===g).map(x=>{const l=facts.filter(y=>y.field===x.k);return l.length?row(x.l,l):""}).join("");
    if(rows){any=true;h+=`<div class="csec"><div class="csh">${cic(icn)}<span>${title}</span></div>${rows}</div>`}}
  const tips=facts.filter(f=>f.field==="tip").sort((a,b)=>(b.ok-b.no)-(a.ok-a.no)||(b.created_at>a.created_at?1:-1));
  if(tips.length){any=true;h+=`<div class="csec"><div class="csh">${cic("tip")}<span>Tipps</span></div>${tips.map(f=>`<div class="ctip"><p>${esc(f.value)}</p><div class="ctipf"><small><span class="cwho">${esc(f.username||"?")}</span> · ${crewMon(f.created_at)}</small><div class="cvote">${f.mine?`<button type="button" class="vb del" data-crdel="${f.id}">Löschen</button>`:`<button type="button" class="vb up${f.my_vote===1?" on":""}" data-crv="${f.id}" data-v="1" ${there?"":"disabled"}>${cic("check")}<em>${f.ok}</em></button><button type="button" class="vb dn${f.my_vote===-1?" on":""}" data-crv="${f.id}" data-v="-1" ${there?"":"disabled"}>${ic("x")}<em>${f.no}</em></button>`}</div></div></div>`).join("")}</div>`}
  if(!any)h+=there?`<div class="cempty">${cic("tip")}<b>Noch keine Crew-Notizen zu dieser Halle.</b><span>Sei der/die Erste – du warst hier am ${fmtDate(there)}. Ladezone, Strom, Nightliner … alles, was die nächste Crew wissen sollte.</span></div>`
    :`<div class="cempty">${cic("tip")}<b>Noch keine Crew-Notizen zu dieser Halle.</b><span>Sobald jemand, der hier gearbeitet hat, etwas einträgt, steht es hier.</span></div>`;
  h+=there?`<button type="button" class="btn v crewadd" data-cradd>${ic("plus")} Crew-Notiz ergänzen</button>`
    :(any?`<p class="hint" style="text-align:center">Crew-Notizen ergänzen und bewerten kann, wer hier einen Einsatz eingetragen hat.</p>`:"");
  return h}
// eigenes Fenster (Hallen von Kollegen)
async function openCrewNotes(p,back){
  _crewPlace={name:p.name,city:p.city||"",lat:+p.lat,lng:+p.lng,hallId:p.hallId||p.hall_id||null};_crewCtx="sheet";if(back!==undefined)_crewBack=back;
  openSheet(p.name,`<div class="fempty">Lade …</div>`,"form");$("#sheet")._back=_crewBack;
  if(!_crewPlace.hallId){$("#sheetBody").innerHTML=`<div class="cempty">${cic("tip")}<b>Noch keine Crew-Notizen zu dieser Halle.</b><span>Crew-Notizen gibt es, sobald die Halle geprüft und freigegeben ist.</span></div>`;return}
  try{await crewOwnHalls();const facts=await crewLoad(_crewPlace,true);window._crewFacts=facts;$("#sheetBody").innerHTML=crewHtml(_crewPlace,facts)}catch(e){$("#sheetBody").innerHTML=`<div class="empty">Fehler: ${esc(e.message||e)}</div>`}
}
function crewRefresh(){if(_crewCtx==="venue"&&sheetMode==="venue3")vsRender(true);else openCrewNotes(_crewPlace)}

/* ---------- Venue-Fenster mit drei Reitern (eigene Venues) ---------- */
let _vs={id:null,tab:"e",back:null};
function openVenueSheet(id,tab,back){const v=state.venues.find(x=>x.id===id);if(!v)return;
  _vs={id,tab:tab||"e",back:back===undefined?_vs.back:back};openSheet(v.name,`<div id="vsWrap"></div>`,"venue3");$("#sheet")._back=_vs.back;vsRender()}
async function vsRender(reloadCrew){const v=state.venues.find(x=>x.id===_vs.id);if(!v){closeSheet();return}
  if(!_crewOwnHall.has(v.id)&&!_vs._hallAsked){_vs._hallAsked=v.id;crewOwnHalls(true).then(()=>{if(sheetMode==="venue3"&&_vs.id===v.id)vsRender("keep")})}
  const p={name:v.name,city:v.city,lat:+v.lat,lng:+v.lng,hallId:_crewOwnHall.get(v.id)||null};const hasPt=!!p.hallId;
  const k=crewPKey(p);let facts=_crewCache.get(k)||null;
  const cnt=facts?crewCount(facts):null;const hasNote=!!(v.notes||"").trim();
  const sub=[v.city,v.country].filter(Boolean).join(", ")+` · ${(v.gigs||[]).length} ${(v.gigs||[]).length===1?"Einsatz":"Einsätze"}`;
  const tabs=`<div class="vtabs"><button type="button" data-vtab="e" class="${_vs.tab==="e"?"on":""}">Einsätze <i>${(v.gigs||[]).length}</i></button>
    <button type="button" data-vtab="c" class="${_vs.tab==="c"?"on":""}">Crew-Notizen${cnt?` <i>${cnt}</i>`:""}</button>
    <button type="button" data-vtab="p" class="${_vs.tab==="p"?"on":""}">Private Notizen${hasNote?` <i class="dot"></i>`:""}</button></div>`;
  let body="";
  if(_vs.tab==="e")body=venueBodyInner(v).replace(/<button type="button" class="vnote-add"[^]*?<\/button>|<details class="vnote">[^]*?<\/details>/,"");
  else if(_vs.tab==="c")body=!hasPt?(_vs._hallAsked===v.id&&_crewOwnAt?`<div class="cempty"><b>Noch keine Crew-Notizen möglich.</b><span>Crew-Notizen gehören fest zu einer Halle. Sobald deine Venue geprüft und freigegeben ist, kannst du hier welche eintragen.</span></div>`:`<div class="fempty">Lade …</div>`):facts?crewHtml(p,facts):`<div class="fempty">Lade …</div>`;
  else body=`<div class="cfhint">${ic("edit")} Nur für dich sichtbar – niemand sonst sieht diese Notizen.</div>${venueNoteHtml(v).replace('<details class="vnote">','<details class="vnote" open>')}`;
  const w=$("#vsWrap");if(!w)return;const st=$("#sheetBody").scrollTop;
  w.innerHTML=`<div class="vsub">${esc(sub)}</div>${tabs}<div class="vpanel">${body}</div>`;
  w.querySelectorAll(".vnote-add").forEach(b=>b.insertAdjacentHTML("beforeend"," schreiben"));
  if(typeof fillIcons==="function")fillIcons(w);
  const box=w.querySelector(".addgig");if(box&&typeof wireDateRange==="function")wireDateRange(box,'[data-f="date"]','[data-f="date2"]','[data-f="dinfo"]');
  if(reloadCrew!=="keep")$("#sheetBody").scrollTop=reloadCrew?st:0;
  if(hasPt&&(!facts||reloadCrew===true)){try{_crewPlace=p;_crewCtx="venue";const f=await crewLoad(p,true);window._crewFacts=f;if(sheetMode==="venue3"&&_vs.id===v.id)vsRender("keep")}catch(_){}}
  else if(hasPt){_crewPlace=p;_crewCtx="venue";window._crewFacts=facts}
}
// nach dem Speichern (Einsatz, Notiz, Bearbeiten) das Fenster frisch zeichnen
const _raOrig=renderAll;renderAll=function(){_raOrig.apply(this,arguments);if(sheetMode==="venue3"&&$("#sheet").classList.contains("on")&&!document.activeElement?.closest?.("#vsWrap .vnote-ed"))vsRender("keep")};
// Admin: eigene Venue antippen → Fenster statt Aufklappen
document.addEventListener("click",e=>{if(!crewEnabled())return;const s=e.target.closest("details.venue > summary");if(!s)return;
  e.preventDefault();e.stopPropagation();const id=s.parentElement.dataset.vid;
  const back=sheetMode==="city"&&currentCity?(c=>()=>openCity(c))(currentCity):sheetMode==="country"?null:null;openVenueSheet(id,"e",back)},true);
const _ovdOrig=openVenueDetail;openVenueDetail=function(id){if(!crewEnabled())return _ovdOrig(id);const v=state.venues.find(x=>x.id===id);if(!v)return;openVenueSheet(id,"e",()=>openCity({city:v.city,country:v.country}))};

/* ---------- Formular ---------- */
function openCrewForm(only){
  const p=_crewPlace,facts=window._crewFacts||[];const there=crewWasThere(p);
  const mine=k=>{const f=facts.find(y=>y.field===k&&y.mine);return f?f.value:""};
  const fields=only?CREW_FIELDS.filter(x=>only.includes(x.k)):CREW_FIELDS;
  const fieldHtml=x=>x.num?`<label class="f">${esc(x.l)}</label><div class="crnum" data-crn="${x.k}" data-cur="${esc(mine(x.k))}">
        <div class="crunit"><button type="button" class="on" data-u="m">Meter</button><button type="button" data-u="ft">Fuß &amp; Zoll</button></div>
        <div class="cru-m"><input class="in" type="text" inputmode="decimal" name="rm" value="${esc(String(mine(x.k)).replace(".",","))}" placeholder="z. B. 14,5" maxlength="5"><span>m</span></div>
        <div class="cru-ft" hidden><input class="in" type="text" inputmode="numeric" name="rft" placeholder="47" maxlength="3"><span>ft</span><input class="in" type="text" inputmode="numeric" name="rin" placeholder="7" maxlength="2"><span>in</span></div></div>`
      :`<label class="f">${esc(x.l)}</label><div class="crchips" data-crf="${x.k}" data-cur="${esc(mine(x.k))}">${x.o.map(o=>`<button type="button" class="cchip2${mine(x.k)===o?" on":""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>`;
  openSheet(only?"Kurz 2 Fragen für die Crew":"Crew-Notiz ergänzen",`<form id="crf" autocomplete="off"><div class="sub2">${esc(p.name)}${p.city?` · ${esc(p.city)}`:""}</div>
    <div class="cfhint ok">${cic("check")} Du warst hier${there?` am ${fmtDate(there)}`:""} – ${only?"hilf der nächsten Crew mit zwei kurzen Antworten.":"deshalb darfst du Crew-Notizen ergänzen."}</div>
    ${fields.map(fieldHtml).join("")}
    ${only?"":`<label class="f">Tipp <small class="pfhint" style="display:inline">(optional, max. 200 Zeichen)</small></label>
    <textarea class="in" name="tip" maxlength="200" rows="3" placeholder="z. B. Dock 2 ist steiler – Cases mit Bremse nehmen."></textarea>
    <p class="hint">Nur was du selbst gesehen hast. Dein Name und das Datum stehen dabei. Nichts ausgewählt = bleibt wie es ist.</p>`}
    <div class="formbtns"><button type="button" class="btn" data-crback>${only?"Überspringen":"Abbrechen"}</button><button type="submit" class="btn v">Speichern</button></div>
    ${only?`<button type="button" class="vren-link" data-crfull>Mehr eintragen …</button>`:""}</form>`,"form");
  const backTo=_crewCtx==="venue"&&_vs.id?(()=>{const id=_vs.id,b=_vs.back,tb=only?"e":"c";return()=>openVenueSheet(id,tb,b)})():()=>openCrewNotes(p);
  $("#sheet")._back=backTo;window._crewFormBack=backTo;
  const f=$("#crf");
  f.querySelectorAll(".crunit button").forEach(b=>b.onclick=()=>{const box=b.closest(".crnum");box.querySelectorAll(".crunit button").forEach(x=>x.classList.toggle("on",x===b));
    box.querySelector(".cru-m").hidden=b.dataset.u!=="m";box.querySelector(".cru-ft").hidden=b.dataset.u!=="ft"});
  f.querySelectorAll(".cchip2").forEach(b=>b.onclick=()=>{const box=b.parentElement;const was=b.classList.contains("on");box.querySelectorAll(".cchip2").forEach(x=>x.classList.remove("on"));if(!was)b.classList.add("on")});
  f.onsubmit=async e=>{e.preventDefault();const tip=((f.tip&&f.tip.value)||"").trim();
    if(tip&&typeof offensive==="function"&&offensive(tip)){toast("Bitte ohne Beleidigungen");return}
    const todo=[];f.querySelectorAll("[data-crf]").forEach(box=>{const on=box.querySelector(".cchip2.on");if(on&&on.dataset.o!==box.dataset.cur)todo.push([box.dataset.crf,on.dataset.o])});
    for(const box of f.querySelectorAll("[data-crn]")){const ft=box.querySelector(".crunit .on").dataset.u==="ft";let m=null;
      if(ft){const a=box.querySelector("[name=rft]").value.trim(),b=box.querySelector("[name=rin]").value.trim();if(!a&&!b)continue;
        if(!/^\d{1,3}$/.test(a||"0")||!/^\d{1,2}$/.test(b||"0")||+(b||0)>11){toast("Fuß als ganze Zahl, Zoll 0–11");return}m=(+(a||0)*12+ +(b||0))*0.0254}
      else{const raw=box.querySelector("[name=rm]").value.trim().replace(",",".");if(!raw)continue;if(!/^\d{1,2}(\.\d{1,2})?$/.test(raw)){toast("Rigging-Höhe in Metern, z. B. 14,5");return}m=+raw}
      if(m<2||m>60){toast("Rigging-Höhe zwischen 2 und 60 m (ca. 7–196 ft)");return}
      const val=String(Math.round(m*100)/100);if(val!==box.dataset.cur)todo.push([box.dataset.crn,val])}
    if(tip)todo.push(["tip",tip]);if(!todo.length){backTo();return}
    const btn=f.querySelector("[type=submit]");btn.disabled=true;let bad=0;
    for(const [k,v] of todo){const {data,error}=await sb.rpc("crew_fact_add_hall",{p_hall:p.hallId,p_field:k,p_value:v});
      if(error||!["ok","same"].includes(data)){bad++;if(data==="not_there"){toast("Du hast hier keinen Einsatz eingetragen");break}if(data==="limit"){toast("Für heute genug eingetragen");break}}}
    _crewCache.delete(crewPKey(p));if(!bad)toast("Danke – die nächste Crew freut sich!");backTo()};
}

/* ---------- Nach dem Eintragen eines Einsatzes: kurz 2 Fragen ---------- */
const CREW_ASK_ORDER=["ladezone","strom","nl_park","rig_hoehe","docks","nl_strom","catering","sattelzug","duschen","rigging","wlan"];
async function crewAskAfterGig(v){try{
  if(!crewEnabled()||!v||v.lat==null||!isFinite(v.lat))return;
  const key="vt-crewask-"+v.id+"-"+today();if(lsGet(key,null))return;
  await crewOwnHalls(true);const hid=_crewOwnHall.get(v.id);if(!hid)return; // neue Venue ohne Halle (noch in Prüfung) → nicht fragen
  const p={name:v.name,city:v.city||"",lat:+v.lat,lng:+v.lng,hallId:hid};if(!crewWasThere(p))return;
  const facts=await crewLoad(p,true);const have=new Set(facts.map(f=>f.field));
  const miss=CREW_ASK_ORDER.filter(k=>!have.has(k)).slice(0,2);if(!miss.length)return;lsSet(key,1);
  setTimeout(()=>{if(sheetMode==="form"&&$("#sheet").classList.contains("on"))return; // nicht mitten in ein anderes Formular
    _crewPlace=p;window._crewFacts=facts;_crewCtx="venue";_vs={id:v.id,tab:"c",back:_vs.back};openCrewForm(miss)},1600)}catch(_){}}

/* ---------- Klicks ---------- */
document.addEventListener("click",async e=>{
  const t=e.target.closest("[data-vtab]");if(t){_vs.tab=t.dataset.vtab;vsRender();return}
  const o=e.target.closest("[data-crew-vid]");if(o){openVenueSheet(o.dataset.crewVid,"c",null);return}
  const oc=e.target.closest("[data-crew-oid]");if(oc){const c=otherVenues().find(x=>x.id===oc.dataset.crewOid)||state.catalog.find(x=>x.id===oc.dataset.crewOid);if(c)openCrewNotes(c,()=>openOtherVenue(c));return}
  if(e.target.closest("[data-cradd]")){openCrewForm();return}
  if(e.target.closest("[data-crfull]")){openCrewForm();return}
  if(e.target.closest("[data-crback]")){(window._crewFormBack||(()=>openCrewNotes(_crewPlace)))();return}
  const v=e.target.closest("[data-crv]");if(v){const f=(window._crewFacts||[]).find(x=>x.id==v.dataset.crv);const want=+v.dataset.v;
    const {data,error}=await sb.rpc("crew_fact_vote",{p_id:+v.dataset.crv,p_vote:f&&f.my_vote===want?0:want});
    if(error){toast("Hat nicht geklappt");return}if(data==="deleted")toast("Gelöscht – zu viele „stimmt nicht“");_crewCache.delete(crewPKey(_crewPlace));crewRefresh();return}
  const d=e.target.closest("[data-crdel]");if(d){if(!await confirmDlg("Diese Crew-Notiz löschen?","Löschen"))return;
    await sb.rpc("crew_fact_delete",{p_id:+d.dataset.crdel});_crewCache.delete(crewPKey(_crewPlace));crewRefresh()}
});
