// Pruebas de la nube con Supabase simulado en memoria (jsdom + fake-indexeddb). Correr con NODE_PATH apuntando a las dependencias.
const fs=require('fs'),path=require('path'),assert=require('assert');
const {JSDOM}=require('jsdom');
const {IDBFactory}=require('fake-indexeddb');
const raiz=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(raiz,'index.html'),'utf8').replace(/<link[^>]*fonts\.[^>]*>/g,'').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const codNube=fs.readFileSync(path.join(raiz,'nube.js'),'utf8'),codApp=fs.readFileSync(path.join(raiz,'app.js'),'utf8');
const KEY='libretaMascotas_v1',MK='libretaMascotas_v1_nube',AK='libretaMascotas_v1_antes_nube';
const UID='11111111-2222-3333-4444-555555555555',CORREO='nancy@ejemplo.com',CLAVE='secreta';
const b64=t=>'data:image/jpeg;base64,'+Buffer.from(t).toString('base64');
const espera=ms=>new Promise(r=>setTimeout(r,ms));
async function hasta(cond,que,ms=4000){const t=Date.now();for(;;){let v;try{v=cond()}catch(e){v=false}if(v)return v;if(Date.now()-t>ms)throw new Error('Tiempo agotado esperando: '+que);await espera(5)}}

// ---- Supabase simulado ----
function crearServidor(){
  const s={fila:null,objetos:new Map(),log:[],red:false,redStorage:false,refreshOk:true,subida:null,n:0,cabTs:0};
  s.ts=(ms)=>{let t=ms!=null?ms:Date.now();if(ms==null&&t<=s.cabTs)t=s.cabTs+1;if(ms==null)s.cabTs=t;return new Date(t).toISOString()};
  s.escribir=(datos,ts)=>{s.fila={datos:JSON.parse(JSON.stringify(datos)),actualizado_en:s.ts(ts)}};
  const json=(o,st=200)=>new Response(JSON.stringify(o),{status:st,headers:{'Content-Type':'application/json'}});
  s.fetch=async(url,o={})=>{
    const u=new URL(url),p=u.pathname,met=(o.method||'GET').toUpperCase();
    s.log.push(met+' '+p+u.search);
    if(s.red||(s.redStorage&&p.startsWith('/storage/')))throw new TypeError('Failed to fetch');
    if(p==='/auth/v1/token'){
      const g=u.searchParams.get('grant_type'),c=JSON.parse(o.body);
      if(g==='password'){if(c.email!==CORREO||c.password!==CLAVE)return json({message:'Invalid login credentials'},400);s.n++;return json({access_token:'tok'+s.n,refresh_token:'ref'+s.n,expires_in:3600,user:{id:UID,email:CORREO}})}
      if(g==='refresh_token'){if(!s.refreshOk)return json({message:'Invalid Refresh Token'},400);s.n++;return json({access_token:'tok'+s.n,refresh_token:'ref'+s.n,expires_in:3600,user:{id:UID,email:CORREO}})}
    }
    if(!/^Bearer tok/.test((o.headers||{}).Authorization||''))return json({message:'JWT expired'},401);
    if(p==='/rest/v1/lm_libreta'){
      if(met==='GET'){const sel=u.searchParams.get('select');if(!s.fila)return json([]);return json([sel==='actualizado_en'?{actualizado_en:s.fila.actualizado_en}:{...s.fila}])}
      const datos=JSON.parse(o.body).datos;
      if(met==='POST'){if(s.fila)return json({message:'duplicate key'},409);s.escribir(datos);return json([{...s.fila}],201)}
      if(met==='PATCH'){
        if(u.searchParams.get('user_id')!=='eq.'+UID)return json([]);
        if(!s.fila||u.searchParams.get('actualizado_en')!=='eq.'+s.fila.actualizado_en)return json([]);
        s.escribir(datos);return json([{...s.fila}]);
      }
    }
    const m=/^\/storage\/v1\/object\/(authenticated\/)?libreta-mascotas\/(.+)$/.exec(p);
    if(m){
      const ruta=decodeURIComponent(m[2]);
      if(met==='POST'){
        if(!ruta.startsWith(UID+'/'))return json({message:'forbidden'},403);
        const bytes=Buffer.from(await o.body.arrayBuffer()),st=s.subida?s.subida(ruta,bytes):null;
        if(st)return json({message:'fallo simulado'},st);
        s.objetos.set(ruta,{bytes,tipo:(o.headers||{})['Content-Type']});return json({Key:'libreta-mascotas/'+ruta});
      }
      if(met==='GET'&&m[1]){const ob=s.objetos.get(ruta);if(!ob)return json({message:'not found'},404);return new Response(ob.bytes,{status:200,headers:{'Content-Type':ob.tipo}})}
    }
    return json({message:'ruta no simulada '+p},404);
  };
  s.gets=()=>s.log.filter(x=>x.startsWith('GET /storage/')).length;
  return s;
}

// ---- Carga de la app en jsdom ----
function cargarApp({srv,datos,meta,ls={},nube=true,idb}={}){
  const timers=new Map();let reloj=0,seq=0;
  const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://libreta.test/',beforeParse(w){
    for(const k in ls)w.localStorage.setItem(k,ls[k]);
    if(datos)w.localStorage.setItem(KEY,JSON.stringify(datos));
    if(meta)w.localStorage.setItem(MK,JSON.stringify(meta));
    w.alert=()=>{};w.confirm=()=>true;
    w.indexedDB=idb||new IDBFactory();
    w.Blob=Blob;w.Response=Response;
    w.FileReader=class{readAsDataURL(b){b.arrayBuffer().then(a=>{this.result='data:'+b.type+';base64,'+Buffer.from(a).toString('base64');this.onload&&this.onload()},e=>{this.error=e;this.onerror&&this.onerror()})}};
    let nb=0;w.URL.createObjectURL=()=>'blob:libreta/'+(++nb);w.URL.revokeObjectURL=()=>{};
    w.fetch=(u,o)=>srv.fetch(u,o);
    // temporizadores virtuales: avanzar(ms) ejecuta los vencidos
    w.setTimeout=(f,d=0,...a)=>{const id=++seq;timers.set(id,{f,a,en:reloj+d});return id};
    w.clearTimeout=id=>{timers.delete(id)};
  }});
  const w=dom.window;
  const ctx={w,dom,timers,
    avanzar:async ms=>{reloj+=ms;for(;;){const v=[...timers].filter(([,t])=>t.en<=reloj).sort((a,b)=>a[1].en-b[1].en)[0];if(!v)break;timers.delete(v[0]);v[1].f(...v[1].a);await espera(0)}},
    pendientes:()=>timers.size,
    ls:k=>JSON.parse(w.localStorage.getItem(k)),
    raw:k=>w.localStorage.getItem(k),
    S:()=>JSON.parse(w.localStorage.getItem(KEY)),
    meta:()=>JSON.parse(w.localStorage.getItem(MK)),
    est:()=>w.NUBE&&w.NUBE.estado,
    btn:()=>w.document.getElementById('btnNube').textContent,
    app:()=>w.document.getElementById('app').innerHTML,
    eval:c=>w.eval(c),
    idb:w.indexedDB};
  const sc=w.document.createElement('script');
  sc.textContent=(nube?codNube+'\n':'')+codApp;
  w.document.body.appendChild(sc);
  return ctx;
}
const sesionVigente=()=>({access_token:'tok0',refresh_token:'ref0',expires_at:Math.floor(Date.now()/1000)+3600,uid:UID,email:CORREO});
const metaSesion=(x={})=>({sesion:sesionVigente(),uid:UID,base:null,sucio:false,localMod:0,ver:0,ultima:null,...x});
const masc=(id,nombre,extra={})=>({id,nombre,especie:'Perro',...extra});

const casos=[];
const caso=(n,f)=>casos.push([n,f]);

caso('1. login incorrecto y correcto',async()=>{
  const srv=crearServidor(),c=cargarApp({srv,datos:{mascotas:[masc('m1','Firulais')]}});
  assert.strictEqual(c.btn(),'☁ Entrar');
  const d=c.w.document;
  const entrar=(correo,clave)=>{d.getElementById('btnNube').click();d.getElementById('nCorreo').value=correo;d.getElementById('nClave').value=clave;d.getElementById('nEntrar').click()};
  entrar(CORREO,'mala');
  await hasta(()=>/incorrectos/.test(d.getElementById('nErr').textContent),'mensaje de clave incorrecta');
  assert.strictEqual((c.meta()||{}).sesion||null,null,'no debe guardar sesión con clave mala');
  assert.strictEqual(srv.fila,null);
  assert.strictEqual(c.btn(),'☁ Entrar');
  d.getElementById('nClave').value=CLAVE;d.getElementById('nEntrar').click();
  await hasta(()=>c.est()==='ok','sincronizado tras login');
  assert.strictEqual(c.meta().sesion.email,CORREO);
  assert.strictEqual(c.meta().sesion.uid,UID);
  assert.strictEqual(c.btn(),'☁ ✓');
  assert.deepStrictEqual(srv.fila.datos.mascotas.map(m=>m.nombre),['Firulais'],'la primera subida crea la fila');
});

caso('2. primera subida migra imágenes base64 a Storage',async()=>{
  const fotoP=b64('FOTO-PERFIL-'.repeat(400)),d1=b64('DOC-UNO-'.repeat(400)),d2=b64('DOC-DOS-'.repeat(400));
  const datos={mascotas:[masc('m1','Luna',{foto:fotoP,documentos:[{id:'d1',titulo:'Receta',imgs:[d1,d2]}]})]};
  const srv=crearServidor(),c=cargarApp({srv,datos,meta:metaSesion()});
  const antes=c.raw(KEY).length;
  await hasta(()=>c.est()==='ok','sincronizado');
  assert.strictEqual(srv.objetos.size,3,'Storage recibe 3 blobs');
  const guardados=[...srv.objetos.values()].map(o=>o.bytes.toString());
  for(const t of ['FOTO-PERFIL-'.repeat(400),'DOC-UNO-'.repeat(400),'DOC-DOS-'.repeat(400)])assert(guardados.includes(t),'falta el blob '+t.slice(0,9));
  for(const o of srv.objetos.values())assert.strictEqual(o.tipo,'image/jpeg');
  const L=c.S(),R=srv.fila.datos;
  for(const [nom,J] of [['local',L],['nube',R]]){
    const txt=JSON.stringify(J);
    assert(!txt.includes('data:image/'),'queda base64 en '+nom);
    assert(J.mascotas[0].foto.startsWith('sb:'+UID+'/'),'foto sin sb: en '+nom);
    assert(J.mascotas[0].documentos[0].imgs.every(x=>x.startsWith('sb:'+UID+'/')),'docs sin sb: en '+nom);
    for(const r of [J.mascotas[0].foto,...J.mascotas[0].documentos[0].imgs])assert(srv.objetos.has(r.slice(3)),'la referencia no existe en Storage');
  }
  assert.deepStrictEqual(L,R,'JSON local y de la nube iguales');
  assert(c.raw(KEY).length<antes/5,'localStorage debe achicarse ('+antes+' -> '+c.raw(KEY).length+')');
  assert.strictEqual(c.meta().sucio,false);
});

caso('3. cambio local sube tras el debounce',async()=>{
  const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Rex')]});
  const c=cargarApp({srv,datos:{mascotas:[masc('m1','Rex')]},meta:metaSesion({base:srv.fila.actualizado_en})});
  await hasta(()=>c.est()==='ok','estado inicial ok');
  const ts0=srv.fila.actualizado_en,n0=srv.log.length;
  c.eval("S.mascotas[0].nombre='Rex II';guardar()");
  assert.strictEqual(c.est(),'pend');assert.strictEqual(c.meta().sucio,true);
  await c.avanzar(2000);await espera(30);
  assert.strictEqual(srv.log.length,n0,'no debe haber red antes del debounce');
  assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'Rex');
  await c.avanzar(600);
  await hasta(()=>c.est()==='ok','sube y queda ok');
  assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'Rex II');
  assert.notStrictEqual(srv.fila.actualizado_en,ts0);
  assert.strictEqual(c.meta().base,srv.fila.actualizado_en);
  assert.strictEqual(c.meta().sucio,false);
  assert(srv.log.some(x=>x.startsWith('PATCH /rest/v1/lm_libreta')&&x.includes('actualizado_en=eq.')),'usa PATCH condicionado a actualizado_en');
});

caso('4. nube más nueva con local limpio: baja y pinta',async()=>{
  const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Viejo')]});
  const ts0=srv.fila.actualizado_en;
  srv.escribir({mascotas:[masc('m1','Viejo'),masc('m2','Michi Nuevo')]});
  const c=cargarApp({srv,datos:{mascotas:[masc('m1','Viejo')]},meta:metaSesion({base:ts0})});
  await hasta(()=>c.est()==='ok','sincronizado');
  assert.deepStrictEqual(c.S().mascotas.map(m=>m.nombre),['Viejo','Michi Nuevo']);
  assert(c.app().includes('Michi Nuevo'),'render debe mostrar lo nuevo');
  assert.strictEqual(c.meta().base,srv.fila.actualizado_en);
  assert.strictEqual(c.raw(AK),null,'sin cambios locales no hay copia antes_nube');
  assert(!srv.log.some(x=>x.startsWith('PATCH')||x.startsWith('POST /rest')),'no debe subir nada');
});

caso('5. sin conexión: pendiente, datos intactos, y al volver sube',async()=>{
  const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Rex')]});
  const c=cargarApp({srv,datos:{mascotas:[masc('m1','Rex')]},meta:metaSesion({base:srv.fila.actualizado_en})});
  await hasta(()=>c.est()==='ok','ok inicial');
  srv.red=true;
  c.eval("S.mascotas[0].nombre='Rex offline';guardar()");
  await c.avanzar(2600);
  await hasta(()=>c.est()==='offline','estado sin conexión');
  assert.strictEqual(c.btn(),'☁ 📴');
  assert.strictEqual(c.S().mascotas[0].nombre,'Rex offline','el dato local sigue');
  assert.strictEqual(c.meta().sucio,true);
  assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'Rex');
  assert(c.pendientes()>0,'debe haber un reintento programado');
  srv.red=false;
  c.w.dispatchEvent(new c.w.Event('online'));
  await hasta(()=>c.est()==='ok','sube al volver internet');
  assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'Rex offline');
  assert.strictEqual(c.meta().sucio,false);
});

caso('6a. fallo de subida de imagen (500 y 413): el base64 local no se pierde',async()=>{
  const A=b64('IMG-A-'.repeat(50)),B=b64('IMG-B-'.repeat(50)),C=b64('IMG-C-'.repeat(50));
  const datos={mascotas:[masc('m1','Luna',{foto:A,documentos:[{id:'d1',titulo:'x',imgs:[B,C]}]}),masc('m2','Otro')]};
  const srv=crearServidor();
  srv.subida=(r,bytes)=>{const t=bytes.toString();return t.startsWith('IMG-A-')?500:t.startsWith('IMG-B-')?413:null};
  const c=cargarApp({srv,datos,meta:metaSesion()});
  await hasta(()=>c.est()==='error','estado error');
  assert(/error/i.test(c.w.document.getElementById('btnNube').title));
  const L=c.S().mascotas[0];
  assert.strictEqual(L.foto,A,'la foto con 500 sigue en base64 local');
  assert.strictEqual(L.documentos[0].imgs[0],B,'la foto con 413 sigue en base64 local');
  assert(L.documentos[0].imgs[1].startsWith('sb:'),'la foto buena sí se migró');
  assert.strictEqual(srv.objetos.size,1);
  assert.deepStrictEqual(srv.fila.datos.mascotas.map(m=>m.nombre),['Luna','Otro'],'el resto se sincroniza igual');
  assert.strictEqual(srv.fila.datos.mascotas[0].documentos[0].imgs[1],L.documentos[0].imgs[1]);
  // se arregla el servidor: el reintento sube lo que faltaba
  srv.subida=null;
  await c.avanzar(30000);
  await hasta(()=>c.est()==='ok','reintento exitoso');
  const F=c.S().mascotas[0];
  assert(F.foto.startsWith('sb:')&&F.documentos[0].imgs[0].startsWith('sb:'));
  assert.strictEqual(srv.objetos.size,3);
  assert(!JSON.stringify(srv.fila.datos).includes('data:image/'));
});

caso('6b. caída de red durante la subida de una imagen: base64 intacto y pendiente',async()=>{
  const A=b64('IMG-RED-'.repeat(50));
  const srv=crearServidor();srv.redStorage=true;
  const c=cargarApp({srv,datos:{mascotas:[masc('m1','Luna',{foto:A})]},meta:metaSesion()});
  await hasta(()=>c.est()==='offline','estado sin conexión');
  assert.strictEqual(c.S().mascotas[0].foto,A);
  assert.strictEqual(srv.objetos.size,0);
  srv.redStorage=false;
  await c.avanzar(30000);
  await hasta(()=>c.est()==='ok','se recupera');
  assert(c.S().mascotas[0].foto.startsWith('sb:'));
  assert.strictEqual(srv.objetos.size,1);
});

caso('7a. conflicto: la nube es más nueva, se guarda copia antes_nube de lo local',async()=>{
  const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Base')]});
  const c=cargarApp({srv,datos:{mascotas:[masc('m1','Base')]},meta:metaSesion({base:srv.fila.actualizado_en})});
  await hasta(()=>c.est()==='ok','ok inicial');
  c.eval("S.mascotas[0].nombre='Cambio local';guardar()");
  srv.escribir({mascotas:[masc('m1','Cambio nube')]},Date.now()+60000);
  c.w.dispatchEvent(new c.w.Event('online'));
  await hasta(()=>c.S().mascotas[0].nombre==='Cambio nube','baja lo de la nube');
  await hasta(()=>c.est()==='ok','estado ok');
  assert.strictEqual(c.ls(AK).mascotas[0].nombre,'Cambio local','copia de lo local perdido');
  assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'Cambio nube');
  assert.strictEqual(c.meta().sucio,false);
});
caso('7b. conflicto: lo local es más nuevo, gana y sube',async()=>{
  const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Base')]});
  const c=cargarApp({srv,datos:{mascotas:[masc('m1','Base')]},meta:metaSesion({base:srv.fila.actualizado_en})});
  await hasta(()=>c.est()==='ok','ok inicial');
  srv.escribir({mascotas:[masc('m1','Cambio nube')]},Date.now()-60000);
  await espera(5);
  c.eval("S.mascotas[0].nombre='Cambio local';guardar()");
  c.w.dispatchEvent(new c.w.Event('online'));
  await hasta(()=>srv.fila.datos.mascotas[0].nombre==='Cambio local','sube lo local');
  await hasta(()=>c.est()==='ok','estado ok');
  assert.strictEqual(c.S().mascotas[0].nombre,'Cambio local');
  assert.deepStrictEqual(c.ls(AK).mascotas[0].nombre,'Cambio nube','lo remoto descartado queda en antes_nube');
  assert.strictEqual(c.meta().base,srv.fila.actualizado_en);
});

caso('8. primera vinculación con datos en ambos lados: fusión sin perder nada',async()=>{
  const L={mascotas:[masc('m1','Local1',{peso:[{id:'r1',kg:5}],color:'negro'}),masc('m3','Solo local')],otro:'L'};
  const R={mascotas:[masc('m1','Nube1',{peso:[{id:'r2',kg:6}],raza:'Mestizo'}),masc('m2','Solo nube',{vacunas:[{id:'v1',nombre:'Rabia'}]})]};
  for(const [etq,sucio,nom] of [['local preferido',true,'Local1'],['nube preferida',false,'Nube1']]){
    const srv=crearServidor();srv.escribir(R,Date.now()-60000);
    const c=cargarApp({srv,datos:L,meta:metaSesion({sucio,localMod:sucio?Date.now():0})});
    await hasta(()=>c.est()==='ok','sincronizado ('+etq+')');
    for(const [d,lado] of [[c.S(),'local'],[srv.fila.datos,'nube']]){
      assert.deepStrictEqual(d.mascotas.map(m=>m.id).sort(),['m1','m2','m3'],'mascotas en '+lado+' ('+etq+')');
      const m1=d.mascotas.find(m=>m.id==='m1');
      assert.deepStrictEqual(m1.peso.map(r=>r.id).sort(),['r1','r2'],'registros de peso unidos en '+lado);
      assert.strictEqual(m1.nombre,nom,'preferencia ('+etq+') en '+lado);
      assert.strictEqual(m1.color,'negro');assert.strictEqual(m1.raza,'Mestizo');
      assert.strictEqual(d.mascotas.find(m=>m.id==='m2').vacunas[0].nombre,'Rabia');
    }
    assert.deepStrictEqual(c.ls(AK),L,'copia de seguridad del estado local previo');
    assert(c.app().includes('Solo nube')&&c.app().includes('Solo local'),'render muestra todo');
  }
});

caso('9. hidratar: img[data-sb] termina con blob; luego desde IndexedDB sin red',async()=>{
  const srv=crearServidor(),ref='sb:'+UID+'/foto1.jpg';
  srv.objetos.set(ref.slice(3),{bytes:Buffer.from('BYTES-FOTO'),tipo:'image/jpeg'});
  srv.escribir({mascotas:[masc('m1','Luna',{foto:ref})]});
  const datos={mascotas:[masc('m1','Luna',{foto:ref})]},meta=()=>metaSesion({base:srv.fila.actualizado_en});
  const c=cargarApp({srv,datos,meta:meta()});
  const im=()=>c.w.document.querySelector('img[data-sb]');
  assert(im(),'el avatar debe pintarse con data-sb');
  await hasta(()=>/^blob:/.test(im().getAttribute('src'))&&im().dataset.ok==='1','imagen hidratada desde la nube');
  assert(srv.gets()>=1);
  await hasta(()=>c.est()==='ok','sincronizado');
  // recarga sin red y sin caché en memoria: solo IndexedDB
  const srv2=crearServidor();srv2.red=true;
  const c2=cargarApp({srv:srv2,datos,meta:meta(),idb:c.idb});
  const im2=()=>c2.w.document.querySelector('img[data-sb]');
  await hasta(()=>/^blob:/.test(im2().getAttribute('src'))&&im2().dataset.ok==='1','imagen desde IndexedDB sin red');
  assert.strictEqual(srv2.gets(),0);
  // sin caché y sin red: queda marcada sin-foto y los datos no se tocan
  const c3=cargarApp({srv:srv2,datos,meta:meta()});
  await hasta(()=>c3.w.document.querySelector('img[data-sb]').classList.contains('sin-foto'),'sin-foto sin caché ni red');
  assert.strictEqual(c3.S().mascotas[0].foto,ref);
});

caso('10. respaldo incluye base64 de las sb: y avisa si faltan',async()=>{
  const srv=crearServidor(),ref='sb:'+UID+'/foto1.jpg',ref2='sb:'+UID+'/falta.jpg';
  srv.objetos.set(ref.slice(3),{bytes:Buffer.from('BYTES-FOTO'),tipo:'image/jpeg'});
  srv.escribir({mascotas:[masc('m1','Luna',{foto:ref,documentos:[{id:'d1',imgs:[ref]}]})]});
  const datos={mascotas:[masc('m1','Luna',{foto:ref,documentos:[{id:'d1',imgs:[ref]}]})]};
  const c=cargarApp({srv,datos,meta:metaSesion({base:srv.fila.actualizado_en})});
  await hasta(()=>c.est()==='ok','sincronizado');
  const x=await c.w.NUBE.respaldo(c.S());
  assert.strictEqual(x.faltan,0);
  const esperado='data:image/jpeg;base64,'+Buffer.from('BYTES-FOTO').toString('base64');
  assert.strictEqual(x.datos.mascotas[0].foto,esperado);
  assert.strictEqual(x.datos.mascotas[0].documentos[0].imgs[0],esperado);
  assert(c.S().mascotas[0].foto.startsWith('sb:'),'no debe mutar los datos vivos');
  // foto que no está en caché ni se puede bajar
  const S2=c.S();S2.mascotas[0].foto=ref2;
  const y=await c.w.NUBE.respaldo(S2);
  assert.strictEqual(y.faltan,1);
  assert.strictEqual(y.datos.mascotas[0].foto,ref2,'queda como referencia');
  // botón de la app: pregunta y si se responde que no, no descarga
  c.w.localStorage.setItem(KEY,JSON.stringify(S2));
  const preguntas=[];let clics=0;
  c.w.confirm=t=>{preguntas.push(t);return false};
  c.w.HTMLAnchorElement.prototype.click=()=>{clics++};
  c.eval('S=cargar()');
  c.w.document.getElementById('btnExport').click();
  await hasta(()=>preguntas.length===1,'pregunta por fotos faltantes');
  assert(/^1 fotos no se pudieron incluir/.test(preguntas[0]));
  await espera(20);assert.strictEqual(clics,0);
  c.w.confirm=()=>true;
  c.w.document.getElementById('btnExport').click();
  await hasta(()=>clics===1,'descarga si se confirma');
});

caso('11. sesión vencida: datos intactos y estado sin sesión',async()=>{
  const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Rex')]});srv.refreshOk=false;
  const vencida={...sesionVigente(),expires_at:Math.floor(Date.now()/1000)-100};
  const datos={mascotas:[masc('m1','Rex local',{foto:b64('X')})]};
  const c=cargarApp({srv,datos,meta:metaSesion({sesion:vencida,base:srv.fila.actualizado_en,sucio:true,localMod:Date.now()})});
  await hasta(()=>c.meta().sesion===null,'sesión descartada');
  await hasta(()=>c.btn()==='☁ Entrar','botón sin sesión');
  assert.strictEqual(c.est(),'off');
  assert.deepStrictEqual(c.S(),datos,'datos locales intactos');
  assert.strictEqual(c.meta().sucio,true,'sigue pendiente de subir');
  assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'Rex');
  assert(!srv.log.some(x=>x.includes('/rest/')||x.includes('/storage/')),'no llegó a usar REST ni Storage');
  // un error de red al refrescar NO borra la sesión
  const srv2=crearServidor();srv2.red=true;
  const c2=cargarApp({srv:srv2,datos,meta:metaSesion({sesion:vencida})});
  await hasta(()=>c2.est()==='offline','sin conexión al refrescar');
  assert(c2.meta().sesion,'la sesión se conserva si solo falló la red');
});

caso('13. sin espacio para la copia antes_nube: no se descarta nada y se avisa',async()=>{
  for(const lado of ['nube','local']){
    const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Base')]});
    const c=cargarApp({srv,datos:{mascotas:[masc('m1','Base')]},meta:metaSesion({base:srv.fila.actualizado_en})});
    await hasta(()=>c.est()==='ok','ok inicial');
    const orig=c.w.Storage.prototype.setItem;
    c.w.Storage.prototype.setItem=function(k,v){if(k===AK)throw new Error('QuotaExceeded');return orig.call(this,k,v)};
    srv.escribir({mascotas:[masc('m1','Cambio nube')]},lado==='nube'?Date.now()+60000:Date.now()-60000);
    await espera(5);
    c.eval("S.mascotas[0].nombre='Cambio local';guardar()");
    c.w.dispatchEvent(new c.w.Event('online'));
    await hasta(()=>c.est()==='error','error por falta de copia ('+lado+')');
    assert.strictEqual(c.S().mascotas[0].nombre,'Cambio local','lo local sigue ('+lado+')');
    assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'Cambio nube','la nube no se pisó ('+lado+')');
    assert.strictEqual(c.meta().sucio,true);
  }
});
caso('13b. la copia antes_nube se libera tras 7 días con sincronización correcta',async()=>{
  const srv=crearServidor();srv.escribir({mascotas:[masc('m1','Rex')]});
  const vieja=Date.now()-8*864e5;
  const c=cargarApp({srv,datos:{mascotas:[masc('m1','Rex')]},ls:{[AK]:'{"mascotas":[]}'},meta:metaSesion({base:srv.fila.actualizado_en,antesTs:vieja})});
  await hasta(()=>c.est()==='ok','ok');
  assert.strictEqual(c.raw(AK),null);
  const c2=cargarApp({srv,datos:{mascotas:[masc('m1','Rex')]},ls:{[AK]:'{"mascotas":[]}'},meta:metaSesion({base:srv.fila.actualizado_en,antesTs:Date.now()})});
  await hasta(()=>c2.est()==='ok','ok 2');
  assert.notStrictEqual(c2.raw(AK),null,'copia reciente se conserva');
});
caso('14. entrar con otra cuenta con datos locales pide confirmación',async()=>{
  for(const acepta of [false,true]){
    const srv=crearServidor(),c=cargarApp({srv,datos:{mascotas:[masc('m1','De otra cuenta')]},meta:metaSesion({sesion:null,uid:'99999999-0000-0000-0000-000000000000'})});
    let preguntas=0;c.w.confirm=()=>{preguntas++;return acepta};
    const d=c.w.document;d.getElementById('btnNube').click();d.getElementById('nCorreo').value=CORREO;d.getElementById('nClave').value=CLAVE;d.getElementById('nEntrar').click();
    if(!acepta){
      await hasta(()=>/mezclar/.test(d.getElementById('nErr').textContent),'mensaje de cancelación');
      assert.strictEqual(preguntas,1);assert.strictEqual(c.meta().sesion,null);assert.strictEqual(srv.fila,null);
    }else{
      await hasta(()=>c.est()==='ok','sincroniza si acepta');assert.strictEqual(preguntas,1);
      assert.strictEqual(srv.fila.datos.mascotas[0].nombre,'De otra cuenta');
    }
  }
});
caso('15. foto de tipo no soportado: no cuenta como fallo ni reintenta sin fin',async()=>{
  const gif='data:image/gif;base64,R0lGODlhAQABAAAAACw=';
  const srv=crearServidor(),c=cargarApp({srv,datos:{mascotas:[masc('m1','Luna',{foto:gif})]},meta:metaSesion()});
  await hasta(()=>c.est()==='ok','queda ok');
  assert.strictEqual(c.S().mascotas[0].foto,gif,'el gif sigue local');
  assert.strictEqual(srv.objetos.size,0);
  const n=srv.log.length;c.w.dispatchEvent(new c.w.Event('online'));await espera(60);
  assert(!srv.log.slice(n).some(x=>/^(PATCH|POST) /.test(x)),'no vuelve a subir en vano');
  assert.strictEqual(c.pendientes(),0,'sin reintentos agendados');
});
caso('16. refs sb: con rutas raras no se piden a la red',async()=>{
  const malas=['sb:../../rest/v1/lm_libreta','sb:'+UID+'/../../rest/v1/x','sb:'+UID+'/..','sb:otro/foto.jpg'];
  const srv=crearServidor(),c=cargarApp({srv,datos:{mascotas:[masc('m1','Luna',{foto:malas[0],documentos:[{id:'d',imgs:malas.slice(1)}]})]},meta:metaSesion()});
  await hasta(()=>c.est()==='ok','ok');
  await espera(50);
  assert.strictEqual(srv.gets(),0,'ningún GET a Storage');
  assert(!srv.log.some(x=>x.includes('..')||x.startsWith('GET /rest/v1/x')));
  await hasta(()=>c.w.document.querySelector('img[data-sb]').classList.contains('sin-foto'),'queda sin-foto');
});
caso('17. cerrar sesión invalida el token en el servidor',async()=>{
  const srv=crearServidor(),c=cargarApp({srv,datos:{mascotas:[masc('m1','Rex')]},meta:metaSesion()});
  await hasta(()=>c.est()==='ok','ok');
  const d=c.w.document;d.getElementById('btnNube').click();d.getElementById('nSalir').click();
  await hasta(()=>srv.log.includes('POST /auth/v1/logout'),'llamó a logout');
  assert.strictEqual(c.meta().sesion,null);assert.strictEqual(c.btn(),'☁ Entrar');
});

caso('12. sin NUBE la app funciona igual',async()=>{
  const srv=crearServidor(),c=cargarApp({srv,nube:false,datos:{mascotas:[masc('m1','Firulais')]}});
  assert.strictEqual(c.w.NUBE,undefined);
  assert(c.app().includes('Firulais'));
  c.eval("S.mascotas[0].nombre='Renombrado';assert=guardar()");
  assert.strictEqual(c.eval('assert'),true);
  assert.strictEqual(c.S().mascotas[0].nombre,'Renombrado');
  c.eval('render()');assert(c.app().includes('Renombrado'));
  const f=b64('FOTO');c.eval("S.mascotas[0].foto='"+f+"';guardar();render()");
  assert(c.app().includes('src="'+f+'"'),'la foto base64 se pinta directo');
  assert.strictEqual(srv.log.length,0,'sin nube no hay red');
});

(async()=>{
  let mal=0;
  for(const [n,f] of casos){
    try{await f();console.log('ok  '+n)}catch(e){mal++;console.log('FALLA '+n+'\n  '+(e&&e.stack||e))}
  }
  if(mal){console.log(mal+' caso(s) fallaron');process.exit(1)}
  console.log('OK nube ('+casos.length+' pruebas)');
  process.exit(0);
})();
