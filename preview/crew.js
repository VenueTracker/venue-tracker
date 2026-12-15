/* Venue Tracker – Kollegen ins Netzwerk holen
   1) „Mit dabei“: Kollegen, die noch nicht in der App sind, als Namen eintragen und direkt einladen
   2) Wird so ein Kollege später dein Freund, werden seine Shows mit einem Tipp verknüpft (er bekommt sie als „Mit dabei“)
   3) Vorschläge in „Freunde“: gemeinsame Freunde, gleiche Firma, gleiches Gewerk
   4) Nach dem Tourplan-Import: „Wer war noch dabei?“
   5) Zähler „Kollegen eingeladen“ für den Erfolg „Talentscout“ */
const cwT=(de,en)=>typeof LANG!=="undefined"&&LANG==="en"?en:de;
window._invCount=0;

/* ---------- Namen von Kollegen, die (noch) nicht in der App sind ---------- */
function cwPendNames(){const seen=new Map();
  const gigs=[];for(const v of state.venues)for(const g of (v.gigs||[]))gigs.push({v,g});
  gigs.sort((a,b)=>(b.g.date||"").localeCompare(a.g.date||""));
  for(const {g} of gigs)for(const c of (g.with||[]))if(!c.id&&c.name){const k=norm(c.name);if(!seen.has(k))seen.set(k,c.name)}
  return [...seen.values()]}
function cwPendGigs(name){const k=norm(name),out=[];for(const v of state.venues)for(const g of (v.gigs||[]))if((g.with||[]).some(c=>!c.id&&norm(c.name)===k))out.push({v,g});
  return out.sort((a,b)=>(b.g.date||"").localeCompare(a.g.date||""))}

/* „Mit dabei“-Feld: unter den Freunden die Namen von Kollegen ohne App + „Noch nicht in der App“ */
const _cwCrewField=crewFieldHtml;
crewFieldHtml=function(preIds){
  const h=_cwCrewField.apply(this,arguments);
  const names=cwPendNames().slice(0,8);
  return h+`<div class="crew-field crewpend" data-crew>${names.map(n=>`<button type="button" class="cchip pend" data-pn="${esc(n)}">${esc(n)}</button>`).join("")}
    <button type="button" class="crewnew" data-crewnew>+ ${cwT("Kollege ist noch nicht in der App","Colleague not in the app yet")}</button></div>`;
};
const _cwReadCrew=readCrew;
readCrew=function(container){
  const friendsSel=_cwReadCrew.apply(this,arguments).filter(c=>c.id);
  const pend=[...container.querySelectorAll("[data-crew] .cchip.pend.on")].map(b=>({id:"",name:b.dataset.pn}));
  return [...friendsSel,...pend.filter((p,i,a)=>a.findIndex(x=>norm(x.name)===norm(p.name))===i)];
};
document.addEventListener("click",e=>{const b=e.target.closest("[data-crewnew]");if(!b)return;e.preventDefault();
  const row=document.createElement("span");row.className="crewnewrow";
  row.innerHTML=`<input class="in" maxlength="30" placeholder="${cwT("Vorname oder Spitzname","First name or nickname")}" autocomplete="off"><button type="button" class="btn sm v">OK</button>`;
  b.replaceWith(row);const inp=row.querySelector("input");inp.focus();
  const done=()=>{const n=inp.value.trim().replace(/\s+/g," ");
    if(n.length>=2){const box=row.parentElement;const ex=[...box.querySelectorAll(".cchip.pend")].find(c=>norm(c.dataset.pn)===norm(n));
      if(ex)ex.classList.add("on");else{const c=document.createElement("button");c.type="button";c.className="cchip pend on";c.dataset.pn=n;c.textContent=n;box.insertBefore(c,row)}}
    row.replaceWith(b)};
  row.querySelector("button").onclick=ev=>{ev.preventDefault();done()};
  inp.addEventListener("keydown",ev=>{if(ev.key==="Enter"){ev.preventDefault();done()}else if(ev.key==="Escape"){ev.preventDefault();row.replaceWith(b)}});
});

/* Benachrichtigungen nur an echte Freunde */
const _cwNotify=notifyCrew;
notifyCrew=function(v,gig){return _cwNotify.call(this,v,{...gig,with:(gig.with||[]).filter(c=>c.id)})};

/* ---------- Einladen mit persönlichem Text ---------- */
async function cwInviteName(name){
  const url=await myInviteLink();if(!url){toast(cwT("Einladungslinks sind noch nicht eingerichtet","Invite links aren't set up yet"));return}
  const gigs=cwPendGigs(name),n=gigs.length,ex=gigs[0];
  const text=cwT(
    n?`Hey ${name}! Ich hab ${n>1?`unsere ${n} gemeinsamen Shows`:"unsere gemeinsame Show"} im Venue Tracker eingetragen${ex?` (z. B. ${ex.v.name}, ${fmtDate(ex.g.date)})`:""}. Komm dazu – dann sind wir verbunden und du siehst, wo du überall warst:`
     :`Hey ${name}! Komm in den Venue Tracker – dort sehen wir, wer wann in welcher Halle war:`,
    n?`Hey ${name}! I logged ${n>1?`our ${n} shows together`:"our show together"} in Venue Tracker${ex?` (e.g. ${ex.v.name}, ${fmtDate(ex.g.date)})`:""}. Join – then we're connected and you see everywhere you've worked:`
     :`Hey ${name}! Join Venue Tracker – see who worked which venue when:`);
  cwMarkAsked(name);
  if(navigator.share){try{await navigator.share({title:"Venue Tracker",text,url});return}catch(e){if(e&&e.name==="AbortError")return}}
  try{await navigator.clipboard.writeText(text+"\n"+url);toast(cwT("Einladung kopiert – jetzt z. B. per WhatsApp schicken","Invite copied – send it e.g. via WhatsApp"))}catch(_){toast(url)}
}
const cwAskKey=()=>"vt-pend-asked-"+(state.user&&state.user.id);
function cwMarkAsked(name){const a=lsGet(cwAskKey(),[]);if(!a.includes(norm(name))){a.push(norm(name));lsSet(cwAskKey(),a.slice(-200))}}

/* kleine Karte unten: „Lisa ist noch nicht in der App – einladen?“ */
function cwCard(html){let el=document.getElementById("cwCard");if(!el){el=document.createElement("div");el.id="cwCard";el.setAttribute("data-noi18n","");document.body.appendChild(el)}
  el.innerHTML=`<button type="button" class="cwx" data-cwk="close" aria-label="close">✕</button>${html}`;el.classList.add("on");return el}
function cwCardClose(){const el=document.getElementById("cwCard");if(el)el.classList.remove("on")}
let _cwPendT=null;
function cwQueuePend(){clearTimeout(_cwPendT);_cwPendT=setTimeout(()=>{
  if(!state.user||document.getElementById("cwCard")?.classList.contains("on"))return;
  const asked=lsGet(cwAskKey(),[]);const name=cwPendNames().find(n=>!asked.includes(norm(n)));if(!name)return;
  const n=cwPendGigs(name).length;
  cwCard(`<div class="cwt">${ic("users")} <b>${esc(name)}</b> ${cwT("ist noch nicht in der App","isn't in the app yet")}</div>
    <div class="cws">${cwT(`Lade ${esc(name)} ein – eure ${n>1?`${n} gemeinsamen Shows`:"gemeinsame Show"} sind dann schon verknüpft.`,`Invite ${esc(name)} – your ${n>1?`${n} shows`:"show"} together will already be linked.`)}</div>
    <div class="cwb"><button type="button" class="btn" data-cwk="later" data-n="${esc(name)}">${cwT("Später","Later")}</button><button type="button" class="btn v" data-cwk="invite" data-n="${esc(name)}">${cwT("Einladen","Invite")}</button></div>`);
},1500)}
const _cwSave=save;
save=async function(kind,obj){const r=await _cwSave.apply(this,arguments);if(kind==="venues"&&(obj.gigs||[]).some(g=>(g.with||[]).some(c=>!c.id)))cwQueuePend();return r};

/* ---------- Neuer Freund: war das der Kollege, den du als Namen eingetragen hast? ---------- */
function cwCheckNewFriends(){
  if(!state.user)return;const key="vt-fr-known-"+state.user.id;const acc=acceptedFriends();const ids=acc.map(f=>f.other_id);
  const known=lsGet(key,null);lsSet(key,ids);if(!known)return;
  const fresh=acc.filter(f=>!known.includes(f.other_id));const names=cwPendNames();if(!fresh.length||!names.length)return;
  const f=fresh[0];const u=norm(f.username).replace(/[^a-z0-9]/g,"");
  const guess=names.find(n=>{const k=norm(n).replace(/[^a-z0-9]/g,"");return k.length>=3&&(u.startsWith(k)||k.startsWith(u))});
  const list=[...(guess?[guess]:[]),...names.filter(n=>n!==guess)].slice(0,6);
  setTimeout(()=>cwCard(`<div class="cwt">🎉 <b>${esc(f.username)}</b> ${cwT("ist jetzt dein Freund","is now your friend")}</div>
    <div class="cws">${cwT(`Hast du ${esc(f.username)} bei Einsätzen schon als Namen eingetragen? Dann verknüpfe ich die Shows.`,`Did you already add ${esc(f.username)} to shows by name? Then I'll link them.`)}</div>
    <div class="cwchips">${list.map(n=>`<button type="button" class="cchip ${n===guess?"on":""}" data-cwk="link" data-n="${esc(n)}" data-fid="${esc(f.other_id)}" data-fu="${esc(f.username)}">${esc(n)} <small>${cwPendGigs(n).length}×</small></button>`).join("")}</div>
    <div class="cwb"><button type="button" class="btn" data-cwk="close">${cwT("Nein","No")}</button></div>`),1200);
}
async function cwLink(name,fid,fu){
  const k=norm(name);let gigsN=0;const changed=[];
  for(const v of state.venues){let hit=false;const gigs=(v.gigs||[]).map(g=>{if(!(g.with||[]).some(c=>!c.id&&norm(c.name)===k))return g;hit=true;gigsN++;
      const w=(g.with||[]).filter(c=>!(!c.id&&norm(c.name)===k));if(!w.some(c=>c.id===fid))w.push({id:fid,name:fu});return {...g,with:w}});
    if(hit)changed.push({...v,gigs})}
  for(const v of changed){try{await _cwSave("venues",v)}catch(_){}}
  // der neue Freund bekommt die gemeinsamen Shows als „Mit dabei“ (höchstens 60)
  let sent=0;for(const v of changed)for(const g of v.gigs)if(sent<60&&(g.with||[]).some(c=>c.id===fid)){_cwNotify(v,{...g,with:[{id:fid,name:fu}]});sent++}
  cwMarkAsked(name);cwCardClose();if(typeof renderVenues==="function")renderVenues();
  toast(cwT(`${gigsN} Show${gigsN>1?"s":""} mit ${fu} verknüpft`,`${gigsN} show${gigsN>1?"s":""} linked with ${fu}`));
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-cwk]");if(!b)return;const a=b.dataset.cwk;
  if(a==="close")cwCardClose();
  else if(a==="later"){cwMarkAsked(b.dataset.n);cwCardClose()}
  else if(a==="invite"){cwCardClose();cwInviteName(b.dataset.n)}
  else if(a==="link"){b.disabled=true;cwLink(b.dataset.n,b.dataset.fid,b.dataset.fu)}
});

/* ---------- Vorschläge in „Freunde“ ---------- */
async function cwSuggestionsHtml(){
  let data;try{const r=await sb.rpc("crew_suggestions");if(r.error)return "";data=r.data||[]}catch(_){return ""}
  data=data.filter(u=>!friends.some(f=>f.other_id===u.id));if(!data.length)return "";
  const why=u=>[u.mutual?cwT(`${u.mutual} gemeinsame${u.mutual>1?"":"r"} Freund${u.mutual>1?"e":""}`,`${u.mutual} mutual friend${u.mutual>1?"s":""}`):"",
    u.same_company?cwT("gleiche Firma","same company"):"",u.same_trade?cwT("gleiches Gewerk","same trade"):""].filter(Boolean).join(" · ");
  return `<div class="secttl">${ic("users")} ${cwT("Kollegen, die du kennen könntest","Colleagues you may know")}</div>
    <div class="flist foflist cwsug">${data.slice(0,12).map(u=>`<div class="frow"><span class="fav">${u.avatar_url?`<img src="${esc(u.avatar_url)}" alt="">`:esc(u.username.slice(0,1).toUpperCase())}</span>
      <span class="fn" data-friend="${esc(u.id)}">${esc(u.username)}<small>${esc(why(u))}</small></span><button class="btn sm v" data-fr="add" data-uid="${esc(u.id)}">+ ${cwT("Anfrage","Request")}</button></div>`).join("")}</div>`;
}
const _cwOpenFriends=openFriends;
openFriends=async function(){await _cwOpenFriends.apply(this,arguments);
  const h=await cwSuggestionsHtml();const fb=document.getElementById("fbox");if(h&&fb&&!document.querySelector(".cwsug"))fb.insertAdjacentHTML("beforebegin",h)};

/* ---------- Einladungszähler + neue Freunde nach jedem Laden der Freundesliste ---------- */
async function loadInviteCount(){try{const {data,error}=await sb.rpc("my_invite_count");if(!error&&typeof data==="number")window._invCount=data}catch(_){}}
const _cwLoadFriends=loadFriends;
loadFriends=async function(){const r=await _cwLoadFriends.apply(this,arguments);if(r){loadInviteCount();cwCheckNewFriends()}return r};

/* ---------- Nach dem Tourplan-Import: „Wer war noch dabei?“ ---------- */
function cwAfterImport(production){
  production=(production||"").trim();if(!production||!state.user)return;
  const n=typeof tourGigRefs==="function"?tourGigRefs(production).length:0;if(!n)return;
  const fr=acceptedFriends().length;
  openSheet(cwT("Wer war noch dabei?","Who else was there?"),`<div class="cityhead">${ic("ticket")} ${esc(production)} · ${n} Shows</div>
    <p class="cwintro">${cwT("Markier deine Kollegen – sie bekommen die gemeinsamen Shows und ihr seht, wer wann wo war. Wer noch nicht in der App ist, lädst du direkt ein.","Tag your colleagues – they get the shows you did together. Anyone not in the app yet, you can invite right away.")}</p>
    ${fr?`<button type="button" class="btn v cwbig" data-cwi="tag">${ic("users")} ${cwT("Freunde markieren","Tag friends")}</button>`:""}
    <div class="cwnewbox"><label class="f">${cwT("Kollege ist noch nicht in der App?","Colleague not in the app yet?")}</label>
      <div class="row"><input class="in" id="cwName" maxlength="30" placeholder="${cwT("Vorname oder Spitzname","First name or nickname")}" autocomplete="off"><button type="button" class="btn v" data-cwi="invite" data-p="${esc(production)}" style="flex:none">${cwT("Einladen","Invite")}</button></div>
      <small class="pfhint">${cwT("Der Name wird bei allen Shows der Tour eingetragen. Tritt die Person bei, verknüpfst du sie mit einem Tipp.","The name is added to all shows of the tour. When they join, you link them with one tap.")}</small></div>
    <div class="formbtns"><button type="button" class="btn" data-cwi="qr">${ic("qr")} QR-Code</button><button type="button" class="btn" data-act="closeSheet">${cwT("Später","Later")}</button></div>`,"form");
  const sheet=document.getElementById("sheetBody");sheet.querySelector('[data-act="closeSheet"]').onclick=()=>closeSheet();
  sheet.onclick=async e=>{const b=e.target.closest("[data-cwi]");if(!b)return;const a=b.dataset.cwi;
    if(a==="tag")openCrewEdit(null,null,production);
    else if(a==="qr")showInviteQR();
    else if(a==="invite"){const inp=document.getElementById("cwName");const name=(inp.value||"").trim().replace(/\s+/g," ");if(name.length<2){inp.focus();return}
      b.disabled=true;const k=norm(name);const byV=new Map();
      for(const r of tourGigRefs(production)){const v=byV.get(r.v.id)||{...r.v,gigs:(r.v.gigs||[]).map(x=>({...x}))};const g=v.gigs.find(x=>x.id===r.g.id);
        if(g&&!(g.with||[]).some(c=>!c.id&&norm(c.name)===k))g.with=[...(g.with||[]),{id:"",name}];byV.set(v.id,v)}
      cwMarkAsked(name);for(const v of byV.values()){try{await _cwSave("venues",v)}catch(_){}}
      inp.value="";b.disabled=false;await cwInviteName(name)}};
}
