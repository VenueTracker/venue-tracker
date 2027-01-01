/* Gemeinsame Hallen – für den Admin immer, für alle über den Schalter app_flags.halls_all.
   Statt der vielen Kopien der Kollegen zeigt die Karte jede Halle genau einmal (Tabelle „halls“).
   Eigene Venues und Einsätze bleiben unverändert. */
// Schalter: Admin immer; alle anderen erst, wenn in der Datenbank app_flags.halls_all = true steht.
// So lässt sich der Hallen-Modus ohne neue App-Version für alle ein- und sofort wieder ausschalten.
let _hallsAll=(()=>{try{return localStorage.getItem("vt-halls-all")==="1"}catch(_){return false}})();
function hallsMode(){return !!(state.user&&((typeof ADMIN_ID!=="undefined"&&state.user.id===ADMIN_ID)||_hallsAll))}
async function loadHallsFlag(){try{const {data,error}=await sb.from("app_flags").select("value").eq("key","halls_all").maybeSingle();
  if(error)return; // Tabelle fehlt → Schalter bleibt aus
  const on=!!(data&&data.value===true);if(on!==_hallsAll){_hallsAll=on;try{localStorage.setItem("vt-halls-all",on?"1":"0")}catch(_){}
    if(!on){_halls=null;_hallsCat=null;if(typeof _ovMemo!=="undefined")_ovMemo={key:null,out:[]};if(typeof renderMap==="function")renderMap()}
    return true}}catch(_){}return false}
let _halls=null,_myHallIds=new Set(),_hallsCat=null;
async function loadHalls(){if(!hallsMode())return;
  try{const all=[];for(let f=0;;f+=1000){const {data,error}=await sb.from("halls").select("id,name,city,country,address,lat,lng,former_names,approved").eq("approved",true).order("id").range(f,f+999);if(error)throw error;all.push(...data);if(data.length<1000)break}
    const {data:mine,error:e2}=await sb.from("venues").select("id,hall_id").eq("user_id",state.user.id);if(e2)throw e2;
    _myHallIds=new Set((mine||[]).map(x=>x.hall_id).filter(Boolean));_halls=all;_hallsCat=null;
    if(typeof _ovMemo!=="undefined")_ovMemo={key:null,out:[]};if(typeof renderMap==="function")renderMap()}
  catch(e){console.warn("halls",e);_halls=null}}
// Katalog für die Karte: Hallen (ohne die, zu denen ich selbst eine Venue habe) + noch nicht zugeordnete Venues der Kollegen
function hallsCatalog(){
  // Hallen, in denen noch kein Kollege war (nur aus dem Verzeichnis), verhalten sich wie bisher Verzeichnis-Einträge
  // (erst bei näherem Zoom, Text „Hier warst du noch nicht.“)
  const withColl=new Set(state.catalog.filter(c=>!c.mine&&c.hall_id).map(c=>c.hall_id));
  const halls=_halls.filter(h=>!_myHallIds.has(h.id)).map(h=>({id:"h_"+h.id,hallId:h.id,name:h.name,city:h.city,country:h.country,address:h.address,lat:h.lat,lng:h.lng,former:h.former_names||[],src:withColl.has(h.id)?"hall":"dir",mine:false}));
  const unlinked=state.catalog.filter(c=>!c.hall_id);
  return [...halls,...unlinked]}
// otherVenues() im Hallen-Modus mit den Hallen füttern – die bestehende Logik (Abgleich mit eigenen Venues) bleibt gleich
const _ovOrig=otherVenues;
otherVenues=function(){if(!hallsMode()||!_halls)return _ovOrig();
  const sc=state.catalog,sd=state.directory;
  if(!_hallsCat||_hallsCat._src!==sc||_hallsCat._n!==_halls.length){_hallsCat=hallsCatalog();_hallsCat._src=sc;_hallsCat._n=_halls.length}
  state.catalog=_hallsCat;state.directory=[];try{return _ovOrig()}finally{state.catalog=sc;state.directory=sd}};
// Katalog-Zeilen brauchen hall_id, damit zugeordnete Kollegen-Venues nicht doppelt erscheinen
function hallsFind(id){return typeof id==="string"&&id.startsWith("h_")&&_hallsCat?_hallsCat.find(x=>x.id===id):null}
document.addEventListener("click",e=>{if(!hallsMode())return;
  const b=e.target.closest('[data-act="trackOther"]');if(b){const c=hallsFind(b.dataset.id);if(c){e.stopImmediatePropagation();e.preventDefault();
    openTrackForm({kind:"osm",o:{name:c.name,lat:c.lat,lng:c.lng,address:c.address||"",city:c.city||"",country:c.country||"",cat:true,hallId:c.hallId},d:0},null)}}},true);
