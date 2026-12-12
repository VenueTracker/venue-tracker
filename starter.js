/* Venue Tracker – Einstieg leichter machen:
   1) „Erste Schritte“-Checkliste auf der Karte  2) Plus-Menü mit allen Wegen zum Eintragen
   3) Tipps beim ersten Besuch eines Bereichs   4) Profil-Fortschritt */
const ST_EN=()=>typeof LANG!=="undefined"&&LANG==="en";
const stT=(de,en)=>ST_EN()?en:de;

/* ---------- 2) Plus-Menü ---------- */
function openAddMenu(){
  const opt=(act,icn,t,d)=>`<button type="button" class="addopt" data-add="${act}"><span class="addic">${ic(icn)}</span><span><b>${t}</b><small>${d}</small></span>›</button>`;
  openSheet(stT("Was möchtest du eintragen?","What would you like to add?"),`<div class="addmenu" data-noi18n>
    ${opt("here","pin",stT("Ich bin gerade hier","I'm here right now"),stT("Halle über deinen Standort finden und Einsatz eintragen","Find the venue by your location and add a show"))}
    ${opt("single","mic",stT("Einzelnen Einsatz nachtragen","Add a past show"),stT("Ein Termin – oder ein Festival über mehrere Tage","One date – or a festival over several days"))}
    ${opt("tour","ticket",stT("Ganze Tour einfügen","Paste a whole tour"),stT("Tourdaten als Text einfügen, die App erkennt Datum, Stadt und Halle","Paste tour dates as text, the app recognises date, city and venue"))}
    ${state.venues.length?opt("multi","inbox",stT("Viele Termine in einer Halle","Many dates at one venue"),stT("Z. B. Theater oder Hausjob – Halle wählen, Termine untereinander eintragen","E.g. a theatre or house job – pick the venue, list the dates")):""}
  </div>`,"form");
}
function openVenuePicker(){
  openSheet(stT("Welche Halle?","Which venue?"),`<div data-noi18n><input class="in" id="vpQ" placeholder="${stT("Venue oder Stadt suchen …","Search venue or city …")}" autocomplete="off"><div id="vpList" class="vplist"></div></div>`,"form");
  const draw=()=>{const raw=$("#vpQ").value.trim(),q=norm(raw);
    // auch „Stadthalle Wien“ findet „Wiener Stadthalle“: jedes Wort muss als Wortanfang vorkommen
    const hit=x=>!q||fzScore(raw,[x.name,x.city,...(typeof venueAliases==="function"?venueAliases(x.name,x.city):[]),...(typeof altOf==="function"?altOf(x):[])])<Infinity;
    const sc=x=>q?fzScore(raw,[x.name,x.city]):0;
    const l=[...state.venues].filter(hit).sort((a,b)=>sc(a)-sc(b)||(b.gigs||[]).length-(a.gigs||[]).length).slice(0,40);
    // alle anderen (geprüften) Venues der App – ab 2 Buchstaben
    const o=q.length>=2&&typeof otherVenues==="function"?otherVenues().filter(c=>c.lat!=null&&hit(c)).sort((a,b)=>sc(a)-sc(b)).slice(0,25):[];
    $("#vpList").innerHTML=l.map(v=>`<button type="button" class="orow" data-vp="${esc(v.id)}"><span><b>${esc(v.name)}</b><small>${esc(v.city)} · ${(v.gigs||[]).length}×</small></span>›</button>`).join("")
      +(o.length?`<div class="vpsep">${stT("Weitere Venues in der App","More venues in the app")}</div>`+o.map(c=>`<button type="button" class="orow" data-vpo="${esc(c.id)}"><span><b>${esc(c.name)}</b><small>${esc([c.city,c.country].filter(Boolean).join(", "))}</small></span>›</button>`).join(""):"")
      ||`<div class="empty">${stT("Keine Venue gefunden – leg sie über „Einzelnen Einsatz nachtragen“ an.","No venue found – add it via “Add a single past gig”.")}</div>`};
  $("#vpQ").addEventListener("input",draw);draw();setTimeout(()=>$("#vpQ").focus(),150);
}
document.addEventListener("click",e=>{
  const p=e.target.closest("[data-vp]");if(p){openMultiGig(p.dataset.vp);return}
  const po=e.target.closest("[data-vpo]");if(po){const c=otherVenues().find(x=>x.id===po.dataset.vpo);if(!c)return;
    // eigene Kopie der Venue anlegen – gespeichert wird sie erst zusammen mit den Terminen
    (async()=>{let address=c.address||"";if(typeof hasStreet==="function"&&!hasStreet(address)){try{const rg=await withTimeout(reverseGeocode(c.lat,c.lng),5000);if(hasStreet(rg.address))address=rg.address}catch(_){}}
      openMultiGig(null,{id:uid(),name:c.name,city:c.city||"",country:c.country||"",address,notes:"",gigs:[],lat:c.lat,lng:c.lng,coordSrc:"geo",createdAt:Date.now()})})();return}
  const b=e.target.closest("[data-add]");if(!b)return;const a=b.dataset.add;
  if(a==="here"){closeSheet();trackHere()}
  else if(a==="single")openVenueForm(null,null,null,{_gdate:addDays(today(),-1),_kind:"single"});
  else if(a==="tour"){impText="";impOpts={...impOpts,prod:"",crew:[]};openImport()}
  else if(a==="multi")openVenuePicker();
});

/* ---------- 1) Erste Schritte ---------- */
function starterSteps(){
  const p=typeof myProfile!=="undefined"&&myProfile||{};
  return [
    {k:"gig",done:state.venues.some(v=>(v.gigs||[]).length),t:stT("Ersten Einsatz eintragen","Add your first show")},
    {k:"profile",done:!!(p.avatar_url&&(p.trades||[]).length),t:stT("Profilbild & Gewerk","Profile picture & trade")},
    {k:"crew",done:typeof acceptedFriends==="function"&&acceptedFriends().length>=3,t:stT(`Finde 3 Kollegen (${Math.min(3,typeof acceptedFriends==="function"?acceptedFriends().length:0)}/3)`,`Find 3 colleagues (${Math.min(3,typeof acceptedFriends==="function"?acceptedFriends().length:0)}/3)`)},
    {k:"help",done:!!lsGet("vt-help-"+state.user.id,null),t:stT("Anleitung ansehen (Einstellungen)","Read the guide (settings)")}
  ];
}
let _stOpen=null;
function renderStarter(){
  let el=document.getElementById("starter");
  if(!el){const host=document.getElementById("view-map");if(!host)return;el=document.createElement("div");el.id="starter";el.setAttribute("data-noi18n","");host.appendChild(el)}
  if(!state.user||!window._dataLoaded){el.hidden=true;return}
  const key="vt-starter-"+state.user.id;const st=lsGet(key,{});
  const steps=starterSteps(),n=steps.filter(s=>s.done).length;
  if(st.off||st.done){el.hidden=true;return}
  if(!st.seen&&steps.every(s=>s.done||s.k==="help")){lsSet(key,{...st,done:1});el.hidden=true;return} // war schon alles erledigt: gar nicht erst zeigen
  if(!st.seen)lsSet(key,{...st,seen:1});
  if(n===steps.length){ // gerade alles erledigt: kurz feiern, dann weg
    lsSet(key,{...st,done:1});el.hidden=false;el.className="starter done";el.innerHTML=`🎉 ${stT("Alles erledigt – viel Spaß!","All done – have fun!")}`;setTimeout(()=>{el.hidden=true},5000);return}
  if(_stOpen===null)_stOpen=st.open!==0;
  el.hidden=false;el.className="starter"+(_stOpen?" open":"")+(document.getElementById("curTour")?.classList.contains("on")?" low":"");
  el.innerHTML=`<button type="button" class="sthead" data-st="toggle"><span>🚀 ${stT("Erste Schritte","First steps")}</span><b>${n}/${steps.length}</b><span class="caret">▾</span></button>
    ${_stOpen?`<div class="stlist">${steps.map(s=>`<button type="button" class="stitem ${s.done?"ok":""}" data-st="${s.k}"><i>${s.done?"✓":""}</i><span>${esc(s.t)}</span>${s.done?"":"›"}</button>`).join("")}
      <button type="button" class="stoff" data-st="off">${stT("Ausblenden","Hide")}</button></div>`:""}`;
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-st]");if(!b)return;const a=b.dataset.st;const key="vt-starter-"+state.user.id;
  if(a==="toggle"){_stOpen=!_stOpen;lsSet(key,{...lsGet(key,{}),open:_stOpen?1:0});renderStarter();return}
  if(a==="off"){lsSet(key,{...lsGet(key,{}),off:1});renderStarter();toast(stT("Die Anleitung findest du in den Einstellungen","The guide is in the settings"));return}
  if(b.classList.contains("ok"))return;
  if(a==="gig")openAddMenu();
  else if(a==="tour"){impText="";impOpts={...impOpts,prod:"",crew:[]};openImport()}
  else if(a==="profile"){openProfile(state.user.id);setTimeout(()=>{if(typeof openProfileEdit==="function"&&myProfile)openProfileEdit()},900)}
  else if(a==="friend")showInviteQR();
  else if(a==="crew")openFriends();
  else if(a==="help"){document.getElementById("settingsBtn").click();setTimeout(()=>{const h=document.querySelector('[data-act="openHelp"]');if(h){h.scrollIntoView({block:"center"});h.classList.add("sthl")}},350)}
});

/* ---------- 3) Tipps beim ersten Mal ---------- */
function tipOnce(key,target,de,en,place){
  if(!state.user||state.venues.length>=15)return;            // erfahrene Nutzer nicht stören
  if(document.getElementById("onboard")?.classList.contains("on"))return;
  const k="vt-tip-"+key+"-"+state.user.id;if(lsGet(k,null))return;
  const t=typeof target==="string"?document.querySelector(target):target;if(!t||!t.getClientRects().length)return;
  lsSet(k,1);
  document.querySelectorAll(".tipbub").forEach(x=>x.remove());
  const r=t.getBoundingClientRect(),b=document.createElement("div");b.className="tipbub "+(place||"below");b.setAttribute("data-noi18n","");
  b.innerHTML=`<span>💡 ${esc(ST_EN()?en:de)}</span><button type="button" aria-label="OK">OK</button>`;document.body.appendChild(b);
  const bw=Math.min(300,innerWidth-24);b.style.width=bw+"px";
  const cx=Math.max(12,Math.min(innerWidth-bw-12,r.left+r.width/2-bw/2));b.style.left=cx+"px";
  b.style.setProperty("--ax",(r.left+r.width/2-cx)+"px");
  if(place==="above")b.style.bottom=(innerHeight-r.top+12)+"px";else b.style.top=(r.bottom+12)+"px";
  const close=()=>{b.classList.add("bye");setTimeout(()=>b.remove(),250);document.removeEventListener("pointerdown",close,true)};
  setTimeout(()=>document.addEventListener("pointerdown",close,true),400);setTimeout(close,12000);
}
function tipsForTab(t){setTimeout(()=>{
  if(t==="venues"&&state.venues.length)tipOnce("venues","#venueStats","Hier siehst du alle deine Venues. Tippe eine an, um ihre Einsätze zu sehen – neue Einsätze und ganze Touren trägst du über das lila + ein.","All your venues are here. Tap one to see its shows – add new shows and whole tours with the purple +.");
  else if(t==="friends")tipOnce("friends","#feed","Hier siehst du, wo deine Freunde in den letzten 10 Tagen gearbeitet haben – und ihre neuen Errungenschaften.","See where your friends worked in the last 10 days – and their new achievements.");
  else if(t==="map"&&!state.venues.some(v=>(v.gigs||[]).length))tipOnce("fab","#fab","Tippe hier, um deinen ersten Einsatz einzutragen.","Tap here to add your first show.","above");
},700)}

/* ---------- 4) Profil-Fortschritt ---------- */
function profileProgressHtml(p){
  const f=[[!!p.avatar_url,stT("Profilbild","Picture")],[(p.trades||[]).length>0,stT("Gewerk","Trade")],[(p.quals||[]).length>0,stT("Qualifikationen","Qualifications")],
    [!!p.hometown,stT("Herkunft","Hometown")],[!!p.bio,stT("Über mich","About me")],[!!p.employment,stT("Beschäftigung","Employment")]];
  const n=f.filter(x=>x[0]).length;if(n===f.length)return "";const pct=Math.round(n/f.length*100);
  return `<button type="button" class="pprog" data-act="editProfile" data-noi18n><span class="pptop"><b>${stT(`Profil zu ${pct} % fertig`,`Profile ${pct}% complete`)}</b><small>${stT("Ergänzen","Complete")} ›</small></span>
    <span class="ppbar"><span style="width:${pct}%"></span></span><small class="ppmiss">${stT("Es fehlt","Missing")}: ${f.filter(x=>!x[0]).map(x=>x[1]).join(", ")}</small></button>`;
}
