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
  const pdf=await lib.getDocument({data:await file.arrayBuffer()}).promise;const out=[];
  tpPdfLines.pages=pdf.numPages;
  for(let p=1;p<=Math.min(pdf.numPages,30);p++){
    const page=await pdf.getPage(p);const tc=await page.getTextContent();
    const items=tc.items.filter(it=>it.str&&it.str.trim()).map(it=>({s:it.str,x:it.transform[4],y:it.transform[5],w:it.width||0,h:Math.abs(it.transform[3])||10}));
    items.sort((a,b)=>b.y-a.y||a.x-b.x);
    const rows=[];for(const it of items){const r=rows.find(r=>Math.abs(r.y-it.y)<=Math.max(2.5,it.h*.35));if(r)r.items.push(it);else rows.push({y:it.y,items:[it]})}
    for(const r of rows){r.items.sort((a,b)=>a.x-b.x);let line="",end=null;
      for(const it of r.items){if(end!=null){const gap=it.x-end;line+=gap>Math.max(12,it.h*1.2)?" | ":(gap>1?" ":"")}line+=it.s;end=it.x+it.w}
      out.push(line.replace(/\s+/g," ").trim())}
  }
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
  const worker=await Tesseract.createWorker(["deu","eng"],1,{logger:m=>{if(!onProgress)return;
    if(m.status==="recognizing text")onProgress(Math.round(m.progress*100),"rec");else if(/load|init/i.test(m.status||""))onProgress(Math.round((m.progress||0)*100),"load")}});
  try{const {data}=await worker.recognize(file);return (data.lines&&data.lines.length?data.lines.map(l=>l.text):data.text.split("\n")).map(tpCleanOcr)}
  finally{worker.terminate()}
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
const TP_SKIP=/\b(day ?off|off ?day|days? off|dark day|freier tag|frei|ruhetag|off|travel(day)?|travel home|reise(tag)?|rückreise|ruckreise|heimreise|heimfahrt|fahrt(tag)?|flug|flight|fly|flies)\b/i;
// Arbeitstage ohne Show – außer es steht ausdrücklich „Show“ dabei („Anreise + Show“, „Load In 10:00 | Show 20:00“)
const TP_WORK=/\b(anreise|abreise|aufbau|abbau|load ?in|load ?out|loadout|probe|proben|rehearsals?|band reh|reh|prep|pre-?production|production day|produktionstag|crew arrival|arrivals?|departures?)\b/i;
// Zeilen, die nie Termine sind: Kopf/Fuß der Seite, Rechnungsposten
const TP_NOISE=/\b(stand|erstellt|gedruckt|printed|updated|as of|seite|page|abschlag|rechnung|summe|gesamt|total|zwischensumme|invoice|iban|ust|tel|fax)\b/i;
// steht ausdrücklich „Show“/„Konzert“ in der Zeile, ist es ein Show-Tag – auch wenn daneben „Load In 10:00“ oder „Anreise“ steht
const TP_SHOW=/\b(show(\s*day)?|konzert|concert|gig|vorstellung|auftritt)\b/i;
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
    if(TP_CANCEL.test(raw)||TP_SKIP.test(raw)||(!isShow&&TP_WORK.test(raw))){skipped.push(raw);continue}
    // Spalten „Show“, „Show Day“, Uhrzeiten und reine Zahlen (z. B. Tagessatz) gehören nicht zum Hallennamen
    let l=raw.replace(/(\|\s*)?\b(show\s*day|show|konzert|concert)[.:]?\s*$/i,"").replace(/\s*\|\s*$/,"").trim();
    l=l.split(/\s*\|\s*/)
      .filter((c,i)=>!i||!/^(show\s*day|show|konzert|concert|gig|[\d.,:\s€%h-]+|(load ?in|doors|einlass|beginn|start|show)\s*:?\s*\d{1,2}[:.]\d{2}.*)[.:]?$/i.test(c))
      .filter((c,i)=>!i||!/^(hotel|übernachtung|ubernachtung|accommodation|nightliner|bus|crew ?call|catering|notes?|info|kontakt|contact|tel|phone)\b/i.test(c))
      .filter((c,i)=>!i||!(c.length<=30&&TP_SHOW.test(c)&&TP_WORK.test(c)))
      .filter((c,i,a)=>!i||c.toLowerCase()!==a[i-1].toLowerCase())                // doppelte Nachbarspalten („Wien | Wien“) nur einmal
      .join(" | ");
    l=l.replace(/\s*\|\s*[A-Z]{2,3}\s*$/,"").replace(/[-–]\s*$/,"").trim();         // Bundesland-Kürzel („| NDS“) und Silbentrennung am Ende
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
