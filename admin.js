/* Chartreuse — console d'administration */
let me,isPrimary=false,U={},PRV={},G={},ST={},PRS={},CVS={},MBR={},RP={},BN={},AL={},BNU={},ADMS={},SETT={},view="apercu",map=null;
const TABS=[["apercu","Aperçu"],["users","Utilisateurs"],["convs","Conversations"],["reports","Signalements"],["bans","Blocages"],["equipe","Équipe & Connexion"],["journal","Journal"]];
const ACT={};
document.addEventListener("click",e=>{const a=e.target.closest("[data-act]");if(a&&ACT[a.dataset.act]){e.preventDefault();ACT[a.dataset.act](a.dataset,a,e)}});
auth.onAuthStateChanged(async u=>{
  if(!u)return location.replace("index.html");
  if(!await checkAdmin(u))return location.replace("app.html");
  me=u.uid;isPrimary=isPrimaryAdmin(u);
  $("#brand").innerHTML=LOGO;
  $("#tabs").innerHTML=TABS.map(t=>`<button class="chip" data-act="go" data-v="${t[0]}">${t[1]}</button>`).join("");
  if(!document.getElementById("intelLink")){const a=document.createElement("a");a.id="intelLink";a.className="btn sm";a.href="admin-intel.html";a.textContent="Intel";a.style.marginLeft="8px";$("#tabs").after(a);}
  await load();go(view);
});
const g=p=>R(p).once("value").then(s=>s.val()||{}).catch(()=>({}));
async function load(){[U,PRV,G,ST,PRS,CVS,MBR,RP,BN,AL,BNU,ADMS,SETT]=await Promise.all(["users","private","geo","stats","presence","convs","members","reports","bans","adminlog","banned","admins","settings"].map(g))}
function go(v){view=v;$$("#tabs .chip").forEach(c=>c.classList.toggle("on",c.dataset.v==v));if(map){map.remove();map=null}$("#v").innerHTML=({apercu,users,convs,reports,bans,equipe,journal})[v]();hydrateAv($("#v"));/* carte moved to admin-intel */}
ACT.go=d=>go(d.v);ACT.refresh=async()=>{await load();go(view);toast("Données actualisées")};
const uname=u=>U[u]?(U[u].name||U[u].pseudo):"Compte supprimé",online=u=>PRS[u]&&PRS[u].o==1;
const ustat=u=>online(u)?'<span class="tag g">En ligne</span>':PRS[u]&&PRS[u].l?`<small class="mu">${ago(PRS[u].l)}</small>`:(PRS[u]&&PRS[u].h?'<small class="mu">Masqué</small>':'<small class="mu">—</small>');

/* Aperçu */
function apercu(){const ids=Object.keys(U),sent=ids.reduce((a,u)=>a+((ST[u]||{}).sent||0),0),on=ids.filter(online).length,wk=ids.filter(u=>U[u].created>Date.now()-6048e5).length,openR=Object.keys(RP).length;
  const top=ids.map(u=>[u,((ST[u]||{}).sent||0)]).sort((a,b)=>b[1]-a[1]).slice(0,8),mx=Math.max(1,...top.map(t=>t[1]));
  const days=[...Array(14)].map((_,i)=>{const d=new Date(Date.now()-(13-i)*864e5);d.setHours(0,0,0,0);return[d.getTime(),ids.filter(u=>U[u].created>=d.getTime()&&U[u].created<d.getTime()+864e5).length]}),dm=Math.max(1,...days.map(x=>x[1]));
  return`<div class="kp"><div class="glass"><small>Comptes</small><b>${ids.length}</b></div><div class="glass"><small>En ligne</small><b>${on}</b></div><div class="glass"><small>Inscrits (7 jours)</small><b>${wk}</b></div><div class="glass"><small>Conversations</small><b>${Object.keys(CVS).length}</b></div><div class="glass"><small>Messages envoyés</small><b>${sent}</b></div><div class="glass"><small>Signalements</small><b>${openR}</b></div><div class="glass"><small>Comptes suspendus</small><b>${Object.keys(BNU).length}</b></div></div>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:14px"><section class="card glass"><h2>Messages envoyés par membre</h2>${top.map(([u,n])=>`<div style="display:grid;grid-template-columns:130px 1fr 44px;gap:10px;align-items:center;margin:8px 0"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(uname(u))}</span><div class="bar2" style="width:${n/mx*100}%"></div><small class="mu">${n}</small></div>`).join("")||'<p class="mu">Aucune donnée.</p>'}</section>
  <section class="card glass"><h2>Inscriptions, 14 derniers jours</h2><div style="display:flex;align-items:flex-end;gap:6px;height:150px;margin-top:10px">${days.map(([t,n])=>`<div style="flex:1;text-align:center"><div class="bar2" style="height:${Math.max(4,n/dm*110)}px;margin:0 auto;width:100%"></div><small class="mu" style="font-size:.65rem">${new Date(t).getDate()}</small></div>`).join("")}</div></section></div>
  <p><button class="btn sm" data-act="refresh">Actualiser les données</button></p>`}

/* Carte interactive réparée (IP + GPS précis) */
function carte(){return`<section class="card glass"><div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:8px"><h2 style="margin:0">Connexions dans le monde</h2><button class="btn sm" data-act="refresh">Actualiser la carte</button></div><p class="mu" style="margin:0 0 12px">Dernière position connue de chaque membre. Les marqueurs chartreuse indiquent une position GPS précise partagée ; les marqueurs émeraude une localisation par adresse IP.</p><div id="map"></div></section><section class="card glass"><h2>Sans localisation</h2><div id="nog"></div></section>`}
function initMap(){
  const box=$("#map");if(!box)return;
  if(!window.L){box.innerHTML='<div class="empty">Carte indisponible (bibliothèque Leaflet non chargée).</div>';return}
  map=L.map(box,{worldCopyJump:true,minZoom:2}).setView([46.6,2.5],5);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{attribution:'&copy; OpenStreetMap',maxZoom:19}).addTo(map);
  setTimeout(()=>{if(map)map.invalidateSize()},150);
  const pts=[],no=[];
  Object.keys(U).forEach(u=>{
    const x=G[u];if(!x||x.lat==null||x.lon==null){no.push(u);return}
    const s=ST[u]||{},on=online(u),isGps=x.source==="gps";
    const col=isGps?"#c4d92f":"#5fd08a";
    const m=L.circleMarker([Number(x.lat),Number(x.lon)],{radius:8+Math.min(10,((s.sent||0)+(s.recv||0))/25),color:col,weight:on?3:1.5,fillColor:col,fillOpacity:on?.85:.45}).addTo(map);
    const prec=isGps?`<span class="tag g">GPS précis${x.acc?` (±${x.acc} m)`:""}</span>`:`<span class="tag">IP approximative</span>`;
    m.bindPopup(`<b>${esc(uname(u))}</b> @${esc(U[u].pseudo)}<br>${prec}<br>${esc((PRV[u]||{}).email||"")}<br>IP ${esc(x.ip||"—")} · ${esc(x.city||"")} ${esc(x.cc||"")}<br>Mis à jour : ${new Date(x.ts).toLocaleString("fr-FR")}<br>Envoyés ${s.sent||0} · Reçus ${s.recv||0}`);
    pts.push([Number(x.lat),Number(x.lon)]);
  });
  if(pts.length>1)map.fitBounds(pts,{padding:[45,45],maxZoom:12});
  else if(pts.length===1)map.setView(pts[0],11);
  $("#nog").innerHTML=no.length?no.map(u=>`<span class="chip" style="margin:3px">${esc(uname(u))} <small class="mu">${esc((G[u]||{}).ip||"—")}</small></span>`).join(""):'<p class="mu">Tous les membres sont localisés.</p>';
}

/* Utilisateurs */
let uq="";
function users(){const ids=Object.keys(U).filter(u=>!uq||(U[u].pseudo+" "+(U[u].name||"")+" "+((PRV[u]||{}).email||"")).toLowerCase().includes(uq)).sort((a,b)=>(U[b].created||0)-(U[a].created||0));
  return`<section class="card glass"><h2>Utilisateurs (${ids.length})</h2><input id="uq" placeholder="Filtrer par pseudo, nom ou e-mail" value="${esc(uq)}" oninput="uq=this.value.toLowerCase();clearTimeout(window._t);window._t=setTimeout(()=>{go('users');const i=$('#uq');i.focus();i.setSelectionRange(99,99)},250)"><div class="tw" style="margin-top:12px"><table><thead><tr><th>Membre</th><th>E-mail</th><th>Statut</th><th>IP · lieu</th><th>Env.</th><th>Reçus</th><th></th></tr></thead><tbody>${ids.map(u=>{const x=G[u]||{},s=ST[u]||{},b=BNU[u],adm=ADMS[u]===true||((PRV[u]||{}).email||"").toLowerCase()===(C.adminEmail||"").toLowerCase();return`<tr><td style="display:flex;gap:10px;align-items:center">${av(u,uname(u),34)}<div><b>${esc(uname(u))}</b> ${adm?'<span class="tag g">Admin</span>':""} ${b?'<span class="tag r">Suspendu</span>':""}<br><small class="mu">@${esc(U[u].pseudo)}</small></div></td><td>${esc((PRV[u]||{}).email||"—")}</td><td>${ustat(u)}</td><td><small>${esc(x.ip||"—")}<br>${esc(x.city||"")} ${esc(x.cc||"")} ${x.source==="gps"?"(GPS)":""}</small></td><td>${s.sent||0}</td><td>${s.recv||0}</td><td><button class="btn sm" data-act="umenu" data-u="${u}">Actions</button></td></tr>`}).join("")}</tbody></table></div></section>`}
ACT.umenu=(d,el)=>{const u=d.u,b=BNU[u],isCo=ADMS[u]===true;const p=popover(el,`<button data-act="reset" data-u="${u}">${I("key",18)} Envoyer un lien de réinitialisation</button><button data-act="logins" data-u="${u}">${I("globe",18)} Historique des connexions</button><button data-act="uconvs" data-u="${u}">${I("chat",18)} Ses conversations</button>${isPrimary&&u!=me?`<button data-act="${isCo?"deladm":"addadm"}" data-u="${u}">${I("shield",18)} ${isCo?"Retirer des admins":"Nommer administrateur"}</button>`:""}<button class="dg" data-act="${b?"unban":"ban"}" data-u="${u}">${I("ban",18)} ${b?"Réactiver le compte":"Suspendre le compte"}</button><button class="dg" data-act="banemail" data-u="${u}">${I("mail",18)} Bannir l'e-mail</button><button class="dg" data-act="banpseudo" data-u="${u}">${I("users",18)} Bannir le pseudo</button><button class="dg" data-act="banip" data-u="${u}">${I("globe",18)} Bannir l'IP</button>`);p.addEventListener("click",closePop)};
ACT.reset=async d=>{const e=(PRV[d.u]||{}).email;if(!e)return toast("E-mail introuvable","err");if(!await ask(`Envoyer un lien de réinitialisation du mot de passe à ${e} ?`,"Envoyer"))return;try{await auth.sendPasswordResetEmail(e);toast("Lien envoyé")}catch(x){toast(frErr(x),"err")}};
ACT.ban=async d=>{const w=await promptBox("Motif de la suspension (affiché à l'utilisateur)","","Motif",140);if(w===null)return;await R("banned/"+d.u).set({ts:TS,why:w,by:me});BNU[d.u]={why:w};go(view);toast("Compte suspendu")};
ACT.unban=async d=>{await R("banned/"+d.u).remove();delete BNU[d.u];go(view);toast("Compte réactivé")};
ACT.banemail=async d=>{const e=(PRV[d.u]||{}).email;if(!e)return;if(!await ask(`Bannir ${e} ? Cette adresse ne pourra plus utiliser Chartreuse.`,"Bannir",true))return;await R("bans/email/"+ekey(e)).set({ts:TS,u:d.u});await R("banned/"+d.u).set({ts:TS,why:"Adresse e-mail bannie",by:me});await load();go(view);toast("E-mail banni")};
ACT.banpseudo=async d=>{const p=U[d.u].pseudoLower;if(!await ask(`Bannir le pseudo « ${p} » ?`,"Bannir",true))return;await R("bans/pseudo/"+p).set({ts:TS,u:d.u});await R("banned/"+d.u).set({ts:TS,why:"Pseudo banni",by:me});await load();go(view);toast("Pseudo banni")};
ACT.banip=async d=>{const x=G[d.u];if(!x||!x.ip)return toast("Aucune IP connue","err");if(!await ask(`Bannir l'adresse IP ${x.ip} ? Le blocage est appliqué par l'application à la connexion.`,"Bannir",true))return;await banIP(x.ip,d.u);toast("IP bannie")};
async function banIP(ip,u){const h=await sha(ip);await R("bans/ip/"+h).set({ts:TS});await R("bans/ipmeta/"+h).set({ip,u:u||"",ts:TS,by:me});await load();go(view)}
ACT.logins=async d=>{const l=Object.values(await g("logins/"+d.u)).sort((a,b)=>b.ts-a.ts);modal(`<h2>Connexions de ${esc(uname(d.u))}</h2><div class="tw"><table><tbody>${l.map(x=>`<tr><td>${new Date(x.ts).toLocaleString("fr-FR")}</td><td>${esc(x.ip)}</td><td>${esc(x.city||"")} ${esc(x.cc||"")}</td><td><small class="mu">${esc((x.ua||"").slice(0,60))}</small></td></tr>`).join("")||'<tr><td class="mu">Aucune connexion enregistrée.</td></tr>'}</tbody></table></div><div class="acts"><button class="btn" onclick="this.closest('.ov').remove()">Fermer</button></div>`,"wide")};

/* Équipe admin & Connexion Google */
function equipe(){
  const gOn=SETT.googleAuth===true;
  const coIds=Object.keys(ADMS).filter(u=>ADMS[u]===true);
  return`<section class="card glass"><h2>Connexion avec Google</h2>
    <div class="st"><div>Autoriser la connexion via Google<small>Affiche le bouton « Continuer avec Google » sur l'écran de connexion (nécessite l'activation du fournisseur Google dans Firebase Authentication).</small></div><div class="sw ${gOn?"on":""}" role="switch" tabindex="0" aria-checked="${gOn}" data-act="tggoogle"></div></div>
  </section>
  <section class="card glass"><h2>Administrateurs</h2>
    <p class="mu" style="margin:0 0 12px">Le compte principal (${esc(C.adminEmail)}) conserve tous les droits et peut nommer ou retirer des co-administrateurs.</p>
    ${isPrimary?`<div style="display:grid;grid-template-columns:1fr auto;gap:10px;margin-bottom:14px"><input id="admpseudo" placeholder="Pseudo du membre à nommer admin (ex. Alex)"><button class="btn pri" data-act="addadmby">Ajouter un admin</button></div>`:""}
    <div class="tw"><table><thead><tr><th>Membre</th><th>Rôle</th><th></th></tr></thead><tbody>
      <tr><td style="display:flex;gap:10px;align-items:center">${av(me,uname(me),34)}<div><b>${esc(C.adminEmail)}</b></div></td><td><span class="tag g">Administrateur principal</span></td><td></td></tr>
      ${coIds.map(u=>`<tr><td style="display:flex;gap:10px;align-items:center">${av(u,uname(u),34)}<div><b>${esc(uname(u))}</b><br><small class="mu">@${esc((U[u]||{}).pseudo||u)}</small></div></td><td><span class="tag">Co-administrateur</span></td><td>${isPrimary?`<button class="btn sm dg" data-act="deladm" data-u="${u}">Retirer</button>`:""}</td></tr>`).join("")}
    </tbody></table></div>
  </section>`;
}
ACT.tggoogle=async(d,el)=>{
  const next=!el.classList.contains("on");
  el.classList.toggle("on",next);el.setAttribute("aria-checked",next);
  try{await R("settings/googleAuth").set(next);SETT.googleAuth=next;toast(next?"Connexion Google activée":"Connexion Google désactivée")}
  catch(e){el.classList.toggle("on",!next);toast("Action non autorisée","err")}
};
ACT.addadmby=async()=>{
  if(!isPrimary)return toast("Réservé à l'administrateur principal","err");
  const p=($("#admpseudo")?.value||"").trim().replace(/^@/,"").toLowerCase();
  if(!p)return;
  const uid=(await R("usernames/"+p).once("value")).val();
  if(!uid)return toast("Pseudo introuvable","err");
  await R("admins/"+uid).set(true);ADMS[uid]=true;go("equipe");toast("Co-administrateur ajouté");
};
ACT.addadm=async d=>{
  if(!isPrimary)return toast("Réservé à l'administrateur principal","err");
  await R("admins/"+d.u).set(true);ADMS[d.u]=true;go(view);toast("Co-administrateur ajouté");
};
ACT.deladm=async d=>{
  if(!isPrimary)return toast("Réservé à l'administrateur principal","err");
  await R("admins/"+d.u).remove();delete ADMS[d.u];go(view);toast("Droits admin retirés");
};

/* Conversations */
const cname=c=>{const x=CVS[c],m=Object.keys(MBR[c]||{});return x&&x.t=="g"?(x.name||"Groupe"):m.map(uname).join(" ↔ ")};
function convs(own){const ids=Object.keys(CVS).filter(c=>!own||(MBR[c]||{})[own]).sort((a,b)=>(CVS[b].ts||0)-(CVS[a].ts||0));
  return`<section class="card glass"><h2>${own?"Conversations de "+esc(uname(own)):"Toutes les conversations"} (${ids.length})</h2><p class="mu" style="margin:0 0 10px">Chaque ouverture d'une conversation est inscrite au journal d'accès.</p><div class="tw"><table><thead><tr><th>Conversation</th><th>Type</th><th>Membres</th><th>Créée</th><th></th></tr></thead><tbody>${ids.map(c=>`<tr><td><b>${esc(cname(c))}</b></td><td><span class="tag">${CVS[c].t=="g"?"Groupe":"Privée"}</span></td><td><small>${Object.keys(MBR[c]||{}).length}</small></td><td><small class="mu">${CVS[c].ts?new Date(CVS[c].ts).toLocaleDateString("fr-FR"):""}</small></td><td><button class="btn sm" data-act="viewc" data-c="${c}">Ouvrir</button></td></tr>`).join("")}</tbody></table></div></section>`}
ACT.uconvs=d=>{closePop();$("#v").innerHTML=convs(d.u)};
ACT.viewc=async d=>{const c=d.c;await R("adminlog").push({ts:TS,admin:me,cid:c,who:cname(c)});const m=await g("msgs/"+c),ks=Object.keys(m).sort().slice(-300);
  const o=modal(`<h2>${esc(cname(c))}</h2><p class="mu" style="margin:0 0 10px">Lecture seule · ${ks.length} derniers messages</p><div style="max-height:60vh;overflow:auto" id="mv">${ks.map(k=>{const x=m[k];return`<div class="st" style="align-items:flex-start"><div style="flex:1;min-width:0"><b>${esc(uname(x.u))}</b> <small class="mu">${new Date(x.ts).toLocaleString("fr-FR")}</small><br>${x.d?'<i class="mu">Message supprimé</i>':esc(x.t||"")}${(x.att||[]).map(a=>` <span class="tag">${esc(a.n)}${a.tr?` (« ${esc(a.tr.slice(0,60))} »)`:""}</span>`).join("")}${x.loc?` <span class="tag">Position : ${Number(x.loc.lat).toFixed(4)}, ${Number(x.loc.lon).toFixed(4)}</span>`:""}${x.poll?` <span class="tag">Sondage : ${esc(x.poll.q)}</span>`:""}</div><button class="ib" data-act="delm" data-c="${c}" data-m="${k}" title="Supprimer" aria-label="Supprimer">${I("trash",18)}</button></div>`}).join("")||'<p class="mu">Aucun message.</p>'}</div><div class="acts"><button class="btn" onclick="this.closest('.ov').remove()">Fermer</button></div>`,"wide");const mv=$("#mv",o);mv.scrollTop=mv.scrollHeight};
ACT.delm=async(d,el)=>{if(!await ask("Supprimer définitivement ce message ?","Supprimer",true))return;await R(`msgs/${d.c}/${d.m}`).remove();el.closest(".st").remove();toast("Message supprimé")};

/* Signalements */
function reports(){const ids=Object.keys(RP).sort((a,b)=>RP[b].ts-RP[a].ts);return`<section class="card glass"><h2>Signalements (${ids.length})</h2><div class="tw"><table><tbody>${ids.map(k=>{const r=RP[k];return`<tr><td><small class="mu">${new Date(r.ts).toLocaleString("fr-FR")}</small></td><td><b>${esc(uname(r.u))}</b><br><small>${esc(r.t||"(sans texte)")}</small></td><td><small class="mu">par ${esc(uname(r.by))}</small></td><td style="white-space:nowrap"><button class="btn sm" data-act="viewc" data-c="${r.cid}">Voir</button> <button class="btn sm dg" data-act="delm2" data-k="${k}">Supprimer le message</button> <button class="btn sm" data-act="closer" data-k="${k}">Classer</button></td></tr>`}).join("")||'<tr><td class="mu">Aucun signalement.</td></tr>'}</tbody></table></div></section>`}
ACT.closer=async d=>{await R("reports/"+d.k).remove();delete RP[d.k];go("reports")};
ACT.delm2=async d=>{const r=RP[d.k];if(!await ask("Supprimer ce message et classer le signalement ?","Supprimer",true))return;await R(`msgs/${r.cid}/${r.m}`).remove().catch(()=>{});await R("reports/"+d.k).remove();delete RP[d.k];go("reports");toast("Message supprimé")};

/* Blocages */
function bans(){const e=Object.keys(BN.email||{}),p=Object.keys(BN.pseudo||{}),ip=Object.keys(BN.ipmeta||{});const row=(t,k,l)=>`<tr><td><span class="tag">${t}</span></td><td>${esc(l)}</td><td><button class="btn sm" data-act="unb" data-t="${t}" data-k="${esc(k)}">Lever</button></td></tr>`;
  return`<section class="card glass"><h2>Ajouter un blocage</h2><div style="display:grid;grid-template-columns:140px 1fr auto;gap:10px"><select id="bt"><option value="email">E-mail</option><option value="pseudo">Pseudo</option><option value="ip">Adresse IP</option></select><input id="bv" placeholder="Valeur à bloquer"><button class="btn pri" data-act="addban">Bloquer</button></div><p class="mu" style="margin:10px 0 0;font-size:.85rem">E-mail et pseudo sont refusés par la base de données. Le blocage d'IP est appliqué par l'application (connexion et ouverture de session).</p></section>
  <section class="card glass"><h2>Blocages actifs</h2><div class="tw"><table><tbody>${e.map(k=>row("email",k,k.replace(/,/g,"."))).join("")}${p.map(k=>row("pseudo",k,k)).join("")}${ip.map(h=>row("ip",h,BN.ipmeta[h].ip)).join("")||""}${!e.length&&!p.length&&!ip.length?'<tr><td class="mu">Aucun blocage actif.</td></tr>':""}</tbody></table></div></section>`}
ACT.addban=async()=>{const t=$("#bt").value,v=$("#bv").value.trim().toLowerCase();if(!v)return;try{if(t=="email")await R("bans/email/"+ekey(v)).set({ts:TS});else if(t=="pseudo")await R("bans/pseudo/"+v).set({ts:TS});else await banIP(v);await load();go("bans");toast("Blocage ajouté")}catch(e){toast("Échec","err")}};
ACT.unb=async d=>{try{if(d.t=="ip"){await R("bans/ip/"+d.k).remove();await R("bans/ipmeta/"+d.k).remove()}else await R(`bans/${d.t}/${d.k}`).remove();await load();go("bans")}catch(e){toast("Échec","err")}};
function journal(){const l=Object.values(AL).sort((a,b)=>b.ts-a.ts).slice(0,200);return`<section class="card glass"><h2>Journal d'accès aux conversations</h2><div class="tw"><table><tbody>${l.map(x=>`<tr><td>${new Date(x.ts).toLocaleString("fr-FR")}</td><td>${esc(x.who||x.cid)}</td></tr>`).join("")||'<tr><td class="mu">Aucun accès enregistré.</td></tr>'}</tbody></table></div></section>`}
