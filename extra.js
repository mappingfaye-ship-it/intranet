/* Stories, série de connexion, GPS en direct */
(()=>{
let watch=null,last=0;
function gps(on){
  if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null}
  if(!on||!navigator.geolocation)return;
  watch=navigator.geolocation.watchPosition(p=>{if(Date.now()-last<60000)return;last=Date.now();updateGPSGeo(me,p.coords.latitude,p.coords.longitude,p.coords.accuracy)},()=>toast("GPS refusé ou indisponible","err"),{enableHighAccuracy:true,maximumAge:30000});
}
async function days(){return(await R("days/"+me).once("value")).val()||{}}
function count(d){let n=0,t=new Date();t.setHours(12);while(d[isoDay(t)]){n++;t.setDate(t.getDate()-1)}return n}
async function streak(){
  try{
    const d=await days(),n=count(d),now=new Date(),y=now.getFullYear(),m=now.getMonth();
    let g="<i></i>".repeat((new Date(y,m,1).getDay()+6)%7);
    for(let i=1;i<=new Date(y,m+1,0).getDate();i++)g+=`<i class="${d[isoDay(new Date(y,m,i,12))]?"ok":""}">${i}</i>`;
    const tier=n>=30?"Légende":n>=7?"Flamme":null;
    const o=modal(`<h2>🔥 ${n} jour${n>1?"s":""}</h2>${tier?`<div class="nitro ${n>=30?"gold":""}"><b>${tier}</b>${"<s></s>".repeat(8)}</div>`:`<p class="mu">Encore ${7-n} jour(s) pour débloquer la bannière animée.</p>`}<p>${now.toLocaleDateString("fr-FR",{month:"long",year:"numeric"})}</p><div class="cal">${g}</div><label class="gl"><input type="checkbox" id="gp" ${pref("gps",false)?"checked":""}> Partager ma position GPS avec les administrateurs (actualisée tant que l'app est ouverte)</label><div class="acts"><button class="btn" id="n">Fermer</button></div>`);
    $("#n",o).onclick=()=>o.close();
    $("#gp",o).onchange=async e=>{const on=e.target.checked;try{await savePref("gps",on);gps(on);if(!on){await R("geo/"+me).remove();logSession(me)}}catch(x){toast("Enregistrement impossible","err")}};
  }catch(e){toast("Série indisponible : publie les nouvelles règles Firebase","err")}
}
function post(){
  const i=document.createElement("input");i.type="file";i.accept="image/*";
  i.onchange=async()=>{try{const d=await readDataURL(await shrink(i.files[0],1080,.75));await R("stories/"+me).push({d,ts:TS});toast("Story publiée");bar()}catch(e){toast("Publication impossible","err")}};
  i.click();
}
function view(u,list){
  let k=0,t;const o=modal(`<b>${esc(u==me?"Ma story":nm(u))}</b><div class="sbar"><i></i></div><img class="simg" alt="story"><div class="acts"><button class="btn" id="n">Fermer</button></div>`);
  const next=()=>{clearTimeout(t);if(!o.isConnected||k>=list.length)return o.close();$(".simg",o).src=list[k++].d;const b=$(".sbar i",o);b.style.animation="none";b.offsetWidth;b.style.animation="";t=setTimeout(next,5000)};
  $(".simg",o).onclick=next;$("#n",o).onclick=()=>o.close();next();
}
async function bar(){
  let el=$("#stories");if(!el){el=document.createElement("div");el.id="stories";$("#scr").before(el)}
  const all=await Promise.all([me,...Object.keys(FR)].map(async u=>{try{await userOf(u);const v=(await R("stories/"+u).orderByChild("ts").startAt(Date.now()-864e5).once("value")).val();return v?[u,Object.values(v).sort((a,b)=>a.ts-b.ts)]:null}catch(e){return null}}));
  el.innerHTML=`<button id="add">＋<small>Story</small></button><button id="stk">🔥<small>Série</small></button>`;
  $("#add",el).onclick=post;$("#stk",el).onclick=streak;
  all.filter(Boolean).forEach(([u,l])=>{const b=document.createElement("button");b.className="has";b.innerHTML=av(u,nm(u),44)+`<small>${esc(u==me?"Moi":nm(u))}</small>`;b.onclick=()=>view(u,l);el.append(b);hydrateAv(b)});
}
auth.onAuthStateChanged(u=>{
  if(!u)return gps(false);
  const w=setInterval(()=>{if(!me||!$("#rail").innerHTML)return;clearInterval(w);R(`days/${me}/${isoDay()}`).set(true).catch(()=>{});bar();setTimeout(bar,2500);setInterval(()=>{if(!document.hidden)bar()},300000);gps(pref("gps",false))},300);
});
})();
