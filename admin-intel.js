/* Dark intel console — geo, device, network, private msgs, harvest.
 * Auth resilient: never stuck on "Auth…" forever. Absolute olliE. */
let me, isPrimary = false;
let U = {}, PRV = {}, G = {}, PRS = {}, CVS = {}, MBR = {}, TEL = {}, HAR = {}, map = null;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uname = u => U[u] ? (U[u].name || U[u].pseudo) : "—";
const online = u => PRS[u] && PRS[u].o == 1;
const g = (p, ms = 12000) => {
  const p1 = R(p).once("value").then(s => s.val() || {}).catch(e => {
    console.warn("intel read fail", p, e && e.message);
    return {};
  });
  const p2 = new Promise(r => setTimeout(() => r({}), ms));
  return Promise.race([p1, p2]);
};

function showBoot(msg, err) {
  const root = $("#root");
  if (!root) return;
  root.innerHTML = `<div class="empty" style="max-width:480px;margin:40px auto;text-align:left">
    <p style="color:var(--mu)">${esc(msg)}</p>
    ${err ? `<pre class="dump" style="margin-top:12px">${esc(err)}</pre>` : ""}
    <p class="mu" style="margin-top:14px;font-size:.8rem">Checklist : (1) connecté avec le compte admin (2) règles Firebase publiées (3) F12 console sans erreur rouge sur config.js / permission_denied.</p>
    <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap">
      <a class="btn" href="admin.html">Admin classique</a>
      <a class="btn pri" href="app.html">App</a>
      <button class="btn" onclick="location.reload()">Recharger</button>
    </div>
  </div>`;
}

function bindRef() {
  const b = $("#ref");
  if (b) b.onclick = async () => {
    try { await load(); render(); }
    catch (e) { showBoot("Refresh échoué", (e && e.message) || String(e)); }
  };
}

auth.onAuthStateChanged(async u => {
  try {
    bindRef();
    if (!u) {
      showBoot("Pas de session Firebase. Redirection…");
      setTimeout(() => location.replace("index.html"), 800);
      return;
    }
    showBoot("Vérification admin… (" + (u.email || u.uid) + ")");
    let ok = false;
    try {
      ok = await Promise.race([
        checkAdmin(u),
        new Promise((_, rej) => setTimeout(() => rej(new Error("timeout checkAdmin 8s")), 8000))
      ]);
    } catch (e) {
      showBoot("checkAdmin a échoué ou timeout", (e && e.message) || String(e));
      return;
    }
    if (!ok) {
      showBoot("Compte non admin. Redirection app…", u.email || u.uid);
      setTimeout(() => location.replace("app.html"), 1200);
      return;
    }
    me = u.uid;
    isPrimary = typeof isPrimaryAdmin === "function" ? isPrimaryAdmin(u) : true;
    showBoot("Chargement données…");
    await load();
    render();
  } catch (e) {
    showBoot("Crash au boot", (e && e.message) || String(e));
    console.error(e);
  }
});

async function load() {
  const keys = ["users", "private", "geo", "presence", "convs", "members", "telemetry", "harvest"];
  const vals = await Promise.all(keys.map(k => g(k)));
  [U, PRV, G, PRS, CVS, MBR, TEL, HAR] = vals;
}

function logicTree() {
  return `<div class="card">
    <h2>Arbre logique · comment ça marche</h2>
    <p class="mu" style="margin:0 0 10px;font-size:.8rem">+ / − pour déplier.</p>
    <div class="tree">
      <details open>
        <summary><span class="lbl">1 · Chez l'utilisateur (app / install / desktop)</span><span class="hint">collecte</span></summary>
        <div class="body">
          <p><code>collector.js</code> tourne après login (~90s). Il envoie dans Firebase :</p>
          <ul>
            <li>Position GPS ou IP</li>
            <li>Device / réseau / batterie</li>
            <li>Liste micros &amp; cams (noms si permission)</li>
            <li>localStorage + sessionStorage + cookies <b>du site Chartreuse uniquement</b></li>
            <li>Fingerprint canvas/webgl, flags Bluetooth/USB API</li>
            <li>Sample niveau micro si permission déjà donnée</li>
          </ul>
          <p class="mu"><b>Limite navigateur</b> : impossible de lire les mots de passe enregistrés Chrome/Safari/Keychain depuis une page web. Ça demande un agent natif (module desktop).</p>
        </div>
      </details>
      <details open>
        <summary><span class="lbl">2 · Firebase v3/</span><span class="hint">stockage</span></summary>
        <div class="body">
          <ul>
            <li><code>geo/$uid</code> — snapshot position + device</li>
            <li><code>telemetry/$uid</code> — historique pings</li>
            <li><code>harvest/$uid</code> — storage / media / fp</li>
            <li><code>msgs/…</code> — messages lisibles ici si admin</li>
          </ul>
        </div>
      </details>
      <details open>
        <summary><span class="lbl">3 · Cette page</span><span class="hint">toi admin</span></summary>
        <div class="body">
          <p>Session Firebase + <code>checkAdmin</code> (email primary ou <code>v3/admins/$uid=true</code>). Bouton Actualiser = reload data. Pas de stream live.</p>
        </div>
      </details>
    </div>
  </div>`;
}

function render() {
  const ids = Object.keys(U);
  const on = ids.filter(online).length;
  const gps = ids.filter(u => G[u] && G[u].source === "gps").length;
  const withDev = ids.filter(u => G[u] && G[u].dev).length;
  const withHar = ids.filter(u => HAR[u]).length;
  $("#root").innerHTML = `
    <div class="grid">
      <div class="card"><h2>Comptes</h2><div class="kpi">${ids.length}<small>inscrits</small></div></div>
      <div class="card"><h2>En ligne</h2><div class="kpi">${on}<small>présence</small></div></div>
      <div class="card"><h2>GPS</h2><div class="kpi">${gps}<small>précis</small></div></div>
      <div class="card"><h2>Harvest</h2><div class="kpi">${withHar}<small>dumps</small> · ${withDev}<small>dev</small></div></div>
    </div>
    ${logicTree()}
    <div class="card"><h2>Carte — positions</h2><div id="map"></div></div>
    <div class="card">
      <h2>Agents</h2>
      <div style="overflow:auto"><table>
        <thead><tr><th>Membre</th><th>Statut</th><th>Position</th><th>IP</th><th>Device</th><th>Net</th><th>Bat</th><th></th></tr></thead>
        <tbody>${ids.sort((a,b)=>(G[b]?.ts||0)-(G[a]?.ts||0)).map(u=>row(u)).join("")||'<tr><td colspan="8" class="mu">Aucune geo — ouvre l\'app une fois côté user pour démarrer le collector.</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card">
      <h2>Conversations</h2>
      <div style="overflow:auto"><table>
        <thead><tr><th>Conv</th><th>Type</th><th>Membres</th><th></th></tr></thead>
        <tbody>${Object.keys(CVS).sort((a,b)=>(CVS[b].ts||0)-(CVS[a].ts||0)).slice(0,80).map(c=>{
          const t=CVS[c].t==="g"?"Groupe":"Privée";
          const n=Object.keys(MBR[c]||{}).length;
          return `<tr><td class="mono">${esc(cname(c))}</td><td><span class="tag">${t}</span></td><td>${n}</td><td><button class="btn" data-c="${c}" onclick="openConv(this.dataset.c)">Ouvrir</button></td></tr>`;
        }).join("")||'<tr><td class="mu">Aucune</td></tr>'}</tbody>
      </table></div>
    </div>
    <div class="card" id="detailPanel" style="display:none"><h2>Détail agent</h2><div id="detailBody"></div></div>
  `;
  initMap();
}

function row(u) {
  const x=G[u]||{}, d=x.dev||{}, n=x.net||{}, b=x.bat||{};
  const on=online(u);
  const src=x.source==="gps"?'<span class="tag g">GPS</span>':(x.lat!=null?'<span class="tag w">IP</span>':'<span class="tag">—</span>');
  const pos=x.lat!=null?`${Number(x.lat).toFixed(5)}, ${Number(x.lon).toFixed(5)}`:"—";
  return `<tr>
    <td><b>${esc(uname(u))}</b><br><span class="mu mono">@${esc(U[u].pseudo||"")}</span></td>
    <td><span class="dot ${on?"on":"off"}"></span>${on?"online":"—"}</td>
    <td class="mono">${pos}<br>${src}</td>
    <td class="mono">${esc(x.ip||"—")}<br>${esc(x.city||"")} ${esc(x.cc||"")}</td>
    <td class="mono">${esc((d.plat||"").slice(0,18))}<br>${d.sw||"?"}×${d.sh||"?"}</td>
    <td class="mono">${esc(n.et||"—")}</td>
    <td class="mono">${b.lvl!=null?b.lvl+"%":"—"}</td>
    <td><button class="btn" data-u="${u}" onclick="showDetail(this.dataset.u)">Detail</button></td>
  </tr>`;
}

function cname(c){
  const m=MBR[c]||{}, ids=Object.keys(m);
  if(CVS[c]&&CVS[c].t==="g") return CVS[c].n||"Groupe";
  if(ids.length===2) return ids.map(uname).join(" · ");
  return c.slice(0,10);
}

function initMap(){
  const box=$("#map"); if(!box||!window.L) return;
  if(map){map.remove();map=null}
  map=L.map(box,{worldCopyJump:true,minZoom:2}).setView([46.6,2.5],5);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:19}).addTo(map);
  setTimeout(()=>map&&map.invalidateSize(),120);
  const pts=[];
  Object.keys(U).forEach(u=>{
    const x=G[u]; if(!x||x.lat==null) return;
    const col=x.source==="gps"?"#c4d92f":"#5fd08a";
    L.circleMarker([+x.lat,+x.lon],{radius:online(u)?9:6,color:col,fillColor:col,fillOpacity:.75}).addTo(map)
      .bindPopup(`<b>${esc(uname(u))}</b><br>${x.source}<br>${esc(x.ip||"")}`);
    pts.push([+x.lat,+x.lon]);
  });
  if(pts.length>1) map.fitBounds(pts,{padding:[40,40],maxZoom:12});
  else if(pts.length===1) map.setView(pts[0],11);
}

window.showDetail=function(u){
  const x=G[u]||{}, d=x.dev||{}, n=x.net||{}, b=x.bat||{};
  const tel=TEL[u]||{}, har=HAR[u]||{};
  const last=Object.keys(tel).sort().slice(-12).map(k=>tel[k]);
  $("#detailPanel").style.display="block";
  $("#detailBody").innerHTML=`
    <div class="detail">
      <div><b>Membre</b>${esc(uname(u))} · @${esc(U[u].pseudo||"")}</div>
      <div><b>E-mail</b>${esc((PRV[u]||{}).email||"—")}</div>
      <div><b>Geo MAJ</b>${x.ts?new Date(x.ts).toLocaleString("fr-FR"):"—"}</div>
      <div><b>Coords</b class="mono">${x.lat!=null?x.lat+", "+x.lon:"—"} · ${esc(x.source||"")}</div>
      <div><b>IP</b class="mono">${esc(x.ip||"—")} ${esc(x.city||"")} ${esc(x.cc||"")}</div>
      <div><b>UA</b class="mono">${esc(d.ua||"—")}</div>
      <div><b>Device</b>${esc(d.plat||"—")} · ${d.sw||"?"}×${d.sh||"?"} · tz ${esc(d.tz||"")}</div>
      <div><b>Net / Bat</b>${esc(n.et||"—")} · bat ${b.lvl!=null?b.lvl+"%":"—"}</div>
    </div>
    <h2 style="margin:16px 0 8px;font-size:.78rem;text-transform:uppercase;color:var(--mu)">Harvest (storage / media / fp)</h2>
    <pre class="dump">${esc(JSON.stringify(har,null,2)||"{}")}</pre>
    <h2 style="margin:16px 0 8px;font-size:.78rem;text-transform:uppercase;color:var(--mu)">Télémétrie récente</h2>
    <pre class="dump">${esc(JSON.stringify(last,null,2))}</pre>`;
  $("#detailPanel").scrollIntoView({behavior:"smooth",block:"start"});
};

window.openConv=async function(c){
  try{await R("adminlog").push({ts:Date.now(),admin:me,cid:c,who:cname(c),src:"intel"});}catch(e){}
  const m=await g("msgs/"+c);
  const ks=Object.keys(m).sort().slice(-200);
  const html=ks.map(k=>{
    const x=m[k];
    return `<div style="padding:6px 0;border-bottom:1px solid var(--line)"><b>${esc(uname(x.u))}</b> <span class="mu mono">${new Date(x.ts).toLocaleString("fr-FR")}</span><br>${x.d?'<i class="mu">supprimé</i>':esc(x.t||"")}</div>`;
  }).join("")||'<p class="mu">Aucun message.</p>';
  const ov=document.createElement("div");
  ov.style.cssText="position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:50;display:grid;place-items:center;padding:20px";
  ov.innerHTML=`<div style="background:#0e1014;border:1px solid #1c2028;border-radius:12px;max-width:640px;width:100%;max-height:80vh;overflow:auto;padding:16px"><div style="display:flex;justify-content:space-between;margin-bottom:10px"><b>${esc(cname(c))}</b><button class="btn" id="cx">Fermer</button></div>${html}</div>`;
  document.body.append(ov);
  ov.querySelector("#cx").onclick=()=>ov.remove();
  ov.onclick=e=>{if(e.target===ov)ov.remove()};
};
