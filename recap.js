/* Venue Tracker – Jahresrückblick („Dein Jahr“) */
const RC_EN=()=>typeof LANG!=="undefined"&&LANG==="en";
const RC_MONTHS_DE=["Jan","Feb","Mär","Apr","Mai","Jun","Jul","Aug","Sep","Okt","Nov","Dez"];
const RC_MONTHS_EN=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const RC_MONTHS_LONG_DE=["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
const RC_MONTHS_LONG_EN=["January","February","March","April","May","June","July","August","September","October","November","December"];
const rcCountry=c=>(RC_EN()&&typeof COUNTRY_EN!=="undefined"&&COUNTRY_EN[c])||c;
const rcNum=n=>Number(n).toLocaleString(RC_EN()?"en-GB":"de-DE");

/* Freischaltung: das laufende Jahr ab 25. Dezember, abgeschlossene Jahre immer.
   Die große Karte erscheint vom 25.12. bis Ende Februar. */
const RC_OPEN_MD="12-25";
function rcIsAdmin(){return typeof ADMIN_ID!=="undefined"&&state.user&&state.user.id===ADMIN_ID}
function recapYearsAll(){const ys=new Set();const t=today();
  for(const v of state.venues)for(const g of (v.gigs||[]))if(g.date&&g.date<=t)ys.add(g.date.slice(0,4));
  return [...ys].sort().reverse();
}
function recapYears(){const t=today(),cur=t.slice(0,4);const open=t.slice(5)>=RC_OPEN_MD;
  return recapYearsAll().filter(y=>y<cur||(y===cur&&(open||rcIsAdmin())));
}
function recapDefaultYear(){const ys=recapYears();return ys[0]||today().slice(0,4)}
function recapSeason(){const t=today(),md=t.slice(5);const y=md>=RC_OPEN_MD?t.slice(0,4):(md<="02-29"?String(+t.slice(0,4)-1):null);
  return y&&recapYears().includes(y)?y:null}
/* Eintrag im Profil/Einstellungen: groß in der Rückblick-Zeit, sonst klein für frühere Jahre */
function recapEntryHtml(){
  const en=RC_EN();const s=recapSeason();const ys=recapYears();if(!ys.length)return "";
  if(s)return `<button class="rc-entry" data-act="openRecap">${ic("star")}<span><b>${en?"Your year":"Dein Jahr"} ${s}</b><small>${en?"View & share your year in review":"Jahresrückblick ansehen &amp; teilen"}</small></span>›</button>`;
  const cur=today().slice(0,4);const pre=rcIsAdmin()&&ys[0]===cur;
  return `<button class="rc-entry small" data-act="openRecap">${ic("star")}<span><b>${en?"Years in review":"Jahresrückblicke"}${pre?" (Vorschau)":""}</b><small>${en?`${cur} unlocks on 25 December`:`${cur} gibt's ab 25. Dezember`}</small></span>›</button>`;
}
/* Einmaliger Hinweis beim ersten Öffnen ab dem 25.12. */
function maybeRecapPopup(){
  if(!state.user)return;const s=recapSeason();if(!s)return;const k=`vt-recap-seen-${state.user.id}-${s}`;
  try{if(localStorage.getItem(k))return}catch(_){return}
  const t=setInterval(()=>{if(!state.venues.length)return;clearInterval(t);
    if(!recapData(s).gigs.length||document.querySelector(".sheet.on")||document.getElementById("onboard")?.classList.contains("on"))return;
    try{localStorage.setItem(k,"1")}catch(_){}
    const en=RC_EN();
    openSheet(en?`Your year ${s} is here`:`Dein Jahr ${s} ist da`,`<div class="rc-pop">${ic("star")}<p>${en?`Shows, kilometres, venue of the year and your crew – your ${s} in review.`:`Shows, Kilometer, Halle des Jahres und deine Crew – dein ${s} im Rückblick.`}</p>
      <div class="formbtns"><button class="btn" data-act="fbCancel">${en?"Later":"Später"}</button><button class="btn v" data-act="openRecap">${en?"Show me":"Ansehen"}</button></div></div>`,"form");
  },800);setTimeout(()=>clearInterval(t),20000);
}
function recapData(year){
  const t=today();const gigs=[];
  for(const v of state.venues)for(const g of (v.gigs||[]))if(g.date&&g.date.startsWith(year)&&g.date<=t)gigs.push({...g,v});
  gigs.sort((a,b)=>a.date.localeCompare(b.date));
  const cnt=(arr,key)=>{const m=new Map();for(const x of arr){const k=key(x);if(!k)continue;m.set(k,(m.get(k)||0)+1)}return [...m.entries()].sort((a,b)=>b[1]-a[1])};
  const venues=cnt(gigs,g=>g.v.id).map(([id,n])=>({v:state.venues.find(x=>x.id===id),n}));
  const cities=cnt(gigs,g=>g.v.city&&(g.v.city+"|"+(g.v.country||""))).map(([k,n])=>({city:k.split("|")[0],country:k.split("|")[1],n}));
  const countries=cnt(gigs,g=>g.v.country).map(([c,n])=>({c,n}));
  const prods=cnt(gigs,g=>(g.production||"").trim()).map(([p,n])=>{const gs=gigs.filter(g=>(g.production||"").trim()===p);return {p,n,first:gs[0].date,last:gs[gs.length-1].date,tour:gs.some(g=>g.kind!=="single")&&n>1}});
  const crewMap=new Map();for(const g of gigs)for(const c of (g.with||[])){const e=crewMap.get(c.id)||{id:c.id,name:c.name,n:0};e.n++;crewMap.set(c.id,e)}
  const crew=[...crewMap.values()].sort((a,b)=>b.n-a.n);
  const months=Array(12).fill(0);for(const g of gigs)months[+g.date.slice(5,7)-1]++;
  // Kilometer: Luftlinie von Show zu Show
  let km=0;const route=[];for(const g of gigs){if(g.v.lat==null||!isFinite(g.v.lat))continue;const p={lat:+g.v.lat,lng:+g.v.lng};
    const last=route[route.length-1];if(last){const d=distKm(last,p);if(d>0.2)km+=d}route.push(p)}
  // Längste Serie aufeinanderfolgender Show-Tage
  const days=[...new Set(gigs.map(g=>g.date))].sort();let streak=days.length?1:0,run=1;
  for(let i=1;i<days.length;i++){run=addDays(days[i-1],1)===days[i]?run+1:1;streak=Math.max(streak,run)}
  const newVenues=state.venues.filter(v=>{const ds=(v.gigs||[]).map(g=>g.date).filter(Boolean).sort();return ds.length&&ds[0].startsWith(year)&&ds[0]<=t}).length;
  return {year,gigs,venues,cities,countries,prods,crew,months,km:Math.round(km),route,streak,showDays:days.length,newVenues,
    first:gigs[0],last:gigs[gigs.length-1]};
}
function rcKmCompare(km){
  const en=RC_EN();
  if(km>=4000){const x=km/40075;return en?`That's ${x>=1?x.toFixed(1).replace(".0","")+"×":Math.round(x*100)+" %"} around the earth.`:`Das ist ${x>=1?x.toLocaleString("de-DE",{maximumFractionDigits:1})+"-mal":Math.round(x*100)+" %"} um die Erde.`}
  if(km>=600){const x=Math.round(km/612);return en?`That's Hamburg ↔ Munich ${x}×.`:`Das ist ${x}-mal Hamburg–München.`}
  return en?"As the crow flies between your shows.":"Luftlinie zwischen deinen Shows.";
}

/* Karte der Route als SVG (ohne Kacheln, funktioniert offline) */
function rcRouteSvg(route,w,h){
  if(!route.length)return "";
  const pts=route.map(p=>[p.lng,Math.log(Math.tan(Math.PI/4+p.lat*Math.PI/360))*180/Math.PI]);
  let x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1]));
  const minSpan=4;if(x1-x0<minSpan){const c=(x0+x1)/2;x0=c-minSpan/2;x1=c+minSpan/2}if(y1-y0<minSpan){const c=(y0+y1)/2;y0=c-minSpan/2;y1=c+minSpan/2}
  const pad=24,s=Math.min((w-2*pad)/(x1-x0),(h-2*pad)/(y1-y0));const ox=(w-(x1-x0)*s)/2,oy=(h-(y1-y0)*s)/2;
  const P=pts.map(([x,y])=>[ox+(x-x0)*s,h-(oy+(y-y0)*s)]);
  const uniq=[];P.forEach(p=>{if(!uniq.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<2))uniq.push(p)});
  return `<svg viewBox="0 0 ${w} ${h}" class="rc-route"><polyline points="${P.map(p=>p.map(n=>n.toFixed(1)).join(",")).join(" ")}" fill="none" stroke="#b48cff" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".55"/>
    ${uniq.map(p=>`<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5" fill="#fff" stroke="#7b3fd1" stroke-width="2.5"/>`).join("")}</svg>`;
}

/* ---------- Story-Ansicht ---------- */
let rcState=null;
function openRecap(year){
  const ys=recapYears();if(!ys.length){toast(RC_EN()?"No shows entered yet":"Noch keine Einsätze eingetragen");return}
  year=year||recapDefaultYear();const d=recapData(year);
  if(!d.gigs.length){toast(RC_EN()?`No shows in ${year} yet`:`${year} noch keine Einsätze`);return}
  const en=RC_EN(),M=en?RC_MONTHS_EN:RC_MONTHS_DE,ML=en?RC_MONTHS_LONG_EN:RC_MONTHS_LONG_DE;
  const slides=[];
  // 1 Intro
  slides.push(`<div class="rc-kicker">${en?"Your year":"Dein Jahr"}</div><div class="rc-year">${year}</div>
    <div class="rc-big">${rcNum(d.gigs.length)}</div><div class="rc-lbl">${en?(d.gigs.length===1?"show":"shows"):(d.gigs.length===1?"Show":"Shows")}</div>
    <div class="rc-row3"><div><b>${d.venues.length}</b><span>Venues</span></div><div><b>${d.cities.length}</b><span>${en?"Cities":"Städte"}</span></div><div><b>${d.countries.length}</b><span>${en?"Countries":"Länder"}</span></div></div>
    <div class="rc-hint">${en?"Tap to continue":"Tippen zum Weiterblättern"} →</div>`);
  // 2 Kilometer + Route
  if(d.route.length>1)slides.push(`<div class="rc-kicker">${en?"On the road":"Unterwegs"}</div>
    <div class="rc-big">${rcNum(d.km)}<small> km</small></div><div class="rc-lbl">${rcKmCompare(d.km)}</div>
    ${rcRouteSvg(d.route,320,260)}
    <div class="rc-sub">${d.countries.map(c=>esc(rcCountry(c.c))).join(" · ")}</div>`);
  // 3 Top-Venue & Städte
  const tv=d.venues[0];
  slides.push(`<div class="rc-kicker">${en?"Your venue of the year":"Deine Halle des Jahres"}</div>
    <div class="rc-name">${esc(tv.v?tv.v.name:"?")}</div><div class="rc-lbl">${esc(tv.v?tv.v.city:"")} · ${tv.n}×</div>
    <div class="rc-list">${d.cities.slice(0,5).map((c,i)=>`<div class="rc-li"><span class="rc-n">${i+1}</span><span class="rc-t">${esc(c.city)}<small>${esc(rcCountry(c.country))}</small></span><b>${c.n}×</b></div>`).join("")}</div>
    ${d.newVenues?`<div class="rc-sub">${en?`${d.newVenues} venue${d.newVenues>1?"s":""} played for the first time`:`${d.newVenues} Halle${d.newVenues>1?"n":""} zum ersten Mal bespielt`}</div>`:""}`);
  // 4 Produktionen
  if(d.prods.length)slides.push(`<div class="rc-kicker">${en?"Productions":"Produktionen"}</div>
    <div class="rc-big">${d.prods.length}</div><div class="rc-lbl">${en?(d.prods.length===1?"production":"productions"):(d.prods.length===1?"Produktion":"Produktionen")}${d.prods.filter(p=>p.tour).length?` · ${d.prods.filter(p=>p.tour).length} ${en?"tour(s)":(d.prods.filter(p=>p.tour).length===1?"Tour":"Touren")}`:""}</div>
    <div class="rc-list">${d.prods.slice(0,6).map(p=>`<div class="rc-li"><span class="rc-t">${esc(p.p)}<small>${fmtRange(p.first,p.last)}</small></span><b>${p.n}×</b></div>`).join("")}</div>`);
  // 5 Crew
  if(d.crew.length)slides.push(`<div class="rc-kicker">${en?"Your crew":"Deine Crew"}</div>
    <div class="rc-name">${esc(d.crew[0].name)}</div><div class="rc-lbl">${en?`was with you the most – ${d.crew[0].n} shows together`:`war am häufigsten mit dabei – ${d.crew[0].n} Shows zusammen`}</div>
    <div class="rc-list">${d.crew.slice(1,6).map(c=>`<div class="rc-li"><span class="rc-t">${esc(c.name)}</span><b>${c.n}×</b></div>`).join("")}</div>`);
  // 6 Monate + Serie
  const mx=Math.max(...d.months),bm=d.months.indexOf(mx);
  slides.push(`<div class="rc-kicker">${en?"Your busiest month":"Dein stärkster Monat"}</div>
    <div class="rc-name">${ML[bm]}</div><div class="rc-lbl">${mx} ${en?"shows":"Shows"}</div>
    <div class="rc-bars">${d.months.map((n,i)=>`<div class="rc-bar ${i===bm?"top":""}"><i style="height:${mx?Math.max(3,n/mx*100):3}%"></i><span>${M[i].slice(0,1)}</span></div>`).join("")}</div>
    <div class="rc-row3"><div><b>${d.showDays}</b><span>${en?"show days":"Show-Tage"}</span></div><div><b>${d.streak}</b><span>${en?"days in a row":"Tage am Stück"}</span></div></div>`);
  // 7 Zusammenfassung + Teilen
  slides.push(`<div class="rc-kicker">${year} ${en?"in a nutshell":"auf einen Blick"}</div>
    <div class="rc-sum">
      <div><b>${rcNum(d.gigs.length)}</b><span>Shows</span></div><div><b>${d.venues.length}</b><span>Venues</span></div>
      <div><b>${d.countries.length}</b><span>${en?"Countries":"Länder"}</span></div><div><b>${rcNum(d.km)}</b><span>km</span></div>
    </div>
    <div class="rc-list">
      <div class="rc-li"><span class="rc-t">${en?"Venue of the year":"Halle des Jahres"}<small>${esc(tv.v?tv.v.name:"")}</small></span></div>
      ${d.prods[0]?`<div class="rc-li"><span class="rc-t">${en?"Most shows":"Meiste Shows"}<small>${esc(d.prods[0].p)}</small></span></div>`:""}
      ${d.crew[0]?`<div class="rc-li"><span class="rc-t">${en?"Top crew":"Top-Kollege"}<small>${esc(d.crew[0].name)}</small></span></div>`:""}
    </div>
    <button class="btn v rc-share" data-rc="story">${ic("camera")} ${en?"Share to story":"Für Story teilen"}</button>
    <button class="btn rc-share rc-share2" data-rc="share">${en?"Share as post (4:5)":"Als Post teilen (4:5)"}</button>
    ${recapYears().length>1?`<div class="rc-years">${recapYears().map(y=>`<button class="${y===year?"on":""}" data-rcy="${y}">${y}</button>`).join("")}</div>`:""}`);
  rcState={year,d,slides,i:0};
  let el=document.getElementById("recap");if(!el){el=document.createElement("div");el.id="recap";el.setAttribute("data-noi18n","");document.body.appendChild(el)}
  el.innerHTML=`<div class="rc-prog">${slides.map(()=>"<i><b></b></i>").join("")}</div><button class="rc-x" data-rc="close" aria-label="close">${ic("x")}</button>
    <div class="rc-slide"></div><div class="rc-tapl" data-rc="prev"></div><div class="rc-tapr" data-rc="next"></div>`;
  el.classList.add("on");rcShow(0);
}
function rcShow(i){const el=document.getElementById("recap");if(!el||!rcState)return;
  rcState.i=Math.max(0,Math.min(rcState.slides.length-1,i));
  const s=el.querySelector(".rc-slide");s.innerHTML=rcState.slides[rcState.i];s.classList.remove("rc-anim");void s.offsetWidth;s.classList.add("rc-anim");
  el.querySelectorAll(".rc-prog i").forEach((b,k)=>b.classList.toggle("done",k<=rcState.i));
  el.classList.toggle("last",rcState.i===rcState.slides.length-1);
}
function closeRecap(){const el=document.getElementById("recap");if(el)el.classList.remove("on");rcState=null}
document.addEventListener("click",e=>{
  if(!rcState)return;const y=e.target.closest("[data-rcy]");if(y){openRecap(y.dataset.rcy);rcShow(rcState.slides.length-1);return}
  const b=e.target.closest("[data-rc]");if(!b)return;const a=b.dataset.rc;
  if(a==="close")closeRecap();else if(a==="next"){if(rcState.i<rcState.slides.length-1)rcShow(rcState.i+1)}else if(a==="prev")rcShow(rcState.i-1);
  else if(a==="share"||a==="story")rcShare(b,a==="story");
});
document.addEventListener("keydown",e=>{if(!rcState)return;if(e.key==="Escape")closeRecap();else if(e.key==="ArrowRight")rcShow(rcState.i+1);else if(e.key==="ArrowLeft")rcShow(rcState.i-1)});

/* ---------- Teilbares Bild: Story 1080×1920 (füllt den ganzen Bildschirm) oder Post 1080×1350 ---------- */
function rcCanvas(d,story){
  const en=RC_EN();const W=1080,H=story?1920:1350;const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"#1a0f2e");g.addColorStop(.55,"#2a1250");g.addColorStop(1,"#0d1824");x.fillStyle=g;x.fillRect(0,0,W,H);
  const rg=x.createRadialGradient(W*.8,H*.18,10,W*.8,H*.18,story?800:600);rg.addColorStop(0,"rgba(180,140,255,.35)");rg.addColorStop(1,"rgba(180,140,255,0)");x.fillStyle=rg;x.fillRect(0,0,W,H);
  const F="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const txt=(s,X,Y,size,color,weight,align)=>{x.font=`${weight||600} ${size}px ${F}`;x.fillStyle=color||"#fff";x.textAlign=align||"left";x.fillText(s,X,Y)};
  const fit=(s,max,size,weight)=>{x.font=`${weight||700} ${size}px ${F}`;if(x.measureText(s).width<=max)return s;while(x.measureText(s+"…").width>max&&s.length>3)s=s.slice(0,-1);return s.trim()+"…"};
  const box=(X,Y,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(X,Y,w,h,r):x.rect(X,Y,w,h)};
  // Story: oben und unten bleibt Platz für Instagrams Profilzeile und das Antwortfeld
  const top=story?170:0;
  x.save();x.translate(90,top+110);x.fillStyle="#b48cff";x.beginPath();x.arc(0,-8,22,Math.PI,0);x.lineTo(0,34);x.closePath();x.fill();x.fillStyle="#1a0f2e";x.beginPath();x.arc(0,-8,8,0,Math.PI*2);x.fill();x.restore();
  txt("Venue Tracker",130,top+122,40,"#e9ddff",700);
  txt(en?"My year":"Mein Jahr",80,top+250,56,"#cdb3ff",600);
  txt(String(d.year),74,top+(story?440:420),story?200:190,"#fff",800);
  let Y=top+(story?490:470);
  // Story: Karte mit der Route des Jahres
  if(story&&d.route&&d.route.length){const mX=60,mW=W-120,mH=360;
    x.fillStyle="rgba(255,255,255,.05)";box(mX,Y,mW,mH,32);x.fill();
    const pts=d.route.map(p=>[p.lng,Math.log(Math.tan(Math.PI/4+p.lat*Math.PI/360))*180/Math.PI]);
    let x0=Math.min(...pts.map(p=>p[0])),x1=Math.max(...pts.map(p=>p[0])),y0=Math.min(...pts.map(p=>p[1])),y1=Math.max(...pts.map(p=>p[1]));
    const ms=4;if(x1-x0<ms){const m=(x0+x1)/2;x0=m-ms/2;x1=m+ms/2}if(y1-y0<ms){const m=(y0+y1)/2;y0=m-ms/2;y1=m+ms/2}
    const pad=46,sc=Math.min((mW-2*pad)/(x1-x0),(mH-2*pad)/(y1-y0));const ox=mX+(mW-(x1-x0)*sc)/2,oy=Y+(mH-(y1-y0)*sc)/2;
    const P=pts.map(([a,b])=>[ox+(a-x0)*sc,oy+(y1-b)*sc]);
    x.save();x.strokeStyle="rgba(180,140,255,.6)";x.lineWidth=4;x.lineJoin=x.lineCap="round";x.shadowColor="rgba(180,140,255,.8)";x.shadowBlur=14;
    x.beginPath();P.forEach((p,i)=>i?x.lineTo(p[0],p[1]):x.moveTo(p[0],p[1]));x.stroke();x.restore();
    const seen=[];for(const p of P){if(seen.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<6))continue;seen.push(p);
      x.beginPath();x.arc(p[0],p[1],9,0,Math.PI*2);x.fillStyle="#fff";x.fill();x.lineWidth=5;x.strokeStyle="#7b3fd1";x.stroke()}
    Y+=mH+50}
  else if(story)Y+=40;
  // Kennzahlen 2×2
  const stats=[[rcNum(d.gigs.length),"Shows"],[String(d.venues.length),"Venues"],[String(d.countries.length),en?"Countries":"Länder"],[rcNum(d.km),en?"km on the road":"km unterwegs"]];
  const sh=story?170:160,gap=story?24:25;
  stats.forEach(([n,l],i)=>{const X=80+(i%2)*470,T=Y+Math.floor(i/2)*(sh+gap);
    x.fillStyle="rgba(255,255,255,.07)";box(X,T,440,sh,28);x.fill();
    txt(n,X+34,T+(story?102:110),story?84:84,"#fff",800);txt(l,X+36,T+(story?142:144),30,"#b9a6dc",600)});
  Y+=2*sh+gap+(story?70:80);
  // Highlights
  const hl=[];const tv=d.venues[0];
  if(tv&&tv.v)hl.push([en?"Venue of the year":"Halle des Jahres",`${tv.v.name} · ${tv.n}×`]);
  if(d.prods[0])hl.push([en?"Most shows":"Meiste Shows",`${d.prods[0].p} · ${d.prods[0].n}×`]);
  if(d.crew[0])hl.push([en?"Top crew":"Top-Kollege",`${d.crew[0].name} · ${d.crew[0].n}×`]);
  const mx=Math.max(...d.months);hl.push([en?"Busiest month":"Stärkster Monat",`${(en?RC_MONTHS_LONG_EN:RC_MONTHS_LONG_DE)[d.months.indexOf(mx)]} · ${mx} Shows`]);
  const maxY=story?H-140:H-100;
  for(const [k,v] of hl){if(Y+52>maxY)break;txt(k.toUpperCase(),80,Y,26,"#b48cff",700);txt(fit(v,920,44,700),80,Y+52,44,"#fff",700);Y+=story?98:96}
  txt(en?"Tracked with Venue Tracker":"Getrackt mit Venue Tracker",W/2,H-(story?70:48),30,"rgba(255,255,255,.55)",600,"center");
  return c;
}
async function rcShare(btn,story){
  const d=rcState&&rcState.d;if(!d)return;const en=RC_EN();
  const c=rcCanvas(d,story);const blob=await new Promise(r=>c.toBlob(r,"image/png"));
  const name=`venue-tracker-${d.year}${story?"-story":""}.png`;const file=new File([blob],name,{type:"image/png"});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:en?`My year ${d.year}`:`Mein Jahr ${d.year}`});return}}
  catch(e){if(e&&e.name==="AbortError")return}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
  toast(en?"Image saved":"Bild gespeichert");
}

if(typeof state!=="undefined"&&state.user)setTimeout(maybeRecapPopup,500);
