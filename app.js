/* Chartreuse — application principale */
let me=null,MP={},isAdm=false,tab="chats",cur=null;
let CV={},FR={},RQ={},SNT={},BL={},PR={},NOTES={},PREV=null,UNREADTOT=0;
const ACT={};
const REACT=["👍","❤️","😂","😮","😢","🙏","🔥","👏"];
const pref=(k,d=true)=>MP.prefs&&MP.prefs[k]!==undefined?MP.prefs[k]:d;
const dmId=(a,b)=>[a,b].sort().join("_");
const peerOf=c=>c.split("_").find(x=>x!=me);

auth.onAuthStateChanged(async u=>{
  if(!u){location.replace("index.html");return}
  if(me)return;
  if(await ipBanned()){await auth.signOut();location.replace("index.html?b=ip");return}
  let s;try{s=await R("users/"+u.uid).once("value")}catch(e){return suspended(u.uid)}
  if(!s.exists()){location.replace("index.html?finish=1");return}
  me=u.uid;MP=s.val();UC[me]=MP;UP[me]=Promise.resolve(MP);isAdm=isAdminUser(u);applyPrefs(MP.prefs);init();
});
async function suspended(u){let why="";try{const b=await R("banned/"+u).once("value");why=(b.val()||{}).why||""}catch(e){}
  document.body.innerHTML=`<div class="bg"><i></i><i></i><i></i></div><div style="min-height:100dvh;display:grid;place-items:center;padding:20px"><div class="glass md" style="text-align:center"><h2>Compte suspendu</h2><p class="mu">${esc(why)||"Ton accès à Chartreuse a été suspendu."}</p><div class="acts" style="justify-content:center"><button class="btn" onclick="auth.signOut()">Se déconnecter</button></div></div></div>`}

function init(){
  $("#elogo").innerHTML=LOGO;
  $("#rail").innerHTML=railHTML();$("#bot").innerHTML=botHTML();
  $("#list .ph").insertAdjacentHTML("beforeend",`<button class="ib" data-act="newgroup" title="Nouveau groupe" aria-label="Nouveau groupe">${I("plus")}</button>`);
  armPresence();logSession(me);
  R("friends/"+me).on("value",s=>{FR=s.val()||{};Object.keys(FR).forEach(u=>{userOf(u).then(()=>renderList());watchP(u)});loadNotes();renderList()});
  R("requests/"+me).on("value",s=>{RQ=s.val()||{};Object.keys(RQ).forEach(u=>userOf(u).then(renderList));badges();renderList()});
  R("sent/"+me).on("value",s=>{SNT=s.val()||{};Object.keys(SNT).forEach(u=>userOf(u));renderList()});
  R("blocks/"+me).on("value",s=>{BL=s.val()||{}});
  R("userconvs/"+me).on("value",s=>{const n=s.val()||{};diffNotify(n);CV=n;Object.values(n).forEach(v=>{if(v.pe){userOf(v.pe).then(renderList);watchP(v.pe)}});badges();renderList()});
  setInterval(loadNotes,60000);setInterval(()=>{if(cur)statusLine()},30000);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&cur)markRead()});
  addEventListener("focus",()=>{if(cur)markRead()});
  const a=new URLSearchParams(location.search).get("add");if(a)quickAdd(a);
  $("#q").addEventListener("input",()=>{clearTimeout(init.t);init.t=setTimeout(searchUsers,250);renderList()});
  setupDnD();
}
const railHTML=()=>`<div class="logo">${LOGO}</div>
 <button class="ib ${tab=="chats"?"on":""}" data-act="tab" data-t="chats" title="Discussions" aria-label="Discussions">${I("chat",22)}<b class="bdg" id="b1" hidden></b></button>
 <button class="ib ${tab=="friends"?"on":""}" data-act="tab" data-t="friends" title="Amis" aria-label="Amis">${I("users",22)}<b class="bdg" id="b2" hidden></b></button>
 <span class="sp"></span>
 ${isAdm?`<a class="ib" href="admin.html" title="Administration" aria-label="Administration">${I("shield",22)}</a>`:""}
 <button class="ib" data-act="settings" title="Paramètres" aria-label="Paramètres">${I("gear",22)}</button>
 <button class="ib" data-act="me" title="Mon profil" aria-label="Mon profil" style="width:auto;height:auto;margin-top:4px">${av(me,MP.name||MP.pseudo,40)}</button>`;
const botHTML=()=>`<button class="ib ${tab=="chats"?"on":""}" data-act="tab" data-t="chats" aria-label="Discussions">${I("chat",24)}<b class="bdg" id="c1" hidden></b></button>
 <button class="ib ${tab=="friends"?"on":""}" data-act="tab" data-t="friends" aria-label="Amis">${I("users",24)}<b class="bdg" id="c2" hidden></b></button>
 ${isAdm?`<a class="ib" href="admin.html" aria-label="Administration">${I("shield",24)}</a>`:""}
 <button class="ib" data-act="settings" aria-label="Paramètres">${I("gear",24)}</button>`;
function badges(){const n=Object.values(CV).reduce((a,v)=>a+(v.mu?0:(v.n||0)),0),r=Object.keys(RQ).length;UNREADTOT=n;
  for(const [id,v] of [["b1",n],["c1",n],["b2",r],["c2",r]]){const e=$("#"+id);if(e){e.hidden=!v;e.textContent=v>99?"99+":v}}
  document.title=(n?`(${n}) `:"")+"Chartreuse"}

/* Délégation de clics */
document.addEventListener("click",e=>{const a=e.target.closest("[data-act]");if(!a)return;const f=ACT[a.dataset.act];if(f){e.preventDefault();f(a.dataset,a,e)}});
ACT.tab=d=>{tab=d.t;$("#q").value="";$("#rail").innerHTML=railHTML();$("#bot").innerHTML=botHTML();$("#app").dataset.view="list";badges();renderList()};
ACT.back=()=>{$("#app").dataset.view="list";closeConvUI()};

/* Présence */
function armPresence(){const on=pref("presence"),p=R("presence/"+me),v=on?{o:0,l:TS,h:0}:{o:0,l:0,h:1};
  db.ref(".info/connected").on("value",s=>{if(!s.val())return;p.onDisconnect().set(v).then(()=>p.set(on?{o:1,l:TS,h:0}:{o:0,l:0,h:1}))})}
const watched={};
function watchP(u){if(watched[u]||u==me)return;watched[u]=1;R("presence/"+u).on("value",s=>{PR[u]=s.val()||{};paintPresence();if(cur&&peerOf2()==u)statusLine()})}
function paintPresence(){$$(".pd[data-p]").forEach(e=>{const p=PR[e.dataset.p];e.className="pd"+(p&&p.o&&pref("presence")?" on":"")})}
window.paintPresence=paintPresence;
function presText(u){const p=PR[u];if(!pref("presence")||!p||p.h)return"";if(p.o)return"En ligne";return p.l?"Vu "+ago(p.l):""}

/* Notifications */
let audioCtx;function beep(){try{audioCtx=audioCtx||new AudioContext();const o=audioCtx.createOscillator(),g=audioCtx.createGain();o.type="sine";o.frequency.value=720;g.gain.value=.06;o.connect(g);g.connect(audioCtx.destination);o.start();g.gain.exponentialRampToValueAtTime(.0001,audioCtx.currentTime+.25);o.stop(audioCtx.currentTime+.26)}catch(e){}}
function diffNotify(n){if(PREV===null){PREV=Object.fromEntries(Object.entries(n).map(([k,v])=>[k,v.ts||0]));return}
  for(const [c,v] of Object.entries(n)){const old=PREV[c]||0;if((v.ts||0)>old&&v.u&&v.u!=me){if(c==cur&&!document.hidden){markReadSoon();continue}
    if(v.mu)continue;const title=convName(c,v),who=v.t=="g"?nm(v.u)+" : ":"";
    if(pref("sound",true))beep();
    if(document.hidden&&"Notification"in window&&Notification.permission=="granted"&&pref("notif",true)){const nt=new Notification(title,{body:who+(v.p||"Nouveau message"),icon:"icon-192.png",tag:c});nt.onclick=()=>{focus();openConv(c)}}
    else if(!document.hidden){const t=document.createElement("div");t.className="toast nf";t.innerHTML=`${av(v.t=="g"?v.u:v.pe,title,30)}<div><b>${esc(title)}</b><br><small class="mu">${esc(who+(v.p||""))}</small></div>`;t.onclick=()=>{openConv(c);t.remove()};let c2=$(".toasts");if(!c2){c2=document.createElement("div");c2.className="toasts";document.body.append(c2)}c2.append(t);hydrateAv(t);setTimeout(()=>t.remove(),4500)}}
    PREV[c]=v.ts||0}
  for(const [k,v] of Object.entries(n))PREV[k]=v.ts||0}

/* Notes (25 h) */
async function loadNotes(){const ids=Object.keys(FR),out={};await Promise.all([me,...ids].map(async u=>{try{const v=(await R("notes/"+u).once("value")).val();if(v&&v.exp>Date.now())out[u]=v;else if(u==me&&v)R("notes/"+me).remove()}catch(e){}}));NOTES=out;if(tab=="chats")renderList()}
function notesHTML(){const mine=NOTES[me];let h=`<button class="nt me" data-act="note"><span class="bub">${mine?esc(mine.t):"Votre note"}</span>${av(me,MP.name||MP.pseudo,52)}<span class="n">${mine?"Ma note":"Ajouter"}</span></button>`;
  for(const u of Object.keys(FR))if(NOTES[u])h+=`<button class="nt" data-act="noteview" data-u="${u}"><span class="bub">${esc(NOTES[u].t)}</span>${av(u,nm(u),52)}<span class="n">${esc(nm(u))}</span></button>`;return`<div class="notes">${h}</div>`}
ACT.note=async()=>{const m=NOTES[me];const o=modal(`<h2>Ma note</h2><p class="mu" style="margin:0 0 12px">Visible par vos amis pendant 25 heures.</p><input id="v" maxlength="60" placeholder="Une pensée, une humeur, une actu…" value="${esc(m?m.t:"")}"><div class="acts">${m?'<button class="btn dg" id="d">Supprimer</button>':""}<button class="btn" id="n">Annuler</button><button class="btn pri" id="y">Partager</button></div>`);$("#v",o).focus();
  $("#n",o).onclick=()=>o.close();if(m)$("#d",o).onclick=async()=>{await R("notes/"+me).remove();NOTES={...NOTES};delete NOTES[me];o.close();renderList()};
  $("#y",o).onclick=async()=>{const t=$("#v",o).value.trim();if(!t)return;const v={t,ts:Date.now(),exp:Date.now()+25*36e5};try{await R("notes/"+me).set({t,ts:TS,exp:v.exp});NOTES[me]=v;o.close();renderList()}catch(e){toast("Publication impossible","err")}}};
ACT.noteview=d=>{const n=NOTES[d.u];if(!n)return;const o=modal(`<div style="text-align:center">${av(d.u,nm(d.u),72)}<h2 style="margin-top:10px">${esc(nm(d.u))}</h2><p style="font-size:1.2rem;margin:10px 0 4px">${esc(n.t)}</p><small class="mu">Expire dans ${Math.max(1,Math.round((n.exp-Date.now())/36e5))} h</small></div><input id="v" style="margin-top:16px" placeholder="Répondre à la note…"><div class="acts"><button class="btn" id="n">Fermer</button><button class="btn pri" id="y">Envoyer</button></div>`);hydrateAv(o);
  $("#n",o).onclick=()=>o.close();$("#y",o).onclick=async()=>{const t=$("#v",o).value.trim();o.close();await openDM(d.u);if(t){REPLY={id:"note",u:d.u,t:"Note : "+n.t};$("#ta").value=t;send()}else{REPLY={id:"note",u:d.u,t:"Note : "+n.t};replyBar();$("#ta").focus()}}};

/* Liste */
function convName(c,v){return v.t=="g"?(v.g||"Groupe"):nm(v.pe)}
function renderList(){const el=$("#scr");if(!el||!me)return;const q=$("#q").value.trim().toLowerCase().replace(/^@/,"");$("#ttl").textContent=tab=="chats"?"Discussions":"Amis";
  const gb=$("#list .ph .ib");if(gb)gb.style.visibility=tab=="chats"?"visible":"hidden";
  el.innerHTML=tab=="chats"?chatsHTML(q):friendsHTML(q);hydrateAv(el);paintPresence()}
function chatsHTML(q){const arr=Object.entries(CV).filter(([c,v])=>(v.ts||v.t)&&(!q||convName(c,v).toLowerCase().includes(q))).sort((a,b)=>(b[1].ts||0)-(a[1].ts||0));
  let h=q?"":notesHTML();
  h+=arr.map(([c,v])=>{const name=convName(c,v),un=v.n>0&&!v.mu,pv=v.p?((v.u==me?"Vous : ":v.t=="g"?nm(v.u)+" : ":"")+esc(v.p)):'<i class="mu">Aucun message</i>';
    return`<div class="it ${cur==c?"on":""} ${un?"un":""}" data-act="open" data-c="${c}" data-pd><div style="position:relative">${v.t=="g"?av(c,name,48,"sq"):av(v.pe,name,48)}</div><div class="m"><div class="n"><b>${esc(name)}</b><small>${v.ts?shortTime(v.ts):""}</small></div><div class="p">${pv}</div></div><div class="act">${v.m&&un?`<span class="cnt">@</span>`:""}${un?`<span class="cnt">${v.n>99?"99+":v.n}</span>`:""}${v.mu?`<span class="mu">${I("bellx",16)}</span>`:""}</div></div>`}).join("");
  if(!arr.length&&!q)h+=`<div class="empty">${I("chat",34)}<p>Aucune discussion pour l'instant.<br>Ajoutez des amis pour commencer.</p><button class="btn pri sm" data-act="tab" data-t="friends">Trouver des amis</button></div>`;
  if(q)h+=`<div class="sec">Personnes</div><div id="sr"></div>`;return h}
ACT.open=d=>openConv(d.c);

/* Amis */
function friendsHTML(q){const rq=Object.keys(RQ),sn=Object.keys(SNT),fr=Object.keys(FR).filter(u=>!q||(UC[u]?.pseudo||"").toLowerCase().includes(q)||nm(u).toLowerCase().includes(q));
  let h="";if(q)h+=`<div class="sec">Résultats</div><div id="sr"><p class="mu" style="padding:6px 10px">Recherche…</p></div>`;
  if(rq.length&&!q)h+=`<div class="sec">Demandes reçues <span class="cnt">${rq.length}</span></div>`+rq.map(u=>`<div class="it" data-pd>${av(u,nm(u),44)}<div class="m"><div class="n"><b>${esc(nm(u))}</b></div><div class="p">@${esc(UC[u]?.pseudo||"")}</div></div><div class="act"><button class="btn pri sm" data-act="accept" data-u="${u}">Accepter</button><button class="ib" data-act="decline" data-u="${u}" title="Refuser" aria-label="Refuser">${I("x")}</button></div></div>`).join("");
  if(!q)h+=`<div id="sg"></div>`;
  h+=`<div class="sec">Mes amis (${Object.keys(FR).length})</div>`+(fr.map(u=>`<div class="it" data-pd>${av(u,nm(u),44)}<div class="m" data-act="dm" data-u="${u}"><div class="n"><b>${esc(nm(u))}</b></div><div class="p">${esc(presText(u)||"@"+(UC[u]?.pseudo||""))}</div></div><div class="act"><button class="ib" data-act="dm" data-u="${u}" title="Écrire" aria-label="Écrire">${I("chat")}</button><button class="ib" data-act="fmenu" data-u="${u}" aria-label="Plus">${I("dots")}</button></div></div>`).join("")||`<div class="empty"><p>Aucun ami pour le moment.<br>Cherchez un pseudo ci-dessus.</p></div>`);
  if(sn.length&&!q)h+=`<div class="sec">Demandes envoyées</div>`+sn.map(u=>`<div class="it" data-pd>${av(u,nm(u),44)}<div class="m"><div class="n"><b>${esc(nm(u))}</b></div><div class="p">En attente</div></div><button class="btn sm" data-act="cancel" data-u="${u}">Annuler</button></div>`).join("");
  if(!q)setTimeout(suggest,0);return h}
function relBtn(u){if(u==me)return"";if(FR[u])return`<button class="btn sm" data-act="dm" data-u="${u}">Écrire</button>`;if(SNT[u])return`<button class="btn sm" data-act="cancel" data-u="${u}">En attente</button>`;if(RQ[u])return`<button class="btn pri sm" data-act="accept" data-u="${u}">Accepter</button>`;if(BL[u])return`<span class="tag">Bloqué</span>`;return`<button class="btn pri sm" data-act="add" data-u="${u}">${I("userplus",16)} Ajouter</button>`}
const userRow=(u,x,sub)=>`<div class="it" data-pd>${av(u,x.name||x.pseudo,44)}<div class="m"><div class="n"><b>${esc(x.name||x.pseudo)}</b></div><div class="p">${sub||"@"+esc(x.pseudo)}</div></div><div class="act">${relBtn(u)}</div></div>`;
async function searchUsers(){const q=$("#q").value.trim().toLowerCase().replace(/^@/,"");const box=$("#sr");if(!box)return;if(q.length<2){box.innerHTML='<p class="mu" style="padding:6px 10px">Saisissez au moins 2 caractères.</p>';return}
  try{const s=await R("users").orderByChild("pseudoLower").startAt(q).endAt(q+"\uf8ff").limitToFirst(10).once("value"),o=s.val()||{};if($("#q").value.trim().toLowerCase().replace(/^@/,"")!=q)return;
    const ids=Object.keys(o).filter(u=>u!=me);ids.forEach(u=>UC[u]=o[u]);const b=$("#sr");if(!b)return;b.innerHTML=ids.map(u=>userRow(u,o[u])).join("")||'<p class="mu" style="padding:6px 10px">Aucun pseudo ne correspond.</p>';hydrateAv(b)}catch(e){}}
async function suggest(){const box=$("#sg");if(!box||suggest.busy)return;suggest.busy=1;try{const score={};const mine=new Set([me,...Object.keys(FR),...Object.keys(SNT),...Object.keys(RQ),...Object.keys(BL)]);
    await Promise.all(Object.keys(FR).slice(0,25).map(async f=>{try{const l=(await R("friends/"+f).once("value")).val()||{};Object.keys(l).forEach(u=>{if(!mine.has(u))(score[u]=score[u]||[]).push(f)})}catch(e){}}));
    let ids=Object.keys(score).sort((a,b)=>score[b].length-score[a].length).slice(0,6);
    if(ids.length<6){try{const s=await R("users").orderByChild("created").limitToLast(14).once("value"),o=s.val()||{};Object.keys(o).reverse().forEach(u=>{if(!mine.has(u)&&!ids.includes(u)&&ids.length<6){UC[u]=o[u];ids.push(u)}})}catch(e){}}
    await Promise.all(ids.map(userOf));const b=$("#sg");if(!b||tab!="friends"||$("#q").value)return;
    b.innerHTML=ids.length?`<div class="sec">Suggestions</div>`+ids.map(u=>userRow(u,UC[u],score[u]?`${score[u].length} ami${score[u].length>1?"s":""} en commun`:"Nouveau sur Chartreuse")).join(""):"";hydrateAv(b)}finally{suggest.busy=0}}
async function quickAdd(p){p=p.toLowerCase();try{const u=(await R("usernames/"+p).once("value")).val();if(!u||u==me)return toast("Pseudo introuvable","err");const x=await userOf(u);const o=modal(`<div style="text-align:center">${av(u,x.name||x.pseudo,80)}<h2 style="margin-top:10px">${esc(x.name||x.pseudo)}</h2><p class="mu">@${esc(x.pseudo)}</p><p>${esc(x.bio||"")}</p></div><div class="acts" style="justify-content:center"><button class="btn" id="n">Fermer</button>${relBtn(u).replace('class="btn pri sm"','class="btn pri"').replace('class="btn sm"','class="btn"')}</div>`);hydrateAv(o);o.addEventListener("click",e=>{if(e.target.closest("[data-act]"))setTimeout(()=>o.close(),0)});$("#n",o).onclick=()=>o.close();history.replaceState(null,"","app.html")}catch(e){toast("Pseudo introuvable","err")}}
ACT.add=async d=>{try{if(FR[d.u]||SNT[d.u])return;await db.ref().update({[`v3/requests/${d.u}/${me}`]:{ts:TS},[`v3/sent/${me}/${d.u}`]:{ts:TS}});toast("Demande envoyée");searchUsers()}catch(e){toast("Impossible d'envoyer la demande (cette personne a peut-être restreint les demandes).","err")}};
ACT.cancel=async d=>{await db.ref().update({[`v3/requests/${d.u}/${me}`]:null,[`v3/sent/${me}/${d.u}`]:null});searchUsers()};
ACT.accept=async d=>{try{await db.ref().update({[`v3/friends/${me}/${d.u}`]:{ts:TS},[`v3/friends/${d.u}/${me}`]:{ts:TS},[`v3/requests/${me}/${d.u}`]:null});await R(`sent/${d.u}/${me}`).remove().catch(()=>{});toast("Vous êtes maintenant amis")}catch(e){toast("Action impossible","err")}};
ACT.decline=async d=>{await R(`requests/${me}/${d.u}`).remove();R(`sent/${d.u}/${me}`).remove().catch(()=>{})};
ACT.dm=d=>openDM(d.u);
ACT.fmenu=(d,el)=>{const p=popover(el,`<button data-act="dm" data-u="${d.u}">${I("chat",18)} Écrire</button><button class="dg" data-act="unfriend" data-u="${d.u}">${I("x",18)} Retirer des amis</button><button class="dg" data-act="block" data-u="${d.u}">${I("ban",18)} Bloquer</button>`);p.addEventListener("click",closePop)};
ACT.unfriend=async d=>{if(!await ask("Retirer "+nm(d.u)+" de vos amis ?","Retirer",true))return;await db.ref().update({[`v3/friends/${me}/${d.u}`]:null,[`v3/friends/${d.u}/${me}`]:null})};
ACT.block=async d=>{if(!await ask("Bloquer "+nm(d.u)+" ? Cette personne ne pourra plus vous écrire.","Bloquer",true))return;const c=dmId(me,d.u);const up={[`v3/blocks/${me}/${d.u}`]:{ts:TS},[`v3/friends/${me}/${d.u}`]:null,[`v3/friends/${d.u}/${me}`]:null,[`v3/convs/${c}/blockedBy/${me}`]:true};try{await db.ref().update(up)}catch(e){delete up[`v3/convs/${c}/blockedBy/${me}`];await db.ref().update(up)}toast("Utilisateur bloqué")};
ACT.unblock=async d=>{await db.ref().update({[`v3/blocks/${me}/${d.u}`]:null,[`v3/convs/${dmId(me,d.u)}/blockedBy/${me}`]:null}).catch(()=>R(`blocks/${me}/${d.u}`).remove());toast("Utilisateur débloqué");const o=$("#bll");if(o)o.remove()};

/* ====== Conversations ====== */
let CT={},MEM={},M={},RC={},TY={},REPLY=null,EDIT=null,PEND=[],LS=[],MENT={},ready=false,hasOlder=false,FUR={};
const peerOf2=()=>CT.t=="dm"?CT.pe:null;
function offAll(){LS.forEach(([r,e,f])=>r.off(e,f));LS=[];clearInterval(offAll.t)}
function onR(r,e,f){const c=cur;const g=s=>{if(cur===c)f(s)};r.on(e,g,()=>{});LS.push([r,e,g])}
function closeConvUI(){offAll();if(cur&&pref("typing"))R(`typing/${cur}/${me}`).remove().catch(()=>{});cur=null;CT={};M={};RC={};TY={};REPLY=null;EDIT=null;PEND=[];ready=false;$("#app").classList.remove("info");$("#chat").innerHTML=`<div class="empty" style="margin:auto"><div style="width:72px;margin:0 auto 14px">${LOGO}</div><h2 class="serif" style="font-size:1.8rem;color:var(--tx);font-weight:400">Vos messages</h2><p>Choisissez une discussion ou ajoutez quelqu'un par son pseudo.</p></div>`;renderList()}

async function openDM(u){if(u==me)return;const c=dmId(me,u);tab="chats";$("#rail").innerHTML=railHTML();$("#bot").innerHTML=botHTML();$("#q").value="";
  if(!(CV[c]&&CV[c].t)){let ex=false;try{ex=(await R("convs/"+c).once("value")).exists()}catch(e){}
    if(!ex){try{await db.ref().update({[`v3/convs/${c}`]:{t:"dm",ts:TS},[`v3/members/${c}/${me}`]:true,[`v3/members/${c}/${u}`]:true})}catch(e){return toast("Vous devez être amis pour discuter en privé","err")}}
    await R(`userconvs/${me}/${c}`).update({t:"dm",pe:u,ts:TS,n:0});CV[c]={t:"dm",pe:u,ts:Date.now(),n:0}}
  openConv(c)}
async function openConv(c){if(cur===c){$("#app").dataset.view="chat";return}
  closeConvUI();cur=c;const v=CV[c]||{};CT={t:v.t||"g",pe:v.pe,name:v.g};$("#app").dataset.view="chat";
  try{MEM=(await R("members/"+c).once("value")).val()||{};const cv=(await R("convs/"+c).once("value")).val()||{};CT.owner=cv.owner;CT.name=cv.name||CT.name;CT.t=cv.t||CT.t;CT.blockedBy=cv.blockedBy||{};
    if(CT.t=="dm"&&!CT.pe)CT.pe=Object.keys(MEM).find(u=>u!=me)}
  catch(e){toast("Vous n'avez plus accès à cette discussion","err");R(`userconvs/${me}/${c}`).remove().catch(()=>{});cur=null;$("#app").dataset.view="list";return}
  await Promise.all(Object.keys(MEM).map(userOf));MENT={};Object.keys(MEM).forEach(u=>{const x=UC[u];if(x&&x.pseudoLower)MENT[x.pseudoLower]=u});if(CT.pe)watchP(CT.pe);
  buildChat();listen();markRead();renderList();offAll.t=setInterval(statusLine,3000)}
function buildChat(){const dm=CT.t=="dm",name=dm?nm(CT.pe):CT.name||"Groupe";
  $("#chat").innerHTML=`<div class="drop" id="drop">Déposez vos fichiers pour les envoyer</div>
  <div class="ch" data-pd><button class="ib back" data-act="back" aria-label="Retour">${I("back")}</button><div style="position:relative;cursor:pointer" data-act="info">${dm?av(CT.pe,name,42):av(cur,name,42,"sq")}</div><div class="t" data-act="info" style="cursor:pointer"><b>${esc(name)}</b><small id="st"></small></div><button class="ib" data-act="info" aria-label="Informations">${I("info")}</button></div>
  <div class="msgs" id="ms"></div>
  <div class="cmp" style="position:relative"><div id="mnl"></div><div id="rb"></div><div class="pend" id="pend"></div>
  ${CT.blockedBy&&Object.keys(CT.blockedBy).length?`<div class="empty" style="padding:14px">Vous ne pouvez plus échanger dans cette discussion.</div>`:`<div class="cin"><label class="ib" title="Joindre un fichier" aria-label="Joindre un fichier">${I("clip")}<input type="file" id="cf" multiple hidden></label><button class="ib" data-act="gif" title="GIF" aria-label="GIF">${I("gif")}</button><button class="ib" data-act="poll" title="Sondage" aria-label="Sondage">${I("poll")}</button><textarea id="ta" rows="1" placeholder="Écrire un message…" maxlength="4000"></textarea><button class="ib" id="mic" data-act="mic" title="Message vocal" aria-label="Message vocal">${I("mic")}</button><button class="send" id="sb" data-act="send" aria-label="Envoyer">${I("send")}</button></div>`}</div>`;
  hydrateAv($("#chat"));paintPresence();statusLine();
  const ta=$("#ta");if(ta){ta.addEventListener("input",()=>{ta.style.height="auto";ta.style.height=Math.min(ta.scrollHeight,140)+"px";typing();mentionHint()});
    ta.addEventListener("keydown",e=>{const mn=$("#mnl .pop");if(mn&&(e.key=="Tab"||e.key=="Enter")){e.preventDefault();const f=mn.querySelector("button");if(f)f.click();return}if(e.key=="Escape"){$("#mnl").innerHTML="";if(EDIT||REPLY){EDIT=null;REPLY=null;ta.value="";replyBar()}}if(e.key=="Enter"&&!e.shiftKey&&innerWidth>860){e.preventDefault();send()}});
    ta.addEventListener("paste",e=>{const fs=[...(e.clipboardData?.files||[])];if(fs.length){e.preventDefault();addFiles(fs)}});
    $("#cf").onchange=e=>{addFiles([...e.target.files]);e.target.value=""};ta.focus()}
  $("#ms").addEventListener("click",e=>{if(innerWidth<=860){const r=e.target.closest(".row");if(r&&!e.target.closest("a,button,.media")){const t=r.classList.contains("tap");$$(".row.tap").forEach(x=>x.classList.remove("tap"));if(!t)r.classList.add("tap")}}});
  const ms=$("#ms");ms.addEventListener("scroll",()=>{if(ms.scrollTop<60&&hasOlder&&!listen.busy)loadOlder()})}
ACT.send=()=>send();
function statusLine(){const e=$("#st");if(!e||!cur)return;const t=Object.entries(TY).filter(([u,v])=>u!=me&&Date.now()-v<7000);
  if(t.length&&pref("typing")){e.className="typ";e.textContent=CT.t=="dm"?"est en train d'écrire…":t.map(x=>nm(x[0])).join(", ")+" écrit…";return}
  e.className="";e.textContent=CT.t=="dm"?(presText(CT.pe)||"@"+(UC[CT.pe]?.pseudo||"")):Object.keys(MEM).length+" membres"}
function listen(){const c=cur,base=R("msgs/"+c),q=base.limitToLast(60);let t;const sch=()=>{cancelAnimationFrame(t);t=requestAnimationFrame(renderMsgs)};
  onR(q,"child_added",s=>{const first=!M[s.key];M[s.key]=s.val();if(ready&&first&&s.val().u!=me)markReadSoon();sch()});
  onR(q,"child_changed",s=>{M[s.key]=s.val();sch()});onR(q,"child_removed",s=>{delete M[s.key];sch()});
  q.once("value").then(s=>{if(cur!==c)return;ready=true;hasOlder=s.numChildren()>=60;sch()}).catch(()=>{});
  onR(R("receipts/"+c),"value",s=>{RC=s.val()||{};sch()});
  onR(R("typing/"+c),"value",s=>{TY=s.val()||{};statusLine()});
  if(CT.t=="g")onR(R("members/"+c),"value",s=>{MEM=s.val()||{};if(!MEM[me]){toast("Vous ne faites plus partie de ce groupe");R(`userconvs/${me}/${c}`).remove().catch(()=>{});ACT.back()}})}
async function loadOlder(){const ks=Object.keys(M).sort();if(!ks.length)return;listen.busy=1;try{const s=await R("msgs/"+cur).orderByKey().endBefore(ks[0]).limitToLast(40).once("value"),o=s.val()||{};hasOlder=Object.keys(o).length>=40;const ms=$("#ms"),h=ms.scrollHeight;Object.assign(M,o);renderMsgs(true);ms.scrollTop=ms.scrollHeight-h}finally{listen.busy=0}}

const IMGU=/^https?:\/\/\S+\.(?:gif|png|jpe?g|webp)(?:\?\S*)?$/i,GIFH=/^https?:\/\/(?:media\d*\.giphy\.com|i\.giphy\.com|media\.tenor\.com|c\.tenor\.com)\/\S+$/i;
function fmt(t){let s=esc(t);s=s.replace(/`([^`\n]+)`/g,"<code>$1</code>").replace(/\*\*([^*\n]+)\*\*/g,"<b>$1</b>").replace(/(^|[\s(])\*([^*\n]+)\*/g,"$1<i>$2</i>");s=s.replace(/(https?:\/\/[^\s<]+)/g,u=>`<a href="${u}" target="_blank" rel="noopener noreferrer">${u}</a>`);return s.replace(/(^|[\s(])@([A-Za-z0-9_.-]{3,20})/g,(x,a,p)=>MENT[p.toLowerCase()]?`${a}<span class="mn">@${p}</span>`:x)}
function attInner(a,url){if(!url)return`<div class="fc">${I("file",24)}<div><b>${esc(a.n)}</b><small>${bytes(a.sz||0)}</small></div></div>`;
  if(/^image\//.test(a.t))return`<img class="media" src="${url}" alt="${esc(a.n)}" data-act="lb" data-s="${url}">`;if(/^video\//.test(a.t))return`<video class="media" src="${url}" controls preload="metadata"></video>`;if(/^audio\//.test(a.t))return`<audio src="${url}" controls></audio>`;
  return`<a class="fc" href="${url}" download="${esc(a.n)}">${I("download",24)}<div><b>${esc(a.n)}</b><small>${bytes(a.sz||0)}</small></div></a>`}
const attHTML=a=>{const k=cur+"/"+a.id;return`<div data-att="${a.id}" data-n="${esc(a.n)}" data-t="${esc(a.t)}" data-sz="${a.sz||0}">${FUR[k]?attInner(a,FUR[k]):`<div class="fc">${I("file",24)}<div><b>${esc(a.n)}</b><small>${bytes(a.sz||0)}</small></div></div>`}</div>`};
function pollHTML(id,m){const p=m.poll,v=m.v||{},tot=Object.keys(v).length,my=(v[me]||"").split(",").filter(x=>x!=="").map(Number);
  return`<div class="poll"><b>${esc(p.q)}</b>${p.o.map((o,i)=>{const n=Object.values(v).filter(s=>s.split(",").includes(String(i))).length,pc=tot?Math.round(n/tot*100):0;return`<button class="po ${my.includes(i)?"on":""}" data-act="vote" data-m="${id}" data-i="${i}"><i style="width:${pc}%"></i><span><span>${esc(o)}</span><span>${n}</span></span></button>`}).join("")}<small class="mu" style="display:block;margin-top:6px;opacity:.8">${tot} vote${tot>1?"s":""}${p.mu?" · choix multiple":""}</small></div>`}
function msgHTML(id,m,p,n,lastMine){const mine=m.u==me,grp=CT.t=="g",newDay=!p||dayKey(p.ts)!=dayKey(m.ts),first=newDay||p.u!=m.u||m.ts-p.ts>3e5,last=!n||n.u!=m.u||n.ts-m.ts>3e5||dayKey(n.ts)!=dayKey(m.ts);let h=newDay?`<div class="day">${dayLabel(m.ts||Date.now())}</div>`:"";
  const tx=(m.t||"").trim(),only=tx&&(IMGU.test(tx)||GIFH.test(tx));let body="";
  if(m.d)body=`<div class="bb del">Message supprimé</div>`;else{
    body=`<div class="bb ${m.mn&&m.mn[me]?"mine-mention":""}" id="m_${id}">`+(m.r?`<span class="qt" data-act="goto" data-m="${esc(m.r.id)}">${esc(m.r.id=="note"?"":nm(m.r.u)+" · ")}${esc(m.r.t)}</span>`:"")+(only?`<img class="media" src="${esc(tx)}" alt="GIF" data-act="lb" data-s="${esc(tx)}">`:tx?fmt(tx):"")+(m.e?`<span class="edt">modifié</span>`:"")+(m.att||[]).map(attHTML).join("")+(m.poll?pollHTML(id,m):"")+`</div>`}
  const rx=m.rx?`<div class="rxs">${Object.entries(m.rx).map(([e,us])=>`<button class="rx ${us[me]?"on":""}" data-act="rx" data-m="${id}" data-e="${e}" title="${esc(Object.keys(us).map(nm).join(", "))}">${e} ${Object.keys(us).length}</button>`).join("")}</div>`:"";
  const tb=m.d?"":`<div class="tb"><button class="ib" data-act="reactp" data-m="${id}" aria-label="Réagir">${I("heart",18)}</button><button class="ib" data-act="reply" data-m="${id}" aria-label="Répondre">${I("reply",18)}</button><button class="ib" data-act="more" data-m="${id}" aria-label="Plus">${I("dots",18)}</button></div>`;
  let rc="";if(lastMine&&pref("receipts")&&!m.d){if(CT.t=="dm"){const r=RC[CT.pe];rc=r&&r>=m.ts?`Vu ${hm(r)}`:""}else{const k=Object.entries(RC).filter(([u,t])=>u!=me&&t>=m.ts).length;rc=k?`Vu par ${k}`:""}rc=`<div class="rcpt">${rc||"Envoyé"}</div>`}
  return h+`<div class="row ${mine?"me":""} ${first?"first":""}"><div class="avs">${!mine&&grp&&last?av(m.u,nm(m.u),34):""}</div><div class="col">${!mine&&grp&&first?`<div class="who">${esc(nm(m.u))}</div>`:""}${tb}${body}${rx}${rc}</div></div>`}
function renderMsgs(keep){const ms=$("#ms");if(!ms)return;const near=ms.scrollHeight-ms.scrollTop-ms.clientHeight<140,ks=Object.keys(M).sort(),lm=[...ks].reverse().find(k=>M[k].u==me&&!M[k].d);
  ms.innerHTML=(hasOlder?`<button class="btn sm" style="align-self:center;margin-bottom:8px" data-act="older">Messages précédents</button>`:"")+(ks.map((k,i)=>msgHTML(k,M[k],M[ks[i-1]],M[ks[i+1]],k==lm)).join("")||`<div class="empty" style="margin:auto">Aucun message.<br>Lancez la conversation.</div>`);
  hydrateAv(ms);hydrateAtt(ms);if(near||renderMsgs.first!==cur){ms.scrollTop=ms.scrollHeight;renderMsgs.first=cur}}
function hydrateAtt(root){$$("[data-att]",root).forEach(e=>{const a={id:e.dataset.att,n:e.dataset.n,t:e.dataset.t,sz:+e.dataset.sz},k=cur+"/"+a.id;if(FUR[k]||e.dataset.l)return;e.dataset.l=1;const c=cur;fileURL(c,a.id).then(u=>{if(!u)return;FUR[c+"/"+a.id]=u;if(cur!==c)return;$$(`[data-att="${a.id}"]`).forEach(x=>x.innerHTML=attInner(a,u));const ms=$("#ms");if(ms&&hydrateAtt.stick)ms.scrollTop=ms.scrollHeight})})}
ACT.older=()=>loadOlder();
ACT.lb=d=>lightbox(d.s,false);
ACT.goto=d=>{const e=$("#m_"+d.m);if(e){e.scrollIntoView({block:"center",behavior:"smooth"});e.classList.add("hl");setTimeout(()=>e.classList.remove("hl"),1600)}};

/* Lecture / saisie */
let rt;function markReadSoon(){clearTimeout(rt);rt=setTimeout(markRead,350)}
function markRead(){if(!cur||document.hidden)return;const v=CV[cur];if(v&&(v.n||v.m))R(`userconvs/${me}/${cur}`).update({n:0,m:null}).catch(()=>{});if(pref("receipts"))R(`receipts/${cur}/${me}`).set(TS).catch(()=>{})}
let tt=0;function typing(){if(!pref("typing")||Date.now()-tt<2500)return;tt=Date.now();const r=R(`typing/${cur}/${me}`);r.set(TS).catch(()=>{});r.onDisconnect().remove()}
function mentionHint(){const ta=$("#ta"),box=$("#mnl");if(!ta||!box||CT.t!="g"){if(box)box.innerHTML="";return}const m=ta.value.slice(0,ta.selectionStart).match(/(?:^|\s)@([A-Za-z0-9_.-]*)$/);if(!m){box.innerHTML="";return}
  const q=m[1].toLowerCase(),l=Object.keys(MEM).filter(u=>u!=me&&UC[u]&&(UC[u].pseudoLower||"").startsWith(q)).slice(0,5);box.innerHTML=l.length?`<div class="pop mnl" style="position:absolute">${l.map(u=>`<button data-act="ment" data-p="${esc(UC[u].pseudo)}">${av(u,nm(u),26)}<span>${esc(nm(u))} <small class="mu">@${esc(UC[u].pseudo)}</small></span></button>`).join("")}</div>`:"";hydrateAv(box)}
ACT.ment=d=>{const ta=$("#ta"),pos=ta.selectionStart,b=ta.value.slice(0,pos).replace(/@([A-Za-z0-9_.-]*)$/,"@"+d.p+" ");ta.value=b+ta.value.slice(pos);ta.focus();ta.selectionStart=ta.selectionEnd=b.length;$("#mnl").innerHTML=""};
function replyBar(){const b=$("#rb");if(!b)return;b.innerHTML=EDIT?`<div class="bar">${I("edit",18)}<span class="x">Modification du message</span><button class="ib" data-act="cancelbar" aria-label="Annuler">${I("x",18)}</button></div>`:REPLY?`<div class="bar">${I("reply",18)}<span class="x">Réponse à <b>${esc(nm(REPLY.u))}</b> : ${esc(REPLY.t)}</span><button class="ib" data-act="cancelbar" aria-label="Annuler">${I("x",18)}</button></div>`:""}
ACT.cancelbar=()=>{EDIT=null;REPLY=null;if($("#ta"))$("#ta").value="";replyBar()};
const snip=m=>m.d?"Message supprimé":(m.t||(m.att&&m.att.length?"Pièce jointe":m.poll?"Sondage : "+m.poll.q:"")).slice(0,100);
ACT.reply=d=>{const m=M[d.m];if(!m)return;REPLY={id:d.m,u:m.u,t:snip(m)};EDIT=null;replyBar();$("#ta")?.focus()};
function addFiles(fs){for(const f of fs){if(!/^image\//.test(f.type)&&f.size>MAXF){toast(`${f.name} dépasse ${bytes(MAXF)}`,"err");continue}PEND.push(f)}pendRender()}
function pendRender(){const p=$("#pend");if(p)p.innerHTML=PEND.map((f,i)=>`<span class="chip">${I(/^image/.test(f.type)?"image":"file",16)} ${esc(f.name.slice(0,26))} <small class="mu">${bytes(f.size)}</small><button data-act="unpend" data-i="${i}" aria-label="Retirer">${I("x",14)}</button></span>`).join("")}
ACT.unpend=d=>{PEND.splice(+d.i,1);pendRender()};
function setupDnD(){const ch=$("#chat");let n=0;const on=e=>e.dataTransfer&&[...e.dataTransfer.types].includes("Files");
  ch.addEventListener("dragenter",e=>{if(!on(e)||!cur)return;e.preventDefault();n++;$("#drop")?.classList.add("on")});ch.addEventListener("dragover",e=>{if(on(e))e.preventDefault()});
  ch.addEventListener("dragleave",()=>{if(--n<=0){n=0;$("#drop")?.classList.remove("on")}});ch.addEventListener("drop",e=>{if(!on(e))return;e.preventDefault();n=0;$("#drop")?.classList.remove("on");if(cur&&$("#ta")){addFiles([...e.dataTransfer.files]);const t=$("#ta");if(PEND.length&&!t.value.trim()&&PEND.length<=1&&0)send()}})}
let rec=null;
ACT.mic=async()=>{const b=$("#mic");if(rec){rec.stop();return}try{const st=await navigator.mediaDevices.getUserMedia({audio:true}),mr=new MediaRecorder(st),ch=[];rec=mr;b.classList.add("rec");mr.ondataavailable=e=>ch.push(e.data);mr.onstop=()=>{st.getTracks().forEach(t=>t.stop());b.classList.remove("rec");rec=null;const bl=new Blob(ch,{type:mr.mimeType||"audio/webm"});if(bl.size<800)return;const f=new File([bl],"Message vocal."+(/mp4/.test(bl.type)?"m4a":"webm"),{type:bl.type});PEND.push(f);send()};mr.start()}catch(e){toast("Micro indisponible","err")}};
async function send(){if(!cur)return;const ta=$("#ta"),sb=$("#sb");let t=(ta.value||"").trim();
  if(EDIT){if(!t)return;try{await R(`msgs/${cur}/${EDIT}`).update({t,e:TS});if(CV[cur]&&0)0}catch(e){toast("Modification impossible","err")}EDIT=null;ta.value="";ta.style.height="auto";replyBar();return}
  if(!t&&!PEND.length)return;sb.disabled=true;const c=cur;
  try{const m={u:me,ts:TS};if(t)m.t=t;if(REPLY)m.r=REPLY;const mn={};(t.match(/@([A-Za-z0-9_.-]{3,20})/g)||[]).forEach(x=>{const u=MENT[x.slice(1).toLowerCase()];if(u&&u!=me)mn[u]=true});if(Object.keys(mn).length)m.mn=mn;
    if(PEND.length){m.att=[];toast("Envoi des fichiers…");for(const f of PEND)m.att.push(await upFile(c,f))}
    const k=R("msgs/"+c).push().key;await R(`msgs/${c}/${k}`).set(m);
    ta.value="";ta.style.height="auto";const pv=t?t.replace(/\s+/g," ").slice(0,90):m.att?"Pièce jointe":"";PEND=[];REPLY=null;pendRender();replyBar();R(`typing/${c}/${me}`).remove().catch(()=>{});
    fan(c,pv||"Message",mn)}catch(e){toast(frErr(e),"err")}
  sb.disabled=false;ta.focus()}
async function fan(c,p,mn,extra){const members=Object.keys(MEM),dm=CT.t=="dm";const ups=members.map(u=>{const o={ts:TS,p,u:me,t:CT.t};if(dm)o.pe=members.find(x=>x!=u);else o.g=CT.name||"Groupe";return R(`userconvs/${u}/${c}`).update(o).then(()=>{if(u!=me){R(`userconvs/${u}/${c}/n`).transaction(v=>(v||0)+1);if(mn&&mn[u])R(`userconvs/${u}/${c}/m`).set(true)}}).catch(()=>{})});
  R(`stats/${me}/sent`).transaction(v=>(v||0)+1);members.filter(u=>u!=me).forEach(u=>R(`stats/${u}/recv`).transaction(v=>(v||0)+1));await Promise.all(ups)}

/* Messages : réactions, menu, sondages */
ACT.reactp=(d,el)=>{const p=popover(el,`<div class="emo">${REACT.map(e=>`<button data-act="rx" data-m="${d.m}" data-e="${e}">${e}</button>`).join("")}</div>`);p.addEventListener("click",closePop)};
ACT.rx=async d=>{const m=M[d.m];if(!m)return;const r=R(`msgs/${cur}/${d.m}/rx/${d.e}/${me}`);try{if(m.rx&&m.rx[d.e]&&m.rx[d.e][me])await r.remove();else await r.set(true)}catch(e){toast("Réaction impossible","err")}};
ACT.more=(d,el)=>{const m=M[d.m],mine=m.u==me,p=popover(el,`<button data-act="copy" data-m="${d.m}">${I("copy",18)} Copier le texte</button>${mine&&m.t?`<button data-act="edit" data-m="${d.m}">${I("edit",18)} Modifier</button>`:""}${mine?`<button class="dg" data-act="del" data-m="${d.m}">${I("trash",18)} Supprimer</button>`:`<button class="dg" data-act="report" data-m="${d.m}">${I("flag",18)} Signaler</button>`}`);p.addEventListener("click",closePop)};
ACT.copy=async d=>{try{await navigator.clipboard.writeText(M[d.m].t||"");toast("Copié")}catch(e){}};
ACT.edit=d=>{const m=M[d.m];EDIT=d.m;REPLY=null;replyBar();const ta=$("#ta");ta.value=m.t;ta.focus();ta.dispatchEvent(new Event("input"))};
ACT.del=async d=>{if(!await ask("Supprimer ce message pour tout le monde ?","Supprimer",true))return;const m=M[d.m];try{await R(`msgs/${cur}/${d.m}`).update({t:null,att:null,poll:null,r:null,mn:null,e:null,d:1});(m.att||[]).forEach(a=>R(`files/${cur}/${a.id}`).remove().catch(()=>{}))}catch(e){toast("Suppression impossible","err")}};
ACT.report=async d=>{const m=M[d.m];if(!await ask("Signaler ce message aux modérateurs ?","Signaler",true))return;try{await R("reports").push({cid:cur,m:d.m,by:me,u:m.u,t:(m.t||"").slice(0,200),ts:TS});toast("Signalement envoyé")}catch(e){toast("Envoi impossible","err")}};
ACT.vote=async d=>{const m=M[d.m],v=(m.v&&m.v[me]||"").split(",").filter(x=>x!=="");let n;if(m.poll.mu)n=v.includes(d.i)?v.filter(x=>x!=d.i):[...v,d.i];else n=v.includes(d.i)?[]:[d.i];try{if(n.length)await R(`msgs/${cur}/${d.m}/v/${me}`).set(n.join(","));else await R(`msgs/${cur}/${d.m}/v/${me}`).remove()}catch(e){toast("Vote impossible","err")}};
ACT.poll=()=>{const o=modal(`<h2>Nouveau sondage</h2><label class="f">Question</label><input id="q1" maxlength="120" placeholder="Que choisir ?"><label class="f">Options (2 à 6)</label><div id="ops"><input class="op" maxlength="60" placeholder="Option 1"><input class="op" maxlength="60" placeholder="Option 2" style="margin-top:8px"></div><button class="btn sm" id="ao" style="margin-top:10px">${I("plus",16)} Ajouter une option</button><label style="display:flex;gap:10px;margin-top:16px;align-items:center"><input type="checkbox" id="mu"> Autoriser plusieurs choix</label><div class="acts"><button class="btn" id="n">Annuler</button><button class="btn pri" id="y">Envoyer</button></div>`);
  $("#ao",o).onclick=()=>{if($$(".op",o).length<6)$("#ops",o).insertAdjacentHTML("beforeend",`<input class="op" maxlength="60" placeholder="Option ${$$(".op",o).length+1}" style="margin-top:8px">`)};$("#n",o).onclick=()=>o.close();
  $("#y",o).onclick=async()=>{const q=$("#q1",o).value.trim(),os=$$(".op",o).map(x=>x.value.trim()).filter(Boolean);if(!q||os.length<2)return toast("Une question et au moins 2 options","err");o.close();try{const c=cur;await R("msgs/"+c).push({u:me,ts:TS,poll:{q,o:os,mu:$("#mu",o).checked?1:0}});fan(c,"Sondage : "+q)}catch(e){toast("Envoi impossible","err")}}};
ACT.gif=async()=>{if(!C.giphy){const u=await promptBox("Lien d'un GIF","","Colle un lien vers un GIF (giphy, tenor, .gif…)",400);if(u&&/^https:\/\//.test(u)){$("#ta").value=u;send()}return}
  const old=$("#gifp");if(old)return old.remove();const g=document.createElement("div");g.id="gifp";g.className="gifp glass";g.innerHTML=`<input id="gq" placeholder="Rechercher un GIF"><div class="g" id="gg"></div>`;$("#chat").append(g);let t;const go=async()=>{const q=$("#gq").value.trim();try{const j=await(await fetch(`https://api.giphy.com/v1/gifs/${q?"search?q="+encodeURIComponent(q)+"&":"trending?"}api_key=${C.giphy}&limit=24&rating=pg-13`)).json();$("#gg").innerHTML=j.data.map(x=>`<img src="${x.images.fixed_height_small.url}" data-act="pickgif" data-u="${x.images.downsized_medium.url}" alt="">`).join("")}catch(e){$("#gg").textContent="GIF indisponibles"}};$("#gq").oninput=()=>{clearTimeout(t);t=setTimeout(go,300)};go()};
ACT.pickgif=d=>{$("#gifp")?.remove();$("#ta").value=d.u;send()};

/* Panneau d'informations */
ACT.info=()=>{const a=$("#app");a.classList.toggle("info");if(a.classList.contains("info"))renderInfo()};
function renderInfo(){const p=$("#infp"),dm=CT.t=="dm",v=CV[cur]||{},owner=CT.owner==me;let h=`<div class="ph" style="padding-bottom:0"><span style="flex:1"></span><button class="ib" data-act="info" aria-label="Fermer">${I("x")}</button></div><div class="inf scr">`;
  if(dm){const x=UC[CT.pe]||{};h+=`${av(CT.pe,nm(CT.pe),96)}<h2>${esc(nm(CT.pe))}</h2><p class="mu" style="margin:0">@${esc(x.pseudo||"")}</p><p>${esc(x.bio||"")}</p><div style="display:grid;gap:8px;margin-top:10px"><button class="btn" data-act="mute">${I(v.mu?"bell":"bellx",18)} ${v.mu?"Réactiver les notifications":"Mettre en sourdine"}</button><button class="btn dg" data-act="block" data-u="${CT.pe}">${I("ban",18)} Bloquer</button><button class="btn dg" data-act="hide">${I("trash",18)} Supprimer la discussion</button></div>`}
  else{h+=`${av(cur,CT.name||"Groupe",96,"sq")}<h2>${esc(CT.name||"Groupe")}</h2><p class="mu" style="margin:0">${Object.keys(MEM).length} membres</p>${owner?`<button class="btn sm" data-act="rename" style="margin-top:10px">${I("edit",16)} Renommer</button>`:""}<div class="sec" style="padding-top:20px"><span>Membres</span>${owner?`<button class="btn sm" data-act="addmem">${I("plus",16)} Ajouter</button>`:""}</div>`+Object.keys(MEM).map(u=>`<div class="mem" data-pd>${av(u,nm(u),38)}<div style="flex:1;min-width:0;text-align:left"><b>${esc(nm(u))}</b>${u==CT.owner?' <span class="tag">Admin</span>':""}<br><small class="mu">@${esc(UC[u]?.pseudo||"")}</small></div>${owner&&u!=me?`<button class="ib" data-act="kick" data-u="${u}" aria-label="Retirer">${I("x",18)}</button>`:""}</div>`).join("")+`<div style="display:grid;gap:8px;margin-top:16px"><button class="btn" data-act="mute">${I(v.mu?"bell":"bellx",18)} ${v.mu?"Réactiver les notifications":"Mettre en sourdine"}</button><button class="btn dg" data-act="leave">${I("logout",18)} Quitter le groupe</button></div>`}
  const med=Object.entries(M).filter(([k,m])=>(m.att||[]).some(a=>/^(image|video)\//.test(a.t))).reverse().flatMap(([k,m])=>m.att.filter(a=>/^image\//.test(a.t))).slice(0,9);
  if(med.length)h+=`<div class="sec" style="padding-top:20px">Photos partagées</div><div class="gal">${med.map(a=>`<span data-att="${a.id}" data-n="${esc(a.n)}" data-t="${esc(a.t)}" data-sz="${a.sz}" data-gal="1" data-act="lb" data-s="${FUR[cur+"/"+a.id]||""}" style="${FUR[cur+"/"+a.id]?`background-image:url(${FUR[cur+"/"+a.id]})`:""}"></span>`).join("")}</div>`;
  p.innerHTML=h+"</div>";hydrateAv(p);med.forEach(a=>fileURL(cur,a.id).then(u=>{FUR[cur+"/"+a.id]=u;const e=$(`#infp [data-att="${a.id}"]`);if(e&&u){e.style.backgroundImage=`url(${u})`;e.dataset.s=u}}))}
ACT.mute=async()=>{const v=CV[cur]||{};await R(`userconvs/${me}/${cur}/mu`).set(v.mu?null:true);setTimeout(renderInfo,300)};
ACT.hide=async()=>{if(!await ask("Supprimer cette discussion de votre liste ? Elle réapparaîtra si un nouveau message arrive.","Supprimer",true))return;await R(`userconvs/${me}/${cur}`).remove();ACT.back()};
ACT.rename=async()=>{const n=await promptBox("Nom du groupe",CT.name||"","Nom du groupe",60);if(!n)return;try{await R(`convs/${cur}/name`).set(n);CT.name=n;await Promise.all(Object.keys(MEM).map(u=>R(`userconvs/${u}/${cur}/g`).set(n).catch(()=>{})));buildChat();renderMsgs();renderInfo()}catch(e){toast("Impossible de renommer","err")}};
ACT.kick=async d=>{if(!await ask("Retirer "+nm(d.u)+" du groupe ?","Retirer",true))return;try{await R(`members/${cur}/${d.u}`).remove();await R(`userconvs/${d.u}/${cur}`).remove().catch(()=>{});delete MEM[d.u];renderInfo()}catch(e){toast("Action impossible","err")}};
ACT.leave=async()=>{if(!await ask("Quitter ce groupe ?","Quitter",true))return;const c=cur,others=Object.keys(MEM).filter(u=>u!=me);try{if(CT.owner==me&&others.length)await R(`convs/${c}/owner`).set(others[0]);await R(`members/${c}/${me}`).remove();await R(`userconvs/${me}/${c}`).remove();ACT.back()}catch(e){toast("Impossible de quitter le groupe","err")}};
ACT.addmem=()=>{const fr=Object.keys(FR).filter(u=>!MEM[u]);if(!fr.length)return toast("Tous vos amis sont déjà dans ce groupe");const o=modal(`<h2>Ajouter des membres</h2><div>${fr.map(u=>`<label class="mem" data-pd><input type="checkbox" value="${u}">${av(u,nm(u),36)}<span>${esc(nm(u))}</span></label>`).join("")}</div><div class="acts"><button class="btn" id="n">Annuler</button><button class="btn pri" id="y">Ajouter</button></div>`);hydrateAv(o);$("#n",o).onclick=()=>o.close();
  $("#y",o).onclick=async()=>{const sel=$$("input:checked",o).map(x=>x.value);o.close();try{for(const u of sel){await R(`members/${cur}/${u}`).set(true);MEM[u]=true;await R(`userconvs/${u}/${cur}`).update({t:"g",g:CT.name||"Groupe",ts:TS,p:"Vous avez été ajouté(e) au groupe",u:me})}renderInfo()}catch(e){toast("Ajout impossible","err")}}};
ACT.newgroup=()=>{const fr=Object.keys(FR);if(!fr.length)return toast("Ajoutez d'abord des amis pour créer un groupe");const o=modal(`<h2>Nouveau groupe</h2><label class="f">Nom du groupe</label><input id="gn" maxlength="60" placeholder="Nom du groupe"><label class="f">Membres</label><div>${fr.map(u=>`<label class="mem" data-pd><input type="checkbox" value="${u}">${av(u,nm(u),36)}<span>${esc(nm(u))}</span></label>`).join("")}</div><div class="acts"><button class="btn" id="n">Annuler</button><button class="btn pri" id="y">Créer</button></div>`);hydrateAv(o);$("#n",o).onclick=()=>o.close();
  $("#y",o).onclick=async()=>{const name=$("#gn",o).value.trim(),sel=$$("input:checked",o).map(x=>x.value);if(!name||!sel.length)return toast("Un nom et au moins un membre","err");o.close();const c=R("convs").push().key,up={[`v3/convs/${c}`]:{t:"g",name,owner:me,ts:TS},[`v3/members/${c}/${me}`]:true};sel.forEach(u=>up[`v3/members/${c}/${u}`]=true);
    try{await db.ref().update(up);await Promise.all([me,...sel].map(u=>R(`userconvs/${u}/${c}`).update({t:"g",g:name,ts:TS,p:"Groupe créé",u:me})));CV[c]={t:"g",g:name,ts:Date.now(),p:"Groupe créé",u:me};openConv(c)}catch(e){toast("Création impossible","err")}}};

/* ====== Paramètres & profil ====== */
const ACCENTS=[["chartreuse","#c4d92f","#5fd08a"],["lagon","#5ee1d6","#4aa3ff"],["aurore","#ff9ad5","#a98bff"],["corail","#ffb36b","#ff6b8a"],["lilas","#c3a6ff","#7aa7ff"]];
async function savePref(k,v){MP.prefs=MP.prefs||{};MP.prefs[k]=v;await R(`users/${me}/prefs/${k}`).set(v);if(k=="theme"||k=="accent")applyPrefs(MP.prefs);if(k=="presence"){db.ref(".info/connected").off();armPresence()}}
const tgl=(k,d=true)=>`<div class="sw ${pref(k,d)?"on":""}" role="switch" tabindex="0" aria-checked="${pref(k,d)}" data-act="tg" data-k="${k}"></div>`;
ACT.tg=async(d,el)=>{const v=!el.classList.contains("on");el.classList.toggle("on",v);el.setAttribute("aria-checked",v);try{await savePref(d.k,v);if(d.k=="notif"&&v&&"Notification"in window&&Notification.permission=="default")Notification.requestPermission()}catch(e){el.classList.toggle("on",!v);toast("Enregistrement impossible","err")}};
ACT.me=()=>settings("profil");
ACT.settings=()=>settings("profil");
function settings(sec){const T=[["profil","Profil"],["look","Apparence"],["priv","Confidentialité"],["notif","Notifications"],["compte","Compte"]];
  const o=modal(`<h2>Paramètres</h2><div class="tabs" id="stb">${T.map(t=>`<button class="chip ${t[0]==sec?"on":""}" data-s="${t[0]}">${t[1]}</button>`).join("")}</div><div id="sb2" style="margin-top:8px"></div><div class="acts"><button class="btn" id="cl">Fermer</button></div>`,"wide");
  $("#cl",o).onclick=()=>o.close();const show=s=>{$$("#stb .chip",o).forEach(c=>c.classList.toggle("on",c.dataset.s==s));$("#sb2",o).innerHTML=PAGES[s]();bind(s,o);hydrateAv(o)};$("#stb",o).onclick=e=>{const b=e.target.closest("[data-s]");if(b)show(b.dataset.s)};show(sec)}
const PAGES={
 profil:()=>`<div style="display:flex;gap:16px;align-items:center;margin:10px 0">${av(me,MP.name||MP.pseudo,84)}<div style="display:grid;gap:8px"><label class="btn sm">Changer la photo<input type="file" id="pf" accept="image/*" hidden></label><button class="btn sm dg" id="prm">Retirer la photo</button><small class="mu">Les GIF animés sont acceptés (600 Ko max).</small></div></div>
  <label class="f">Nom affiché</label><input id="pn" maxlength="40" value="${esc(MP.name||"")}"><label class="f">Pseudo</label><input value="@${esc(MP.pseudo)}" disabled><label class="f">Bio</label><textarea id="pb" rows="3" maxlength="160" placeholder="Quelques mots sur vous">${esc(MP.bio||"")}</textarea><div class="acts"><button class="btn pri" id="ps">Enregistrer</button></div>`,
 look:()=>`<div class="st"><div>Thème<small>Adapte l'interface à votre appareil ou force un mode</small></div><div class="tabs" style="margin:0">${[["auto","Auto"],["jour","Jour"],["nuit","Nuit"]].map(t=>`<button class="chip ${(MP.prefs?.theme||"auto")==t[0]?"on":""}" data-act="th" data-v="${t[0]}">${t[1]}</button>`).join("")}</div></div>
  <div class="st"><div>Couleur d'accent<small>Teinte des bulles et des boutons</small></div><div class="sw2">${ACCENTS.map(a=>`<button class="${(MP.prefs?.accent||"chartreuse")==a[0]?"on":""}" style="--a:${a[1]};--b:${a[2]}" data-act="acc" data-v="${a[0]}" aria-label="${a[0]}"></button>`).join("")}</div></div>`,
 priv:()=>`<div class="st"><div>Confirmations de lecture<small>Si vous les désactivez, vous ne voyez plus non plus celles des autres</small></div>${tgl("receipts")}</div>
  <div class="st"><div>Statut en ligne et dernière connexion<small>Réciproque : désactivé, vous ne voyez pas non plus celui des autres</small></div>${tgl("presence")}</div>
  <div class="st"><div>Indicateur « écrit… »<small>Réciproque également</small></div>${tgl("typing")}</div>
  <div class="st"><div>Personnes bloquées<small>${Object.keys(BL).length} compte(s)</small></div><button class="btn sm" id="bll">Gérer</button></div>`,
 notif:()=>`<div class="st"><div>Notifications du navigateur<small>${"Notification"in window?(Notification.permission=="denied"?"Bloquées dans votre navigateur":"Quand l'onglet est en arrière-plan"):"Non disponibles sur cet appareil"}</small></div>${tgl("notif")}</div><div class="st"><div>Son des nouveaux messages</div>${tgl("sound")}</div>`,
 compte:()=>`<div class="st"><div>Adresse e-mail<small>${esc(auth.currentUser.email)}</small></div></div>
  <div class="st"><div>Mon lien d'ami<small>Partagez-le pour être ajouté en un clic</small></div><button class="btn sm" id="lk">${I("link",16)} Copier</button></div>
  <label class="f">Changer le mot de passe</label><input id="op" type="password" placeholder="Mot de passe actuel" autocomplete="current-password"><input id="np" type="password" placeholder="Nouveau mot de passe (8 caractères min.)" autocomplete="new-password" style="margin-top:8px"><div class="acts" style="margin-top:10px"><button class="btn" id="pw">Modifier</button></div>
  <div class="st"><div>Conditions et confidentialité</div><a class="btn sm" href="legal.html" target="_blank">Lire</a></div>
  <div class="st"><div>Se déconnecter de cet appareil</div><button class="btn sm" id="lo">${I("logout",16)} Déconnexion</button></div>
  <div class="st"><div style="color:var(--danger)">Supprimer mon compte<small>Action définitive</small></div><button class="btn sm dg" id="dl">Supprimer</button></div>`};
ACT.th=async d=>{await savePref("theme",d.v);$$("[data-act=th]").forEach(b=>b.classList.toggle("on",b.dataset.v==d.v))};
ACT.acc=async d=>{await savePref("accent",d.v);$$("[data-act=acc]").forEach(b=>b.classList.toggle("on",b.dataset.v==d.v))};
function bind(s,o){
  if(s=="profil"){$("#pf",o).onchange=async e=>{const f=e.target.files[0];if(!f)return;try{const d=await avatarData(f);await R("avatars/"+me).set(d);AVP[me]=Promise.resolve(d);$$(`.av[data-u="${me}"]`).forEach(x=>{delete x.dataset.d});hydrateAv(document);toast("Photo mise à jour")}catch(x){toast(frErr(x),"err")}};
    $("#prm",o).onclick=async()=>{await R("avatars/"+me).remove();AVP[me]=Promise.resolve(null);$$(`.av[data-u="${me}"]`).forEach(x=>{x.style.backgroundImage="";x.textContent=initials(MP.name||MP.pseudo)});toast("Photo retirée")};
    $("#ps",o).onclick=async()=>{const n=$("#pn",o).value.trim()||MP.pseudo,b=$("#pb",o).value.trim();try{await R("users/"+me).update({name:n,bio:b});MP.name=n;MP.bio=b;UC[me]=MP;$("#rail").innerHTML=railHTML();hydrateAv($("#rail"));toast("Profil enregistré")}catch(e){toast("Enregistrement impossible","err")}}}
  if(s=="priv")$("#bll",o).onclick=async()=>{const ids=Object.keys(BL);await Promise.all(ids.map(userOf));const m=modal(`<h2>Personnes bloquées</h2>${ids.map(u=>`<div class="st"><span>${esc(nm(u))} <small class="mu">@${esc(UC[u]?.pseudo||"")}</small></span><button class="btn sm" data-act="unblock" data-u="${u}">Débloquer</button></div>`).join("")||'<p class="mu">Personne n\'est bloqué.</p>'}<div class="acts"><button class="btn" id="n">Fermer</button></div>`);m.id="bll";$("#n",m).onclick=()=>m.close()};
  if(s=="compte"){$("#lk",o).onclick=async()=>{const u=location.origin+location.pathname.replace(/[^/]*$/,"")+"app.html?add="+MP.pseudo;try{await navigator.clipboard.writeText(u);toast("Lien copié")}catch(e){promptBox("Votre lien",u)}};
    $("#pw",o).onclick=async()=>{const a=$("#op",o).value,n=$("#np",o).value;if(n.length<8)return toast("8 caractères minimum","err");try{const u=auth.currentUser;await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email,a));await u.updatePassword(n);$("#op",o).value=$("#np",o).value="";toast("Mot de passe modifié")}catch(e){toast(frErr(e),"err")}};
    $("#lo",o).onclick=logout;$("#dl",o).onclick=delAccount}}
async function logout(){try{await R("presence/"+me).set({o:0,l:TS,h:pref("presence")?0:1})}catch(e){}await auth.signOut()}
async function delAccount(){if(!await ask("Supprimer définitivement votre compte, votre profil et vos amis ? Vos messages resteront visibles dans les discussions sous le nom « Compte supprimé ».","Supprimer mon compte",true))return;
  const pw=await promptBox("Confirmez avec votre mot de passe","","Mot de passe",100);if(!pw)return;try{const u=auth.currentUser;await u.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.email,pw));
    const up={};Object.keys(FR).forEach(f=>{up[`v3/friends/${f}/${me}`]=null});Object.assign(up,{[`v3/friends/${me}`]:null,[`v3/users/${me}`]:null,[`v3/avatars/${me}`]:null,[`v3/notes/${me}`]:null,[`v3/presence/${me}`]:null,[`v3/userconvs/${me}`]:null,[`v3/requests/${me}`]:null,[`v3/sent/${me}`]:null,[`v3/blocks/${me}`]:null,[`v3/geo/${me}`]:null,[`v3/logins/${me}`]:null,[`v3/private/${me}`]:null});
    await db.ref().update(up);await R("usernames/"+MP.pseudoLower).remove();await u.delete();location.replace("index.html")}catch(e){toast(frErr(e),"err")}}
