/* Venue Tracker – „Was ist neu?“ einmalig für bestehende Nutzer nach einem Update.
   Für eine neue Ausgabe: WN_ID ändern und WN_ITEMS anpassen. */
const WN_ID="2026-12";
const WN_SINCE="2026-12-06"; // wer danach registriert ist, bekommt stattdessen die Einführung
const WN_ITEMS=[
  {ic:"star",de:["Errungenschaften","Sammle Abzeichen für Venues, Shows, Touren, Länder und mehr – von Bronze bis Legende. Zu finden in deinem Profil."],
             en:["Achievements","Collect badges for venues, shows, tours, countries and more – from bronze to legend. In your profile."]},
  {ic:"thumbup",de:["Daumen hoch für deine Crew","Neue Stufen deiner Freunde erscheinen in „Freunde unterwegs“ – mit 👍 gratulierst du."],
             en:["Thumbs up for your crew","Your friends' new levels show up in “Friends on the road” – congratulate them with 👍."]},
  {ic:"route",de:["Tourroute & Kilometer","Die laufende Tour wird als Route auf der Karte gezeigt, jede Produktion mit gefahrenen Kilometern."],
             en:["Tour route & kilometres","Your current tour is drawn on the map, every production shows the kilometres driven."]},
  {ic:"mic",de:["Festivals & viele Termine","Mit „bis“ trägst du mehrere Tage auf einmal ein. In einer Venue gibt es „Mehrere Termine“ für viele Einzeltermine in derselben Halle."],
             en:["Festivals & many dates","Use “to” to add several days at once. Inside a venue, “Several dates” adds lots of separate dates at the same place."]},
  {ic:"edit",de:["Nachträglich bearbeiten","Stift bei jeder Show: Datum, Halle oder Produktion ändern. Mit „+ Show“ ergänzt du auch beendete Touren."],
             en:["Edit afterwards","Pencil on every show: change date, venue or production. “+ Show” also adds to finished tours."]},
  {ic:"search",de:["Bessere Suche","Länder eingeben zeigt alle Venues dort. Unbekannte Hallen (z. B. im Ausland) werden online gefunden, US-Daten beim Import erkannt."],
             en:["Better search","Type a country to list its venues. Unknown venues (e.g. abroad) are found online, US dates are recognised on import."]},
  {ic:"qr",de:["QR-Code zum Einladen","Kollege scannt – und ihr seid Freunde. Im Profil neben „Freunde einladen“."],
             en:["QR code invites","A colleague scans it – and you're friends. In your profile next to “Invite friends”."]},
  {ic:"globe",de:["Jahresrückblick & Englisch","Ab 25. Dezember wartet dein Jahr 2026 als Rückblick zum Teilen. Die App gibt's jetzt auch auf Englisch."],
             en:["Year in review & English","From 25 December your 2026 is waiting as a shareable review. The app is now available in English too."]}
];
function maybeWhatsNew(){
  if(!state.user)return;const m=state.user.user_metadata||{},uid=state.user.id;
  if(m.whatsnew===WN_ID||lsGet("vt-wn-"+uid,null)===WN_ID)return;
  const created=(state.user.created_at||"").slice(0,10);
  const isNew=created&&created>=WN_SINCE&&!m.onboarded;
  if(isNew){wnDone(true);return}
  const t=setInterval(()=>{
    if(!state.venues.length)return; // Daten abwarten
    if(document.querySelector(".sheet.on")||document.getElementById("onboard")?.classList.contains("on")||document.getElementById("recap")?.classList.contains("on"))return;
    clearInterval(t);showWhatsNew();
  },700);
  setTimeout(()=>clearInterval(t),30000);
}
function wnDone(silent){const uid=state.user&&state.user.id;if(!uid)return;lsSet("vt-wn-"+uid,WN_ID);
  sb.auth.updateUser({data:{whatsnew:WN_ID}}).catch(()=>{});if(!silent)closeSheet()}
function showWhatsNew(){
  wnDone(true); // gilt als gesehen, auch wenn man mit ✕ schließt
  const en=typeof LANG!=="undefined"&&LANG==="en";
  openSheet(en?"What's new":"Neu im Venue Tracker",`<div class="wn" data-noi18n>
    <p class="wnlead">${en?"Here's a quick overview of what has changed recently:":"Hier ein kurzer Überblick, was sich zuletzt getan hat:"}</p>
    ${WN_ITEMS.map((x,i)=>{const [t,d]=en?x.en:x.de;return `<div class="wnrow" style="animation-delay:${.05+i*.06}s"><span class="wnic">${ic(x.ic)}</span><div><b>${esc(t)}</b><small>${esc(d)}</small></div></div>`}).join("")}
    <div class="formbtns" style="margin-top:14px"><button class="btn" data-wn="log">${en?"Full changelog":"Alle Änderungen"}</button><button class="btn v" data-wn="ok">${en?"Got it":"Alles klar"}</button></div>
  </div>`,"form");
}
document.addEventListener("click",e=>{const b=e.target.closest("[data-wn]");if(!b)return;
  if(b.dataset.wn==="ok")closeSheet();else if(typeof openChangelog==="function")openChangelog()});

// falls die Anmeldung schon vor dem Laden dieser Datei fertig war
if(state.user)maybeWhatsNew();
