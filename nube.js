'use strict';
// Nube opcional (Supabase): sesión, sincronización del JSON, fotos en Storage y caché local. Sin librerías.
// Solo usa la llave anon (pública). Los datos locales nunca se borran si algo falla.
window.NUBE=(()=>{
const URL_='https://nxrayiccvkqminngtmiw.supabase.co';
const ANON='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im54cmF5aWNjdmtxbWlubmd0bWl3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODYwMjcyMjIsImV4cCI6MjEwMTYwMzIyMn0.demOjtu78W8IGnmKqdoySHKWEvv-n3xJEiGohQTYsjc';
const MK='libretaMascotas_v1_nube',AK='libretaMascotas_v1_antes_nube',BUCKET='libreta-mascotas';
const GIF='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
const ET={off:['☁ Entrar','Sin sesión'],ok:['☁ ✓','Sincronizado'],sync:['☁ …','Sincronizando...'],pend:['☁ ⏳','Hay cambios pendientes de subir'],offline:['☁ 📴','Sin conexión. Se sincroniza cuando vuelva internet'],error:['☁ ⚠','Error al sincronizar']};
let omit=0,A=null,est='off',msg='',prog='',corriendo=false,repetir=false,timer=null,reint=null,espera=0,refP=null;
const h=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const vM=()=>({sesion:null,uid:null,base:null,sucio:false,localMod:0,ver:0,ultima:null,antesTs:0});
let M=(()=>{try{return{...vM(),...JSON.parse(localStorage.getItem(MK))}}catch(e){return vM()}})();
const gM=()=>{try{localStorage.setItem(MK,JSON.stringify(M))}catch(e){}};
const err=(t,x)=>Object.assign(new Error(t),x);
const nuevoId=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);

// ---- Auth (GoTrue) ----
async function pedirToken(grant,cuerpo){let r;try{r=await fetch(URL_+'/auth/v1/token?grant_type='+grant,{method:'POST',headers:{apikey:ANON,'Content-Type':'application/json'},body:JSON.stringify(cuerpo)})}catch(e){throw err('No hay internet',{red:true})}return r}
function guardarSesion(j){M.sesion={access_token:j.access_token,refresh_token:j.refresh_token,expires_at:j.expires_at||Math.floor(Date.now()/1000)+(j.expires_in||3600),uid:(j.user&&j.user.id)||M.sesion&&M.sesion.uid,email:(j.user&&j.user.email)||M.sesion&&M.sesion.email};M.uid=M.sesion.uid;gM()}
function refrescar(){return refP||(refP=(async()=>{
  if(!M.sesion)throw err('Sin sesión',{sinsesion:true});
  const r=await pedirToken('refresh_token',{refresh_token:M.sesion.refresh_token});
  if(r.ok){guardarSesion(await r.json());return}
  if(r.status===400||r.status===401){M.sesion=null;gM();throw err('La sesión venció. Entrá de nuevo.',{vencida:true})}
  throw err('Error '+r.status+' al renovar la sesión',{status:r.status});
})().finally(()=>{refP=null}))}
async function tokenOk(){if(!M.sesion)throw err('Sin sesión',{sinsesion:true});if(M.sesion.expires_at-Date.now()/1000<60)await refrescar()}
async function http(ruta,o={},reintento=true){
  await tokenOk();
  let r;try{r=await fetch(URL_+ruta,{...o,headers:{apikey:ANON,Authorization:'Bearer '+M.sesion.access_token,...(o.headers||{})}})}catch(e){throw err('No hay internet',{red:true})}
  if(r.status===401&&reintento){await refrescar();return http(ruta,o,false)}
  return r;
}
async function rest(ruta,o){const r=await http(ruta,o);if(!r.ok){let t='';try{t=(await r.json()).message||''}catch(e){}throw err('Error '+r.status+(t?': '+t:''),{status:r.status,r})}return r}
async function entrar(correo,clave){
  const r=await pedirToken('password',{email:correo,password:clave});
  if(!r.ok)throw err(r.status===400||r.status===401?'Correo o contraseña incorrectos':'No se pudo entrar (error '+r.status+')');
  const j=await r.json();
  if(M.uid&&j.user&&M.uid!==j.user.id){
    if(A&&(A.leer().mascotas||[]).length&&!confirm('Los datos de este celular son de otra cuenta. Si seguís, se mezclan con los de esta cuenta y se suben a ella. ¿Continuar?'))throw err('Entrada cancelada para no mezclar datos de otra cuenta');
    M.base=null;
  }
  guardarSesion(j);
}

// ---- Caché de fotos (memoria + IndexedDB) ----
const mem=new Map(),urls=new Map(),vuelo=new Map();let dbP=null;
const db=()=>dbP||(dbP=new Promise(ok=>{try{const q=indexedDB.open('libretaMascotas_fotos',1);q.onupgradeneeded=()=>q.result.createObjectStore('f');q.onsuccess=()=>ok(q.result);q.onerror=q.onblocked=()=>ok(null)}catch(e){ok(null)}}));
const idb=(modo,fn)=>db().then(d=>d?new Promise(ok=>{try{const t=d.transaction('f',modo),r=fn(t.objectStore('f'));t.oncomplete=()=>ok(r&&r.result);t.onerror=t.onabort=()=>ok(null)}catch(e){ok(null)}}):null);
const refOk=ref=>/^sb:[\w-]+\/[\w-][\w.-]*$/.test(ref);
const rutaDe=ref=>ref.slice(3).split('/').map(encodeURIComponent).join('/');
function blob(ref){
  if(!refOk(ref))return Promise.resolve(null);
  if(mem.has(ref))return Promise.resolve(mem.get(ref));
  if(vuelo.has(ref))return vuelo.get(ref);
  const p=(async()=>{
    let b=await idb('readonly',s=>s.get(ref));
    if(!b){if(!M.sesion||!ref.startsWith('sb:'+M.uid+'/'))return null;const r=await http('/storage/v1/object/authenticated/'+BUCKET+'/'+rutaDe(ref));if(!r.ok)return null;b=await r.blob();await idb('readwrite',s=>s.put(b,ref))}
    mem.set(ref,b);return b;
  })().catch(()=>null).finally(()=>vuelo.delete(ref));
  vuelo.set(ref,p);return p;
}
function urlDe(ref){let u=urls.get(ref);if(!u&&mem.has(ref)){u=URL.createObjectURL(mem.get(ref));urls.set(ref,u)}return u}
function imgAttr(ref){
  ref=String(ref??'');
  if(!ref.startsWith('sb:'))return'src="'+h(ref)+'"';
  const u=urlDe(ref);
  return u?'src="'+u+'" data-sb="'+h(ref)+'" data-ok="1"':'src="'+GIF+'" data-sb="'+h(ref)+'"';
}
function hidratar(root){
  (root||document).querySelectorAll('img[data-sb]:not([data-ok])').forEach(async im=>{
    const ref=im.dataset.sb,b=await blob(ref);
    if(!im.isConnected)return;
    if(!b){im.classList.add('sin-foto');return}
    im.src=urlDe(ref);im.dataset.ok='1';im.classList.remove('sin-foto');
  });
}

// ---- Recorrido genérico del JSON ----
function mapear(o,f){
  const paso=(c,k)=>{const v=c[k];if(typeof v==='string'){const n=f(v);if(n!==v)c[k]=n}else if(v&&typeof v==='object')mapear(v,f)};
  if(Array.isArray(o))for(let i=0;i<o.length;i++)paso(o,i);else if(o&&typeof o==='object')for(const k in o)paso(o,k);
}
const recoger=(S,pre)=>{const s=new Set();mapear(S,v=>{if(v.startsWith(pre))s.add(v);return v});return[...s]};
const subible=d=>{const b=dataABlob(d);return!!(b&&EXT[b.type])};
const hayB64=S=>recoger(S,'data:image/').some(subible);
function dataABlob(d){
  const m=/^data:(image\/[a-z0-9.+-]+);base64,(.*)$/i.exec(d);if(!m)return null;
  try{const bin=atob(m[2]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:m[1].toLowerCase()})}catch(e){return null}
}
const blobAData=b=>new Promise((ok,mal)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>mal(r.error);r.readAsDataURL(b)});
const EXT={'image/jpeg':'jpg','image/png':'png','image/webp':'webp'};

// Sube las imágenes base64 y las reemplaza por sb:<ruta> solo después de que Storage respondió OK. Devuelve la cantidad de fallos.
async function migrar(){
  omit=0;
  const lista=recoger(A.leer(),'data:image/');let fallos=0,cambio=false,n=0;
  for(const d of lista){
    n++;prog='Subiendo fotos '+n+'/'+lista.length;pintar();
    const b=dataABlob(d);if(!b||!EXT[b.type]){omit++;continue}
    const ref='sb:'+M.uid+'/'+nuevoId()+'.'+EXT[b.type];
    let r;try{r=await http('/storage/v1/object/'+BUCKET+'/'+rutaDe(ref),{method:'POST',headers:{'Content-Type':b.type,'x-upsert':'false'},body:b})}catch(e){if(e.red)throw e;fallos++;continue}
    if(!r.ok){fallos++;continue}
    mem.set(ref,b);await idb('readwrite',s=>s.put(b,ref));
    mapear(A.leer(),v=>v===d?ref:v);A.persistir();cambio=true;
  }
  prog='';
  if(cambio){M.sucio=true;M.ver++;gM()}
  return fallos;
}
async function precargar(){
  let nuevo=false;
  for(const ref of recoger(A.leer(),'sb:'))if(!mem.has(ref)&&await blob(ref))nuevo=true;
  if(nuevo)hidratar(document);
}

// ---- Fusión (primera vinculación) ----
function unir(base,pref,fm){
  const mp=new Map(),k=x=>x&&typeof x==='object'&&x.id!=null?x.id:x;
  base.forEach(x=>mp.set(k(x),x));pref.forEach(x=>mp.set(k(x),mp.has(k(x))?fm(mp.get(k(x)),x):x));return[...mp.values()];
}
function fusionar(L,R,pl){
  const P=pl?L:R,B=pl?R:L,out={...B,...P};
  out.mascotas=unir(B.mascotas||[],P.mascotas||[],(b,a)=>{const m={...b,...a};new Set([...Object.keys(b),...Object.keys(a)]).forEach(k=>{if(Array.isArray(b[k])||Array.isArray(a[k]))m[k]=unir(b[k]||[],a[k]||[],(x,y)=>y)});return m});
  return out;
}

// ---- Sincronización ----
// Copia de una sola ranura de lo que se va a descartar. Devuelve false si no se pudo guardar (y entonces no se descarta nada).
const antes=S=>{
  const prev=localStorage.getItem(AK);
  try{localStorage.removeItem(AK);localStorage.setItem(AK,JSON.stringify(S));M.antesTs=Date.now();gM();return true}
  catch(e){if(prev!=null)try{localStorage.setItem(AK,prev)}catch(_){}return false}
};
const sinCopia=()=>err('No hay espacio en el celular para guardar una copia de seguridad antes de sincronizar. Liberá espacio (por ejemplo exportando un respaldo y borrando fotos) y probá de nuevo.');
const SIETE_DIAS=7*864e5;
async function obtenerTs(){const a=await(await rest('/rest/v1/lm_libreta?select=actualizado_en')).json();return a[0]?a[0].actualizado_en:null}
async function bajarFila(){
  const a=await(await rest('/rest/v1/lm_libreta?select=datos,actualizado_en')).json(),f=a[0];
  if(!f||!f.datos||!Array.isArray(f.datos.mascotas))throw err('La copia de la nube no tiene un formato válido');
  return{datos:f.datos,ts:f.actualizado_en};
}
async function ciclo(){
  let fallos=0;
  for(let i=0;i<6;i++){
    const ts=await obtenerTs(),S=A.leer(),loc=(S.mascotas||[]).length>0;
    if(ts&&ts!==M.base){
      const rd=await bajarFila(),rl=rd.datos.mascotas.length>0;
      if(M.base==null&&loc){ // primera vinculación: fusionar, o gana lo local si la nube está vacía
        if(rl){if(A.ocupado())return{posp:1};if(!antes(S))throw sinCopia();const pl=M.sucio||M.localMod>Date.parse(rd.ts);A.poner(fusionar(S,rd.datos,pl));M.localMod=Date.now();M.ver++}
        M.base=rd.ts;M.sucio=true;gM();continue;
      }
      if(M.sucio&&M.localMod>Date.parse(rd.ts)){if(!antes(rd.datos))throw sinCopia();M.base=rd.ts;gM();continue} // gana lo local: se sube encima, con copia de lo remoto
      if(A.ocupado())return{posp:1};
      if(M.sucio&&!antes(S))throw sinCopia();
      A.poner(rd.datos);M.base=rd.ts;M.sucio=false;gM();continue;
    }
    if(!ts&&!loc){M.sucio=false;gM();return{fallos}} // no se crea fila hasta que haya datos
    if(!(M.sucio||hayB64(S)||!ts))return{fallos};
    fallos=await migrar();
    const ver=M.ver,cuerpo=JSON.stringify({datos:A.leer()}),cab={'Content-Type':'application/json',Prefer:'return=representation'};
    let fila;
    if(!ts){
      const r=await http('/rest/v1/lm_libreta',{method:'POST',headers:cab,body:cuerpo});
      if(r.status===409)continue;
      if(!r.ok)throw err('Error '+r.status+' al subir los datos',{status:r.status});
      fila=(await r.json())[0];
    }else{
      const r=await rest('/rest/v1/lm_libreta?user_id=eq.'+encodeURIComponent(M.uid)+'&actualizado_en=eq.'+encodeURIComponent(ts),{method:'PATCH',headers:cab,body:cuerpo});
      fila=(await r.json())[0];if(!fila)continue; // alguien escribió antes: repetir
    }
    M.base=fila.actualizado_en;if(M.ver===ver)M.sucio=false;gM();return{fallos};
  }
  throw err('No se pudo sincronizar por cambios simultáneos. Probá de nuevo.');
}
function reintentar(){espera=Math.min(espera?espera*2:30000,300000);clearTimeout(reint);reint=setTimeout(sincronizar,espera)}
async function sincronizar(){
  if(!M.sesion||!A)return;
  if(corriendo){repetir=true;return}
  corriendo=true;clearTimeout(timer);clearTimeout(reint);
  try{do{
    repetir=false;est='sync';msg='';prog='';pintar();
    try{
      const r=await ciclo();
      if(r.posp){est='pend';clearTimeout(reint);reint=setTimeout(sincronizar,5000)}
      else if(r.fallos){est='error';msg='No se pudieron subir '+r.fallos+' fotos; siguen guardadas en el celular.';reintentar()}
      else{
        est=M.sucio?'pend':'ok';espera=0;M.ultima=Date.now();
        msg=omit?omit+' foto(s) en un formato no compatible quedan solo en este celular.':'';
        if(!M.sucio&&M.antesTs&&Date.now()-M.antesTs>SIETE_DIAS){try{localStorage.removeItem(AK)}catch(e){}M.antesTs=0}
        gM();
      }
      precargar().catch(()=>{});hidratar(document);
    }catch(e){
      if(e.vencida||e.sinsesion){est='off';msg=e.message}
      else if(e.red||(typeof navigator!=='undefined'&&navigator.onLine===false)){est='offline';reintentar()}
      else{est='error';msg=e.message||'Error desconocido';reintentar()}
    }
  }while(repetir)}finally{corriendo=false;prog='';pintar()}
}
function cambio(){
  M.sucio=true;M.localMod=Date.now();M.ver++;gM();
  if(!M.sesion)return;
  est='pend';pintar();clearTimeout(timer);timer=setTimeout(sincronizar,2500);
}

// ---- Botón y panel ----
const vivo=()=>document.querySelector('#modalBox .nube-panel')&&!document.getElementById('modal').hidden;
function pintar(){
  const b=document.getElementById('btnNube');if(!b)return;
  const e=M.sesion?est:'off';b.textContent=ET[e][0];b.title='Nube: '+ET[e][1];b.dataset.estado=e;
  if(vivo()&&M.sesion&&document.getElementById('nEst'))panel();
}
function panel(){
  if(!A)return;
  if(!M.sesion){
    A.abrir(`<div class="nube-panel"><h3>☁ Entrar a la nube</h3><p class="espacio">Con tu cuenta, la libreta y las fotos se guardan en la nube y se ven en todos tus aparatos. Usá el correo y la contraseña de la cuenta que creó Nancy en Supabase.</p>
    <label>Correo<input id="nCorreo" type="email" autocomplete="username"></label><label>Contraseña<input id="nClave" type="password" autocomplete="current-password"></label>
    <p class="nube-err" id="nErr"></p><div class="fila"><button id="nC">Cancelar</button><button class="pri" id="nEntrar">Entrar</button></div></div>`);
    document.getElementById('nC').onclick=A.cerrar;
    const go=document.getElementById('nEntrar');
    go.onclick=async()=>{
      const c=document.getElementById('nCorreo').value.trim(),k=document.getElementById('nClave').value,er=document.getElementById('nErr');
      if(!c||!k){er.textContent='Escribí el correo y la contraseña';return}
      go.disabled=true;er.textContent='Entrando...';
      try{await entrar(c,k);est='sync';A.cerrar();pintar();sincronizar()}catch(e){er.textContent=e.message;go.disabled=false}
    };
    return;
  }
  const e=est,u=M.ultima?new Date(M.ultima).toLocaleString('es-CR'):'todavía no';
  A.abrir(`<div class="nube-panel"><h3>☁ Nube</h3><p>Sesión: <b>${h(M.sesion.email)}</b></p>
  <p id="nEst"><b>${h(ET[e][1])}</b>${msg?'<br>'+h(msg):''}</p>${prog?`<p>${h(prog)}</p>`:''}<p class="espacio">Última sincronización: ${h(u)}</p>
  <div class="fila"><button id="nC">Cerrar</button><button id="nSalir" class="pel">Cerrar sesión</button><button class="pri" id="nSync">Sincronizar ahora</button></div></div>`);
  document.getElementById('nC').onclick=A.cerrar;
  document.getElementById('nSync').onclick=sincronizar;
  document.getElementById('nSalir').onclick=()=>{
    if(!confirm('¿Cerrar sesión? Tus datos quedan en este celular. Las fotos que estén solo en la nube no se verán hasta que vuelvas a entrar (las que ya viste en este celular sí).'))return;
    clearTimeout(timer);clearTimeout(reint);
    const tok=M.sesion.access_token;
    try{fetch(URL_+'/auth/v1/logout',{method:'POST',headers:{apikey:ANON,Authorization:'Bearer '+tok}}).catch(()=>{})}catch(e){}
    M.sesion=null;gM();est='off';msg='';A.cerrar();pintar();
  };
}

// Respaldo: incrusta cada foto sb: como base64 para que el archivo sea completo
async function respaldo(S){
  const refs=recoger(S,'sb:');if(!refs.length)return{datos:S,faltan:0};
  const datos=JSON.parse(JSON.stringify(S)),mapa=new Map();let faltan=0;
  for(const ref of refs){const b=await blob(ref);if(b){try{mapa.set(ref,await blobAData(b));continue}catch(e){}}faltan++}
  mapear(datos,v=>mapa.get(v)||v);
  return{datos,faltan};
}

function iniciar(api){
  A=api;
  const b=document.getElementById('btnNube');if(b)b.onclick=panel;
  window.addEventListener('online',()=>sincronizar());
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')sincronizar()});
  est=M.sesion?'sync':'off';pintar();
  if(M.sesion)sincronizar();
}
return{iniciar,cambio,imgAttr,hidratar,activa:()=>!!M.sesion,respaldo,get estado(){return M.sesion?est:'off'}};
})();
