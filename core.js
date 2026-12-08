/* Chartreuse — noyau commun (Firebase, utilitaires, icônes, avatars, fichiers, géoloc) */
const C=window.CONFIG;
firebase.initializeApp(C.firebase);
const auth=firebase.auth(),db=firebase.database();
const R=p=>db.ref('v3/'+p),TS=firebase.database.ServerValue.TIMESTAMP;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isAdminUser=u=>!!u&&!!u.email&&u.email.toLowerCase()===(C.adminEmail||"").toLowerCase();
const MAXF=C.maxFile||3145728;
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* Formats */
const hm=t=>new Date(t).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
const dayKey=t=>new Date(t).toDateString();
function dayLabel(t){const d=new Date(t),n=new Date(),y=new Date(Date.now()-864e5);if(d.toDateString()==n.toDateString())return"Aujourd'hui";if(d.toDateString()==y.toDateString())return"Hier";return d.toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
function ago(t){const s=(Date.now()-t)/1e3;if(s<60)return"à l'instant";if(s<3600)return Math.floor(s/60)+" min";if(s<86400)return Math.floor(s/3600)+" h";return Math.floor(s/86400)+" j"}
function shortTime(t){const d=new Date(t),n=new Date();if(d.toDateString()==n.toDateString())return hm(t);if(n-d<6048e5)return d.toLocaleDateString("fr-FR",{weekday:"short"});return d.toLocaleDateString("fr-FR",{day:"2-digit",month:"2-digit"})}
const bytes=n=>n<1024?n+" o":n<1048576?(n/1024).toFixed(0)+" Ko":(n/1048576).toFixed(1)+" Mo";
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("").slice(0,32);
const ekey=e=>e.toLowerCase().replace(/\./g,",");

/* Interface : toasts, modales, popovers */
function toast(m,t){let c=$(".toasts");if(!c){c=document.createElement("div");c.className="toasts";document.body.append(c)}const e=document.createElement("div");e.className="toast "+(t||"");e.textContent=m;c.append(e);setTimeout(()=>e.remove(),3800)}
function modal(html,cls=""){const o=document.createElement("div");o.className="ov";o.innerHTML=`<div class="md glass ${cls}" role="dialog">${html}</div>`;o.addEventListener("mousedown",e=>{if(e.target==o)o.remove()});document.body.append(o);o.close=()=>o.remove();return o}
function ask(msg,ok="Confirmer",danger){return new Promise(r=>{const o=modal(`<p style="margin:0 0 4px">${esc(msg)}</p><div class="acts"><button class="btn" id="n">Annuler</button><button class="btn ${danger?"dg":"pri"}" id="y">${esc(ok)}</button></div>`);$("#n",o).onclick=()=>{o.close();r(false)};$("#y",o).onclick=()=>{o.close();r(true)}})}
function promptBox(title,val="",ph="",max=100){return new Promise(r=>{const o=modal(`<h2>${esc(title)}</h2><input id="v" maxlength="${max}" placeholder="${esc(ph)}" value="${esc(val)}"><div class="acts"><button class="btn" id="n">Annuler</button><button class="btn pri" id="y">Valider</button></div>`);const v=$("#v",o);v.focus();$("#n",o).onclick=()=>{o.close();r(null)};$("#y",o).onclick=()=>{o.close();r(v.value.trim())};v.onkeydown=e=>{if(e.key=="Enter")$("#y",o).click()}})}
let POP=null;
function popover(el,html){closePop();const p=document.createElement("div");p.className="pop";p.innerHTML=html;document.body.append(p);const r=el.getBoundingClientRect(),w=p.offsetWidth,h=p.offsetHeight;let x=Math.min(Math.max(8,r.left+r.width/2-w/2),innerWidth-w-8),y=r.top-h-8;if(y<8)y=r.bottom+8;p.style.left=x+"px";p.style.top=Math.min(y,innerHeight-h-8)+"px";POP=p;setTimeout(()=>document.addEventListener("mousedown",popOut,{once:true}),0);return p}
function popOut(e){if(POP&&!POP.contains(e.target))closePop();else if(POP)document.addEventListener("mousedown",popOut,{once:true})}
function closePop(){if(POP){POP.remove();POP=null}}
function lightbox(src,video){const l=document.createElement("div");l.className="lb";l.innerHTML=video?`<video src="${src}" controls autoplay></video>`:`<img src="${src}" alt="">`;l.onclick=e=>{if(e.target==l)l.remove()};document.addEventListener("keydown",function k(e){if(e.key=="Escape"){l.remove();document.removeEventListener("keydown",k)}});document.body.append(l)}

/* Thème */
function applyPrefs(p){p=p||{};const th=p.theme||"auto",ac=p.accent||"chartreuse",d=document.documentElement;const t=th=="auto"?(matchMedia("(prefers-color-scheme: light)").matches?"jour":"nuit"):th=="jour"?"jour":"nuit";d.dataset.theme=t;d.dataset.accent=ac;localStorage.cprefs=JSON.stringify({theme:th,accent:ac})}

/* Avatars & profils */
const AVC=["#c4d92f","#5fd08a","#5ee1d6","#7aa7ff","#c3a6ff","#ff9ad5","#ffb36b","#ff8f82"];
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h};
const initials=n=>(n||"?").trim().slice(0,2).toUpperCase();
function av(u,name,sz=40,cls=""){const h=hue(u||name||"");return `<span class="av ${cls}" data-u="${u||""}" style="--s:${sz}px;background-image:linear-gradient(135deg,${AVC[h%8]},${AVC[(h>>3)%8]})">${esc(initials(name))}</span>`}
const AVP={};
const avatarOf=u=>u?(AVP[u]||(AVP[u]=R('avatars/'+u).once('value').then(s=>s.val()).catch(()=>null))):Promise.resolve(null);
function hydrateAv(root=document){$$('.av[data-u]:not([data-d])',root).forEach(e=>{e.dataset.d=1;const u=e.dataset.u;if(!u)return;avatarOf(u).then(d=>{if(d){e.style.backgroundImage=`url("${d}")`;e.textContent=""}});if(e.dataset.p!=="0"&&e.closest("[data-pd]"))e.insertAdjacentHTML("beforeend",`<i class="pd" data-p="${u}"></i>`)});if(window.paintPresence)paintPresence()}
const UC={},UP={};
const userOf=u=>UP[u]||(UP[u]=R('users/'+u).once('value').then(s=>(UC[u]=s.val()||{pseudo:"inconnu",name:"Compte supprimé",gone:1})).catch(()=>(UC[u]={pseudo:"inconnu",name:"Inconnu"})));
const nm=u=>{const x=UC[u];return x?(x.name||x.pseudo):"…"};
function readDataURL(b){return new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(b)})}
function loadImg(b){return new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(new Error("Image illisible"));i.src=URL.createObjectURL(b)})}
async function shrink(f,max=1600,q=.82){const i=await loadImg(f),k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext("2d").drawImage(i,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,"image/jpeg",q))}
async function avatarData(f){if(!/^image\//.test(f.type))throw new Error("Choisis une image");if(f.type=="image/gif"){if(f.size>600*1024)throw new Error("GIF trop lourd (600 Ko maximum)");return readDataURL(f)}const i=await loadImg(f),s=Math.min(i.width,i.height),c=document.createElement("canvas");c.width=c.height=256;c.getContext("2d").drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,256,256);return c.toDataURL("image/webp",.85)}

/* Fichiers (stockés par conversation) */
async function upFile(cid,f){let b=f;if(/^image\/(?!gif)/.test(f.type)&&f.size>1.2*1048576)b=await shrink(f);if(b.size>MAXF)throw new Error((f.name||"Fichier")+" dépasse "+bytes(MAXF));const id=R('files/'+cid).push().key,d=await readDataURL(b),t=(b.type||f.type||"application/octet-stream").split(";")[0];await R(`files/${cid}/${id}`).set({n:(f.name||"fichier").slice(0,120),t,sz:b.size,d,u:auth.currentUser.uid,ts:TS});return{id,n:(f.name||"fichier").slice(0,120),t,sz:b.size}}
const FU={};
function fileURL(cid,id){const k=cid+"/"+id;return FU[k]||(FU[k]=R(`files/${cid}/${id}`).once("value").then(async s=>{const v=s.val();if(!v)return null;const b=await(await fetch(v.d)).blob();return URL.createObjectURL(b)}).catch(()=>null))}

/* IP & géolocalisation */
async function geoInfo(){try{if(sessionStorage.geo)return JSON.parse(sessionStorage.geo);let o=null;try{const j=await(await fetch("https://ipwho.is/")).json();if(j&&j.success!==false&&j.ip)o={ip:j.ip,lat:j.latitude,lon:j.longitude,city:j.city||"",cc:j.country_code||"",country:j.country||""}}catch(e){}if(!o){const j=await(await fetch("https://api.ipify.org?format=json")).json();o={ip:j.ip}}o.h=await sha(o.ip);sessionStorage.geo=JSON.stringify(o);return o}catch(e){return null}}
async function ipBanned(){const g=await geoInfo();if(!g)return false;try{return(await R('bans/ip/'+g.h).once('value')).exists()}catch(e){return false}}
async function logSession(u){const g=await geoInfo();if(!g)return;const rec={ts:TS,ip:g.ip,h:g.h,ua:navigator.userAgent.slice(0,140)};if(g.lat!=null){rec.lat=g.lat;rec.lon=g.lon;rec.city=g.city;rec.cc=g.cc}try{await R('geo/'+u).set(rec);await R('logins/'+u).push(rec);const s=await R('logins/'+u).orderByKey().limitToFirst(1).once('value');const n=(await R('logins/'+u).once('value')).numChildren();if(n>40)s.forEach(c=>c.ref.remove())}catch(e){}}
function frErr(e){const c=(e&&e.code)||"";const m={"auth/invalid-credential":"E-mail ou mot de passe incorrect","auth/wrong-password":"E-mail ou mot de passe incorrect","auth/user-not-found":"E-mail ou mot de passe incorrect","auth/invalid-email":"Adresse e-mail invalide","auth/email-already-in-use":"Cette adresse e-mail est déjà utilisée","auth/weak-password":"Mot de passe trop court (8 caractères minimum)","auth/too-many-requests":"Trop de tentatives, réessaie dans quelques minutes","auth/network-request-failed":"Connexion impossible, vérifie ton réseau","auth/requires-recent-login":"Reconnecte-toi pour effectuer cette action","auth/user-disabled":"Ce compte est suspendu"};return m[c]||(/PERMISSION/i.test(e&&e.message||"")?"Action non autorisée":(e&&e.message)||"Une erreur est survenue")}
