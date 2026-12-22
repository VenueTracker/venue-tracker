/* Melden & Blockieren (für die App-Stores nötig, schützt vor Belästigung) */
let myBlocks=null; // Set der IDs, die ich blockiert habe
async function loadBlocks(force){if(myBlocks&&!force)return myBlocks;
  try{const {data,error}=await sb.rpc("my_blocks");if(error)throw error;myBlocks=new Set((data||[]).map(x=>x.id));window._blockList=data||[]}
  catch(e){console.warn(e);myBlocks=myBlocks||new Set()}return myBlocks}
function isBlockedByMe(uid){return !!(myBlocks&&myBlocks.has(uid))}
function safetyBtnsHtml(uid,name){const adm=typeof ADMIN_ID!=="undefined"&&state.user&&state.user.id===ADMIN_ID;return `<div class="psafety">${adm?`<button type="button" class="linkbtn admban" data-safety="ban" data-uid="${esc(uid)}" data-name="${esc(name)}">${ic("x")} Sperren</button>`:""}<button type="button" class="linkbtn" data-safety="report" data-uid="${esc(uid)}" data-name="${esc(name)}">${ic("flag")} Melden</button><button type="button" class="linkbtn" data-safety="block" data-uid="${esc(uid)}" data-name="${esc(name)}">${ic("ban")} Blockieren</button></div>`}
function blockedProfileHtml(uid,name){return `<div class="blockedbox">${ic("ban")}<b>Du hast ${esc(name||"diese Person")} blockiert.</b><span>Ihr seht euch gegenseitig nicht mehr in der Suche und bei Vorschlägen, und ihr könnt euch keine Anfragen schicken.</span>
  <button type="button" class="btn" data-safety="unblock" data-uid="${esc(uid)}" data-name="${esc(name||"")}">Blockierung aufheben</button></div>`}
const REPORT_REASONS=["Beleidigung oder Belästigung","Unangemessenes Profilbild oder Text","Fake-Profil oder Spam","Etwas anderes"];
function openReportDlg(uid,name){
  openSheet(`${name} melden`,`<form id="repf" autocomplete="off">
    <p class="hint" style="margin-top:0">Deine Meldung geht nur an das Venue-Tracker-Team. ${esc(name)} erfährt nicht, dass du gemeldet hast.</p>
    <label class="f">Was ist los?</label>
    <div class="crew-field" data-single="reason">${REPORT_REASONS.map(r=>`<button type="button" class="cchip" data-v="${esc(r)}">${esc(r)}</button>`).join("")}</div>
    <label class="f">Details <small class="pfhint" style="display:inline">(optional)</small></label>
    <textarea class="in" name="msg" maxlength="1000" placeholder="Was ist passiert?"></textarea>
    <div class="langrow" style="margin-top:14px"><span>${esc(name)} auch blockieren</span>${tglHtml("repBlock",true,`${esc(name)} auch blockieren`)}</div>
    <div class="formbtns"><button type="button" class="btn" data-act="fbCancel">Abbrechen</button><button type="submit" class="btn v">Meldung senden</button></div></form>`,"form");
  const f=$("#repf");
  $("#repBlock").onclick=()=>{const t=$("#repBlock");tglSet(t,!t.classList.contains("on"))};
  f.querySelectorAll('[data-single="reason"] .cchip').forEach(b=>b.addEventListener("click",()=>setTimeout(()=>{f.querySelectorAll('[data-single="reason"] .cchip').forEach(x=>x.classList.toggle("on",x===b))})));
  f.onsubmit=async e=>{e.preventDefault();const r=f.querySelector('[data-single="reason"] .cchip.on');
    if(!r){toast("Bitte einen Grund auswählen");return}
    const btn=f.querySelector('[type=submit]');btn.disabled=true;
    const {data,error}=await sb.rpc("report_user",{uid,reason:r.dataset.v,msg:(f.msg.value||"").trim()});
    if(error||data!=="ok"){btn.disabled=false;toast(data==="limit"?"Du hast heute schon viele Meldungen geschickt":"Senden fehlgeschlagen");return}
    const alsoBlock=$("#repBlock")&&$("#repBlock").classList.contains("on");
    if(alsoBlock)await doBlock(uid,name,true);
    closeSheet();toast(alsoBlock?`Danke! ${name} ist jetzt blockiert.`:"Danke für deine Meldung – wir schauen uns das an.")};
}
async function doBlock(uid,name,quiet){
  const {error}=await sb.rpc("block_user",{uid});if(error){toast("Blockieren fehlgeschlagen");return false}
  await loadBlocks(true);
  if(typeof loadFriends==="function")await loadFriends();if(typeof loadNotes==="function")loadNotes();
  if($("#fbox")&&typeof friendsHtml==="function")$("#fbox").innerHTML=friendsHtml();
  if(!quiet){closeSheet();toast(`${name} ist blockiert`)}return true}
function openBanDlg(uid,name){
  openSheet(`${name} sperren`,`<form id="banf"><p class="hint" style="margin-top:0"><b>Nur für dich als Admin.</b> ${esc(name)} wird sofort abgemeldet, kann sich nicht mehr anmelden und taucht für niemanden mehr auf. Alle Freundschaften von ${esc(name)} werden beendet. Die Einträge bleiben gespeichert – du kannst die Sperre unter Einstellungen → Blockierte Nutzer wieder aufheben.</p>
    <label class="f">Grund <small class="pfhint" style="display:inline">(nur für dich)</small></label><textarea class="in" name="reason" maxlength="300" placeholder="z. B. Beleidigungen nach Meldung von …"></textarea>
    <div class="formbtns"><button type="button" class="btn" data-act="fbCancel">Abbrechen</button><button type="submit" class="btn danger">Endgültig sperren</button></div></form>`,"form");
  $("#banf").onsubmit=async e=>{e.preventDefault();const {data,error}=await sb.rpc("admin_ban_user",{uid,reason:($("#banf").reason.value||"").trim()});
    if(error||data!=="ok"){toast("Sperren fehlgeschlagen");return}closeSheet();toast(`${name} ist gesperrt`);if(typeof loadFriends==="function")loadFriends()}}
async function openBlockList(){await loadBlocks(true);const l=window._blockList||[];
  const adm=typeof ADMIN_ID!=="undefined"&&state.user&&state.user.id===ADMIN_ID;let ban=[];
  if(adm){const {data}=await sb.rpc("admin_banned_list");ban=data||[]}
  const banHtml=adm?`<div class="secttl">Gesperrt (Admin)</div>${ban.length?`<div class="flist">${ban.map(u=>`<div class="frow"><span class="fn">${esc(u.username||"?")}<small class="nsub">${new Date(u.banned_at).toLocaleDateString("de-DE")}${u.ban_reason?` · ${esc(u.ban_reason)}`:""}</small></span><button class="btn sm" data-safety="unban" data-uid="${esc(u.id)}" data-name="${esc(u.username||"")}">Entsperren</button></div>`).join("")}</div>`:`<div class="fempty">Niemand gesperrt.</div>`}`:"";
  openSheet("Blockierte Nutzer",(l.length?`<p class="hint" style="margin-top:0">Diese Personen sehen dich nicht in der Suche und können dir keine Anfragen schicken.</p><div class="flist">${l.map(u=>`<div class="frow">${avatarHtml(u.avatar_url,u.username)}<span class="fn">${esc(u.username||"?")}</span><button class="btn sm" data-safety="unblock" data-uid="${esc(u.id)}" data-name="${esc(u.username||"")}" data-inlist="1">Aufheben</button></div>`).join("")}</div>`
    :`<div class="empty">Du hast niemanden blockiert.</div>`)+banHtml,"form")}
document.addEventListener("click",async e=>{const b=e.target.closest("[data-safety]");if(!b)return;e.preventDefault();
  const uid=b.dataset.uid,name=b.dataset.name||"Diese Person",a=b.dataset.safety;
  if(a==="report")openReportDlg(uid,name);
  else if(a==="block"){if(!await confirmDlg(`${name} blockieren? Ihr seht euch dann nicht mehr in der Suche und bei Vorschlägen, könnt euch keine Anfragen schicken, und eine bestehende Freundschaft wird beendet. ${name} wird darüber nicht benachrichtigt.`,"Blockieren"))return;doBlock(uid,name)}
  else if(a==="unblock"){const {error}=await sb.rpc("unblock_user",{uid});if(error){toast("Hat nicht geklappt");return}
    await loadBlocks(true);toast(`Blockierung von ${name} aufgehoben`);if(b.dataset.inlist)openBlockList();else openProfile(uid)}
  else if(a==="list")openBlockList()
  else if(a==="ban")openBanDlg(uid,name)
  else if(a==="unban"){if(!await confirmDlg(`Sperre von ${name} aufheben? ${name} kann sich dann wieder anmelden. Freundschaften müssen neu angefragt werden.`,"Entsperren"))return;
    const {error}=await sb.rpc("admin_unban_user",{uid});if(error){toast("Hat nicht geklappt");return}toast(`${name} ist entsperrt`);openBlockList()}});
