/* Venue Tracker – Tourplan als PDF oder Foto einlesen
   PDF: Text mit pdf.js auslesen (Spalten bleiben getrennt). Foto: Texterkennung mit Tesseract (Deutsch + Englisch).
   Daraus werden die Termin-Zeilen gefiltert (freie Tage, Reise, Aufbau, Proben … fallen weg) und in „Vergangene Tour hinzufügen“ übernommen. */
const TP_PDFJS="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";
const TP_PDFJS_WORKER="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
const TP_TESS="https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js";
const TP_XLSX="https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js";
const tpT=(de,en)=>typeof LANG!=="undefined"&&LANG==="en"?en:de;
function tpLoad(src){return new Promise((res,rej)=>{if(document.querySelector(`script[src="${src}"]`)){res();return}
  const s=document.createElement("script");s.src=src;s.onload=()=>res();s.onerror=()=>rej(new Error("load "+src));document.head.appendChild(s)})}

/* PDF → Zeilen: Textstücke nach Höhe gruppieren, Spalten mit „ | “ trennen */
async function tpPdfLines(file){
  await tpLoad(TP_PDFJS);const lib=window.pdfjsLib;lib.GlobalWorkerOptions.workerSrc=TP_PDFJS_WORKER;
  const pdf=await lib.getDocument({data:await file.arrayBuffer()}).promise;const out=[];
  for(let p=1;p<=Math.min(pdf.numPages,20);p++){
    const page=await pdf.getPage(p);const tc=await page.getTextContent();
    const items=tc.items.filter(it=>it.str&&it.str.trim()).map(it=>({s:it.str,x:it.transform[4],y:it.transform[5],w:it.width||0,h:Math.abs(it.transform[3])||10}));
    items.sort((a,b)=>b.y-a.y||a.x-b.x);
    const rows=[];for(const it of items){const r=rows.find(r=>Math.abs(r.y-it.y)<=Math.max(2.5,it.h*.35));if(r)r.items.push(it);else rows.push({y:it.y,items:[it]})}
    for(const r of rows){r.items.sort((a,b)=>a.x-b.x);let line="",end=null;
      for(const it of r.items){if(end!=null){const gap=it.x-end;line+=gap>Math.max(12,it.h*1.2)?" | ":(gap>1?" ":"")}line+=it.s;end=it.x+it.w}
      out.push(line.replace(/\s+/g," ").trim())}
  }
  return out;
}
/* Foto → Zeilen: Texterkennung */
async function tpImageLines(file,onProgress){
  await tpLoad(TP_TESS);
  const worker=await Tesseract.createWorker(["deu","eng"],1,{logger:m=>{if(m.status==="recognizing text"&&onProgress)onProgress(Math.round(m.progress*100))}});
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
    return txt.split(/\r?\n/).map(l=>l.split(sep).map(c=>c.replace(/^"|"$/g,"").trim()).filter(Boolean).join(" | ")).filter(Boolean)}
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
      const cells=[];for(let c=R.s.c;c<=Math.min(R.e.c,R.s.c+15);c++){const t=cellText(ws[XLSX.utils.encode_cell({r,c})]);if(t)cells.push(t)}
      // Datum nach vorne holen, falls es nicht in der ersten Spalte steht
      const di=cells.findIndex(c=>/^\d{1,2}\.\d{1,2}\.\d{2,4}$/.test(c));if(di>0)cells.unshift(...cells.splice(di,1));
      if(di>=0)out.push(cells.join(" | "))}                                        // nur Zeilen mit Datum (keine Summen, Abschläge …)
  }
  return out;
}
/* nur Show-Tage behalten, Arbeitstage ohne Show und freie Tage weglassen */
const TP_SKIP=/\b(day ?off|off ?day|days? off|freier tag|frei|ruhetag|travel(day)?|reise(tag)?|anreise|abreise|rückreise|ruckreise|heimreise|heimfahrt|travel home|abschlag|rechnung|summe|fahrt(tag)?|aufbau|abbau|load ?in|load ?out|loadout|probe|proben|rehearsals?|band reh|reh|prep|pre-?production|production day|produktionstag|crew arrival|arrivals?|departures?|hotel|flug|flight|fly|flies|off)\b/i;
function tpFilter(lines){
  const keep=[],skipped=[];
  for(const raw of lines){
    if(!raw)continue;
    const y=+(document.getElementById("impYear")||{}).value||new Date().getFullYear();
    const d=typeof parseDateIn==="function"&&parseDateIn(raw,y,"auto");
    if(!d)continue;                                                              // keine Datumszeile (Kopf, Kontakt …)
    const at=raw.indexOf(d.raw);if(at>28)continue;                               // Datum muss vorne stehen („Tourplan … \\ 08.09.2026“ ist kein Termin)
    if(TP_SKIP.test(raw)){skipped.push(raw);continue}
    // Spalte „Show“/„Show Day“/„Konzert“ am Ende entfernen, sie gehört nicht zum Hallennamen
    let l=raw.replace(/(\|\s*)?\b(show\s*day|show|konzert|concert)[.:]?\s*$/i,"").replace(/\s*\|\s*$/,"").trim();
    l=l.split(/\s*\|\s*/).filter((c,i)=>!i||!/^(show\s*day|show|konzert|concert|[\d.,:\s€%]+)[.:]?$/i.test(c)).filter((c,i,a)=>!i||c.toLowerCase()!==a[i-1].toLowerCase()).join(" | ");   // doppelte Nachbarspalten („Wien | Wien“) einmal; Spalten „Show“ und reine Zahlen (z. B. Tagessatz) weglassen
    l=l.replace(/\s*\|\s*[A-Z]{2,3}\s*$/,"").replace(/[-–]\s*$/,"").trim();                 // Bundesland-Kürzel („| NDS“) und Silbentrennung am Ende
    // Zeilen, in denen nach dem Datum nichts mehr steht (z. B. nur „Travel“-Spalte leer), weglassen
    if(l.replace(/[\d.\/\-\s|,:]/g,"").length<3){skipped.push(raw);continue}
    keep.push(l)}
  return {keep,skipped};
}
async function tpRead(file){
  const isPdf=/pdf$/i.test(file.type)||/\.pdf$/i.test(file.name);
  const isSheet=/\.(xlsx|xlsm|xls|ods|csv)$/i.test(file.name)||/spreadsheet|excel|csv/i.test(file.type);
  const st=document.getElementById("tpStatus");const say=t=>{if(st)st.textContent=t};
  say(isSheet?tpT("Lese Tabelle …","Reading spreadsheet …"):isPdf?tpT("Lese PDF …","Reading PDF …"):tpT("Erkenne Text im Foto … (das dauert einen Moment)","Recognizing text … (this takes a moment)"));
  let lines=[];
  try{lines=isSheet?await tpSheetLines(file):isPdf?await tpPdfLines(file):await tpImageLines(file,p=>say(tpT(`Erkenne Text … ${p} %`,`Recognizing … ${p}%`)))}
  catch(e){console.warn(e);say("");toast(tpT("Datei konnte nicht gelesen werden","Couldn't read the file"));return}
  const {keep,skipped}=tpFilter(lines);
  if(!keep.length){say("");toast(tpT("Keine Show-Termine gefunden – du kannst die Zeilen auch von Hand einfügen","No show dates found – you can paste the lines by hand"));return}
  const ta=document.getElementById("impLines");if(ta){ta.value=keep.join("\n");}
  say(tpT(`✓ ${keep.length} Show-Termine erkannt${skipped.length?`, ${skipped.length} freie Tage/Reise/Aufbau übersprungen`:""}. Bitte unten prüfen.`,
          `✓ ${keep.length} show dates found${skipped.length?`, ${skipped.length} days off/travel/setup skipped`:""}. Please check below.`));
  if(typeof parseImport==="function")parseImport();
}
function tpButtonHtml(){
  return `<div class="tpbox"><label class="btn v tpbtn">${typeof ic==="function"?ic("folder"):""} ${tpT("Tourplan einlesen (PDF, Excel oder Foto)","Read tour plan (PDF, Excel or photo)")}
    <input type="file" id="tpFile" accept="application/pdf,.pdf,image/*,.xlsx,.xls,.xlsm,.ods,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv" hidden></label><small id="tpStatus" class="hint"></small></div>`;
}
document.addEventListener("change",e=>{if(e.target&&e.target.id==="tpFile"&&e.target.files&&e.target.files[0]){const f=e.target.files[0];e.target.value="";tpRead(f)}});
