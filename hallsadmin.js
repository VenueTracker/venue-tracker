/* Venue Tracker – Admin: Hallen verwalten (nur ADMIN_ID; der Server prüft das ebenfalls)
   - doppelte Hallen zusammenlegen (Einträge, Crew-Notizen, alte Namen wandern mit)
   - einen Nutzer-Eintrag einer anderen (oder einer neuen) Halle zuordnen
   Einsätze und Namen der Nutzer-Einträge werden dabei nie verändert. */
let _vh={list:null,basket:[],q:""};
async function vhLoad(force){if(_vh.list&&!force)return _vh.list;
  const out=[];for(let f=0;;f+=1000){const {data,error}=await sb.rpc("admin_hall_list").range(f,f+999); // Server liefert höchstens 1000 auf einmal
    if(error)throw error;out.push(...(data||[]));if(!data||data.length<1000)break}
  _vh.list=out;return _vh.list}
function vhAfterChange(){_vh.list=null;
  try{if(typeof _hallsSt!=="undefined")_hallsSt=null;if(typeof loadHalls==="function")loadHalls()}catch(_){}
  try{if(typeof _crewCache!=="undefined")_crewCache.clear();if(typeof _crewOwnAt!=="undefined")_crewOwnAt=0}catch(_){}}
const vhSub=h=>[[h.city,h.country].filter(Boolean).join(", "),`${h.entries} ${h.entries===1?"Eintrag":"Einträge"}`,`${h.users} ${h.users===1?"Nutzer":"Nutzer"}`,
  h.crew?`${h.crew} Crew-Notiz${h.crew===1?"":"en"}`:"",!h.entries&&h.dir_id?"nur Verzeichnis":""].filter(Boolean).join(" · ");
const vhFormer=h=>(h.former_names||[]).length?`<small class="vhfn">früher: ${esc(h.former_names.join(", "))}</small>`:"";
function vhRow(h,mode){return `<div class="varow"><span class="vat"><b>${esc(h.name)}</b><small>${esc(vhSub(h))}</small>${vhFormer(h)}</span>
  ${mode==="basket"?`<button type="button" class="btn sm" data-vh-rem="${h.id}">✕</button>`
   :`<button type="button" class="btn sm" data-vh-open="${h.id}">Einträge</button><button type="button" class="btn sm v" data-vh-add="${h.id}" title="Zum Zusammenlegen auswählen">+</button>`}</div>`}

async function vaHallsRender(){
  const body=$("#vaBody");if(!body)return;
  const inp=$("#vaQ");if(inp&&!inp.value&&_vh.q)inp.value=_vh.q;
  if(!_vh.list){$("#vaInfo").textContent="Lade Hallen …";body.innerHTML="";
    try{await vhLoad()}catch(e){$("#vaInfo").textContent=/admin_hall_list|function|schema cache/i.test(e.message||"")?"Bitte zuerst supabase/halls_step9.sql in Supabase ausführen.":"Fehler: "+(e.message||e);return}
    if(_va.mode!=="halls"||!$("#vaBody"))return}
  const qw=norm(_vh.q).split(/\s+/).filter(Boolean);
  const inB=h=>_vh.basket.some(b=>b.id===h.id);
  const hits=qw.length?_vh.list.filter(h=>!inB(h)&&qw.every(w=>norm([h.name,h.city,h.country,h.address,...(h.former_names||[])].join(" ")).includes(w)))
    .sort((a,b)=>b.entries-a.entries||a.name.localeCompare(b.name,"de")).slice(0,80):[];
  $("#vaInfo").textContent=`${_vh.list.length} gemeinsame Hallen. Such oben nach Name oder Stadt. „Einträge“ zeigt, welche Nutzer dort waren – dort kannst du einen Eintrag einer anderen Halle zuordnen. Doppelte Hallen mit „+“ auswählen und zusammenlegen.`;
  body.innerHTML=(_vh.basket.length?`<div class="vagroup vabasket"><div class="secttl" style="margin:2px 0 6px">Zum Zusammenlegen (${_vh.basket.length})</div>${_vh.basket.map(h=>vhRow(h,"basket")).join("")}
      <div class="formbtns"><button type="button" class="btn sm" data-vh-bclear>Leeren</button><button type="button" class="btn sm v" data-vh-bmerge ${_vh.basket.length>1?"":"disabled"}>Zusammenlegen …</button></div></div>`:"")
    +(qw.length?(hits.length?hits.map(h=>vhRow(h)).join(""):`<div class="empty">Keine Halle gefunden.</div>`):`<div class="empty">Tipp: z. B. „Barclays“, „Wien“ oder einen früheren Namen eingeben.</div>`);
}

/* Zusammenlegen: welche Halle bleibt? */
function vhMergeAsk(){const b=_vh.basket.slice();if(b.length<2)return;
  const def=[...b].sort((x,y)=>y.entries-x.entries||y.crew-x.crew)[0];
  const far=Math.max(...b.flatMap(x=>b.map(y=>distKm(x,y))));
  openSheet("Hallen zusammenlegen",`<p class="hint">Welche Halle bleibt? Alle Einträge, Crew-Notizen und alten Namen der anderen kommen zu ihr, die anderen Hallen verschwinden. <b>Einsätze und die Namen in den Einträgen der Nutzer bleiben unverändert.</b></p>
    ${far>1?`<p class="hint revnote">⚠️ Die Hallen liegen ${far<10?far.toFixed(1).replace(".",","):Math.round(far)} km auseinander – wirklich dieselbe Halle?</p>`:""}
    <form id="vhMf">${b.map(h=>`<label class="varow" style="cursor:pointer"><input type="radio" name="t" value="${h.id}" ${h.id===def.id?"checked":""}><span class="vat"><b>${esc(h.name)}</b><small>${esc(vhSub(h))}</small>${vhFormer(h)}</span></label>`).join("")}
    <div class="formbtns"><button type="button" class="btn" id="vhMback">Zurück</button><button type="submit" class="btn v">Zusammenlegen</button></div></form>`,"vaask");
  const back=()=>openVenueAdmin("");$("#sheet")._back=back;$("#vhMback").onclick=back;
  $("#vhMf").onsubmit=async ev=>{ev.preventDefault();const tid=new FormData($("#vhMf")).get("t");const t=b.find(h=>h.id===tid);const others=b.filter(h=>h.id!==tid);
    if(!await confirmDlg(`${others.map(h=>`„${h.name}“`).join(", ")} in „${t.name}“ zusammenlegen? Das lässt sich nicht automatisch rückgängig machen.`,"Zusammenlegen"))return;
    const btn=$("#vhMf [type=submit]");if(btn)btn.disabled=true;
    const {data,error}=await sb.rpc("admin_hall_merge",{p_target:tid,p_others:others.map(h=>h.id)});
    if(error){if(btn)btn.disabled=false;toast("Fehler: "+error.message);return}
    toast(`Zusammengelegt: ${data.entries} ${data.entries===1?"Eintrag":"Einträge"}${data.crew?`, ${data.crew} Crew-Notiz${data.crew===1?"":"en"}`:""} jetzt bei „${t.name}“`);
    _vh.basket=[];vhAfterChange();openVenueAdmin("")}}

/* Einträge einer Halle */
async function vhDetail(hid){const h=(_vh.list||[]).find(x=>x.id===hid);if(!h){openVenueAdmin("");return}
  openSheet(h.name,`<div class="cityhead">${esc([h.address,h.city,h.country].filter(Boolean).join(", "))}</div>${vhFormer(h)}<p class="hint" id="vhDi">Lade Einträge …</p><div id="vhDb"></div>
    <div class="formbtns"><button type="button" class="btn" id="vhDback">Zurück</button><a class="btn" target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${h.lat}&mlon=${h.lng}#map=17/${h.lat}/${h.lng}">Karte</a></div>`,"vaask");
  const back=()=>openVenueAdmin("");$("#sheet")._back=back;$("#vhDback").onclick=back;
  const {data,error}=await sb.rpc("admin_hall_entries",{p_hall:hid});if(!$("#vhDb"))return;
  if(error){$("#vhDi").textContent="Fehler: "+error.message;return}
  const list=data||[];_vh.entries=list;_vh.cur=h;
  $("#vhDi").textContent=list.length?`${list.length} ${list.length===1?"Eintrag hängt":"Einträge hängen"} an dieser Halle. „Andere Halle“ ordnet einen Eintrag neu zu – Einsätze und Name des Eintrags bleiben, wie sie sind.`:"An dieser Halle hängt kein Eintrag (nur Verzeichnis).";
  $("#vhDb").innerHTML=list.map((v,i)=>`<div class="varow"><span class="vat"><b>${esc(v.username||"?")}${v.user_id===state.user.id?" (du)":""}</b><small>${esc([v.name&&norm(v.name)!==norm(h.name)?`„${v.name}“`:"",v.city&&norm(v.city)!==norm(h.city)?v.city:"",`${v.gigs} ${v.gigs===1?"Einsatz":"Einsätze"}`,v.crew?`${v.crew} Crew-Notiz${v.crew===1?"":"en"}`:"",v.rejected?"abgelehnt":v.approved===false?"in Prüfung":""].filter(Boolean).join(" · "))}</small></span>
    <button type="button" class="btn sm" data-vh-move="${i}">Andere Halle</button></div>`).join("")}

/* Eintrag neu zuordnen */
function vhPick(i){const v=(_vh.entries||[])[i],h=_vh.cur;if(!v||!h)return;
  openSheet("Andere Halle",`<p class="hint">Eintrag von <b>${esc(v.username||"?")}</b>: „${esc(v.name||"")}“${v.city?` in ${esc(v.city)}`:""} – hängt jetzt an <b>${esc(h.name)}</b>.${v.crew?` Seine ${v.crew} Crew-Notiz${v.crew===1?" wandert":"en wandern"} mit, wenn er sonst keinen Eintrag in dieser Halle hat.`:""}</p>
    <input class="in" id="vhPq" placeholder="Halle suchen …" autocomplete="off"><div id="vhPl" style="margin-top:6px"></div>
    <div class="formbtns"><button type="button" class="btn" id="vhPback">Zurück</button><button type="button" class="btn" id="vhPnew">Eigene neue Halle daraus machen</button></div>`,"vaask");
  const back=()=>vhDetail(h.id);$("#sheet")._back=back;$("#vhPback").onclick=back;
  const draw=()=>{const qw=norm($("#vhPq").value.trim()).split(/\s+/).filter(Boolean);
    let l=(_vh.list||[]).filter(x=>x.id!==h.id);
    l=qw.length?l.filter(x=>qw.every(w=>norm([x.name,x.city,x.country,...(x.former_names||[])].join(" ")).includes(w))).sort((a,b)=>distKm(a,h)-distKm(b,h)).slice(0,40)
      :l.map(x=>({x,d:distKm(x,h)})).sort((a,b)=>a.d-b.d).slice(0,8).map(o=>o.x);
    $("#vhPl").innerHTML=(qw.length?"":`<p class="hint" style="margin:2px 0">In der Nähe:</p>`)+(l.length?l.map(x=>{const d=distKm(x,h);
      return `<div class="varow"><span class="vat"><b>${esc(x.name)}</b><small>${esc([x.city,d<1?Math.round(d*1000)+" m entfernt":(d<10?d.toFixed(1).replace(".",","):Math.round(d))+" km entfernt",`${x.entries} ${x.entries===1?"Eintrag":"Einträge"}`].filter(Boolean).join(" · "))}</small></span><button type="button" class="btn sm v" data-vh-to="${x.id}">Zuordnen</button></div>`}).join(""):`<div class="empty">Keine Halle gefunden.</div>`)};
  $("#vhPq").oninput=draw;draw();
  const go=async(tid,label)=>{if(!await confirmDlg(`Eintrag von ${v.username||"?"} ${label}?`,"Zuordnen"))return;
    const {error}=await sb.rpc("admin_venue_set_hall",{p_venue:v.id,p_hall:tid});
    if(error){toast("Fehler: "+error.message);return}
    toast("Neu zugeordnet");vhAfterChange();try{await vhLoad(true)}catch(_){}vhDetail(h.id)};
  $("#vhPnew").onclick=()=>go(null,`als eigene neue Halle „${v.name||""}“ anlegen`);
  $("#vhPl").onclick=e=>{const b=e.target.closest("[data-vh-to]");if(!b)return;const x=_vh.list.find(y=>y.id===b.dataset.vhTo);if(x)go(x.id,`der Halle „${x.name}“ (${x.city}) zuordnen`)}}

document.addEventListener("click",e=>{if(!isAdmin())return;const t=e.target;
  const a=t.closest("[data-vh-add]");if(a){const h=(_vh.list||[]).find(x=>x.id===a.dataset.vhAdd);if(h&&!_vh.basket.some(b=>b.id===h.id))_vh.basket.push(h);vaHallsRender();return}
  const r=t.closest("[data-vh-rem]");if(r){_vh.basket=_vh.basket.filter(x=>x.id!==r.dataset.vhRem);vaHallsRender();return}
  if(t.closest("[data-vh-bclear]")){_vh.basket=[];vaHallsRender();return}
  if(t.closest("[data-vh-bmerge]")){vhMergeAsk();return}
  const o=t.closest("[data-vh-open]");if(o){vhDetail(o.dataset.vhOpen);return}
  const m=t.closest("[data-vh-move]");if(m){vhPick(+m.dataset.vhMove);return}
});
