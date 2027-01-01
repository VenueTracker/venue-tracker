/* Crew-Notizen: Infos von Kolleg*innen für Kolleg*innen (Testphase: nur für den Admin sichtbar) */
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
function crewEnabled(){return !!(state.user&&typeof ADMIN_ID!=="undefined"&&state.user.id===ADMIN_ID)}
function crewBtnHtml(attrs){return crewEnabled()?`<button type="button" class="btn crewbtn" ${attrs}>${cic("tip")} Crew-Notizen <span class="crewtest">Test</span></button>`:""}
// eigene Venue mit Einsatz in der Nähe → darf schreiben und abstimmen
function crewWasThere(p){let best=null;for(const v of state.venues){if(v.lat==null||!isFinite(v.lat)||!(v.gigs||[]).length)continue;
  if(distKm(v,p)<0.25){const d=(v.gigs||[]).map(g=>g.date||"").sort().pop();if(!best||d>best)best=d}}return best}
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
let _crewPlace=null,_crewBack=null;
async function openCrewNotes(p,back){
  _crewPlace={name:p.name,city:p.city||"",lat:+p.lat,lng:+p.lng};if(back!==undefined)_crewBack=back;
  if(!isFinite(_crewPlace.lat)){toast("Diese Venue hat keinen Kartenpunkt");return}
  openSheet(p.name,`<div class="fempty">Lade …</div>`,"form");$("#sheet")._back=_crewBack;
  const {data,error}=await sb.rpc("crew_facts_near",{p_lat:_crewPlace.lat,p_lng:_crewPlace.lng});
  if(error){$("#sheetBody").innerHTML=`<div class="empty">Fehler: ${esc(error.message)}</div>`;return}
  const facts=(data||[]).filter(f=>crewSamePlace(f,_crewPlace));
  const there=crewWasThere(_crewPlace);
  const votes=f=>f.mine?`<button type="button" class="vb del" data-crdel="${f.id}">Löschen</button>`
    :`<button type="button" class="vb up${f.my_vote===1?" on":""}" data-crv="${f.id}" data-v="1" ${there?"":"disabled"}>${cic("check")}<em>${f.ok}</em></button><button type="button" class="vb dn${f.my_vote===-1?" on":""}" data-crv="${f.id}" data-v="-1" ${there?"":"disabled"}>${ic("x")}<em>${f.no}</em></button>`;
  const who=g=>{const names=[...new Set(g.fs.map(f=>f.username||"?"))];return `<span class="cwho">${esc(names[0])}</span>${names.length>1?` + ${names.length-1} weitere`:""}`};
  const gvotes=g=>g.mine&&g.fs.length===1?`<button type="button" class="vb del" data-crdel="${g.mine.id}">Löschen</button>`
    :`<button type="button" class="vb up${g.my===1?" on":""}" data-crv="${g.rep.id}" data-v="1" ${there&&!g.mine?"":"disabled"}>${cic("check")}<em>${g.ok+g.fs.length-1}</em></button><button type="button" class="vb dn${g.my===-1?" on":""}" data-crv="${g.rep.id}" data-v="-1" ${there&&!g.mine?"":"disabled"}>${ic("x")}<em>${g.no}</em></button>${g.mine?`<button type="button" class="vb del" data-crdel="${g.mine.id}" title="Deine Angabe löschen">${ic("x")}</button>`:""}`;
  const row=(lab,list)=>{const gs=crewGroups(list);const t=gs[0];
    return `<div class="cfact${t.no>=2&&t.no>t.ok?" warn":""}"><div class="cfl"><span class="lab">${esc(lab)}</span><b>${esc(crewVal(t.newest))}</b><small>${who(t)} · ${crewMon(t.newest.created_at)}${t.mine?" · inkl. dir":""}</small></div><div class="cvote">${gvotes(t)}</div></div>`
      +gs.slice(1).map(g=>`<div class="cfact alt"><div class="cfl"><span class="lab">Andere Angabe</span><b>${esc(crewVal(g.newest))}</b><small>${who(g)} · ${crewMon(g.newest.created_at)}</small></div><div class="cvote">${gvotes(g)}</div></div>`).join("")};
  let h=`<div class="cfhint">${cic("lock")} Von Kolleg*innen, die hier gearbeitet haben. Deine privaten Notizen sieht nur du.</div>`;
  let any=false;
  for(const [g,icn,title] of CREW_GROUPS){const rows=CREW_FIELDS.filter(x=>x.g===g).map(x=>{const l=facts.filter(y=>y.field===x.k);return l.length?row(x.l,l):""}).join("");
    if(rows){any=true;h+=`<div class="csec"><div class="csh">${cic(icn)}<span>${title}</span></div>${rows}</div>`}}
  const tips=facts.filter(f=>f.field==="tip").sort((a,b)=>(b.ok-b.no)-(a.ok-a.no)||(b.created_at>a.created_at?1:-1));
  if(tips.length){any=true;h+=`<div class="csec"><div class="csh">${cic("tip")}<span>Tipps</span></div>${tips.map(f=>`<div class="ctip"><p>${esc(f.value)}</p><div class="ctipf"><small><span class="cwho">${esc(f.username||"?")}</span> · ${crewMon(f.created_at)}</small><div class="cvote">${votes(f)}</div></div></div>`).join("")}</div>`}
  if(!any)h+=`<div class="empty" style="padding:18px 6px">Noch keine Crew-Notizen zu dieser Halle.</div>`;
  h+=there?`<button type="button" class="btn v crewadd" data-cradd>${ic("plus")} Crew-Notiz ergänzen</button>`
    :`<p class="hint" style="text-align:center">Crew-Notizen ergänzen und bewerten kann, wer hier einen Einsatz eingetragen hat.</p>`;
  $("#sheetBody").innerHTML=h;window._crewFacts=facts;
}
function openCrewForm(){
  const p=_crewPlace,facts=window._crewFacts||[];const there=crewWasThere(p);
  const mine=k=>{const f=facts.find(y=>y.field===k&&y.mine);return f?f.value:""};
  openSheet("Crew-Notiz ergänzen",`<form id="crf" autocomplete="off"><div class="sub2">${esc(p.name)}${p.city?` · ${esc(p.city)}`:""}</div>
    <div class="cfhint ok">${cic("check")} Du warst hier${there?` am ${fmtDate(there)}`:""} – deshalb darfst du Crew-Notizen ergänzen.</div>
    ${CREW_FIELDS.map(x=>x.num?`<label class="f">${esc(x.l)}</label><div class="crnum" data-crn="${x.k}" data-cur="${esc(mine(x.k))}">
        <div class="crunit"><button type="button" class="on" data-u="m">Meter</button><button type="button" data-u="ft">Fuß &amp; Zoll</button></div>
        <div class="cru-m"><input class="in" type="text" inputmode="decimal" name="rm" value="${esc(String(mine(x.k)).replace(".",","))}" placeholder="z. B. 14,5" maxlength="5"><span>m</span></div>
        <div class="cru-ft" hidden><input class="in" type="text" inputmode="numeric" name="rft" placeholder="47" maxlength="3"><span>ft</span><input class="in" type="text" inputmode="numeric" name="rin" placeholder="7" maxlength="2"><span>in</span></div></div>`
      :`<label class="f">${esc(x.l)}</label><div class="crchips" data-crf="${x.k}" data-cur="${esc(mine(x.k))}">${x.o.map(o=>`<button type="button" class="cchip2${mine(x.k)===o?" on":""}" data-o="${esc(o)}">${esc(o)}</button>`).join("")}</div>`).join("")}
    <label class="f">Tipp <small class="pfhint" style="display:inline">(optional, max. 200 Zeichen)</small></label>
    <textarea class="in" name="tip" maxlength="200" rows="3" placeholder="z. B. Dock 2 ist steiler – Cases mit Bremse nehmen."></textarea>
    <p class="hint">Nur was du selbst gesehen hast. Dein Name und das Datum stehen dabei. Nichts ausgewählt = bleibt wie es ist.</p>
    <div class="formbtns"><button type="button" class="btn" data-crback>Abbrechen</button><button type="submit" class="btn v">Speichern</button></div></form>`,"form");
  $("#sheet")._back=()=>openCrewNotes(p);
  const f=$("#crf");
  f.querySelectorAll(".crunit button").forEach(b=>b.onclick=()=>{const box=b.closest(".crnum");box.querySelectorAll(".crunit button").forEach(x=>x.classList.toggle("on",x===b));
    box.querySelector(".cru-m").hidden=b.dataset.u!=="m";box.querySelector(".cru-ft").hidden=b.dataset.u!=="ft"});
  f.querySelectorAll(".cchip2").forEach(b=>b.onclick=()=>{const box=b.parentElement;const was=b.classList.contains("on");box.querySelectorAll(".cchip2").forEach(x=>x.classList.remove("on"));if(!was)b.classList.add("on")});
  f.onsubmit=async e=>{e.preventDefault();const tip=(f.tip.value||"").trim();
    if(tip&&typeof offensive==="function"&&offensive(tip)){toast("Bitte ohne Beleidigungen");return}
    const todo=[];f.querySelectorAll("[data-crf]").forEach(box=>{const on=box.querySelector(".cchip2.on");if(on&&on.dataset.o!==box.dataset.cur)todo.push([box.dataset.crf,on.dataset.o])});
    for(const box of f.querySelectorAll("[data-crn]")){const ft=box.querySelector(".crunit .on").dataset.u==="ft";let m=null;
      if(ft){const a=box.querySelector("[name=rft]").value.trim(),b=box.querySelector("[name=rin]").value.trim();if(!a&&!b)continue;
        if(!/^\d{1,3}$/.test(a||"0")||!/^\d{1,2}$/.test(b||"0")||+(b||0)>11){toast("Fuß als ganze Zahl, Zoll 0–11");return}m=(+(a||0)*12+ +(b||0))*0.0254}
      else{const raw=box.querySelector("[name=rm]").value.trim().replace(",",".");if(!raw)continue;if(!/^\d{1,2}(\.\d{1,2})?$/.test(raw)){toast("Rigging-Höhe in Metern, z. B. 14,5");return}m=+raw}
      if(m<2||m>60){toast("Rigging-Höhe zwischen 2 und 60 m (ca. 7–196 ft)");return}
      const val=String(Math.round(m*100)/100);if(val!==box.dataset.cur)todo.push([box.dataset.crn,val])}
    if(tip)todo.push(["tip",tip]);if(!todo.length){openCrewNotes(p);return}
    const btn=f.querySelector("[type=submit]");btn.disabled=true;let bad=0;
    for(const [k,v] of todo){const {data,error}=await sb.rpc("crew_fact_add",{p_lat:p.lat,p_lng:p.lng,p_name:p.name,p_city:p.city,p_field:k,p_value:v});
      if(error||!["ok","same"].includes(data)){bad++;if(data==="not_there"){toast("Du hast hier keinen Einsatz eingetragen");break}if(data==="limit"){toast("Für heute genug eingetragen");break}}}
    if(!bad)toast("Danke – gespeichert");openCrewNotes(p)};
}
document.addEventListener("click",async e=>{
  const o=e.target.closest("[data-crew-vid]");if(o){const v=state.venues.find(x=>x.id===o.dataset.crewVid);if(v)openCrewNotes(v,()=>openVenueDetail(v.id));return}
  const oc=e.target.closest("[data-crew-oid]");if(oc){const c=otherVenues().find(x=>x.id===oc.dataset.crewOid)||state.catalog.find(x=>x.id===oc.dataset.crewOid);if(c)openCrewNotes(c,()=>openOtherVenue(c));return}
  if(e.target.closest("[data-cradd]")){openCrewForm();return}
  if(e.target.closest("[data-crback]")){openCrewNotes(_crewPlace);return}
  const v=e.target.closest("[data-crv]");if(v){const f=(window._crewFacts||[]).find(x=>x.id==v.dataset.crv);const want=+v.dataset.v;
    const {data,error}=await sb.rpc("crew_fact_vote",{p_id:+v.dataset.crv,p_vote:f&&f.my_vote===want?0:want});
    if(error){toast("Hat nicht geklappt");return}if(data==="deleted")toast("Gelöscht – zu viele „stimmt nicht“");openCrewNotes(_crewPlace);return}
  const d=e.target.closest("[data-crdel]");if(d){if(!await confirmDlg("Diese Crew-Notiz löschen?","Löschen"))return;
    await sb.rpc("crew_fact_delete",{p_id:+d.dataset.crdel});openCrewNotes(_crewPlace)}
});
