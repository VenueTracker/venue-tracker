/* Venue Tracker – Tourplan als PDF oder Foto einlesen
   PDF: Text mit pdf.js auslesen (Spalten bleiben getrennt). Foto: Texterkennung mit Tesseract (Deutsch + Englisch).
   Daraus werden die Termin-Zeilen gefiltert (freie Tage, Reise, Aufbau, Proben … fallen weg) und in „Vergangene Tour hinzufügen“ übernommen. */
const TP_PDFJS="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const TP_PDFJS_WORKER="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const TP_TESS="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
const TP_XLSX="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
const tpT=(de,en)=>typeof LANG!=="undefined"&&LANG==="en"?en:de;
const tpLoading={};
function tpLoad(src){
  if(tpLoading[src])return tpLoading[src];
  return tpLoading[src]=new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.async=true;
    s.onload=()=>res();s.onerror=()=>{delete tpLoading[src];s.remove();rej(new Error("offline"))};document.head.appendChild(s)})}

/* PDF → Zeilen: Textstücke nach Höhe gruppieren, Spalten mit „ | “ trennen */
async function tpPdfLines(file){
  await tpLoad(TP_PDFJS);const lib=window.pdfjsLib;lib.GlobalWorkerOptions.workerSrc=TP_PDFJS_WORKER;
  const pdf=await lib.getDocument({data:await file.arrayBuffer()}).promise;const out=[];const words=[];let yOff=0;
  tpPdfLines.pages=pdf.numPages;
  for(let p=1;p<=Math.min(pdf.numPages,30);p++){
    const page=await pdf.getPage(p);const tc=await page.getTextContent();
    const items=tc.items.filter(it=>it.str&&it.str.trim()).map(it=>({s:it.str,x:it.transform[4],y:it.transform[5],w:it.width||0,h:Math.abs(it.transform[3])||10}));
    items.sort((a,b)=>b.y-a.y||a.x-b.x);
    // Wörter mit Position sammeln (für Kalender-Layouts: Monat als Überschrift, „1 THU …“)
    const ph=page.getViewport({scale:1}).height;
    for(const it of items){const parts=it.s.split(/(\s+)/);let cx=it.x;const cw=it.w/Math.max(1,it.s.length);
      for(const pt of parts){if(pt.trim())words.push({t:pt.trim(),x0:cx,x1:cx+pt.length*cw,y0:yOff+ph-it.y-it.h,y1:yOff+ph-it.y});cx+=pt.length*cw}}
    yOff+=ph+20;
    const rows=[];for(const it of items){const r=rows.find(r=>Math.abs(r.y-it.y)<=Math.max(2.5,it.h*.35));if(r)r.items.push(it);else rows.push({y:it.y,items:[it]})}
    for(const r of rows){r.items.sort((a,b)=>a.x-b.x);let line="",end=null;
      for(const it of r.items){if(end!=null){const gap=it.x-end;line+=gap>Math.max(12,it.h*1.2)?" | ":(gap>1?" ":"")}line+=it.s;end=it.x+it.w}
      out.push(line.replace(/\s+/g," ").trim())}
  }
  try{const cal=await tpCalendarLines(words,null);if(cal)return cal}catch(e){console.warn(e)}
  // kaum Text gefunden → eingescanntes PDF: Seiten als Bild rendern und Text erkennen
  if(out.join("").replace(/\s/g,"").length<40){tpPdfLines.scanned=true;out.length=0;
    for(let p=1;p<=Math.min(pdf.numPages,6);p++){
      const page=await pdf.getPage(p);const vp=page.getViewport({scale:2.2});const cv=document.createElement("canvas");cv.width=vp.width;cv.height=vp.height;
      await page.render({canvasContext:cv.getContext("2d"),viewport:vp}).promise;
      out.push(...await tpImageLines(cv,tpPdfLines.onProgress?(x,st)=>tpPdfLines.onProgress(x,st,p,Math.min(pdf.numPages,6)):null))}}
  return out;
}
/* Foto → Zeilen: Texterkennung */
async function tpImageLines(file,onProgress){
  await tpLoad(TP_TESS);
  const img=await tpPrep(file);
  const worker=await Tesseract.createWorker(["deu","eng"],1,{logger:m=>{if(!onProgress)return;
    if(m.status==="recognizing text")onProgress(Math.round(m.progress*100),"rec");else if(/load|init/i.test(m.status||""))onProgress(Math.round((m.progress||0)*100),"load")}});
  try{const {data}=await worker.recognize(img,{},{text:true,blocks:true});
    // Kalender-Layout (Monat als Überschrift, Zeilen „1 TUE …“, oft zwei Monate nebeneinander)
    const words=tpWords(data);
    // Wochentag-Spalte nochmal einzeln lesen (als ein Block): die kleinen „1 THU“ werden so viel zuverlässiger erkannt
    const ocrCol=async r=>{const c=document.createElement("canvas");c.width=Math.max(1,Math.round(r.w));c.height=Math.max(1,Math.round(r.h));
      c.getContext("2d").drawImage(img,r.x,r.y,r.w,r.h,0,0,c.width,c.height);
      try{await worker.setParameters({tessedit_pageseg_mode:"6"})}catch(_){}
      const {data:d2}=await worker.recognize(c,{},{text:true,blocks:true});
      return tpWords(d2).map(w=>({...w,x0:w.x0+r.x,x1:w.x1+r.x,y0:w.y0+r.y,y1:w.y1+r.y}))};
    let cal=null;try{cal=await tpCalendarLines(words,ocrCol)}catch(e){console.warn(e)}
    if(cal)return cal;
    const lines=data.lines&&data.lines.length?data.lines.map(l=>l.text):tpLinesFromWords(words)||String(data.text||"").split("\n");
    return lines.map(tpCleanOcr)}
  finally{worker.terminate()}
}
/* Bild für die Texterkennung vorbereiten: dunkler Hintergrund → umdrehen (helle Schrift auf Schwarz liest Tesseract schlecht),
   Graustufen, mehr Kontrast, kleine Bilder vergrößern */
async function tpPrep(src){
  let bmp=src,w,h;
  if(!(src instanceof HTMLCanvasElement)){try{bmp=await createImageBitmap(src)}catch(_){
    bmp=await new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=rej;im.src=URL.createObjectURL(src)})}}
  w=bmp.width;h=bmp.height;
  // erst Helligkeit messen (kleine Kopie)
  const t=document.createElement("canvas");t.width=Math.max(1,Math.round(w/8));t.height=Math.max(1,Math.round(h/8));const tx=t.getContext("2d",{willReadFrequently:true});tx.drawImage(bmp,0,0,t.width,t.height);
  const td=tx.getImageData(0,0,t.width,t.height).data;let sum=0;for(let i=0;i<td.length;i+=4)sum+=.299*td[i]+.587*td[i+1]+.114*td[i+2];
  const dark=sum/(td.length/4)<115;
  // helles Bild: nur Graustufen (Vergrößern/Kontrast verschlechtert hier die Erkennung); dunkles Bild: umdrehen, Kontrast strecken, vergrößern
  const sc=dark?Math.max(1,Math.min(2,1900/w,Math.sqrt(14e6/(w*h)))):(w<600?2:1);
  const c=document.createElement("canvas");c.width=Math.round(w*sc);c.height=Math.round(h*sc);const x=c.getContext("2d",{willReadFrequently:true});
  x.imageSmoothingQuality="high";x.drawImage(bmp,0,0,c.width,c.height);
  const id=x.getImageData(0,0,c.width,c.height),d=id.data;const L=new Uint8ClampedArray(d.length/4);const hist=new Uint32Array(256);
  for(let i=0,j=0;i<d.length;i+=4,j++){let l=.299*d[i]+.587*d[i+1]+.114*d[i+2];if(dark)l=255-l;L[j]=l;hist[L[j]]++}
  let lo=0,hi=255;if(dark){const n=L.length;let acc=0;for(let v=0;v<256;v++){acc+=hist[v];if(acc>n*.02){lo=v;break}}acc=0;for(let v=255;v>=0;v--){acc+=hist[v];if(acc>n*.02){hi=v;break}}if(hi-lo<40){lo=0;hi=255}}
  const k=255/(hi-lo||1);for(let i=0,j=0;i<d.length;i+=4,j++){const v=dark?(L[j]-lo)*k:L[j];d[i]=d[i+1]=d[i+2]=v<0?0:v>255?255:v}
  x.putImageData(id,0,0);return c;
}
function tpWords(data){
  let w=data.words&&data.words.length?data.words:[];
  if(!w.length&&data.blocks)for(const b of data.blocks||[])for(const p of b.paragraphs||[])for(const l of p.lines||[])for(const x of l.words||[])w.push(x);
  return w.filter(x=>x&&x.text&&x.bbox&&String(x.text).trim()).map(x=>({t:String(x.text).trim(),x0:x.bbox.x0,y0:x.bbox.y0,x1:x.bbox.x1,y1:x.bbox.y1,c:x.confidence}));
}
function tpLinesFromWords(W){if(!W.length)return null;const rows=tpRows(W);return rows.map(r=>r.map(w=>w.t).join(" "))}
function tpRows(W){const ws=[...W].sort((a,b)=>(a.y0+a.y1)-(b.y0+b.y1));const rows=[];
  for(const w of ws){const cy=(w.y0+w.y1)/2,h=w.y1-w.y0;const r=rows.find(r=>Math.abs(r.cy-cy)<Math.max(6,Math.min(h,r.h)*.55));
    if(r){r.push(w);r.cy=(r.cy*(r.length-1)+cy)/r.length}else{const n=[w];n.cy=cy;n.h=h;rows.push(n)}}
  rows.forEach(r=>r.sort((a,b)=>a.x0-b.x0));rows.sort((a,b)=>a.cy-b.cy);return rows}
const TP_MONTHS=[["januar","january","janvier","enero","gennaio"],["februar","february","fevrier","febrero","febbraio"],["marz","maerz","march","mars","marzo"],["april","avril","abril","aprile"],["mai","may","mayo","maggio"],["juni","june","juin","junio","giugno"],["juli","july","juillet","julio","luglio"],["august","aout","agosto"],["september","septembre","septiembre","settembre"],["oktober","october","octobre","octubre","ottobre"],["november","novembre","noviembre"],["dezember","december","decembre","diciembre","dicembre"]];
const TP_WD=[["sun","so","sonntag","sunday","su"],["mon","mo","montag","monday"],["tue","di","dienstag","tuesday","tu","tues"],["wed","mi","mittwoch","wednesday","we"],["thu","do","donnerstag","thursday","th","thur","thurs"],["fri","fr","freitag","friday"],["sat","sa","samstag","saturday"]];
const tpKey=t=>String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"").replace(/[^a-z0-9]/g,"");
function tpLev(a,b){const m=a.length,n=b.length;if(Math.abs(m-n)>2)return 9;let p=[...Array(n+1).keys()];
  for(let i=1;i<=m;i++){const q=[i];for(let j=1;j<=n;j++)q[j]=Math.min(p[j]+1,q[j-1]+1,p[j-1]+(a[i-1]===b[j-1]?0:1));p=q}return p[n]}
function tpMonthOf(t){const k=tpKey(t);if(k.length<3)return -1;
  for(let m=0;m<12;m++)for(const n of TP_MONTHS[m]){if(k===n)return m;if(k.length>=5&&n.length>=5&&tpLev(k,n)<=1)return m}return -1}
function tpWdOf(t){const k=tpKey(t);if(!k||k.length>10||/\d/.test(k))return -1;
  for(let d=0;d<7;d++)if(TP_WD[d].includes(k))return d;
  if(k.length===3)for(let d=0;d<7;d++)if(tpLev(k,TP_WD[d][0])<=1)return d;            // „rue“ → tue, „sar“ → sat
  return -1}
/* Kalender: Monatsüberschriften finden, jede Zeile „Tag Wochentag Text“ einem Datum zuordnen */
async function tpCalendarLines(W,ocrCol){
  if(!W||W.length<20)return null;
  const hs=W.filter(w=>tpMonthOf(w.t)>=0&&!/\d/.test(w.t)).map(w=>({...w,m:tpMonthOf(w.t)}));
  if(!hs.length)return null;
  // Überschrift = Monatsname ohne direkt danebenstehende Zahl (nicht „15. Oktober 2026“ im Text)
  const heads=hs.filter(h=>!W.some(w=>w!==h&&/\d/.test(w.t)&&Math.abs((w.y0+w.y1)/2-(h.y0+h.y1)/2)<(h.y1-h.y0)*.7&&Math.abs(w.x0-h.x1)<120));
  if(!heads.length)return null;
  const wds=W.filter(w=>tpWdOf(w.t)>=0);
  if(wds.length<10)return null;                                                   // kein Kalender
  const y0=tpYear();const out=[];
  // Spalten: Überschriften nach x sortiert; ein Wort gehört zur Überschrift links darüber
  const colOf=w=>{let best=null;for(const h of heads){if(h.x0-60>w.x0||h.y0>w.y1+5)continue;
      if(!best||h.x0>best.x0+40||(Math.abs(h.x0-best.x0)<=40&&h.y0>best.y0))best=h}return best};
  const groups=new Map();for(const w of W){if(heads.includes(w))continue;const h=colOf(w);if(!h)continue;if(!groups.has(h))groups.set(h,[]);groups.get(h).push(w)}
  const sortedHeads=[...groups.keys()].sort((a,b)=>a.y0-b.y0||a.x0-b.x0);let year=y0,prevM=null;
  const hh=Math.max(...heads.map(h=>h.y1-h.y0));const ordered=[...heads].sort((a,b)=>(Math.abs(a.y0-b.y0)<hh*1.5?0:a.y0-b.y0)||a.x0-b.x0);
  for(const h of ordered){if(!groups.has(h))continue;const G=groups.get(h);
    if(prevM!=null&&h.m<prevM)year++;prevM=h.m;
    // Wochentag-Spalte: die Wochentage, die am weitesten links (gleiches x) stehen
    const wd=G.filter(w=>tpWdOf(w.t)>=0);if(wd.length<5)continue;
    const xs=wd.map(w=>w.x0).sort((a,b)=>a-b);const xMed=xs[Math.floor(xs.length/2)];
    // alles, was genau in der Wochentag-Spalte steht, ist eine Tageszeile – auch schlecht gelesene („em“, „tmy“)
    const anchors=[];for(const w of G.filter(w=>Math.abs(w.x0-xMed)<Math.max(25,(w.y1-w.y0)*1.5)&&tpKey(w.t).length<=9).sort((a,b)=>a.y0-b.y0)){
      const l=anchors[anchors.length-1];if(l&&Math.abs((l.y0+l.y1)/2-(w.y0+w.y1)/2)<(w.y1-w.y0)*.6){if(tpWdOf(w.t)>=0&&tpWdOf(l.t)<0)anchors[anchors.length-1]=w;continue}anchors.push(w)}
    if(anchors.length<5)continue;
    // zweiter Durchgang nur über die Spalte „Tag + Wochentag“
    if(ocrCol){const aw=[...anchors].map(a=>a.x1-a.x0).sort((a,b)=>a-b)[Math.floor(anchors.length/2)]||40;
      const textX=Math.min(...G.filter(w=>w.x0>xMed+aw*1.1).map(w=>w.x0).concat([xMed+aw*3]));
      const r={x:Math.max(0,xMed-1.4*aw-20),y:h.y1+2,w:0,h:0};r.w=Math.min(textX-4,xMed+aw*1.3+15)-r.x;r.h=Math.max(...G.map(w=>w.y1))+10-r.y;
      try{const cw=await ocrCol(r);const wd2=cw.filter(w=>tpWdOf(w.t)>=0);
        if(wd2.length>anchors.filter(a=>tpWdOf(a.t)>=0).length){
          const xs2=wd2.map(w=>w.x0).sort((a,b)=>a-b);const xm2=xs2[Math.floor(xs2.length/2)];
          const nw=[];for(const w of cw.filter(w=>Math.abs(w.x0-xm2)<Math.max(25,(w.y1-w.y0)*1.5)&&tpKey(w.t).length<=9).sort((a,b)=>a.y0-b.y0)){
            const l=nw[nw.length-1];if(l&&Math.abs((l.y0+l.y1)/2-(w.y0+w.y1)/2)<(w.y1-w.y0)*.6){if(tpWdOf(w.t)>=0&&tpWdOf(l.t)<0)nw[nw.length-1]=w;continue}nw.push(w)}
          if(nw.length>=5){anchors.length=0;anchors.push(...nw);G.push(...cw.filter(w=>!G.includes(w)&&w.x1<=xm2+4&&/^\d{1,2}\.?$/.test(w.t)))}}}
      catch(e){console.warn(e)}}
    const aRight=Math.max(...anchors.map(a=>a.x1));
    const dim=new Date(year,h.m+1,0).getDate();
    // Tageszahl links neben dem Wochentag (oft schlecht lesbar) – mit Wochentag und Reihenfolge abgleichen
    let prev=0;const days=[];
    for(const a of anchors){const cy=(a.y0+a.y1)/2;const wdx=tpWdOf(a.t);
      const num=G.find(w=>w.x1<=a.x0+4&&a.x0-w.x1<140&&Math.abs((w.y0+w.y1)/2-cy)<(a.y1-a.y0)&&/^\d{1,2}\.?$/.test(w.t));
      const n=num?parseInt(num.t,10):NaN;const wdOf=d=>new Date(year,h.m,d).getDay();
      let day;
      if(n>prev&&n<=dim&&wdOf(n)===wdx)day=n;
      else{day=null;for(let d=prev+1;d<=Math.min(dim,prev+7);d++)if(wdOf(d)===wdx){day=d;break}if(day==null)day=prev+1}
      if(day>dim)break;prev=day;days.push({day,cy,a,num})}
    // Tage, die die Texterkennung ganz verpasst hat, zwischen den gefundenen einschieben (Höhe geschätzt)
    if(days.length>=2){const gaps=[];for(let i=1;i<days.length;i++)gaps.push((days[i].cy-days[i-1].cy)/(days[i].day-days[i-1].day));
      const step=gaps.sort((a,b)=>a-b)[Math.floor(gaps.length/2)];const add=[];
      for(let i=1;i<days.length;i++){const A=days[i-1],B=days[i];for(let k=A.day+1;k<B.day;k++)add.push({day:k,cy:A.cy+(B.cy-A.cy)*(k-A.day)/(B.day-A.day),virt:true})}
      for(let k=days[0].day-1;k>=1;k--)add.push({day:k,cy:days[0].cy-step*(days[0].day-k),virt:true});
      const last=days[days.length-1];for(let k=last.day+1;k<=dim;k++){const cy=last.cy+step*(k-last.day);if(G.some(w=>w.y0>cy-step/2))add.push({day:k,cy,virt:true})}
      days.push(...add);days.sort((a,b)=>a.day-b.day)}
    // Text rechts neben der Wochentag-Spalte dem nächstgelegenen Tag zuordnen (Zahl/Wochentag stehen mittig in hohen Zellen)
    const texts=G.filter(w=>w.x0>aRight+8&&!anchors.includes(w));
    const per=new Map(days.map(d=>[d,[]]));
    for(const w of texts){const cy=(w.y0+w.y1)/2;let best=null,bd=1e9;for(const d of days){const dd=Math.abs(d.cy-cy);if(dd<bd){bd=dd;best=d}}if(best)per.get(best).push(w)}
    const p2=n=>String(n).padStart(2,"0");
    for(const d of days){const ws=per.get(d);if(!ws.length)continue;
      let t=tpRows(ws).map(r=>r.map(w=>w.t).join(" ")).join(" ").replace(/\s+/g," ").trim();
      t=tpCleanOcr(t.replace(/\s[1Il|]?!\s/g," | ").replace(/\s[!Il1]\s/g," | ").replace(/(\p{Lu}{3,})!\s/gu,"$1 | ")
        .replace(/\b(\p{Lu}{3,})[Il1!](\p{Lu}{3,})\b/gu,(m,a,b)=>typeof findCity==="function"&&findCity(a)?a+" | "+b:m));     // „KÖLNILANXESS“ → „KÖLN | LANXESS“
      if(t.replace(/[^\p{L}]/gu,"").length<3)continue;
      out.push(`${p2(d.day)}.${p2(h.m+1)}.${year} | ${t}`)}
  }
  if(out.length<2)return null;
  // stehen die Termine als „STADT | HALLE“ da, sind Zeilen ohne Trennstrich nur Notizen („Nicht FREI am …“)
  const hasV=l=>/\|.*\|/.test(l)||/#\s?\d/.test(l);const piped=out.filter(hasV).length;
  return piped>=out.length*.5?out.map(l=>hasV(l)?l:l.replace(" | "," | Notiz: ")):out;
}
/* typische Lesefehler der Texterkennung glätten: Tabellenstriche, „November2026“, „1.November“, Anführungszeichen am Zeilenanfang */
function tpCleanOcr(s){
  return String(s||"").replace(/\s{3,}/g," | ")
    .replace(/^[^\p{L}\d]+/u,"")
    .replace(/\s*[\[\]_|{}]+\s*/g," | ")
    .replace(/(\p{L})((?:19|20)\d\d)\b/gu,"$1 $2")
    .replace(/(\d)\.(\p{L})/gu,"$1. $2")
    .replace(/\s+/g," ").replace(/(\s*\|\s*)+/g," | ").replace(/^\s*\|\s*|\s*\|\s*$/g,"").trim();
}
/* Excel / CSV → Zeilen: jede Tabellenzeile wird „Datum | Spalte | Spalte“ */
async function tpSheetLines(file){
  if(/\.csv$/i.test(file.name)||/csv/i.test(file.type)){                     // CSV selbst lesen: Daten bleiben wie geschrieben (kein 04.11. → 11.04.)
    const txt=await file.text();const first=txt.split(/\r?\n/)[0]||"";
    const sep=[";","\t",","].sort((x,y)=>first.split(y).length-first.split(x).length)[0];
    const splitRow=l=>{const out=[];let cur="",q=false;for(let i=0;i<l.length;i++){const ch=l[i];
        if(ch==='"'){if(q&&l[i+1]==='"'){cur+='"';i++}else q=!q}else if(ch===sep&&!q){out.push(cur);cur=""}else cur+=ch}
      out.push(cur);return out.map(c=>c.trim()).filter(Boolean)};
    return txt.replace(/^\uFEFF/,"").split(/\r?\n/).map(l=>splitRow(l).join(" | ")).filter(Boolean)}
  await tpLoad(TP_XLSX);
  const wb=XLSX.read(await file.arrayBuffer(),{type:"array",cellDates:false,cellNF:true});const out=[];
  const p2=n=>String(n).padStart(2,"0");
  const cellText=c=>{if(!c)return "";
    if(c.t==="n"&&(c.z&&XLSX.SSF.is_date(c.z))){const d=XLSX.SSF.parse_date_code(c.v);if(d)return `${p2(d.d)}.${p2(d.m)}.${d.y}`}  // Datumszellen ohne Zeitzonen-Verschiebung
    if(c.t==="d"&&c.v instanceof Date)return `${p2(c.v.getDate())}.${p2(c.v.getMonth()+1)}.${c.v.getFullYear()}`;
    return String(c.w!=null?c.w:c.v!=null?c.v:"").trim()};
  for(const name of wb.SheetNames.slice(0,5)){
    const ws=wb.Sheets[name];if(!ws||!ws["!ref"])continue;const R=XLSX.utils.decode_range(ws["!ref"]);
    for(let r=R.s.r;r<=Math.min(R.e.r,R.s.r+600);r++){
      const row=[],cells=[];for(let c=R.s.c;c<=Math.min(R.e.c,R.s.c+15);c++){const cell=ws[XLSX.utils.encode_cell({r,c})];const t=cellText(cell);if(t){cells.push(t);row.push(cell)}}
      // Datum nach vorne holen, falls es nicht in der ersten Spalte steht
      let di=cells.findIndex(c=>/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(c));
      // Datum als Text („Montag, 26. Oktober 2026“, „10/26/26“)
      if(di<0)di=cells.findIndex(c=>c.length<=40&&typeof parseDateIn==="function"&&!!parseDateIn(c,tpYear(),"auto"));
      // Datum als nackte Zahl (Zelle ohne Datumsformat): 43000–55000 = Jahre 2017–2050
      if(di<0){const k=row.findIndex(c=>c&&c.t==="n"&&Number.isInteger(c.v)&&c.v>43000&&c.v<55000);
        if(k===0){const d=XLSX.SSF.parse_date_code(row[k].v);cells[0]=`${p2(d.d)}.${p2(d.m)}.${d.y}`;di=0}}
      if(di>0)cells.unshift(...cells.splice(di,1));
      if(di>=0)out.push(cells.join(" | "))}                                        // nur Zeilen mit Datum (keine Summen, Abschläge …)
  }
  return out;
}
/* nur Show-Tage behalten, Arbeitstage ohne Show und freie Tage weglassen */
// klar kein Show-Tag (gilt auch, wenn in der Zeile irgendwo „Show“ steht – oft ist das nur die verrutschte Spalte)
const TP_SKIP=/\b(notiz|vacation|urlaub|ferien|rosenmontag|ostermontag|pfingstmontag|karfreitag|holiday|bank holiday|feiertag|reformation ?day|reformationstag|day ?off|off ?day|days? off|dark day|freier tag|frei|ruhetag|off|travel(day)?|travel home|reise(tag)?|rückreise|ruckreise|heimreise|heimfahrt|fahrt(tag)?|flug|flight|fly|flies)\b/i;
// Arbeitstage ohne Show – außer es steht ausdrücklich „Show“ dabei („Anreise + Show“, „Load In 10:00 | Show 20:00“)
const TP_WORK=/\b(production|pre ?rigging|rigging|get-?\s?in|option|set ?up|setup|dress( rehearsal)?|tech(nical)? rehearsal|load[ -]?(in|out)|anreise|abreise|aufbau|abbau|load ?in|load ?out|loadout|probe|proben|rehearsals?|band reh|reh|prep|pre-?production|production day|produktionstag|crew arrival|arrivals?|departures?)\b/i;
// Zeilen, die nie Termine sind: Kopf/Fuß der Seite, Rechnungsposten
const TP_NOISE=/\b(stand|erstellt|gedruckt|printed|updated|as of|seite|page|abschlag|rechnung|summe|gesamt|total|zwischensumme|invoice|iban|ust|tel|fax)\b/i;
// steht ausdrücklich „Show“/„Konzert“ in der Zeile, ist es ein Show-Tag – auch wenn daneben „Load In 10:00“ oder „Anreise“ steht
const TP_SHOW=/\b(show(\s*day)?|konzert|concert|gig|vorstellung|auftritt|premiere|preview|opening night|press night|derniere|dernière)\b|#\s?\d{1,2}\b/i;
const TP_CANCEL=/\b(cancel+ed|abgesagt|entfällt|verschoben|postponed|tbc|tba)\b/i;
const tpYear=()=>+(document.getElementById("impYear")||{}).value||new Date().getFullYear();
function tpFilter(lines){
  const keep=[],skipped=[],seen=new Set();const y=tpYear();
  for(const raw of lines){
    if(!raw)continue;
    const d=typeof parseDateIn==="function"&&parseDateIn(raw,y,"auto");
    if(!d)continue;                                                              // keine Datumszeile (Kopf, Kontakt …)
    const at=raw.indexOf(d.raw);if(at>28)continue;                               // Datum muss vorne stehen („Tourplan … \\ 08.09.2026“ ist kein Termin)
    if(TP_NOISE.test(raw.slice(0,at+d.raw.length+20))&&!TP_SHOW.test(raw))continue;  // „Stand: 08.09.2026“, „Abschlag 1/2“
    const isShow=TP_SHOW.test(raw)&&!/\bno\s*show\b/i.test(raw);
    // „TBA/TBC“ heißt bei einer Show meist nur „Uhrzeit noch offen“ – nur ohne Show-Hinweis überspringen
    if(/\b(cancel+ed|abgesagt|entfällt|verschoben|postponed)\b/i.test(raw)||(!isShow&&/\b(tba|tbc)\b/i.test(raw))||TP_SKIP.test(raw)||(!isShow&&TP_WORK.test(raw))){skipped.push(raw);continue}
    // Spalten „Show“, „Show Day“, Uhrzeiten und reine Zahlen (z. B. Tagessatz) gehören nicht zum Hallennamen
    // Notiz vor „STADT | HALLE“ wegschneiden: „Start am 05.10. ab 3:00 Uhr … KÖLN | LANXESS ARENA #1“
    let r0=raw;{const di=r0.indexOf(d.raw)+d.raw.length;const head=r0.slice(0,di),rest=r0.slice(di);const pi=rest.indexOf("|",rest.search(/[^\s|]/));
      if(pi>0){const before=rest.slice(0,pi);if(/[.!?]\s|\d{1,2}[:.]\d{2}|\buhr\b/i.test(before)){const m=before.match(/((?:\p{Lu}[\p{Lu}\-.]+\s?){1,3})\s*$/u)||before.match(/((?:\p{Lu}[\p{Lu}\p{Ll}\-.]*\s?){1,2})\s*$/u);
        if(m)r0=head+" | "+m[1].trim()+" "+rest.slice(pi)}}}
    r0=r0.replace(/\s*#\s?\d{1,2}\b/g,"");
    let l=r0.replace(/(\|\s*)?\b(show\s*day|show|konzert|concert)[.:]?\s*$/i,"").replace(/\s*\|\s*$/,"").trim();
    const hasDate=c=>c.includes(d.raw);                                          // die Spalte mit dem Datum bleibt immer
    l=l.split(/\s*\|\s*/)
      .map(c=>hasDate(c)?c:c.replace(/^(\d{1,2}\s+)+(?=\p{L})/u,""))                    // Wochen-/Shownummer vor dem Wochentag („4 Sat“)
      .filter(c=>hasDate(c)||!/^(show\s*day|show|konzert|concert|gig|[\d.,:\s€%h+()-]+|(load[ -]?in|doors|einlass|beginn|start|show)\s*:?\s*\d{1,2}[:.]\d{2}.*)[.:]?$/i.test(c))   // Zahlen, Uhrzeiten („15:00 + 19:30“)
      .filter(c=>hasDate(c)||!/^(hotel|übernachtung|ubernachtung|accommodation|nightliner|bus|crew ?call|catering|notes?|info|kontakt|contact|tel|phone)\b/i.test(c))
      .filter(c=>hasDate(c)||!(c.length<=30&&TP_SHOW.test(c)&&TP_WORK.test(c)))
      .filter(c=>hasDate(c)||!(isShow&&c.length<=30&&TP_WORK.test(c)))                 // Hinweise wie „One Day Load-in“ an Show-Tagen
      .filter(c=>hasDate(c)||!/^(preview|premiere|opening night|press night|derniere|dernière|show)$/i.test(c))   // reine „Art“-Spalte
      .filter((c,i,a)=>!i||c.toLowerCase()!==a[i-1].toLowerCase())                // doppelte Nachbarspalten („Wien | Wien“) nur einmal
      .join(" | ");
    // Bundesland-/Länderkürzel am Ende („| NDS“) weg – aber nur, wenn danach noch Stadt UND Halle bleiben („Hamburg | BCA“ ist eine Halle)
    {const st=l.replace(/\s*\|\s*[A-Z]{2,3}\s*$/,"");if(st!==l&&st.split("|").map(c=>c.replace(d.raw," ").trim()).filter(c=>!/^\s*(\d+\s+)*(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mo|di|mi|do|fr|sa|so|mon|tue|wed|thu|fri|sat|sun)\.?\s*$/i.test(c)&&c.replace(/[^\p{L}]/gu,"").length>=3).length>=2)l=st}
    l=l.replace(/[-–]\s*$/,"").trim();         // Bundesland-Kürzel („| NDS“) und Silbentrennung am Ende
    // Zeilen, in denen nach dem Datum nichts mehr steht (z. B. nur „Travel“-Spalte leer), weglassen
    const restTxt=l.replace(d.raw," ").replace(/\b(montag|dienstag|mittwoch|donnerstag|freitag|samstag|sonntag|monday|tuesday|wednesday|thursday|friday|saturday|sunday|mo|di|mi|do|fr|sa|so|mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)\b\.?/gi," ");
    if(restTxt.replace(/[\d.\/\-\s|,:]/g,"").length<3){skipped.push(raw);continue}
    const key=d.date+"|"+norm(l.replace(d.raw,""));if(seen.has(key))continue;seen.add(key);   // gleiche Zeile doppelt (z. B. Seitenkopf wiederholt)
    keep.push(l)}
  return {keep,skipped};
}
let tpSkipped=[];
async function tpRead(file){
  const isPdf=/pdf$/i.test(file.type)||/\.pdf$/i.test(file.name);
  const isSheet=/\.(xlsx|xlsm|xls|ods|csv)$/i.test(file.name)||/spreadsheet|excel|csv/i.test(file.type);
  const isImg=!isPdf&&!isSheet&&(/^image\//.test(file.type)||/\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name));
  const st=document.getElementById("tpStatus");const say=t=>{const e=document.getElementById("tpStatus");if(e)e.textContent=t};
  if(/\.(heic|heif)$/i.test(file.name)||/hei[cf]/i.test(file.type)){toast(tpT("HEIC-Fotos kann die App nicht lesen – bitte als Bildschirmfoto oder JPG","HEIC photos can't be read – please use a screenshot or JPG"));return}
  if(!isPdf&&!isSheet&&!isImg){toast(tpT("Dieses Dateiformat kann die App nicht lesen – bitte PDF, Excel, CSV oder ein Foto","Unsupported file – please use PDF, Excel, CSV or a photo"));return}
  if(file.size>25*1024*1024){toast(tpT("Die Datei ist zu groß (max. 25 MB)","File too large (max 25 MB)"));return}
  const btn=document.querySelector(".tpbtn");if(btn)btn.classList.add("busy");
  const ocrSay=(p,stage,page,pages)=>say(stage==="load"?tpT("Lade Texterkennung … (nur beim ersten Mal, braucht Internet)","Loading text recognition … (first time only)")
    :tpT(`Erkenne Text${pages>1?` (Seite ${page}/${pages})`:""} … ${p} %`,`Recognizing text${pages>1?` (page ${page}/${pages})`:""} … ${p}%`));
  say(isSheet?tpT("Lese Tabelle …","Reading spreadsheet …"):isPdf?tpT("Lese PDF …","Reading PDF …"):tpT("Erkenne Text im Foto … (das dauert einen Moment)","Recognizing text … (this takes a moment)"));
  let lines=[];tpPdfLines.scanned=false;tpPdfLines.onProgress=ocrSay;
  try{lines=isSheet?await tpSheetLines(file):isPdf?await tpPdfLines(file):await tpImageLines(file,ocrSay)}
  catch(e){console.warn(e);say("");if(btn)btn.classList.remove("busy");
    toast(String(e&&e.message)==="offline"||!navigator.onLine?tpT("Zum Einlesen braucht die App einmal Internet – bitte später nochmal","Reading needs an internet connection – please try again later")
      :/password/i.test(String(e&&e.name)+String(e&&e.message))?tpT("Das PDF ist mit einem Passwort geschützt","The PDF is password protected")
      :tpT("Datei konnte nicht gelesen werden – du kannst die Termine auch von Hand einfügen","Couldn't read the file – you can paste the dates by hand"));return}
  if(btn)btn.classList.remove("busy");
  const {keep,skipped}=tpFilter(lines);
  if(!keep.length){say("");
    toast(lines.some(Boolean)&&skipped.length?tpT("Nur freie Tage/Reise/Aufbau gefunden, keine Show-Termine","Only days off/travel/setup found, no show dates")
      :tpT("Keine Termine gefunden – du kannst die Zeilen auch von Hand einfügen","No dates found – you can paste the lines by hand"));return}
  tpSkipped=skipped.map(tpCleanSkipped).filter(Boolean);
  const ta=document.getElementById("impLines");if(ta)ta.value=keep.join("\n");
  const more=isPdf&&tpPdfLines.pages>30?tpT(` Achtung: nur die ersten 30 von ${tpPdfLines.pages} Seiten gelesen.`,` Note: only the first 30 of ${tpPdfLines.pages} pages were read.`):"";
  say(tpT(`✓ ${keep.length} Show-Termine erkannt${skipped.length?`, ${skipped.length} freie Tage/Reise/Aufbau übersprungen`:""}.${more}`,
          `✓ ${keep.length} show dates found${skipped.length?`, ${skipped.length} days off/travel/setup skipped`:""}.${more}`));
  if(typeof parseImport==="function")parseImport();
}
// übersprungene Zeile für „doch übernehmen“ aufbereiten (ohne „Travel“, „Show“ usw.)
function tpCleanSkipped(raw){return String(raw||"").split(/\s*\|\s*/).filter((c,i)=>!i||!/^[\d.,:\s€%h-]+$/.test(c)).join(" | ").trim()}
document.addEventListener("click",e=>{const b=e.target.closest("[data-tpadd]");if(!b)return;
  const i=+b.dataset.tpadd;if(tpSkipped[i]==null)return;
  // „Day Off“, „Travel“, „CANCELLED“ … aus der Zeile nehmen, damit nur Datum, Halle und Stadt bleiben
  const strip=new RegExp(TP_SKIP.source+"|"+TP_WORK.source+"|"+TP_CANCEL.source+"|\\b(show\\s*day|show)\\b","gi");
  const line=tpSkipped[i].split(/\s*\|\s*/).map(c=>c.replace(strip," ").replace(/^[\s+&,–-]+|[\s+&,–-]+$/g,"").replace(/\s+/g," ").trim()).filter(Boolean).join(" | ");
  if(typeof impAddLine==="function"&&impAddLine(line)){tpSkipped.splice(i,1);if(typeof renderImport==="function")renderImport();toast(tpT("Termin übernommen – bitte Halle wählen","Date added – please pick the venue"))}});
function tpButtonHtml(){
  return `<div class="tpbox"><label class="btn v tpbtn">${typeof ic==="function"?ic("folder"):""} ${tpT("Tourplan einlesen (PDF, Excel oder Foto)","Read tour plan (PDF, Excel or photo)")}
    <input type="file" id="tpFile" accept="application/pdf,.pdf,image/*,.xlsx,.xls,.xlsm,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" hidden></label><small id="tpStatus" class="hint"></small></div>`;
}
document.addEventListener("change",e=>{if(e.target&&e.target.id==="tpFile"&&e.target.files&&e.target.files[0]){const f=e.target.files[0];e.target.value="";tpRead(f)}});
