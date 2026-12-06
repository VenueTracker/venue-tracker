/* Venue Tracker – beendete Tour als Bild teilen (Route + Zahlen) */
function tsData(p){
  const pts=tourPts(p.gigs);const km=roadKmCached(pts)??airKm(pts);
  const cities=[...new Set(p.gigs.map(g=>g.city).filter(Boolean))];
  const countries=[...new Set(p.gigs.map(g=>g.country).filter(Boolean))];
  const venues=new Set(p.gigs.map(g=>g.vid)).size;
  const days=new Set(p.gigs.map(g=>g.date).filter(Boolean)).size;
  return {name:p.name,gigs:p.gigs,pts,km,cities,countries,venues,days,first:p.first,last:p.last,
    startCity:p.gigs.find(g=>g.city)?.city||"",endCity:[...p.gigs].reverse().find(g=>g.city)?.city||""};
}
function tsFmtRange(a,b,en){
  const f=(d,y)=>{const [Y,M,D]=d.split("-");return en?`${D}/${M}${y?"/"+Y:""}`:`${+D}.${+M}.${y?Y:""}`};
  if(!a)return "";if(a===b)return f(a,1);return `${f(a,a.slice(0,4)!==b.slice(0,4))} – ${f(b,1)}`;
}
function tsCanvas(d,story){
  const en=typeof LANG!=="undefined"&&LANG==="en";
  const W=1080,H=story?1920:1350;const c=document.createElement("canvas");c.width=W;c.height=H;const x=c.getContext("2d");
  const F="-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const txt=(s,X,Y,size,color,weight,align)=>{x.font=`${weight||600} ${size}px ${F}`;x.fillStyle=color||"#fff";x.textAlign=align||"left";x.fillText(s,X,Y)};
  const fitSize=(s,max,size,weight)=>{while(size>34){x.font=`${weight} ${size}px ${F}`;if(x.measureText(s).width<=max)break;size-=4}return size};
  const rr=(X,Y,w,h,r)=>{x.beginPath();x.roundRect?x.roundRect(X,Y,w,h,r):x.rect(X,Y,w,h)};
  // Hintergrund
  const g=x.createLinearGradient(0,0,W,H);g.addColorStop(0,"#1a0f2e");g.addColorStop(.5,"#22104a");g.addColorStop(1,"#0d1824");x.fillStyle=g;x.fillRect(0,0,W,H);
  // Kopf
  const top=story?150:80;
  x.save();x.translate(92,top+30);x.fillStyle="#b48cff";x.beginPath();x.arc(0,-8,22,Math.PI,0);x.lineTo(0,34);x.closePath();x.fill();x.fillStyle="#1a0f2e";x.beginPath();x.arc(0,-8,8,0,Math.PI*2);x.fill();x.restore();
  txt("Venue Tracker",132,top+42,38,"#e9ddff",700);
  x.font=`800 26px ${F}`;const badge=en?"TOUR COMPLETED":"TOUR GESCHAFFT";const bw=x.measureText(badge).width+44;
  x.fillStyle="rgba(180,140,255,.22)";rr(W-80-bw,top+4,bw,52,26);x.fill();txt(badge,W-80-bw/2,top+40,26,"#d9c4ff",800,"center");
  // Titel
  let Y=top+(story?200:150);
  const ts=fitSize(d.name,W-160,story?88:76,800);txt(d.name,80,Y,ts,"#fff",800);
  Y+=story?66:58;txt(tsFmtRange(d.first,d.last,en),82,Y,story?36:32,"#b9a6dc",600);
  // Karte
  const mY=Y+(story?50:36),mH=story?900:610,mX=60,mW=W-120;
  x.save();rr(mX,mY,mW,mH,36);x.clip();x.fillStyle="#141c2b";x.fillRect(mX,mY,mW,mH);
  const prj=(lng,lat)=>[lng,Math.log(Math.tan(Math.PI/4+lat*Math.PI/360))*180/Math.PI];
  const P0=d.pts.map(p=>prj(p.lng,p.lat));
  let x0=Math.min(...P0.map(p=>p[0])),x1=Math.max(...P0.map(p=>p[0])),y0=Math.min(...P0.map(p=>p[1])),y1=Math.max(...P0.map(p=>p[1]));
  const minSpan=3;if(x1-x0<minSpan){const m=(x0+x1)/2;x0=m-minSpan/2;x1=m+minSpan/2}if(y1-y0<minSpan){const m=(y0+y1)/2;y0=m-minSpan/2;y1=m+minSpan/2}
  const pad=90,s=Math.min((mW-2*pad)/(x1-x0),(mH-2*pad)/(y1-y0));const ox=mX+(mW-(x1-x0)*s)/2,oy=mY+(mH-(y1-y0)*s)/2;
  const S=([px,py])=>[ox+(px-x0)*s,mY+mH-(oy-mY+(py-y0)*s)];
  // Länder
  const geo=window._tsGeo;
  if(geo){x.lineWidth=1.6;x.strokeStyle="rgba(180,160,230,.28)";x.fillStyle="#1d2638";
    const lonMin=x0-(ox-mX)/s-2,lonMax=x1+(mX+mW-ox-(x1-x0)*s)/s+2;
    for(const f of geo.features){const gm=f.geometry;if(!gm)continue;const polys=gm.type==="Polygon"?[gm.coordinates]:gm.type==="MultiPolygon"?gm.coordinates:[];
      for(const poly of polys){const ring0=poly[0];let inb=false;for(const [lo] of ring0){if(lo>lonMin&&lo<lonMax){inb=true;break}}if(!inb)continue;
        x.beginPath();for(const ring of poly){ring.forEach(([lo,la],i)=>{la=Math.max(-85,Math.min(85,la));const [a,b]=S(prj(lo,la));i?x.lineTo(a,b):x.moveTo(a,b)});x.closePath()}x.fill("evenodd");x.stroke()}}}
  // Route
  const P=P0.map(S);
  if(P.length>1){x.lineJoin="round";x.lineCap="round";
    x.strokeStyle="rgba(180,140,255,.25)";x.lineWidth=16;x.beginPath();P.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke();
    const lg=x.createLinearGradient(P[0][0],P[0][1],P[P.length-1][0],P[P.length-1][1]);lg.addColorStop(0,"#8f5bff");lg.addColorStop(1,"#e0b3ff");
    x.strokeStyle=lg;x.lineWidth=6;x.beginPath();P.forEach((p,i)=>i?x.lineTo(...p):x.moveTo(...p));x.stroke()}
  const uniq=[];P.forEach(p=>{if(!uniq.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<6))uniq.push(p)});
  uniq.forEach(p=>{x.fillStyle="#fff";x.strokeStyle="#7b3fd1";x.lineWidth=5;x.beginPath();x.arc(p[0],p[1],10,0,Math.PI*2);x.fill();x.stroke()});
  if(P.length){const flag=(p,label,col)=>{x.fillStyle=col;x.beginPath();x.arc(p[0],p[1],17,0,Math.PI*2);x.fill();x.strokeStyle="#fff";x.lineWidth=5;x.stroke();
      if(!label)return;x.font=`700 28px ${F}`;const w=x.measureText(label).width+28;let lx=Math.min(Math.max(p[0]-w/2,mX+16),mX+mW-16-w),ly=p[1]-64;if(ly<mY+14)ly=p[1]+28;
      x.fillStyle="rgba(13,18,30,.85)";rr(lx,ly,w,44,22);x.fill();txt(label,lx+w/2,ly+31,28,"#fff",700,"center")};
    const sameEnd=Math.hypot(P[0][0]-P[P.length-1][0],P[0][1]-P[P.length-1][1])<6;
    flag(P[P.length-1],"","#e0b3ff");flag(P[0],"","#8f5bff")}
  x.restore();
  // Zahlen
  Y=mY+mH+(story?70:44);
  const nf=n=>n.toLocaleString(en?"en-GB":"de-DE");
  const stats=[[nf(d.gigs.length),"Shows"],[nf(d.cities.length),en?"Cities":"Städte"],[nf(d.countries.length),en?"Countries":"Länder"],[nf(d.km),"km"]];
  const bw4=(W-120-3*20)/4,bh=story?190:170;
  stats.forEach(([n,l],i)=>{const X=60+i*(bw4+20);x.fillStyle="rgba(255,255,255,.07)";rr(X,Y,bw4,bh,28);x.fill();
    const sz=fitSize(n,bw4-30,story?76:68,800);txt(n,X+bw4/2,Y+(story?105:95),sz,"#fff",800,"center");txt(l,X+bw4/2,Y+(story?152:138),28,"#b9a6dc",600,"center")});
  if(story){Y+=bh+90;txt(en?`${d.venues} venues · ${d.days} show days`:`${d.venues} Venues · ${d.days} Showtage`,W/2,Y,40,"#e9ddff",700,"center")}
  if(!story){Y+=bh+66;txt(en?`${d.venues} venues · ${d.days} show days`:`${d.venues} Venues · ${d.days} Showtage`,W/2,Y,34,"#e9ddff",700,"center")}
  txt(en?"Tracked with Venue Tracker":"Getrackt mit Venue Tracker",W/2,H-(story?110:46),30,"rgba(255,255,255,.6)",600,"center");
  return c;
}
function tsCanShare(p){return !!(p&&p.isTour&&tourPts(p.gigs).length>=2)}
function tsButtonsHtml(name){const en=typeof LANG!=="undefined"&&LANG==="en";
  return `<div class="formbtns tsbtns" data-noi18n><button type="button" class="btn v" data-ts="post" data-p="${esc(name)}">${ic("share")} ${en?"Share as post":"Als Post teilen"}</button><button type="button" class="btn v" data-ts="story" data-p="${esc(name)}">${ic("share")} ${en?"Share as story":"Als Story teilen"}</button></div>`}
/* Nach „Tour vorbei“: kurz feiern und Teilen anbieten */
function tsCongrats(name){
  const p=allProductions().find(x=>x.name===name);if(!tsCanShare(p))return false;const en=typeof LANG!=="undefined"&&LANG==="en";
  const d=tsData(p);
  openSheet(en?"Tour completed! 🎉":"Tour geschafft! 🎉",`<div class="tscongrats" data-noi18n>
    <p><b>${esc(p.name)}</b><br>${d.gigs.length} Shows · ${d.cities.length} ${en?"cities":"Städte"} · ${d.countries.length} ${en?"countries":"Länder"} · ${d.km.toLocaleString(en?"en-GB":"de-DE")} km</p>
    <p class="tshint">${en?"Share your tour route as an image – e.g. on Instagram:":"Teil deine Tourroute als Bild – z. B. auf Instagram:"}</p>
    ${tsButtonsHtml(p.name)}
    <div class="formbtns"><button type="button" class="btn" data-ts="close">${en?"Not now":"Jetzt nicht"}</button></div></div>`,"form");
  return true;
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-ts]");if(!b)return;
  if(b.dataset.ts==="close"){closeSheet();return}
  const old=b.innerHTML;b.disabled=true;b.textContent="…";
  tsShare(b.dataset.p,b.dataset.ts==="story").finally(()=>{b.disabled=false;b.innerHTML=old});
});
async function tsShare(prodName,story){
  const p=allProductions().find(x=>x.name===prodName);if(!p)return;const en=typeof LANG!=="undefined"&&LANG==="en";
  if(!window._tsGeo&&typeof atlasLayer!=="undefined"&&atlasLayer)window._tsGeo=atlasLayer.toGeoJSON();
  if(!window._tsGeo&&typeof topojson!=="undefined"){try{const t=await (await fetch("https://cdn.jsdelivr.net/npm/world-atlas@2/countries-50m.json")).json();window._tsGeo=topojson.feature(t,t.objects.countries)}catch(_){}}
  const d=tsData(p);if(d.pts.length>1&&roadKmCached(d.pts)==null){try{d.km=await roadKm(d.pts)}catch(_){}}
  const c=tsCanvas(d,story);const blob=await new Promise(r=>c.toBlob(r,"image/png"));
  const name=`tour-${p.name.replace(/[^\w\-]+/g,"-").toLowerCase()}.png`;const file=new File([blob],name,{type:"image/png"});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:p.name});return}}
  catch(e){if(e&&e.name==="AbortError")return}
  const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500);
  toast(en?"Image saved":"Bild gespeichert");
}
