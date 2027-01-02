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

  // Teilen: Text und Links über das iOS-Teilen-Menü, falls die Webansicht es selbst nicht anbietet
  if(P.Share&&!navigator.share){
    try{Object.defineProperty(navigator,"share",{configurable:true,value:d=>P.Share.share({title:d&&d.title,text:d&&d.text,url:d&&d.url}).catch(e=>{
      if(/cancel/i.test(String(e&&e.message||"")))throw Object.assign(new Error("Abgebrochen"),{name:"AbortError"});throw e})})}catch(_){}
  }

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
