/* Venue Tracker – Errungenschaften
   Werden aus den eigenen Daten berechnet. Die Kennzahlen legt jedes Handy für Freunde in achievement_stats ab
   (nur Zahlen); ohne diese Tabelle sehen Freunde nur die vier Profilzahlen (Venues, Einsätze, Länder, Touren). */
const ACH_EN=()=>typeof LANG!=="undefined"&&LANG==="en";
const ACH_TIERS=["#c98a4b","#b9c2cc","#f1c04d","#8fd3ff","#c9a2ff","#ff8fb1"]; // Bronze, Silber, Gold, Platin, Diamant, Legende
const ACH_TIER_DE=["Bronze","Silber","Gold","Platin","Diamant","Legende"],ACH_TIER_EN=["Bronze","Silver","Gold","Platinum","Diamond","Legend"];

/* Kennzahlen aus den eigenen Daten */
function achStats(){
  const vs=state.venues.filter(v=>(v.gigs||[]).length);const t=today();
  const gigs=[];for(const v of vs)for(const g of v.gigs)gigs.push({...g,v});
  const past=gigs.filter(g=>g.date&&g.date<=t).sort((a,b)=>a.date.localeCompare(b.date));
  const cities=new Set(vs.map(v=>norm(v.city)+"|"+norm(v.country))).size;
  const countries=new Set(vs.map(v=>v.country).filter(Boolean)).size;
  const maxSame=Math.max(0,...vs.map(v=>v.gigs.length));
  // längste Serie aufeinanderfolgender Show-Tage
  const days=[...new Set(past.map(g=>g.date))].sort();let streak=days.length?1:0,run=1;
  for(let i=1;i<days.length;i++){run=addDays(days[i-1],1)===days[i]?run+1:1;streak=Math.max(streak,run)}
  // Kilometer Luftlinie von Show zu Show über alle Jahre
  // nur Touren: pro Tour die Strecke von Show zu Show (bis heute) – Einzeljobs und Wege zwischen Touren zählen nicht
  let km=0;if(typeof allProductions==="function")for(const pr of allProductions())if(pr.isTour)km+=airKm(tourPts(pr.gigs,t));
  const crewShows=gigs.filter(g=>(g.with||[]).length).length;
  const dirNames=new Set((state.directory||[]).map(d=>norm(d.name)+"|"+norm(d.city)));
  const bigArenas=vs.filter(v=>dirNames.has(norm(v.name)+"|"+norm(v.city))).length;
  const outEU=v=>v.lat!=null&&isFinite(v.lat)&&(v.lat<34||v.lat>72||v.lng<-25||v.lng>45);
  const outsideEurope=gigs.filter(g=>outEU(g.v)).length;
  const years=new Set(past.map(g=>g.date.slice(0,4))).size;
  const p=typeof myProfile!=="undefined"&&myProfile||{};
  const profileDone=!!(p.avatar_url&&(p.trades||[]).length&&p.hometown&&p.bio);
  return {venues:vs.length,gigs:gigs.length,tours:typeof tourCount==="function"?tourCount():0,countries,cities,
    friends:typeof acceptedFriends==="function"?acceptedFriends().length:0,maxSame,streak,km:Math.round(km),crewShows,bigArenas,
    outsideEurope,years,profileDone:profileDone?1:0,invites:window._invCount||0};
}

/* Definitionen: key, Kennzahl, Stufen, Symbol, Name/Beschreibung DE+EN */
const ACH_DEFS=[
  {k:"venues",stat:"venues",steps:[10,50,100,250,300,500],ic:"arena",de:["Venue-Sammler","Venues bespielt"],en:["Venue collector","venues played"]},
  {k:"gigs",stat:"gigs",steps:[10,50,200,500,1000,5000],ic:"ticket",de:["Showtime","Einsätze eingetragen"],en:["Showtime","shows logged"]},
  {k:"tours",stat:"tours",steps:[5,10,50,100,200],ic:"route",de:["Tourhund","Touren gefahren"],en:["Road dog","tours done"]},
  {k:"countries",stat:"countries",steps:[2,5,10,20,30],ic:"globe",de:["Grenzgänger","Länder"],en:["Border crosser","countries"]},
  {k:"cities",stat:"cities",steps:[10,25,50,100,200],ic:"map",de:["Städtetrip","Städte"],en:["City hopper","cities"]},
  {k:"friends",stat:"friends",steps:[1,10,25,50,100],ic:"users",de:["Crew-Netzwerk","Freunde in der App"],en:["Crew network","friends in the app"]},
  {k:"invites",stat:"invites",steps:[1,5,10,25,50],ic:"users",de:["Talentscout","Kollegen eingeladen, die mitmachen"],en:["Talent scout","colleagues invited who joined"]},
  {k:"km",stat:"km",steps:[1000,30000,60000,150000,400000],ic:"route",de:["Kilometerfresser","km auf Tour (Luftlinie von Show zu Show)"],en:["Mile muncher","km on tour (show to show, as the crow flies)"],fmt:true},
  {k:"streak",stat:"streak",steps:[3,7,14,30],ic:"clock",de:["Durchzieher","Show-Tage am Stück"],en:["Non-stop","show days in a row"]},
  {k:"same",stat:"maxSame",steps:[5,25,50,100],ic:"star",de:["Stammgast","Einsätze in derselben Halle"],en:["Regular","shows at the same venue"]},
  {k:"crew",stat:"crewShows",steps:[10,50,100,250],ic:"users",de:["Teamplayer","Einsätze mit Kollegen eingetragen"],en:["Team player","shows logged with crew"]},
  {k:"arenas",stat:"bigArenas",steps:[10,30,50,100,200,300],ic:"arena",de:["Arena-Jäger","große Hallen aus dem Verzeichnis"],en:["Arena hunter","big venues from the directory"]},
  {k:"years",stat:"years",steps:[2,5,10,20],ic:"clock",de:["Urgestein","Jahre mit Einsätzen"],en:["Veteran","years with shows"]},
  {k:"overseas",stat:"outsideEurope",steps:[1,25,50,250],ic:"globe",de:["Übersee","Shows außerhalb Europas"],en:["Overseas","shows outside Europe"]},
  {k:"profile",stat:"profileDone",steps:[1],ic:"check",label:{de:"Du bist der Beste",en:"You're the best"},special:true,de:["Visitenkarte","Profil komplett (Bild, Gewerk, Herkunft, Über mich)"],en:["Business card","profile complete (photo, trade, hometown, bio)"]}
];
const ACH_FRIEND_STATS=new Set(["venues","gigs","tours","countries"]);

function achEval(st){
  return ACH_DEFS.map(d=>{const val=st[d.stat]||0;let lvl=0;d.steps.forEach((s,i)=>{if(val>=s)lvl=i+1});
    const next=d.steps[lvl];const prev=lvl?d.steps[lvl-1]:0;
    return {...d,val,lvl,max:d.steps.length,next,prog:next?Math.max(0,Math.min(1,(val-prev)/(next-prev))):1}});
}
function achName(d){return (ACH_EN()?d.en:d.de)[0]}
function achDesc(d,n){const f=x=>Number(x).toLocaleString(ACH_EN()?"en-GB":"de-DE");return `${f(n)} ${(ACH_EN()?d.en:d.de)[1]}`}
function achTier(i,d){if(d&&d.label)return ACH_EN()?d.label.en:d.label.de;return (ACH_EN()?ACH_TIER_EN:ACH_TIER_DE)[Math.min(i,5)]}
function achBadge(a,small,noclick,attr){
  const col=a.lvl?(a.special?"#f1c04d":ACH_TIERS[Math.min(a.lvl-1,5)]):"#3a4654";
  return `<${noclick?"span":"button type=\"button\""} class="ach ${a.lvl?"":"locked"} ${small?"sm":""}" ${noclick?"":`${attr||"data-ach"}="${a.k}"`} title="${esc(achName(a))}${a.lvl&&a.max>1?" · "+achTier(a.lvl-1):""}">
    <span class="achic ${a.lvl&&a.special?"shine":""}" style="--c:${col}">${ic(a.ic)}${a.lvl&&a.max>1?`<i>${a.lvl}</i>`:""}</span>
    ${small?"":`<b>${esc(achName(a))}</b><small>${a.lvl?achTier(a.lvl-1,a):(ACH_EN()?"Locked":"Gesperrt")}</small>
    ${a.next?`<span class="achbar"><span style="width:${Math.round(a.prog*100)}%"></span></span>`:`<span class="achbar full"><span></span></span>`}`}
  </${noclick?"span":"button"}>`;
}
/* Abschnitt im Profil */
function achSectionHtml(mine,p){
  const en=ACH_EN();
  let list;
  if(mine)list=achEval(achStats());
  else{ // Freunde: Kennzahlen, die ihr Handy hinterlegt hat (achievement_stats) – die vier Profilzahlen sind live und gehen vor
    const base={venues:p.venues,gigs:p.gigs,tours:p.tours,countries:p.countries};if(base.venues==null)return "";
    const st={...(p.achStats||{})};for(const k in base)if(base[k]!=null)st[k]=base[k];
    list=achEval(st);if(!p.achStats)list=list.filter(a=>ACH_FRIEND_STATS.has(a.stat))}
  const got=list.reduce((n,a)=>n+a.lvl,0),all=list.reduce((n,a)=>n+a.max,0);
  // bei Kollegen genauso wie im eigenen Profil: alle Abzeichen mit Name, Stufe und Fortschritt
  const show=list;
  if(!mine){window._achF={name:p.username||"",list}}
  // eingeklappt: nur Titel, Stand und die 5 besten Abzeichen als Vorschau
  const sorted=show.sort((a,b)=>(b.lvl>0)-(a.lvl>0)||b.lvl/b.max-a.lvl/a.max||b.lvl-a.lvl);
  const prev=sorted.filter(a=>a.lvl).slice(0,5).map(a=>achBadge(a,true,true)).join("");
  let open=false;try{open=mine&&localStorage.getItem("vt-ach-open")==="1"}catch(_){}
  return `<details class="achsec" data-noi18n ${open?"open":""} ${mine?'data-achmine':""}><summary class="achhead"><span>${ic("star")} ${en?"Achievements":"Errungenschaften"}</span>
      <span class="achprev">${prev}</span><small>${got} / ${all}</small><span class="caret">▶</span></summary>
    <div class="achgrid">${sorted.map(a=>achBadge(a,false,false,mine?"data-ach":"data-achf")).join("")}</div></details>`;
}
/* Aus dem Profil geöffnet → X führt zurück ins Profil (an dieselbe Stelle) */
function achBackFromProfile(){if(sheetMode!=="profile"||typeof _profUid==="undefined"||!_profUid)return null;
  const u=_profUid,sc=$("#sheetBody").scrollTop;return async()=>{await openProfile(u);const d=document.querySelector("#sheetBody .achsec");if(d)d.open=true;$("#sheetBody").scrollTop=sc}}
/* Detail zu einem Abzeichen */
document.addEventListener("click",e=>{const b=e.target.closest("[data-ach]");if(!b)return;
  const a=achEval(achStats()).find(x=>x.k===b.dataset.ach);if(!a)return;const en=ACH_EN();const back=achBackFromProfile();
  const lines=a.steps.map((s,i)=>`<div class="achstep ${a.val>=s?"ok":""}"><span class="achdot" style="--c:${ACH_TIERS[Math.min(i,5)]}"></span><span>${a.max>1?achTier(i)+": ":""}${achDesc(a,s)}</span>${a.val>=s?ic("check"):""}</div>`).join("");
  const f=x=>Number(x).toLocaleString(en?"en-GB":"de-DE");
  openSheet(achName(a),`<div data-noi18n><div class="achbig">${achBadge(a,true,true)}</div>
    <p class="achnow">${en?"Your status":"Dein Stand"}: <b>${f(a.val)}</b>${a.next?` · ${en?"next level at":"nächste Stufe bei"} <b>${f(a.next)}</b>`:` · ${en?"all levels reached":"alle Stufen erreicht"} 🎉`}</p>${lines}</div>`,"form");
  if(back)$("#sheet")._back=back;
});

/* Detail zu einem Abzeichen eines Kollegen (Stand aus seinem Profil) */
document.addEventListener("click",e=>{const b=e.target.closest("[data-achf]");if(!b||!window._achF)return;
  const a=window._achF.list.find(x=>x.k===b.dataset.achf);if(!a)return;const en=ACH_EN();const who=window._achF.name;const back=achBackFromProfile();
  const lines=a.steps.map((s,i)=>`<div class="achstep ${a.val>=s?"ok":""}"><span class="achdot" style="--c:${ACH_TIERS[Math.min(i,5)]}"></span><span>${a.max>1?achTier(i)+": ":""}${achDesc(a,s)}</span>${a.val>=s?ic("check"):""}</div>`).join("");
  const f=x=>Number(x).toLocaleString(en?"en-GB":"de-DE");const uid=typeof _profUid!=="undefined"?_profUid:null;
  openSheet(achName(a),`<div data-noi18n><div class="achbig">${achBadge(a,true,true)}</div>
    <p class="achnow">${en?"Status of":"Stand von"} ${esc(who)}: <b>${f(a.val)}</b>${a.next?` · ${en?"next level at":"nächste Stufe bei"} <b>${f(a.next)}</b>`:` · ${en?"all levels reached":"alle Stufen erreicht"} 🎉`}</p>${lines}
    ${uid?`<div class="formbtns"><button type="button" class="btn" data-prof="${esc(uid)}">${en?"Back to profile":"Zurück zum Profil"}</button></div>`:""}</div>`,"form");
  if(back)$("#sheet")._back=back;
});
/* Eigene Kennzahlen für Freunde hinterlegen (nur Zahlen, keine Venues oder Einsätze) – nur wenn sich etwas geändert hat */
let _achPubOff=false;
async function achPublish(){
  if(_achPubOff||!state.user||!state.venues.length)return;
  const st=achStats();const stats={};for(const k in st)if(typeof st[k]==="number"&&isFinite(st[k]))stats[k]=st[k];
  const key="vt-achpub-"+state.user.id,js=JSON.stringify(stats);if(lsGet(key,null)===js)return;
  const {error}=await sb.from("achievement_stats").upsert({user_id:state.user.id,stats,updated_at:new Date().toISOString()});
  if(error){if(/achievement_stats|relation|schema cache/i.test(error.message||""))_achPubOff=true;return}
  lsSet(key,js);
}
async function achFetchFriend(uid){try{const {data,error}=await sb.from("achievement_stats").select("stats").eq("user_id",uid).maybeSingle();return error||!data?null:data.stats}catch(_){return null}}
/* Neue Errungenschaften feiern – beim allerersten Mal nur still merken, damit nicht 20 Meldungen auf einmal kommen */
let _achTimer=null;
function checkAchievements(){
  clearTimeout(_achTimer);_achTimer=setTimeout(()=>{
    if(!state.user||!state.venues.length)return;
    const key="vt-ach-"+state.user.id;const cur={};achEval(achStats()).forEach(a=>{if(a.lvl)cur[a.k]=a.lvl});
    achPublish();
    let prev=null;try{prev=JSON.parse(localStorage.getItem(key)||"null")}catch(_){}
    // nie herunterstufen: beim Start sind Freunde/Verzeichnis/Profil evtl. noch nicht geladen – sonst „steigt“ die Stufe danach scheinbar neu
    const keepMax={...(prev||{})};for(const k in cur)keepMax[k]=Math.max(keepMax[k]||0,cur[k]);
    try{localStorage.setItem(key,JSON.stringify(keepMax))}catch(_){}
    if(!prev)return;
    const fresh=achEval(achStats()).filter(a=>a.lvl>(prev[a.k]||0));
    if(fresh.length)achFilterNew(fresh).then(l=>{if(l.length)achCelebrate(l,true)});
  },1500);
}
/* Nur Errungenschaften feiern, die es für diesen Nutzer wirklich noch nicht gab.
   Der „vorher“-Stand liegt pro Gerät – auf Handy und PC (oder nach Neuinstallation) kam dieselbe Stufe sonst doppelt. */
async function achFilterNew(list){
  try{const {data,error}=await sb.from("achievement_events").upsert(list.map(a=>({user_id:state.user.id,k:a.k,lvl:a.lvl,val:a.steps[a.lvl-1]})),{onConflict:"user_id,k,lvl",ignoreDuplicates:true}).select("k,lvl");
    if(error)throw error;const ok=new Set((data||[]).map(r=>r.k+"|"+r.lvl));return list.filter(a=>ok.has(a.k+"|"+a.lvl))}
  catch(e){console.warn("Errungenschaften-Abgleich nicht möglich",e);return []}
}
function achCelebrate(list,logged){
  // für Freunde im Tab „Freunde unterwegs“ sichtbar machen
  if(!logged)try{sb.from("achievement_events").upsert(list.map(a=>({user_id:state.user.id,k:a.k,lvl:a.lvl,val:a.steps[a.lvl-1]})),{onConflict:"user_id,k,lvl",ignoreDuplicates:true})
    .then(({error})=>{if(error)console.warn("Errungenschaft nicht im Feed",error)})}catch(_){}
  // auch als Benachrichtigung in der Glocke ablegen
  try{sb.from("notifications").insert(list.map(a=>({user_id:state.user.id,actor:state.user.id,type:"achievement",data:{k:a.k,lvl:a.lvl,val:a.steps[a.lvl-1]}})))
    .then(({error})=>{if(error)console.warn("Errungenschaft nicht als Benachrichtigung gespeichert",error);else if(typeof loadNotes==="function")loadNotes()})}catch(_){}
  const en=ACH_EN();let el=document.getElementById("achToast");
  if(!el){el=document.createElement("div");el.id="achToast";el.setAttribute("data-noi18n","");document.body.appendChild(el)}
  const a=list[0];
  el.innerHTML=`${achBadge(a,true,true)}<div><small>${en?"New achievement":"Neue Errungenschaft"}${list.length>1?` (+${list.length-1})`:""}</small><b>${esc(achName(a))}</b><span>${a.max>1||a.label?achTier(a.lvl-1,a)+" · ":""}${achDesc(a,a.steps[a.lvl-1])}</span></div>`;
  el.classList.remove("on");void el.offsetWidth;el.classList.add("on");
  el.onclick=()=>{el.classList.remove("on");if(typeof openProfile==="function")openProfile(state.user.id)};
  setTimeout(()=>el.classList.remove("on"),6000);
}

document.addEventListener("toggle",e=>{const d=e.target;if(d.matches&&d.matches("details.achsec[data-achmine]"))try{localStorage.setItem("vt-ach-open",d.open?"1":"0")}catch(_){}},true);

/* Text für die Benachrichtigung */
function achNoteHtml(d){const def=ACH_DEFS.find(x=>x.k===d.k);if(!def)return "";const a={...def,lvl:d.lvl||1,max:def.steps.length};
  const en=ACH_EN();
  return `<span class="achnote">${achBadge(a,true,true)}<span><b>${en?"New achievement":"Neue Errungenschaft"}: ${esc(achName(def))}</b>
    <small>${a.max>1||def.label?achTier(a.lvl-1,def)+" · ":""}${achDesc(def,d.val!=null?d.val:def.steps[a.lvl-1])}</small></span></span>`}
