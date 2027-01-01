/* ---------- Push-Mitteilungen aufs Handy ----------
   Einstellungen: an/aus + welche Arten (Freundschaftsanfragen, eingetragen, Freund in deiner Stadt, alles andere).
   Das Verschicken macht der Supabase-Dienst „push-send“ (supabase/push.sql + supabase/functions/push-send). */
const PUSH_FN=(window.VT_CONFIG&&VT_CONFIG.SUPABASE_URL||"")+"/functions/v1/push-send";
const PUSH_TYPES=[["requests","Freundschaftsanfragen","Friend requests"],["tagged","Kollege hat dich bei einem Einsatz eingetragen","A colleague added you to a show"],
  ["nearby","Freund ist gerade in deiner Stadt","A friend is in your city right now"],["other","Alles andere (angenommene Anfragen, Antworten, Likes)","Everything else (accepted requests, replies, likes)"]];
const pushEN=()=>typeof LANG!=="undefined"&&LANG==="en";
const pushSupported=()=>"serviceWorker" in navigator&&"PushManager" in window&&"Notification" in window;
const pushIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==="MacIntel"&&navigator.maxTouchPoints>1);
const pushStandalone=()=>matchMedia("(display-mode: standalone)").matches||navigator.standalone===true;
const pushPossible=()=>pushSupported()&&(!pushIOS()||pushStandalone());
function pushKeyBytes(b64){const p="=".repeat((4-b64.length%4)%4);const s=atob((b64+p).replace(/-/g,"+").replace(/_/g,"/"));return Uint8Array.from(s,c=>c.charCodeAt(0))}
async function pushPrefs(){const {data}=await sb.from("push_prefs").select("enabled,types").eq("user_id",state.user.id).maybeSingle();return data}
const swReady=()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,j)=>setTimeout(()=>j(new Error("nosw")),4000))]); // ohne Hintergrund-Dienst nicht ewig warten
async function pushSub(){try{const reg=await swReady();return await reg.pushManager.getSubscription()}catch(_){return null}}
async function pushSavePrefs(p){const {error}=await sb.from("push_prefs").upsert({user_id:state.user.id,lang:pushEN()?"en":"de",updated_at:new Date().toISOString(),...p});if(error)throw error}
async function pushEnable(types){
  if(!pushPossible())throw new Error("unsupported");
  const perm=await Notification.requestPermission();if(perm!=="granted")throw new Error("denied");
  const reg=await swReady();
  let sub=await reg.pushManager.getSubscription();
  if(!sub){const r=await fetch(PUSH_FN+"?op=key");if(!r.ok)throw new Error("key");const {key}=await r.json();
    sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:pushKeyBytes(key)})}
  const j=sub.toJSON();
  const {error}=await sb.from("push_subscriptions").upsert({endpoint:j.endpoint,user_id:state.user.id,p256dh:j.keys.p256dh,auth:j.keys.auth});if(error)throw error;
  await pushSavePrefs({enabled:true,...(types?{types}:{})});
}
async function pushDisable(){
  const sub=await pushSub();
  if(sub){try{await sb.from("push_subscriptions").delete().eq("endpoint",sub.endpoint)}catch(_){}try{await sub.unsubscribe()}catch(_){}}
  await pushSavePrefs({enabled:false});
}
/* Einstellungen-Abschnitt */
async function renderPushBox(){
  const box=document.getElementById("pushBox");if(!box)return;const en=pushEN();
  if(window.VT_NATIVE){box.innerHTML=`<p class="hint">${en?"Notifications in the iPhone app are coming with the next update. Until then you can get them on your computer or in the browser.":"Mitteilungen in der iPhone-App kommen mit dem nächsten Update. Bis dahin bekommst du sie am Computer oder im Browser."}</p>`;return}
  if(!pushSupported()){box.innerHTML=`<p class="hint">${en?"This browser can't receive notifications.":"Dieser Browser kann keine Mitteilungen empfangen."}</p>`;return}
  if(pushIOS()&&!pushStandalone()){box.innerHTML=`<p class="hint">${en?"On iPhone this only works if Venue Tracker is installed: in Safari tap Share → Add to Home Screen, then open it from there.":"Auf dem iPhone geht das nur, wenn Venue Tracker installiert ist: in Safari auf Teilen → Zum Home-Bildschirm, dann von dort öffnen."}</p>`;return}
  box.innerHTML=`<p class="hint">${en?"Loading …":"Lade …"}</p>`;
  let p=null,sub=null;try{[p,sub]=await Promise.all([pushPrefs(),pushSub()])}catch(_){}
  if(!document.getElementById("pushBox"))return;
  const denied=Notification.permission==="denied";
  const on=!!(p&&p.enabled&&sub&&Notification.permission==="granted");
  const types=(p&&p.types)||PUSH_TYPES.map(t=>t[0]);
  box.innerHTML=`<div class="langrow"><span>${en?"Notifications":"Mitteilungen"}</span>${tglHtml("pushTgl",on,en?"Notifications":"Mitteilungen")}</div>
    ${denied?`<p class="hint">${en?"Notifications are blocked in your phone settings for this app.":"Mitteilungen sind in den Handy-Einstellungen für diese App blockiert. Erlaube sie dort, dann hier einschalten."}</p>`:""}
    ${on?`<details class="pushdet"><summary><span>${en?"What to send":"Was du bekommst"}</span><b class="pushsum">${pushSumTxt(types,en)}</b>${ic("chevronDown")}</summary><div class="pushtypes"><label class="pushall"><input type="checkbox" data-pt="all" ${types.length===PUSH_TYPES.length?"checked":""}><span>${en?"Everything":"Alles"}</span></label>
      ${PUSH_TYPES.map(([k,de,e])=>`<label><input type="checkbox" data-pt="${k}" ${types.includes(k)?"checked":""}><span>${en?e:de}${k==="nearby"?`<small>${en?"Your city = “Where are you from?” in your profile, or where you work that day":"Deine Stadt = „Wo kommst du her?“ in deinem Profil, oder wo du am selben Tag arbeitest"}</small>`:""}</span></label>`).join("")}</div></details>`:""}`;
  const tg=box.querySelector("#pushTgl");
  tg.onclick=async()=>{const want=!tg.classList.contains("on");tglSet(tg,want);tg.disabled=true;
    try{if(want){await pushEnable();toast(en?"Notifications on":"Mitteilungen sind an")}else{await pushDisable();toast(en?"Notifications off":"Mitteilungen sind aus")}}
    catch(e){tglSet(tg,!want);toast(String(e&&e.message)==="denied"?(en?"Not allowed – please allow notifications for the app in your phone settings":"Nicht erlaubt – bitte in den Handy-Einstellungen Mitteilungen für die App erlauben")
      :(en?"Didn't work – please try again":"Hat nicht geklappt – bitte nochmal versuchen"));console.warn("Push",e)}
    setTimeout(renderPushBox,380)};
  box.querySelectorAll("[data-pt]").forEach(c=>c.onchange=async()=>{
    const all=box.querySelector('[data-pt="all"]');
    if(c.dataset.pt==="all")box.querySelectorAll('[data-pt]:not([data-pt="all"])').forEach(x=>x.checked=all.checked);
    else all.checked=[...box.querySelectorAll('[data-pt]:not([data-pt="all"])')].every(x=>x.checked);
    const t=[...box.querySelectorAll('[data-pt]:not([data-pt="all"])')].filter(x=>x.checked).map(x=>x.dataset.pt);
    const sm=box.querySelector(".pushsum");if(sm)sm.textContent=pushSumTxt(t,en);
    try{await pushSavePrefs({types:t,enabled:t.length>0});if(!t.length){await pushDisable();renderPushBox()}}catch(e){toast(en?"Couldn't save":"Konnte nicht gespeichert werden")}});
}
function pushSumTxt(t,en){const n=t.length,N=PUSH_TYPES.length;return n>=N?(en?"Everything":"Alles"):n===0?(en?"Nothing":"Nichts"):(en?`${n} of ${N}`:`${n} von ${N}`)}
/* Einmalige Frage (nur wo Mitteilungen möglich sind, nicht bei ganz neuen Konten) */
function maybePushAsk(){
  if(!state.user||!pushPossible()||Notification.permission!=="default")return;
  const k="vt-pushask-"+state.user.id;if(lsGet(k,null))return;
  const age=Date.now()-new Date(state.user.created_at||0).getTime();if(age<2*864e5)return;
  const go=()=>{if(!state.user)return;if(sheetBusy()||document.querySelector(".mvover")){setTimeout(go,5000);return}
    lsSet(k,Date.now());const en=pushEN();
    openSheet(en?"Notifications on your phone?":"Mitteilungen aufs Handy?",`<div class="pushask"><div class="pushbell">${ic("bell")}</div>
      <p>${en?"We'll let you know when …":"Wir sagen dir Bescheid, wenn …"}</p>
      <ul><li>${en?"someone sends you a friend request":"dir jemand eine Freundschaftsanfrage schickt"}</li><li>${en?"a colleague adds you to a show":"ein Kollege dich bei einem Einsatz einträgt"}</li><li>${en?"a friend is working in your city right now":"ein Freund gerade in deiner Stadt arbeitet"}</li></ul>
      <p class="hint">${en?"You can change this anytime in the settings.":"Das kannst du jederzeit in den Einstellungen ändern."}</p>
      <div class="formbtns"><button class="btn" type="button" id="pushLater">${en?"Later":"Später"}</button><button class="btn v" type="button" id="pushYes">${en?"Yes, please":"Ja, gerne"}</button></div></div>`,"info");
    $("#pushLater").onclick=()=>closeSheet();
    $("#pushYes").onclick=async()=>{$("#pushYes").disabled=true;try{await pushEnable();closeSheet();toast(en?"Notifications on":"Mitteilungen sind an")}
      catch(e){closeSheet();toast(String(e&&e.message)==="denied"?(en?"Not allowed – you can turn it on later in the settings":"Nicht erlaubt – du kannst es später in den Einstellungen einschalten"):(en?"Didn't work – try again in the settings":"Hat nicht geklappt – versuch es in den Einstellungen nochmal"))}};
  };
  setTimeout(go,9000);
}
/* Mitteilung angetippt → passende Stelle öffnen (?open=bell|buddies|friends) */
(function(){const q=new URLSearchParams(location.search);const o=q.get("open");if(!o)return;
  q.delete("open");history.replaceState(null,"",location.pathname+(q.toString()?"?"+q:""));
  const go=()=>{if(!state.user){setTimeout(go,800);return}
    if(o==="bell"&&typeof openNotes==="function")openNotes();else if(o==="buddies")setTab("buddies");else if(o==="friends")setTab("friends")};
  setTimeout(go,1200)})();
if("serviceWorker" in navigator)navigator.serviceWorker.addEventListener("message",e=>{const d=e.data||{};if(d.type==="vt-open"){
  if(d.open==="bell"&&typeof openNotes==="function")openNotes();else if(d.open==="buddies")setTab("buddies");else if(d.open==="friends")setTab("friends")}});
