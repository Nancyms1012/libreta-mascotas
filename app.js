'use strict';
const KEY='libretaMascotas_v1';
const hoyISO=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const fmtF=s=>{if(!s)return'';const[a,m,d]=s.split('-');return d+'/'+m+'/'+a};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,6);

// Secciones: campos {k,l,t(type),req}; "prox" = campo de próxima fecha (genera aviso)
const SEC={
 vacunas:{c:'#5b8def',n:'💉 Vacunas',campos:[{k:'nombre',l:'Vacuna',req:1},{k:'fecha',l:'Fecha aplicada',t:'date',req:1},{k:'prox',l:'Próxima dosis',t:'date'},{k:'lote',l:'Lote'},{k:'vet',l:'Veterinario'},{k:'nota',l:'Notas',t:'area'}],orden:'fecha',tit:'nombre'},
 desparasitacion:{c:'#3fb68b',n:'🪱 Desparasitación',campos:[{k:'tipo',l:'Tipo',t:'sel',op:['Interna','Externa (pulgas/garrapatas)','Ambas'],req:1},{k:'producto',l:'Producto',req:1},{k:'fecha',l:'Fecha',t:'date',req:1},{k:'prox',l:'Próxima',t:'date'},{k:'nota',l:'Notas',t:'area'}],orden:'fecha',tit:'producto'},
 peso:{c:'#f0a030',n:'⚖️ Peso',campos:[{k:'fecha',l:'Fecha',t:'date',req:1},{k:'kg',l:'Peso (kg)',t:'num',req:1},{k:'nota',l:'Notas',t:'area'}],orden:'fecha',tit:'kg',suf:' kg'},
 citas:{c:'#e0607e',n:'🩺 Citas y consultas',campos:[{k:'fecha',l:'Fecha',t:'date',req:1},{k:'motivo',l:'Motivo',req:1},{k:'diag',l:'Diagnóstico'},{k:'trat',l:'Tratamiento',t:'area'},{k:'vet',l:'Veterinario / clínica'},{k:'costo',l:'Costo (₡)',t:'num'},{k:'prox',l:'Próxima cita / control',t:'date'}],orden:'fecha',tit:'motivo'},
 medicamentos:{c:'#9b6ee0',n:'💊 Medicamentos',campos:[{k:'nombre',l:'Medicamento',req:1},{k:'dosis',l:'Dosis y horario'},{k:'inicio',l:'Inicio',t:'date',req:1},{k:'fin',l:'Fin',t:'date'},{k:'motivo',l:'Para qué'},{k:'nota',l:'Notas',t:'area'}],orden:'inicio',tit:'nombre'},
 documentos:{c:'#3a9bb5',n:'📎 Documentos y fotos',imgs:1,campos:[{k:'titulo',l:'Título',req:1},{k:'tipo',l:'Tipo',t:'sel',op:['Receta','Examen','Carnet de vacunas','Foto','Otro']},{k:'fecha',l:'Fecha',t:'date',req:1},{k:'nota',l:'Notas',t:'area'}],orden:'fecha',tit:'titulo'},
 salud:{c:'#e07b4f',n:'📋 Alergias y cirugías',campos:[{k:'tipo',l:'Tipo',t:'sel',op:['Alergia','Enfermedad','Cirugía','Esterilización','Otro'],req:1},{k:'desc',l:'Descripción',req:1},{k:'fecha',l:'Fecha',t:'date'},{k:'nota',l:'Notas',t:'area'}],orden:'fecha',tit:'desc'}
};
const PERFIL=[{k:'nombre',l:'Nombre',req:1},{k:'especie',l:'Especie',t:'sel',op:['Perro','Gato','Conejo','Ave','Otro'],req:1},{k:'raza',l:'Raza'},{k:'sexo',l:'Sexo',t:'sel',op:['Macho','Hembra']},{k:'nac',l:'Fecha de nacimiento',t:'date'},{k:'tam',l:'Tamaño de adulto (solo perros)',t:'sel',op:['Pequeño (menos de 10 kg)','Mediano (10 a 20 kg)','Grande (20 a 40 kg)','Gigante (más de 40 kg)']},{k:'castrado',l:'¿Está castrado/a?',t:'sel',op:['Sí','No','No sé']},{k:'fcast',l:'Fecha de castración',t:'date'},{k:'sangre',l:'Tipo de sangre',t:'sel',op:['Perro: DEA 1.1 positivo','Perro: DEA 1.1 negativo','Gato: A','Gato: B','Gato: AB','Otro','No se sabe']},{k:'cronicas',l:'Condiciones permanentes (ej. diabetes, epilepsia)',t:'area'},{k:'color',l:'Color / señas'},{k:'chip',l:'Microchip / placa'},{k:'vet',l:'Veterinario de cabecera (nombre y teléfono)'},{k:'nota',l:'Notas',t:'area'}];

let S=cargar(),vista={id:null,tab:'resumen'};
function cargar(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&Array.isArray(d.mascotas))return d}catch(e){}return{mascotas:[]}}
function persistir(){try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch(e){return false}}
function guardar(){if(persistir()){if(window.NUBE)NUBE.cambio();return true}alert('No hay espacio suficiente en este celular para guardar esto. Borrá algunas fotos o documentos viejos (antes hacé un respaldo).');return false}
const ia=ref=>window.NUBE?NUBE.imgAttr(ref):'src="'+esc(ref)+'"';
const espacioMB=()=>((localStorage.getItem(KEY)||'').length*2/1048576);
// Achica una imagen a máx. 'max' px y la devuelve como JPEG base64
function achicar(file,max,q){return new Promise((ok,mal)=>{const im=new Image();im.onload=()=>{const z=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*z);c.height=Math.round(im.height*z);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(im.src);ok(c.toDataURL('image/jpeg',q))};im.onerror=()=>mal();im.src=URL.createObjectURL(file)})}
function verImagen(src){if(!src)return;const v=document.createElement('div');v.className='visor';v.innerHTML=`<img src="${src}" alt=""><button>✕ Cerrar</button>`;v.onclick=()=>v.remove();document.body.appendChild(v)}
const masc=()=>S.mascotas.find(m=>m.id===vista.id);

function estado(prox){ // devuelve [clase,texto]
  if(!prox)return null;
  const d=Math.round((new Date(prox+'T00:00:00')-new Date(hoyISO()+'T00:00:00'))/864e5);
  if(d<0)return['t-ro','Vencida hace '+(-d)+' d'];
  if(d<=30)return['t-am',d===0?'Hoy':'En '+d+' d'];
  return['t-ve','En '+d+' d'];
}
function meses(nac){if(!nac)return null;const a=new Date(nac+'T00:00:00'),h=new Date();let m=(h.getFullYear()-a.getFullYear())*12+h.getMonth()-a.getMonth();if(h.getDate()<a.getDate())m--;return m}
function sumarMeses(iso,n){const d=new Date(iso+'T00:00:00');d.setMonth(d.getMonth()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
// Guía general de edad para castrar (AAHA 2019 para perros, "Feline Fix by Five" para gatos). Devuelve [min,max,texto] en meses o null
function guiaCast(m){
  const hem=m.sexo==='Hembra',t=m.tam||'';
  if(m.especie==='Gato')return[4,5,'Gatos: entre los 4 y 5 meses, antes del primer celo.'];
  if(m.especie==='Conejo')return[4,6,'Conejos: entre los 4 y 6 meses.'];
  if(m.especie==='Perro'){
    if(!t)return null;
    if(t.startsWith('Pequeño')||t.startsWith('Mediano'))return[5,6,'Perros de menos de 20 kg: alrededor de los 5 a 6 meses'+(hem?', idealmente antes del primer celo.':'.')];
    if(t.startsWith('Grande'))return hem?[5,15,'Perras grandes: entre 5 y 15 meses; el momento depende de su salud, conviene decidirlo con el veterinario.']:[9,15,'Perros grandes: cuando terminan de crecer, entre 9 y 15 meses.'];
    return hem?[12,18,'Perras gigantes: entre 12 y 18 meses, según indique el veterinario.']:[12,18,'Perros gigantes: cuando terminan de crecer, entre 12 y 18 meses.'];
  }
  return null;
}
function tarjetaCast(m){
  if(m.castrado==='Sí')return`<div class="card cast ok"><h3 class="tit-sec">✂️ Castración</h3><p>✅ ${esc(m.nombre)} ya está ${m.sexo==='Hembra'?'castrada':'castrado'}${m.fcast?' desde el '+fmtF(m.fcast):''}.</p></div>`;
  const g=guiaCast(m),e=meses(m.nac);let msg='';
  if(m.especie==='Perro'&&!m.tam)msg='Para sugerirte una edad, indicá el <b>tamaño de adulto</b> en “Editar datos” (en perros depende del tamaño).';
  else if(!g)msg='Para esta especie no hay una edad general: consultalo con el veterinario.';
  else{
    msg=`<b>Edad sugerida:</b> ${g[2]}`;
    if(e==null)msg+='<br>Agregá la fecha de nacimiento para calcular cuándo le toca.';
    else if(e<g[0])msg+=`<br>📅 Tiene ${e} ${e===1?'mes':'meses'}. Le tocaría a partir del <b>${fmtF(sumarMeses(m.nac,g[0]))}</b>.`;
    else if(e<=g[1])msg+=`<br>🟢 Tiene ${e} meses: <b>ya está en la edad sugerida</b>. Buen momento para hablarlo con el veterinario.`;
    else msg+=`<br>🟠 Ya pasó la edad sugerida, pero se puede castrar a cualquier edad. Consultalo con el veterinario.`;
  }
  return`<div class="card cast"><h3 class="tit-sec">✂️ Castración</h3><p>${m.castrado==='No'?'Todavía no está castrado/a.':'No se ha indicado si está castrado/a.'}</p><p>${msg}</p><button class="noprint" id="guia">ℹ️ Ver edades sugeridas</button></div>`;
}
function verGuia(){abrir(`<h3>✂️ Edades sugeridas para castrar</h3>
<table class="tabla"><tr><th>Mascota</th><th>Edad sugerida</th></tr>
<tr><td>🐱 Gatos (machos y hembras)</td><td>4 a 5 meses</td></tr>
<tr><td>🐶 Perros de menos de 20 kg</td><td>5 a 6 meses (hembras antes del 1er celo)</td></tr>
<tr><td>🐶 Perros grandes (20 a 40 kg), machos</td><td>9 a 15 meses</td></tr>
<tr><td>🐶 Perras grandes (20 a 40 kg)</td><td>5 a 15 meses, según el veterinario</td></tr>
<tr><td>🐶 Gigantes (más de 40 kg)</td><td>12 a 18 meses</td></tr>
<tr><td>🐰 Conejos</td><td>4 a 6 meses</td></tr></table>
<p class="espacio">Guía general basada en las recomendaciones de la AAHA (2019) para perros y la campaña “Feline Fix by Five” para gatos. La decisión final siempre es con tu veterinario.</p>
<div class="fila"><button id="c">Cerrar</button></div>`);document.getElementById('c').onclick=cerrar}
function edad(nac){if(!nac)return'';const a=new Date(nac+'T00:00:00'),h=new Date();let m=(h.getFullYear()-a.getFullYear())*12+h.getMonth()-a.getMonth();if(h.getDate()<a.getDate())m--;if(m<0)return'';return m<12?m+' meses':Math.floor(m/12)+' años'+(m%12?' '+m%12+' m':'')}
const avatar=m=>m.foto?`<img class="foto" ${ia(m.foto)} alt="">`:`<span class="foto">${{Perro:'🐶',Gato:'🐱',Conejo:'🐰',Ave:'🐦'}[m.especie]||'🐾'}</span>`;

function render(){pintarVista();if(window.NUBE)NUBE.hidratar(document)}
function pintarVista(){
  const app=document.getElementById('app');
  if(!vista.id){
    const prox=proximos(S.mascotas);
    app.innerHTML=`<div class="fila noprint" style="justify-content:space-between"><h2 class="tit-sec">Mis mascotas</h2><button class="pri" id="nueva">+ Agregar mascota</button></div>
    ${S.mascotas.length?`<div class="grid">${S.mascotas.map(m=>`<div class="card mascota" data-id="${m.id}">${avatar(m)}<div><b>${esc(m.nombre)}</b></div><small>${esc(m.especie||'')} ${edad(m.nac)?'· '+edad(m.nac):''}</small></div>`).join('')}</div>`:'<div class="vacio">Todavía no hay mascotas. Tocá “Agregar mascota”.</div>'}
    <h3 class="tit-sec">📅 Próximos pendientes</h3>${listaProx(prox,true)}`;
    document.getElementById('nueva').onclick=()=>formPerfil();
    app.querySelectorAll('.mascota').forEach(e=>e.onclick=()=>{vista={id:e.dataset.id,tab:'resumen'};render()});
    return;
  }
  const m=masc();if(!m){vista.id=null;return pintarVista()}
  const tabs=[['resumen','🐾 Resumen','var(--p)'],['historial','📜 Historial médico','#6b7a8f'],...Object.entries(SEC).map(([k,s])=>[k,s.n,s.c])];
  app.innerHTML=`<button id="atras" class="noprint">← Mis mascotas</button>
  <div class="card perfil"><div class="perfil-banda"></div>${avatar(m)}<div><h2>${esc(m.nombre)}</h2><small>${esc([m.especie,m.raza,m.sexo,edad(m.nac)].filter(Boolean).join(' · '))}</small></div></div>
  <div class="tabs noprint">${tabs.map(([k,n,c])=>`<button data-t="${k}" style="--c:${c}" class="${vista.tab===k?'act':''}">${n}</button>`).join('')}</div>
  <div id="cont"></div>`;
  document.getElementById('atras').onclick=()=>{vista.id=null;render()};
  app.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{vista.tab=b.dataset.t;render()});
  vista.tab==='resumen'?resumen(m):vista.tab==='historial'?historial(m):seccion(m,vista.tab);
  const ta=app.querySelector('.tabs .act');if(ta)ta.scrollIntoView({inline:'center',block:'nearest'});
}

function proximos(lista){
  const out=[];
  lista.forEach(m=>Object.entries(SEC).forEach(([k,s])=>(m[k]||[]).forEach(r=>{
    if(r.prox&&!r.hecho)out.push({m,k,r,fecha:r.prox,txt:s.n.replace(/^\S+\s/,'')+': '+(r[s.tit]||'')});
    if(k==='medicamentos'&&r.fin&&r.fin>=hoyISO())out.push({m,k,r,fecha:r.fin,txt:'Termina '+r.nombre});
  })));
  lista.forEach(m=>{if(m.castrado==='Sí'||!m.nac)return;const g=guiaCast(m);if(!g)return;const e=meses(m.nac);if(e>g[1])return;out.push({m,k:'cast',fecha:sumarMeses(m.nac,g[0]),txt:'Castración sugerida'})});
  return out.sort((a,b)=>a.fecha<b.fecha?-1:1);
}
function listaProx(p,conNombre){
  if(!p.length)return'<div class="vacio">Sin pendientes registrados.</div>';
  return`<div class="card">${p.map(x=>{const e=estado(x.fecha);return`<div class="reg"><div>${conNombre?`<b>${esc(x.m.nombre)}</b> · `:''}${esc(x.txt)}<small>${fmtF(x.fecha)}</small></div><span class="tag ${e[0]}">${e[1]}</span></div>`}).join('')}</div>`;
}
function resumen(m){
  const c=document.getElementById('cont');
  const pesos=(m.peso||[]).slice().sort((a,b)=>a.fecha<b.fecha?-1:1);
  const ult=pesos[pesos.length-1];
  c.innerHTML=`<h3 class="tit-sec">📅 Próximos pendientes</h3>${listaProx(proximos([m]),false)}
  ${fichaMedica(m)}${tarjetaCast(m)}
  <div class="card"><h3 class="tit-sec">📖 Datos</h3>${PERFIL.filter(f=>m[f.k]&&!['nombre','castrado','fcast','sangre','cronicas'].includes(f.k)).map(f=>`<div class="reg"><span>${f.l}</span><span>${esc(f.t==='date'?fmtF(m[f.k]):m[f.k])}</span></div>`).join('')}</div>
  <div class="fila noprint" style="justify-content:flex-start"><button id="ed">✏️ Editar datos</button><button id="pr">🖨️ Imprimir / PDF</button><button id="del" class="pel">🗑️ Eliminar mascota</button></div>`;
  document.getElementById('ed').onclick=()=>formPerfil(m);
  const bg=document.getElementById('guia');if(bg)bg.onclick=verGuia;
  document.getElementById('pr').onclick=()=>imprimir(m);
  document.getElementById('del').onclick=()=>{if(confirm('¿Eliminar a '+m.nombre+' y todos sus registros? Hacé un respaldo antes.')){S.mascotas=S.mascotas.filter(x=>x!==m);guardar();vista.id=null;render()}};
}
function fichaMedica(m){
  const h=hoyISO(),sal=m.salud||[];
  const de=t=>sal.filter(r=>r.tipo===t).map(r=>esc(r.desc)).join(', ');
  const meds=(m.medicamentos||[]).filter(r=>!r.fin||r.fin>=h).map(r=>esc(r.nombre)+(r.dosis?' ('+esc(r.dosis)+')':'')).join(', ');
  const pesos=(m.peso||[]).slice().sort((a,b)=>a.fecha<b.fecha?-1:1),ult=pesos[pesos.length-1];
  const f=(l,v,alerta)=>`<div class="reg"><span>${l}</span><span class="${alerta&&v?'alerta':''}">${v||'<span class="mut">—</span>'}</span></div>`;
  return`<div class="card ficha"><h3 class="tit-sec">🩺 Ficha médica</h3>
  ${f('Tipo de sangre',esc(m.sangre||''))}
  ${f('Castrado/a',esc(m.castrado||'')+(m.castrado==='Sí'&&m.fcast?' ('+fmtF(m.fcast)+')':''))}
  ${f('⚠️ Alergias',de('Alergia'),1)}
  ${f('Condiciones permanentes',esc(m.cronicas||''))}
  ${f('Enfermedades registradas',de('Enfermedad'))}
  ${f('Medicamentos actuales',meds)}
  ${f('Último peso',ult?ult.kg+' kg ('+fmtF(ult.fecha)+')':'')}
  <small class="mut">Tipo de sangre, castración y condiciones se editan en “Editar datos”. Alergias y enfermedades, en la pestaña 📋.</small></div>`;
}
function historial(m){
  const c=document.getElementById('cont'),it=[];
  Object.entries(SEC).forEach(([k,s])=>(m[k]||[]).forEach(r=>{const fe=r[s.orden];if(fe)it.push({k,s,r,fe})}));
  if(m.castrado==='Sí'&&m.fcast)it.push({k:'cast',s:{c:'#e07b4f',n:'✂️ Castración'},r:{},fe:m.fcast,tit:'Castración'});
  it.sort((a,b)=>a.fe<b.fe?1:-1);
  let año='';
  c.innerHTML=`<h3 class="tit-sec">📜 Historial médico</h3><p class="mut" style="margin-top:0">Todo lo registrado, del más reciente al más antiguo.</p>
  ${it.length?`<div class="card linea">${it.map(x=>{const a=x.fe.slice(0,4);const cab=a!==año?`<div class="anio">${año=a}</div>`:'';
    const det=x.tit?'':x.s.campos.filter(f=>f.k!==x.s.tit&&f.k!==x.s.orden&&x.r[f.k]&&f.k!=='nota').map(f=>`${f.l}: ${esc(f.t==='date'?fmtF(x.r[f.k]):x.r[f.k])}`).join(' · ');
    return cab+`<div class="ev" style="--c:${x.s.c}"><div class="punto"></div><div><small>${fmtF(x.fe)} · ${x.s.n}</small><b>${esc(x.tit||x.r[x.s.tit])}${x.s.suf||''}</b>${det?`<small>${det}</small>`:''}${x.r.nota?`<small>📝 ${esc(x.r.nota)}</small>`:''}</div></div>`}).join('')}</div>`:'<div class="card vacio">Todavía no hay registros.</div>'}
  <div class="fila noprint" style="justify-content:flex-start"><button id="pr">🖨️ Imprimir / PDF</button></div>`;
  document.getElementById('pr').onclick=imprimir;
}
function seccion(m,k){
  const s=SEC[k],c=document.getElementById('cont');
  const regs=(m[k]||[]).slice().sort((a,b)=>(b[s.orden]||'')<(a[s.orden]||'')?-1:1);
  c.innerHTML=`<div class="fila noprint" style="justify-content:space-between"><h3 class="tit-sec" style="--c:${s.c}">${s.n}</h3><button class="pri" id="add" style="background:${s.c};border-color:${s.c}">+ Agregar</button></div>
  ${k==='peso'&&regs.length>1?'<div class="card"><canvas id="gr" width="700" height="280"></canvas></div>':''}
  <div class="card sec" style="--c:${s.c}">${regs.length?regs.map(r=>{const e=r.prox&&!r.hecho?estado(r.prox):null;return`<div class="reg"><div><b>${esc(r[s.tit])}${s.suf||''}</b> <small style="display:inline">${fmtF(r[s.orden])}</small>
  ${s.campos.filter(f=>!['nota'].includes(f.k)&&f.k!==s.tit&&f.k!==s.orden&&r[f.k]).map(f=>`<small>${f.l}: ${esc(f.t==='date'?fmtF(r[f.k]):r[f.k])}</small>`).join('')}
  ${r.nota?`<small>📝 ${esc(r.nota)}</small>`:''}${r.imgs&&r.imgs.length?`<div class="minis">${r.imgs.map((im,i)=>`<img ${ia(im)} data-ver="${r.id}:${i}" alt="">`).join('')}</div>`:''}${e?`<span class="tag ${e[0]}">${e[1]}</span>`:''}</div>
  <div class="noprint" style="white-space:nowrap"><button data-e="${r.id}">✏️</button> <button class="pel" data-d="${r.id}">🗑️</button></div></div>`}).join(''):'<div class="vacio">Sin registros todavía.</div>'}</div>`;
  document.getElementById('add').onclick=()=>formReg(m,k);
  c.querySelectorAll('[data-ver]').forEach(im=>im.onclick=()=>{if(!im.dataset.sb||im.dataset.ok)verImagen(im.src)});
  if(s.imgs)c.insertAdjacentHTML('beforeend',`<p class="espacio">${window.NUBE&&NUBE.activa()?'Tus fotos se guardan en la nube. Espacio usado en este celular: '+espacioMB().toFixed(1)+' MB.':'Espacio usado en este celular: '+espacioMB().toFixed(1)+' MB de unos 5 MB.'}</p>`);
  c.querySelectorAll('[data-e]').forEach(b=>b.onclick=()=>formReg(m,k,m[k].find(r=>r.id===b.dataset.e)));
  c.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{if(confirm('¿Eliminar este registro?')){m[k]=m[k].filter(r=>r.id!==b.dataset.d);guardar();render()}});
  if(k==='peso')grafica(regs.slice().reverse());
}
function grafica(p){
  const cv=document.getElementById('gr');if(!cv)return;const g=cv.getContext('2d'),W=cv.width,H=cv.height,pd=36;
  const v=p.map(x=>+x.kg),mn=Math.min(...v),mx=Math.max(...v),r=(mx-mn)||1;
  g.clearRect(0,0,W,H);const pc=getComputedStyle(document.documentElement).getPropertyValue('--p').trim();g.strokeStyle=pc;g.fillStyle=pc;g.lineWidth=3;g.font='13px sans-serif';g.beginPath();
  p.forEach((x,i)=>{const X=pd+i*(W-2*pd)/(p.length-1),Y=H-pd-(v[i]-mn)/r*(H-2*pd);i?g.lineTo(X,Y):g.moveTo(X,Y)});g.stroke();
  p.forEach((x,i)=>{const X=pd+i*(W-2*pd)/(p.length-1),Y=H-pd-(v[i]-mn)/r*(H-2*pd);g.beginPath();g.arc(X,Y,4,0,7);g.fill();g.fillText(v[i],X-8,Y-8);if(i===0||i===p.length-1)g.fillText(fmtF(x.fecha).slice(0,5),X-14,H-10)});
}

// Formularios
function campoHTML(f,val){
  const v=esc(val??'');const id='f_'+f.k;
  if(f.t==='area')return`<label>${f.l}<textarea id="${id}" rows="2">${v}</textarea></label>`;
  if(f.t==='sel')return`<label>${f.l}<select id="${id}"><option value=""></option>${f.op.map(o=>`<option ${o===val?'selected':''}>${o}</option>`).join('')}</select></label>`;
  const t=f.t==='date'?'date':f.t==='num'?'number" step="any" inputmode="decimal':'text';
  return`<label>${f.l}${f.req?' *':''}<input id="${id}" type="${t}" value="${v}"></label>`;
}
function abrir(html){const m=document.getElementById('modal');document.getElementById('modalBox').innerHTML=html;m.hidden=false}
function cerrar(){document.getElementById('modal').hidden=true}
function leer(campos){const o={};for(const f of campos){o[f.k]=document.getElementById('f_'+f.k).value.trim();if(f.req&&!o[f.k]){alert('Falta: '+f.l);return null}}return o}
function formReg(m,k,r){
  const s=SEC[k],ed=!!r;r=r||{};
  let imgs=(r.imgs||[]).slice();
  abrir(`<h3>${s.n}</h3>${s.campos.map(f=>campoHTML(f,r[f.k]??(f.t==='date'&&f.req?hoyISO():''))).join('')}
  ${s.imgs?`<label>Fotos (podés elegir varias o tomarlas con la cámara)<input id="fimgs" type="file" accept="image/*" multiple></label><div class="minis" id="prev"></div><small class="espacio" id="cargando"></small>`:''}
  <div class="fila"><button id="c">Cancelar</button><button class="pri" id="g">Guardar</button></div>`);
  const pintar=()=>{const p=document.getElementById('prev');if(!p)return;p.innerHTML=imgs.map((im,i)=>`<span class="mini-ed"><img ${ia(im)} alt=""><button data-q="${i}" title="Quitar">✕</button></span>`).join('');p.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{imgs.splice(+b.dataset.q,1);pintar()});if(window.NUBE)NUBE.hidratar(p)};
  if(s.imgs){pintar();document.getElementById('fimgs').onchange=async e=>{const fs=[...e.target.files];const cg=document.getElementById('cargando');cg.textContent='Preparando fotos...';
    for(const f of fs){try{imgs.push(await achicar(f,1400,.72))}catch(x){alert('No se pudo leer '+f.name+'. Solo se aceptan fotos o imágenes.')}}cg.textContent='';e.target.value='';pintar()}}
  document.getElementById('c').onclick=cerrar;
  document.getElementById('g').onclick=()=>{const o=leer(s.campos);if(!o)return;if(s.imgs)o.imgs=imgs;
    m[k]=m[k]||[];let antes=null,nuevo=null;if(ed){antes={...r};Object.assign(r,o)}else{nuevo={id:uid(),...o};m[k].push(nuevo)}
    if(!guardar()){if(ed){Object.keys(r).forEach(x=>delete r[x]);Object.assign(r,antes)}else m[k].pop();return}cerrar();render()};
}
function formPerfil(m){
  const nuevo=!m;m=m||{};let foto=m.foto||'';
  abrir(`<h3>${nuevo?'Nueva mascota':'Editar datos'}</h3><label>Foto<input id="foto" type="file" accept="image/*"></label>${PERFIL.map(f=>campoHTML(f,m[f.k])).join('')}
  <div class="fila"><button id="c">Cancelar</button><button class="pri" id="g">Guardar</button></div>`);
  document.getElementById('foto').onchange=async e=>{const fl=e.target.files[0];if(!fl)return;try{foto=await achicar(fl,300,.8)}catch(x){alert('No se pudo leer la imagen')}};
  document.getElementById('c').onclick=cerrar;
  document.getElementById('g').onclick=()=>{const o=leer(PERFIL);if(!o)return;o.foto=foto;
    if(nuevo){const n={id:uid(),...o};S.mascotas.push(n);vista={id:n.id,tab:'resumen'}}else Object.assign(m,o);guardar();cerrar();render()};
}

function imprimir(){window.print()}

// Respaldo
document.getElementById('btnExport').onclick=async()=>{
  let d=S;
  if(window.NUBE){const x=await NUBE.respaldo(S);d=x.datos;if(x.faltan&&!confirm(x.faltan+' fotos no se pudieron incluir en el respaldo (no hay internet y no están guardadas en este celular). ¿Descargar igual? Esas fotos quedarán solo como referencia a la nube.'))return}
  const b=new Blob([JSON.stringify(d,null,1)],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download='libreta-mascotas-'+hoyISO()+'.json';a.click();
};
document.getElementById('btnImport').onclick=()=>document.getElementById('fileImport').click();
document.getElementById('fileImport').onchange=e=>{
  const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const d=JSON.parse(r.result);if(!Array.isArray(d.mascotas))throw 0;
    if(confirm('Esto REEMPLAZA los datos de este dispositivo'+(window.NUBE&&NUBE.activa()?' y también lo que tenés en la nube':'')+'. ¿Continuar?')){S=d;guardar();vista={id:null,tab:'resumen'};render()}}catch(x){alert('Archivo no válido')}};
  r.readAsText(f);e.target.value='';
};
const TEMAS={menta:['Menta','#2f8f83'],rosa:['Rosa','#d9668f'],lavanda:['Lavanda','#8a6cd1'],cielo:['Cielo','#3c8dd6'],durazno:['Durazno','#e07b4f'],cafe:['Café','#8c6a4f']};
function aplicarTema(t){document.documentElement.dataset.tema=TEMAS[t]?t:'menta'}
aplicarTema(localStorage.getItem(KEY+'_tema'));
document.getElementById('btnTema').onclick=()=>{
  abrir(`<h3>🎨 Elegí los colores</h3><div class="temas">${Object.entries(TEMAS).map(([k,[n,c]])=>`<button data-tm="${k}" style="--c:${c}"><span></span>${n}</button>`).join('')}</div><div class="fila"><button id="c">Listo</button></div>`);
  document.querySelectorAll('[data-tm]').forEach(b=>b.onclick=()=>{localStorage.setItem(KEY+'_tema',b.dataset.tm);aplicarTema(b.dataset.tm)});
  document.getElementById('c').onclick=cerrar;
};
function portada(){
  if(sessionStorage.getItem('lm_portada'))return;
  const p=document.createElement('div');p.id='portada';
  const fotos=S.mascotas.slice(0,5).map(avatar).join('');
  p.innerHTML=`<div class="libro"><div class="tapa"><div class="lomo"></div>
    <div class="tapa-in"><div class="sello">🐾</div><p class="pre">Mi</p><h2>Libreta de<br>Mascotas</h2><p class="sub">Salud · Vacunas · Recuerdos</p>
    ${fotos?`<div class="tapa-fotos">${fotos}</div>`:''}<button class="pri">📖 Abrir libreta</button></div></div></div>`;
  document.body.appendChild(p);
  const ab=()=>{sessionStorage.setItem('lm_portada',1);p.classList.add('abrir');setTimeout(()=>p.remove(),750)};
  p.querySelector('button').onclick=ab;p.querySelector('.tapa').onclick=ab;
}
// portada(); // desactivada a pedido de Nancy (no la convenció); se puede reactivar
document.getElementById('modal').onclick=e=>{if(e.target.id==='modal')cerrar()};
render();
if(window.NUBE)NUBE.iniciar({leer:()=>S,poner:d=>{S=d;persistir();render()},persistir,abrir,cerrar,ocupado:()=>!document.getElementById('modal').hidden&&!document.querySelector('#modalBox .nube-panel'),render});
