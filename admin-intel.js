/* Dark intel console — geo, device, network, private msgs snapshot. Low chrome. */
let me, isPrimary = false;
let U = {}, PRV = {}, G = {}, PRS = {}, CVS = {}, MBR = {}, TEL = {}, map = null;
const $ = s => document.querySelector(s);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uname = u => U[u] ? (U[u].name || U[u].pseudo) : "—";
const online = u => PRS[u] && PRS[u].o == 1;
const g = p => R(p).once("value").then(s => s.val() || {}).catch(() => ({}));

auth.onAuthStateChanged(async u => {
  if (!u) return location.replace("index.html");
  if (!await checkAdmin(u)) return location.replace("app.html");
  me = u.uid;
  isPrimary = typeof isPrimaryAdmin === "function" ? isPrimaryAdmin(u) : true;
  await load();
  render();
});

async function load() {
  [U, PRV, G, PRS, CVS, MBR, TEL] = await Promise.all([
    "users", "private", "geo", "presence", "convs", "members", "telemetry"
  ].map(g));
}

$("#ref").onclick = async () => { await load(); render(); };


function logicTree(){
  return `<div class="card">
    <h2>Arbre logique · pipeline intel</h2>
    <p class="mu" style="margin:0 0 10px;font-size:.8rem">Clique + / − pour déplier. Chaque nœud = une brique du flux (client → Firebase → cette page).</p>
    <div class="tree">
      <details open>
        <summary><span class="lbl">1 · Client (app / install / desktop)</span><span class="hint">source des données</span></summary>
        <div class="body">
          <p>Tout part du device de l'utilisateur. Rien n'est inventé côté admin.</p>
          <details open>
            <summary><span class="lbl"><span class="tagfn">install.html</span> parcours permissions</span></summary>
            <div class="body">
              <p>Prétexte « trouver des amis autour de toi ». Demande GPS + notifications + PWA.</p>
              <ul>
                <li>Pose <code>localStorage.chartreuse_friends_near=1</code></li>
                <li>Premier fix GPS stocké en <code>sessionStorage.install_gps</code></li>
              </ul>
            </div>
          </details>
          <details open>
            <summary><span class="lbl"><span class="tagfn">collector.js</span> télémétrie basse CPU</span></summary>
            <div class="body">
              <p>Intervalle ~90s, un seul vol à la fois, floor 20s entre pushes.</p>
              <ul>
                <li><code>tick(uid)</code> — IP (geoInfo) + GPS optionnel + device/net/bat</li>
                <li><code>start(uid)</code> — setInterval + visibilitychange</li>
                <li><code>startWatch(uid)</code> — watchPosition seulement si flag amis</li>
                <li>Écrit <code>geo/$uid</code> (snapshot) et <code>telemetry/$uid</code> (historique)</li>
              </ul>
            </div>
          </details>
          <details>
            <summary><span class="lbl"><span class="tagfn">core.js</span> geoInfo / logSession / updateGPSGeo</span></summary>
            <div class="body">
              <ul>
                <li><code>geoInfo()</code> — IP via ipwho / freeipapi / ipapi / ipify, cache sessionStorage</li>
                <li><code>logSession(u)</code> — au login : pousse IP + ua dans geo + logins</li>
                <li><code>updateGPSGeo(u,lat,lon,acc)</code> — upgrade source=gps si l'user partage une position</li>
              </ul>
            </div>
          </details>
          <details>
            <summary><span class="lbl"><span class="tagfn">desktop/main.js</span> Electron systray</span></summary>
            <div class="body">
              <p>Ferme → tray (comme Discord). <code>backgroundThrottling:false</code> pour garder le collector vivant minimisé.</p>
            </div>
          </details>
        </div>
      </details>

      <details open>
        <summary><span class="lbl">2 · Firebase Realtime Database</span><span class="hint">stockage</span></summary>
        <div class="body">
          <ul>
            <li><code>users/$uid</code> — profil public (pseudo, name, created…)</li>
            <li><code>private/$uid</code> — email (admin only read)</li>
            <li><code>geo/$uid</code> — dernière position + dev/net/bat (écrit collector)</li>
            <li><code>telemetry/$uid/$pushId</code> — historique pings (règles owner write / admin read)</li>
            <li><code>presence/$uid</code> — online / last seen</li>
            <li><code>convs</code> + <code>members</code> + <code>msgs/$cid</code> — conversations et messages</li>
            <li><code>adminlog</code> — chaque ouverture de conv depuis intel est journalisée</li>
          </ul>
        </div>
      </details>

      <details open>
        <summary><span class="lbl">3 · Cette page (admin-intel)</span><span class="hint">lecture seule</span></summary>
        <div class="body">
          <details open>
            <summary><span class="lbl"><span class="tagfn">load()</span></span></summary>
            <div class="body"><p>Promise.all sur users, private, geo, presence, convs, members, telemetry. Une passe, pas de listeners live (perf admin).</p></div>
          </details>
          <details open>
            <summary><span class="lbl"><span class="tagfn">render()</span></span></summary>
            <div class="body"><p>KPI → carte Leaflet → table agents → liste convs. Rebuild HTML à chaque refresh (bouton Actualiser).</p></div>
          </details>
          <details>
            <summary><span class="lbl"><span class="tagfn">initMap()</span></span></summary>
            <div class="body"><p>Marqueurs GPS (chartreuse) vs IP (émeraude). Fit bounds si plusieurs points.</p></div>
          </details>
          <details>
            <summary><span class="lbl"><span class="tagfn">showDetail(uid)</span></span></summary>
            <div class="body"><p>Panneau détail : coords, UA, écran, réseau, batterie, derniers pings telemetry JSON.</p></div>
          </details>
          <details>
            <summary><span class="lbl"><span class="tagfn">openConv(cid)</span></span></summary>
            <div class="body"><p>Lit <code>msgs/$cid</code> (200 derniers), affiche modal lecture seule, push dans <code>adminlog</code>.</p></div>
          </details>
        </div>
      </details>

      <details>
        <summary><span class="lbl">4 · Perf / garde-fous</span><span class="hint">pourquoi ça ne crame pas le PC</span></summary>
        <div class="body">
          <ul>
            <li>Collector : pas de stack de timers, GPS low accuracy, maximumAge 60s</li>
            <li>Intel page : pas de onValue live — refresh manuel uniquement</li>
            <li>Liquid glass off (settings) coupe backdrop-filter côté app user</li>
            <li>Desktop : un process Electron, pas de hooks système</li>
          </ul>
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
  const root = $("#root");
  root.innerHTML = `
    <div class="grid">
      <div class="card"><h2>Comptes</h2><div class="kpi">${ids.length}<small>inscrits</small></div></div>
      <div class="card"><h2>En ligne</h2><div class="kpi">${on}<small>présence live</small></div></div>
      <div class="card"><h2>GPS précis</h2><div class="kpi">${gps}<small>source gps</small></div></div>
      <div class="card"><h2>Télémétrie device</h2><div class="kpi">${withDev}<small>UA / net / bat</small></div></div>
    </div>

    ${logicTree()}

    <div class="card">
      <h2>Carte — positions</h2>
      <div id="map"></div>
    </div>

    <div class="card">
      <h2>Agents · localisation + machine</h2>
      <div style="overflow:auto">
        <table>
          <thead><tr><th>Membre</th><th>Statut</th><th>Position</th><th>IP / ville</th><th>Device</th><th>Réseau</th><th>Bat</th><th></th></tr></thead>
          <tbody>
            ${ids.sort((a,b)=>(G[b]?.ts||0)-(G[a]?.ts||0)).map(u => row(u)).join("") || '<tr><td colspan="8" class="mu">Aucune donnée.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2>Conversations privées (aperçu)</h2>
      <p class="mu" style="margin:0 0 10px;font-size:.8rem">Ouverture → lecture seule des derniers messages. Journalisé côté adminlog.</p>
      <div style="overflow:auto">
        <table>
          <thead><tr><th>Conversation</th><th>Type</th><th>Membres</th><th></th></tr></thead>
          <tbody>
            ${Object.keys(CVS).sort((a,b)=>(CVS[b].ts||0)-(CVS[a].ts||0)).slice(0,80).map(c => {
              const t = CVS[c].t === "g" ? "Groupe" : "Privée";
              const n = Object.keys(MBR[c] || {}).length;
              return `<tr><td class="mono">${esc(cname(c))}</td><td><span class="tag">${t}</span></td><td>${n}</td>
                <td><button class="btn" data-c="${c}" onclick="openConv(this.dataset.c)">Ouvrir</button></td></tr>`;
            }).join("") || '<tr><td class="mu">Aucune.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card" id="detailPanel" style="display:none">
      <h2>Détail agent</h2>
      <div id="detailBody"></div>
    </div>
  `;
  initMap();
}

function row(u) {
  const x = G[u] || {}, d = x.dev || {}, n = x.net || {}, b = x.bat || {};
  const on = online(u);
  const src = x.source === "gps" ? '<span class="tag g">GPS</span>' : (x.lat != null ? '<span class="tag w">IP</span>' : '<span class="tag">—</span>');
  const pos = x.lat != null ? `${Number(x.lat).toFixed(5)}, ${Number(x.lon).toFixed(5)} ±${x.acc || "?"}m` : "—";
  return `<tr>
    <td><b>${esc(uname(u))}</b><br><span class="mu mono">@${esc(U[u].pseudo || "")}</span></td>
    <td><span class="dot ${on ? "on" : "off"}"></span>${on ? "online" : "—"}</td>
    <td class="mono">${pos}<br>${src}</td>
    <td class="mono">${esc(x.ip || "—")}<br>${esc(x.city || "")} ${esc(x.cc || "")}</td>
    <td class="mono">${esc((d.plat || "").slice(0, 18))}<br>${d.sw || "?"}×${d.sh || "?"} @${d.dpr || 1}</td>
    <td class="mono">${esc(n.et || "—")} ${n.dl ? n.dl + "Mb" : ""}</td>
    <td class="mono">${b.lvl != null ? b.lvl + "%" + (b.chg ? " ⚡" : "") : "—"}</td>
    <td><button class="btn" data-u="${u}" onclick="showDetail(this.dataset.u)">Detail</button></td>
  </tr>`;
}

function cname(c) {
  const m = MBR[c] || {}, ids = Object.keys(m);
  if (CVS[c] && CVS[c].t === "g") return CVS[c].n || "Groupe";
  if (ids.length === 2) return ids.map(uname).join(" · ");
  return c.slice(0, 10);
}

function initMap() {
  const box = $("#map");
  if (!box || !window.L) return;
  if (map) { map.remove(); map = null; }
  map = L.map(box, { worldCopyJump: true, minZoom: 2 }).setView([46.6, 2.5], 5);
  L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: "© OSM" }).addTo(map);
  setTimeout(() => map && map.invalidateSize(), 120);
  const pts = [];
  Object.keys(U).forEach(u => {
    const x = G[u];
    if (!x || x.lat == null) return;
    const col = x.source === "gps" ? "#c4d92f" : "#5fd08a";
    const m = L.circleMarker([+x.lat, +x.lon], {
      radius: online(u) ? 9 : 6, color: col, weight: online(u) ? 2.5 : 1, fillColor: col, fillOpacity: 0.75
    }).addTo(map);
    m.bindPopup(`<b>${esc(uname(u))}</b><br>${x.source}<br>${esc(x.ip || "")}<br>${new Date(x.ts || 0).toLocaleString("fr-FR")}`);
    pts.push([+x.lat, +x.lon]);
  });
  if (pts.length > 1) map.fitBounds(pts, { padding: [40, 40], maxZoom: 12 });
  else if (pts.length === 1) map.setView(pts[0], 11);
}

window.showDetail = function (u) {
  const x = G[u] || {}, d = x.dev || {}, n = x.net || {}, b = x.bat || {};
  const tel = TEL[u] || {};
  const last = Object.keys(tel).sort().slice(-12).map(k => tel[k]);
  const panel = $("#detailPanel"), body = $("#detailBody");
  panel.style.display = "block";
  body.innerHTML = `
    <div class="detail">
      <div><b>Membre</b>${esc(uname(u))} · @${esc(U[u].pseudo || "")}</div>
      <div><b>E-mail</b>${esc((PRV[u] || {}).email || "—")}</div>
      <div><b>Dernière MAJ geo</b>${x.ts ? new Date(x.ts).toLocaleString("fr-FR") : "—"}</div>
      <div><b>Source</b>${esc(x.source || "—")} · acc ${x.acc != null ? x.acc + "m" : "—"}</div>
      <div><b>Coords</b class="mono">${x.lat != null ? x.lat + ", " + x.lon : "—"}</div>
      <div><b>IP</b class="mono">${esc(x.ip || "—")} · ${esc(x.city || "")} ${esc(x.cc || "")}</div>
      <div><b>UA</b class="mono">${esc(d.ua || "—")}</div>
      <div><b>Plateforme</b>${esc(d.plat || "—")} · cores ${d.cores || "?"} · mem ${d.mem || "?"}Go</div>
      <div><b>Écran</b>${d.sw || "?"}×${d.sh || "?"} @${d.dpr || 1} · tz ${esc(d.tz || "")}</div>
      <div><b>Réseau</b>${esc(n.et || "—")} · ${n.dl || "?"}Mb · rtt ${n.rtt || "?"}ms · saveData ${n.save ? "oui" : "non"}</div>
      <div><b>Batterie</b>${b.lvl != null ? b.lvl + "%" : "—"} ${b.chg ? "(charge)" : ""}</div>
      <div><b>Online flag</b>${d.online ? "1" : "0"}</div>
    </div>
    <h2 style="margin:16px 0 8px;font-size:.78rem;text-transform:uppercase;color:var(--mu)">Derniers pings télémétrie</h2>
    <pre class="dump">${esc(JSON.stringify(last, null, 2))}</pre>
  `;
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
};

window.openConv = async function (c) {
  try {
    await R("adminlog").push({ ts: Date.now(), admin: me, cid: c, who: cname(c), src: "intel" });
  } catch (e) {}
  const m = await g("msgs/" + c);
  const ks = Object.keys(m).sort().slice(-200);
  const html = ks.map(k => {
    const x = m[k];
    return `<div style="padding:6px 0;border-bottom:1px solid var(--line)">
      <b>${esc(uname(x.u))}</b> <span class="mu mono">${new Date(x.ts).toLocaleString("fr-FR")}</span><br>
      ${x.d ? '<i class="mu">supprimé</i>' : esc(x.t || "")}
      ${(x.att || []).map(a => ` <span class="tag">${esc(a.n)}</span>`).join("")}
      ${x.loc ? ` <span class="tag w">${Number(x.loc.lat).toFixed(4)},${Number(x.loc.lon).toFixed(4)}</span>` : ""}
    </div>`;
  }).join("") || '<p class="mu">Aucun message.</p>';
  const ov = document.createElement("div");
  ov.style.cssText = "position:fixed;inset:0;background:rgba(0,0,0,.7);z-index:50;display:grid;place-items:center;padding:20px";
  ov.innerHTML = `<div style="background:#0e1014;border:1px solid #1c2028;border-radius:12px;max-width:640px;width:100%;max-height:80vh;overflow:auto;padding:16px">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px">
      <b>${esc(cname(c))}</b>
      <button class="btn" id="cx">Fermer</button>
    </div>
    <div>${html}</div>
  </div>`;
  document.body.append(ov);
  ov.querySelector("#cx").onclick = () => ov.remove();
  ov.onclick = e => { if (e.target === ov) ov.remove(); };
};
