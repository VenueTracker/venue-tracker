/* Venue Tracker – iPhone-App (Capacitor-Hülle): echte Handy-Funktionen, wenn die Seite in der App läuft.
   Im normalen Browser (PC, Safari, Android-Browser) passiert hier gar nichts. */
(function(){
  const C=window.Capacitor;
  window.VT_NATIVE=!!(C&&typeof C.isNativePlatform==="function"&&C.isNativePlatform());
  if(!window.VT_NATIVE)return;
  document.documentElement.classList.add("native");
  const P=C.Plugins||{};

  // Standort über die App statt über die Webseite: fragt nur einmal (iOS-Dialog), nicht bei jedem Start
  if(P.Geolocation){const G=P.Geolocation;
    const pos=p=>({coords:{latitude:p.coords.latitude,longitude:p.coords.longitude,accuracy:p.coords.accuracy,
      altitude:p.coords.altitude??null,altitudeAccuracy:p.coords.altitudeAccuracy??null,heading:p.coords.heading??null,speed:p.coords.speed??null},timestamp:p.timestamp||Date.now()});
    const err=e=>{const m=String((e&&e.message)||e||"");return {code:/denied|permission|not authorized/i.test(m)?1:/timeout/i.test(m)?3:2,message:m||"Standort nicht verfügbar",PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3}};
    const opts=o=>({enableHighAccuracy:!!(o&&o.enableHighAccuracy),timeout:(o&&o.timeout)||15000,maximumAge:(o&&o.maximumAge)||0});
    const watches={};let n=0;
    const geo={
      getCurrentPosition(ok,fail,o){G.getCurrentPosition(opts(o)).then(p=>ok&&ok(pos(p))).catch(e=>fail&&fail(err(e)))},
      watchPosition(ok,fail,o){const k=++n;G.watchPosition(opts(o),(p,e)=>{if(e){fail&&fail(err(e));return}if(p&&ok)ok(pos(p))}).then(id=>{watches[k]=id});return k},
      clearWatch(k){const id=watches[k];if(id!=null){G.clearWatch({id});delete watches[k]}}};
    try{Object.defineProperty(navigator,"geolocation",{value:geo,configurable:true})}catch(_){}
  }

  // Teilen und Speichern: Text, Links UND Dateien (Bilder, Backup) über das iOS-Teilen-Menü.
  // Von dort kann man in Fotos sichern, in „Dateien“ speichern, per WhatsApp schicken oder bei Instagram posten.
  const has=n=>{try{return C.isPluginAvailable(n)}catch(_){return false}};
  const abort=()=>Object.assign(new Error("Abgebrochen"),{name:"AbortError"});
  const b64=b=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(String(r.result).split(",")[1]||"");r.onerror=rej;r.readAsDataURL(b)});
  async function shareFiles(files,title,text){
    const uris=[];
    for(const f of files){const name=String(f.name||"datei").replace(/[^\w.\-]+/g,"_");
      const r=await P.Filesystem.writeFile({path:name,data:await b64(f),directory:"CACHE"});uris.push(r.uri)}
    try{await P.Share.share({title:title||undefined,text:text||undefined,files:uris})}
    catch(e){if(/cancel/i.test(String(e&&e.message||"")))throw abort();throw e}
  }
  window.vtShareFiles=shareFiles;
  const webShare=navigator.share?navigator.share.bind(navigator):null;
  const canFiles=()=>has("Filesystem")&&has("Share");
  try{Object.defineProperty(navigator,"canShare",{configurable:true,value:d=>!!d&&(!(d.files&&d.files.length)||canFiles())})}catch(_){}
  try{Object.defineProperty(navigator,"share",{configurable:true,value:async d=>{d=d||{};
    if(d.files&&d.files.length){if(!canFiles())throw new Error("Teilen von Dateien nicht möglich");return shareFiles(d.files,d.title,d.text)}
    if(has("Share"))return P.Share.share({title:d.title,text:d.text,url:d.url}).catch(e=>{if(/cancel/i.test(String(e&&e.message||"")))throw abort();throw e});
    if(webShare)return webShare(d);throw new Error("Teilen nicht möglich")}})}catch(_){}
  // Downloads (Backup, Bilder): Links mit download-Attribut laufen in der App ins Leere → stattdessen Teilen-Menü
  const aClick=HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click=function(){
    if(this.download&&/^(blob|data):/.test(this.href)&&canFiles()){const name=this.download;
      fetch(this.href).then(r=>r.blob()).then(b=>shareFiles([new File([b],name,{type:b.type||"application/octet-stream"})],name))
        .catch(e=>{if(!e||e.name!=="AbortError")try{window.toast("Speichern hat nicht geklappt")}catch(_){}});
      return}
    return aClick.call(this)};

  // leichtes Vibrieren (Haptik) bei Rückmeldungen der App
  window.vtHaptic=function(style){try{P.Haptics&&P.Haptics.impact({style:style||"LIGHT"})}catch(_){}};
  document.addEventListener("DOMContentLoaded",()=>{
    if(typeof window.toast==="function"&&!window.toast._hap){const t=window.toast;window.toast=function(){window.vtHaptic("LIGHT");return t.apply(this,arguments)};window.toast._hap=1}
    // Karte nach dem Startbildschirm und beim Zurückkehren in die App neu vermessen und zeichnen
    // (solange der Startbildschirm darüber liegt, misst die Karte ihre Größe manchmal falsch → leere Karte)
    const fixMap=()=>{try{if(typeof map!=="undefined"&&map){map.invalidateSize();if(typeof renderMap==="function")renderMap()}}catch(_){}};
    [400,1500,2300,2800,4000].forEach(t=>setTimeout(fixMap,t));
    window.addEventListener("resize",()=>setTimeout(fixMap,60));
    document.addEventListener("visibilitychange",()=>{if(!document.hidden)setTimeout(fixMap,250)});
    if(P.App&&P.App.addListener)try{P.App.addListener("resume",()=>setTimeout(fixMap,250))}catch(_){}
    // Startbildschirm blendet die App selbst aus (2 s, weich ausgeblendet) – hier nicht vorzeitig ausblenden
  });
})();
