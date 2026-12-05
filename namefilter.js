"use strict";
/* Venue Tracker – Prüfung von Benutzernamen
   Blockiert rassistische, diskriminierende und grob beleidigende Begriffe,
   auch in verschleierter Schreibweise (z. B. Zahlen statt Buchstaben, Punkte dazwischen,
   doppelte Buchstaben). Kein Filter ist perfekt – Liste bei Bedarf ergänzen. */
(function(){
  // Begriffe, die irgendwo im Namen vorkommen dürfen nicht (Teilwort-Suche)
  const PART=[
    // rassistisch / ethnisch abwertend
    "neger","nigger","nigga","negro","kanake","kanacke","zigeuner","bimbo","schlitzauge","kameltreiber",
    "musel","ziegenficker","polacke","kuemmeltuerke","judensau","saujude","drecksjude","kike","chink","gook",
    "wetback","sandnigger","raghead","towelhead","darkie","jigaboo","halbblut",
    // Nationalsozialismus / Rechtsextremismus
    "hitler","nazi","siegheil","heilhitler","1488","whitepower","whitepride","kukluxklan","kkk","untermensch",
    "rassenschande","judenraus","auslaenderraus","deutschlanddendeutschen","arischerasse","herrenrasse","holocaust",
    "auschwitz","reichsbuerger","ssgruppe","waffenss","nsdap","adolf88","hh88","88hh",
    // homo-/transfeindlich, behindertenfeindlich
    "schwuchtel","faggot","tranny","tunte","kampflesbe","spasti","spast","behindi","kruepel","krueppel",
    "retard","schwulesau",
    // grob beleidigend / sexistisch
    "fotze","hure","nutte","schlampe","wichser","hurensohn","arschloch","fick","bitch","whore","slut","cunt",
    "vergewaltig","paedophil","pedophil","kinderficker"
  ];
  // kurze Begriffe: nur als eigenes Wort (sonst zu viele Fehltreffer, z. B. „Raccoon“)
  const WORD=["fag","fags","spic","paki","ss","nsu","coon","mongo","transe","pedo","paedo","rapist"];

  function base(s){
    return String(s||"").toLowerCase()
      .replace(/ä/g,"ae").replace(/ö/g,"oe").replace(/ü/g,"ue").replace(/ß/g,"ss")
      .normalize("NFD").replace(/[̀-ͯ]/g,"");
  }
  function deleet(s){
    return s.replace(/0/g,"o").replace(/1|!|\|/g,"i").replace(/3/g,"e").replace(/4|@/g,"a")
      .replace(/5|\$/g,"s").replace(/7/g,"t").replace(/8/g,"b").replace(/9/g,"g").replace(/€/g,"e");
  }
  const squeeze=s=>s.replace(/(.)\1+/g,"$1");
  const lettersOnly=s=>s.replace(/[^a-z0-9]/g,"");

  function variants(name){
    const b=base(name);
    const raw=lettersOnly(b);                 // mit Zahlen (für 1488, 88hh …)
    const leet=lettersOnly(deleet(b));        // Zahlen → Buchstaben
    return [...new Set([raw,leet,squeeze(raw),squeeze(leet)])];
  }
  function words(name){
    return base(name).split(/[^a-z0-9]+/).filter(Boolean);
  }

  window.checkUsername=function(name){
    const n=String(name||"").trim();
    if(n.length<3)return "Der Benutzername braucht mindestens 3 Zeichen.";
    if(n.length>20)return "Der Benutzername darf höchstens 20 Zeichen haben.";
    if(!/^[A-Za-zÄÖÜäöüß0-9._-]+$/.test(n))return "Erlaubt sind Buchstaben, Zahlen, Punkt, Binde- und Unterstrich – keine Leerzeichen.";
    if(!/[A-Za-zÄÖÜäöüß]/.test(n))return "Der Benutzername muss mindestens einen Buchstaben enthalten.";
    const vs=variants(n);
    const partHit=PART.some(w=>{const sw=squeeze(w);return vs.some(v=>v.includes(w)||(sw.length>=4&&v.includes(sw)))});
    const ws=words(n);
    const wordHit=WORD.some(w=>ws.includes(w));
    if(partHit||wordHit)return "Dieser Benutzername ist nicht erlaubt. Bitte wähle einen anderen.";
    return "";
  };
})();
