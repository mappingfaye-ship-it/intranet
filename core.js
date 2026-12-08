/* Chartreuse — noyau commun (Firebase, utilitaires, avatars, bannières, QR, géoloc) */
const C=window.CONFIG;
firebase.initializeApp(C.firebase);
const auth=firebase.auth(),db=firebase.database();
const R=p=>db.ref('v3/'+p),TS=firebase.database.ServerValue.TIMESTAMP;
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>[...r.querySelectorAll(s)];
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const isPrimaryAdmin=u=>!!u&&!!u.email&&u.email.toLowerCase()===(C.adminEmail||"").toLowerCase();
const isAdminUser=isPrimaryAdmin;
async function checkAdmin(u){if(!u)return false;if(isPrimaryAdmin(u))return true;try{return(await R("admins/"+u.uid).once("value")).val()===true}catch(e){return false}}
const MAXF=C.maxFile||3145728;
const wait=ms=>new Promise(r=>setTimeout(r,ms));

/* Formats */
const hm=t=>new Date(t).toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"});
const dayKey=t=>new Date(t).toDateString();
const isoDay=(t=Date.now())=>{const d=new Date(t);return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")};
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

/* Thème & Bulles */
function applyPrefs(p){p=p||{};const th=p.theme||"auto",ac=p.accent||"chartreuse",bb=p.bubble||"chartreuse",d=document.documentElement;const t=th=="auto"?(matchMedia("(prefers-color-scheme: light)").matches?"jour":"nuit"):th=="jour"?"jour":"nuit";d.dataset.theme=t;d.dataset.accent=ac;d.dataset.bubble=bb;localStorage.cprefs=JSON.stringify({theme:th,accent:ac,bubble:bb})}

/* Avatars, bannières & profils */
const AVC=["#c4d92f","#5fd08a","#5ee1d6","#7aa7ff","#c3a6ff","#ff9ad5","#ffb36b","#ff8f82"];
const hue=s=>{let h=0;for(const c of String(s))h=(h*31+c.charCodeAt(0))>>>0;return h};
const initials=n=>(n||"?").trim().slice(0,2).toUpperCase();
function av(u,name,sz=40,cls=""){const h=hue(u||name||"");const isGrp=cls.includes("sq");return `<span class="av ${cls}" ${isGrp?`data-g="${u||""}"`:`data-u="${u||""}"`} style="--s:${sz}px;background-image:linear-gradient(135deg,${AVC[h%8]},${AVC[(h>>3)%8]})">${esc(initials(name))}</span>`}
const AVP={},BANP={},GAVP={};
const avatarOf=u=>u?(AVP[u]||(AVP[u]=R('avatars/'+u).once('value').then(s=>s.val()).catch(()=>null))):Promise.resolve(null);
const bannerOf=u=>u?(BANP[u]||(BANP[u]=R('banners/'+u).once('value').then(s=>s.val()).catch(()=>null))):Promise.resolve(null);
const groupPhotoOf=c=>c?(GAVP[c]||(GAVP[c]=R('convs/'+c+'/photo').once('value').then(s=>s.val()).catch(()=>null))):Promise.resolve(null);
function hydrateAv(root=document){
  $$('.av[data-u]:not([data-d])',root).forEach(e=>{e.dataset.d=1;const u=e.dataset.u;if(!u)return;avatarOf(u).then(d=>{if(d){e.style.backgroundImage=`url("${d}")`;e.textContent=""}});if(e.dataset.p!=="0"&&e.closest("[data-pd]"))e.insertAdjacentHTML("beforeend",`<i class="pd" data-p="${u}"></i>`)});
  $$('.av[data-g]:not([data-d])',root).forEach(e=>{e.dataset.d=1;const c=e.dataset.g;if(!c)return;groupPhotoOf(c).then(d=>{if(d){e.style.backgroundImage=`url("${d}")`;e.textContent=""}})});
  if(window.paintPresence)paintPresence()
}
const UC={},UP={};
const userOf=u=>UP[u]||(UP[u]=R('users/'+u).once('value').then(s=>(UC[u]=s.val()||{pseudo:"inconnu",name:"Compte supprimé",gone:1})).catch(()=>(UC[u]={pseudo:"inconnu",name:"Inconnu"})));
const nm=u=>{const x=UC[u];return x?(x.name||x.pseudo):"…"};
function readDataURL(b){return new Promise((ok,ko)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=ko;r.readAsDataURL(b)})}
function loadImg(b){return new Promise((ok,ko)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ko(new Error("Image illisible"));i.src=URL.createObjectURL(b)})}
async function shrink(f,max=1600,q=.82){const i=await loadImg(f),k=Math.min(1,max/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);c.getContext("2d").drawImage(i,0,0,c.width,c.height);return new Promise(r=>c.toBlob(r,"image/jpeg",q))}
async function avatarData(f){if(!/^image\//.test(f.type))throw new Error("Choisis une image");if(f.type=="image/gif"){if(f.size>600*1024)throw new Error("GIF trop lourd (600 Ko maximum)");return readDataURL(f)}const i=await loadImg(f),s=Math.min(i.width,i.height),c=document.createElement("canvas");c.width=c.height=256;c.getContext("2d").drawImage(i,(i.width-s)/2,(i.height-s)/2,s,s,0,0,256,256);return c.toDataURL("image/webp",.85)}
async function bannerData(f){if(!/^image\//.test(f.type))throw new Error("Choisis une image");if(f.type=="image/gif"){if(f.size>1100*1024)throw new Error("GIF trop lourd (1,1 Mo maximum)");return readDataURL(f)}const i=await loadImg(f),w=960,h=320,c=document.createElement("canvas");c.width=w;c.height=h;const r=Math.max(w/i.width,h/i.height),nw=i.width*r,nh=i.height*r;c.getContext("2d").drawImage(i,(w-nw)/2,(h-nh)/2,nw,nh);return c.toDataURL("image/webp",.85)}

/* Fichiers (stockés par conversation) */
async function upFile(cid,f){let b=f;if(/^image\/(?!gif)/.test(f.type)&&f.size>1.2*1048576)b=await shrink(f);if(b.size>MAXF)throw new Error((f.name||"Fichier")+" dépasse "+bytes(MAXF));const id=R('files/'+cid).push().key,d=await readDataURL(b),t=(b.type||f.type||"application/octet-stream").split(";")[0];await R(`files/${cid}/${id}`).set({n:(f.name||"fichier").slice(0,120),t,sz:b.size,d,u:auth.currentUser.uid,ts:TS});return{id,n:(f.name||"fichier").slice(0,120),t,sz:b.size}}
const FU={};
function fileURL(cid,id){const k=cid+"/"+id;return FU[k]||(FU[k]=R(`files/${cid}/${id}`).once("value").then(async s=>{const v=s.val();if(!v)return null;const b=await(await fetch(v.d)).blob();return URL.createObjectURL(b)}).catch(()=>null))}

/* IP & géolocalisation haute fiabilité */
async function geoInfo(){
  try{
    if(sessionStorage.geo){const c=JSON.parse(sessionStorage.geo);if(c&&c.lat!=null)return c}
    let o=null;
    try{const j=await(await fetch("https://ipwho.is/")).json();if(j&&j.success!==false&&j.ip)o={ip:j.ip,lat:j.latitude,lon:j.longitude,city:j.city||"",cc:j.country_code||"",country:j.country||""}}catch(e){}
    if(!o||o.lat==null){try{const j=await(await fetch("https://freeipapi.com/api/json")).json();if(j&&j.ipAddress)o={ip:j.ipAddress,lat:j.latitude,lon:j.longitude,city:j.cityName||"",cc:j.countryCode||"",country:j.countryName||""}}catch(e){}}
    if(!o||o.lat==null){try{const j=await(await fetch("https://ipapi.co/json/")).json();if(j&&j.ip)o={ip:j.ip,lat:j.latitude,lon:j.longitude,city:j.city||"",cc:j.country_code||"",country:j.country_name||""}}catch(e){}}
    if(!o){const j=await(await fetch("https://api.ipify.org?format=json")).json();o={ip:j.ip}}
    o.h=await sha(o.ip);sessionStorage.geo=JSON.stringify(o);return o
  }catch(e){return null}
}
async function ipBanned(){const g=await geoInfo();if(!g)return false;try{return(await R('bans/ip/'+g.h).once('value')).exists()}catch(e){return false}}
async function logSession(u){
  const g=await geoInfo();if(!g)return;
  const rec={ts:TS,ip:g.ip,h:g.h,ua:navigator.userAgent.slice(0,140)};
  if(g.lat!=null){rec.lat=g.lat;rec.lon=g.lon;rec.city=g.city;rec.cc=g.cc;rec.source="ip"}
  try{
    const curG=(await R('geo/'+u).once('value')).val();
    if(curG&&curG.source=="gps"&&curG.lat!=null&&Date.now()-(curG.ts||0)<864e5*7){
      await R('geo/'+u).update({ts:TS,ip:g.ip,h:g.h,ua:rec.ua});
    }else{
      await R('geo/'+u).set(rec);
    }
    await R('logins/'+u).push(rec);
    const s=await R('logins/'+u).orderByKey().limitToFirst(1).once('value');
    const n=(await R('logins/'+u).once('value')).numChildren();
    if(n>40)s.forEach(c=>c.ref.remove())
  }catch(e){}
}
async function updateGPSGeo(u,lat,lon,acc){
  try{
    const g=await geoInfo()||{};
    await R('geo/'+u).update({ts:TS,lat,lon,acc:Math.round(acc||0),source:"gps",ip:g.ip||"GPS",city:g.city||"Position GPS",cc:g.cc||""});
  }catch(e){}
}
function frErr(e){const c=(e&&e.code)||"";const m={"auth/invalid-credential":"E-mail ou mot de passe incorrect","auth/wrong-password":"E-mail ou mot de passe incorrect","auth/user-not-found":"E-mail ou mot de passe incorrect","auth/invalid-email":"Adresse e-mail invalide","auth/email-already-in-use":"Cette adresse e-mail est déjà utilisée","auth/weak-password":"Mot de passe trop court (8 caractères minimum)","auth/too-many-requests":"Trop de tentatives, réessaie dans quelques minutes","auth/network-request-failed":"Connexion impossible, vérifie ton réseau","auth/requires-recent-login":"Reconnecte-toi pour effectuer cette action","auth/user-disabled":"Ce compte est suspendu","auth/popup-closed-by-user":"Connexion Google annulée"};return m[c]||(/PERMISSION/i.test(e&&e.message||"")?"Action non autorisée":(e&&e.message)||"Une erreur est survenue")}

/* Générateur QR Code autonome (Byte Mode, ECC M, Versions 1 à 6) */
const QRGen=(()=>{
  const EXP=new Uint8Array(512),LOG=new Uint8Array(256);
  let x=1;for(let i=0;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=285}
  for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
  const mul=(a,b)=>(a&&b)?EXP[LOG[a]+LOG[b]]:0;
  function poly(deg){let p=[1];for(let i=0;i<deg;i++){const q=[1,EXP[i]],r=new Array(p.length+1).fill(0);for(let j=0;j<p.length;j++)for(let k=0;k<2;k++)r[j+k]^=mul(p[j],q[k]);p=r}return p}
  function rs(data,ec){const gen=poly(ec),res=new Uint8Array(data.length+ec);res.set(data);for(let i=0;i<data.length;i++){const c=res[i];if(c)for(let j=0;j<gen.length;j++)res[i+j]^=mul(gen[j],c)}return res.slice(data.length)}
  // Versions 1..6 ECC M: [size, dataBytes, ecPerBlock, blocks, alignPos]
  const V=[
    null,
    [21,16,10,1,[]],
    [25,28,16,1,[6,18]],
    [29,44,26,1,[6,22]],
    [33,64,18,2,[6,26]],
    [37,86,24,2,[6,30]],
    [41,108,16,4,[6,34]]
  ];
  const FMT=[0x5412,0x5125,0x5E7C,0x5B4B,0x45F9,0x40CE,0x4F97,0x4AA0];
  function encode(str){
    const bytes=new TextEncoder().encode(str);
    let ver=1;while(ver<=6&&bytes.length+2>V[ver][1])ver++;
    if(ver>6)throw new Error("Texte trop long pour QR");
    const [N,cap,ec,blks,al]=V[ver];
    const bits=[];const push=(v,l)=>{for(let i=l-1;i>=0;i--)bits.push((v>>i)&1)};
    push(4,4);push(bytes.length,8);bytes.forEach(b=>push(b,8));
    for(let i=0;i<4&&bits.length<cap*8;i++)bits.push(0);
    while(bits.length%8)bits.push(0);
    const cw=[];for(let i=0;i<bits.length;i+=8){let v=0;for(let j=0;j<8;j++)v=(v<<1)|bits[i+j];cw.push(v)}
    let pad=0;while(cw.length<cap)cw.push(pad++%2?0x11:0xEC);
    const bSz=Math.floor(cap/blks),dBlks=[],eBlks=[];let off=0;
    for(let b=0;b<blks;b++){const d=cw.slice(off,off+bSz);off+=bSz;dBlks.push(d);eBlks.push(rs(d,ec))}
    const stream=[];for(let i=0;i<bSz;i++)for(let b=0;b<blks;b++)stream.push(dBlks[b][i]);
    for(let i=0;i<ec;i++)for(let b=0;b<blks;b++)stream.push(eBlks[b][i]);
    const M=Array.from({length:N},()=>new Int8Array(N).fill(-1));
    const F=Array.from({length:N},()=>new Uint8Array(N));
    const set=(r,c,v,fn=1)=>{if(r>=0&&r<N&&c>=0&&c<N){M[r][c]=v?1:0;if(fn)F[r][c]=1}};
    function finder(r,c){for(let dr=-1;dr<=7;dr++)for(let dc=-1;dc<=7;dc++){const on=(dr>=0&&dr<=6&&(dc==0||dc==6))||(dc>=0&&dc<=6&&(dr==0||dr==6))||(dr>=2&&dr<=4&&dc>=2&&dc<=4);set(r+dr,c+dc,on)}}
    finder(0,0);finder(0,N-7);finder(N-7,0);
    if(al.length){const p=al[1];for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)set(p+dr,p+dc,Math.max(Math.abs(dr),Math.abs(dc))!=1)}
    for(let i=8;i<N-8;i++){set(6,i,i%2==0);set(i,6,i%2==0)}
    for(let i=0;i<9;i++){if(i!=6){set(8,i,0);set(i,8,0)}}
    for(let i=0;i<8;i++){set(8,N-1-i,0);set(N-1-i,8,0)}
    set(N-8,8,1);
    const sbits=[];stream.forEach(b=>{for(let i=7;i>=0;i--)sbits.push((b>>i)&1)});
    let bi=0,up=true;
    for(let c=N-1;c>0;c-=2){if(c==6)c--;for(let k=0;k<N;k++){const r=up?N-1-k:k;for(let dc=0;dc<2;dc++){const cc=c-dc;if(!F[r][cc]){const bit=bi<sbits.length?sbits[bi++]:0;const mask=((r+cc)%2)==0;set(r,cc,bit^(mask?1:0),0)}}}up=!up}
    const f=FMT[0];
    for(let i=0;i<6;i++){const b=(f>>i)&1;set(8,i,b);set(N-1-i,8,b)}
    set(8,7,(f>>6)&1);set(8,8,(f>>7)&1);set(7,8,(f>>8)&1);
    for(let i=9;i<15;i++){const b=(f>>i)&1;set(14-i,8,b);set(8,N-15+i,b)}
    return M;
  }
  return{encode};
})();

function renderQRCanvas(canvas,text,label=""){
  const M=QRGen.encode(text),N=M.length,scale=8,pad=28,foot=label?44:12;
  const W=N*scale+pad*2,H=N*scale+pad+foot;
  canvas.width=W;canvas.height=H;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#070b08";ctx.beginPath();ctx.roundRect(0,0,W,H,24);ctx.fill();
  ctx.strokeStyle="rgba(196,217,47,0.35)";ctx.lineWidth=2;ctx.beginPath();ctx.roundRect(1,1,W-2,H-2,23);ctx.stroke();
  const grad=ctx.createLinearGradient(pad,pad,W-pad,W-pad);
  grad.addColorStop(0,"#c4d92f");grad.addColorStop(1,"#5fd08a");
  ctx.fillStyle=grad;
  for(let r=0;r<N;r++){
    for(let c=0;c<N;c++){
      if(M[r][c]===1){
        ctx.beginPath();
        ctx.roundRect(pad+c*scale+0.6,pad+r*scale+0.6,scale-1.2,scale-1.2,2.2);
        ctx.fill();
      }
    }
  }
  if(label){
    ctx.fillStyle="#eef3e8";ctx.font="600 16px Inter, system-ui, sans-serif";ctx.textAlign="center";
    ctx.fillText(label,W/2,N*scale+pad+28);
  }
}
