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
const PERFIL=[{k:'nombre',l:'Nombre',req:1},{k:'especie',l:'Especie',t:'sel',op:['Perro','Gato','Conejo','Ave','Otro'],req:1},{k:'raza',l:'Raza'},{k:'sexo',l:'Sexo',t:'sel',op:['Macho','Hembra']},{k:'nac',l:'Fecha de nacimiento',t:'date'},{k:'color',l:'Color / señas'},{k:'chip',l:'Microchip / placa'},{k:'vet',l:'Veterinario de cabecera (nombre y teléfono)'},{k:'nota',l:'Notas',t:'area'}];

let S=cargar(),vista={id:null,tab:'resumen'};
function cargar(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&Array.isArray(d.mascotas))return d}catch(e){}return{mascotas:[]}}
function guardar(){try{localStorage.setItem(KEY,JSON.stringify(S));return true}catch(e){alert('No hay espacio suficiente en este celular para guardar esto. Borrá algunas fotos o documentos viejos (antes hacé un respaldo).');return false}}
const espacioMB=()=>((localStorage.getItem(KEY)||'').length*2/1048576);
// Achica una imagen a máx. 'max' px y la devuelve como JPEG base64
function achicar(file,max,q){return new Promise((ok,mal)=>{const im=new Image();im.onload=()=>{const z=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*z);c.height=Math.round(im.height*z);const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(im.src);ok(c.toDataURL('image/jpeg',q))};im.onerror=()=>mal();im.src=URL.createObjectURL(file)})}
function verImagen(src){const v=document.createElement('div');v.className='visor';v.innerHTML=`<img src="${src}" alt=""><button>✕ Cerrar</button>`;v.onclick=()=>v.remove();document.body.appendChild(v)}
const masc=()=>S.mascotas.find(m=>m.id===vista.id);

function estado(prox){ // devuelve [clase,texto]
  if(!prox)return null;
  const d=Math.round((new Date(prox+'T00:00:00')-new Date(hoyISO()+'T00:00:00'))/864e5);
  if(d<0)return['t-ro','Vencida hace '+(-d)+' d'];
  if(d<=30)return['t-am',d===0?'Hoy':'En '+d+' d'];
  return['t-ve','En '+d+' d'];
}
function edad(nac){if(!nac)return'';const a=new Date(nac+'T00:00:00'),h=new Date();let m=(h.getFullYear()-a.getFullYear())*12+h.getMonth()-a.getMonth();if(h.getDate()<a.getDate())m--;if(m<0)return'';return m<12?m+' meses':Math.floor(m/12)+' años'+(m%12?' '+m%12+' m':'')}
const avatar=m=>m.foto?`<img class="foto" src="${m.foto}" alt="">`:`<span class="foto">${{Perro:'🐶',Gato:'🐱',Conejo:'🐰',Ave:'🐦'}[m.especie]||'🐾'}</span>`;

function render(){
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
  const m=masc();if(!m){vista.id=null;return render()}
  const tabs=[['resumen','🐾 Resumen','var(--p)'],...Object.entries(SEC).map(([k,s])=>[k,s.n,s.c])];
  app.innerHTML=`<button id="atras" class="noprint">← Mis mascotas</button>
  <div class="card perfil"><div class="perfil-banda"></div>${avatar(m)}<div><h2>${esc(m.nombre)}</h2><small>${esc([m.especie,m.raza,m.sexo,edad(m.nac)].filter(Boolean).join(' · '))}</small></div></div>
  <div class="tabs noprint">${tabs.map(([k,n,c])=>`<button data-t="${k}" style="--c:${c}" class="${vista.tab===k?'act':''}">${n}</button>`).join('')}</div>
  <div id="cont"></div>`;
  document.getElementById('atras').onclick=()=>{vista.id=null;render()};
  app.querySelectorAll('.tabs button').forEach(b=>b.onclick=()=>{vista.tab=b.dataset.t;render()});
  vista.tab==='resumen'?resumen(m):seccion(m,vista.tab);
  const ta=app.querySelector('.tabs .act');if(ta)ta.scrollIntoView({inline:'center',block:'nearest'});
}

function proximos(lista){
  const out=[];
  lista.forEach(m=>Object.entries(SEC).forEach(([k,s])=>(m[k]||[]).forEach(r=>{
    if(r.prox&&!r.hecho)out.push({m,k,r,fecha:r.prox,txt:s.n.replace(/^\S+\s/,'')+': '+(r[s.tit]||'')});
    if(k==='medicamentos'&&r.fin&&r.fin>=hoyISO())out.push({m,k,r,fecha:r.fin,txt:'Termina '+r.nombre});
  })));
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
  <div class="card"><h3 class="tit-sec">📖 Datos</h3>${PERFIL.filter(f=>m[f.k]&&f.k!=='nombre').map(f=>`<div class="reg"><span>${f.l}</span><span>${esc(f.t==='date'?fmtF(m[f.k]):m[f.k])}</span></div>`).join('')}${ult?`<div class="reg"><span>Último peso</span><span>${ult.kg} kg (${fmtF(ult.fecha)})</span></div>`:''}</div>
  <div class="fila noprint" style="justify-content:flex-start"><button id="ed">✏️ Editar datos</button><button id="pr">🖨️ Imprimir / PDF</button><button id="del" class="pel">🗑️ Eliminar mascota</button></div>`;
  document.getElementById('ed').onclick=()=>formPerfil(m);
  document.getElementById('pr').onclick=()=>imprimir(m);
  document.getElementById('del').onclick=()=>{if(confirm('¿Eliminar a '+m.nombre+' y todos sus registros? Hacé un respaldo antes.')){S.mascotas=S.mascotas.filter(x=>x!==m);guardar();vista.id=null;render()}};
}
function seccion(m,k){
  const s=SEC[k],c=document.getElementById('cont');
  const regs=(m[k]||[]).slice().sort((a,b)=>(b[s.orden]||'')<(a[s.orden]||'')?-1:1);
  c.innerHTML=`<div class="fila noprint" style="justify-content:space-between"><h3 class="tit-sec" style="--c:${s.c}">${s.n}</h3><button class="pri" id="add" style="background:${s.c};border-color:${s.c}">+ Agregar</button></div>
  ${k==='peso'&&regs.length>1?'<div class="card"><canvas id="gr" width="700" height="280"></canvas></div>':''}
  <div class="card sec" style="--c:${s.c}">${regs.length?regs.map(r=>{const e=r.prox&&!r.hecho?estado(r.prox):null;return`<div class="reg"><div><b>${esc(r[s.tit])}${s.suf||''}</b> <small style="display:inline">${fmtF(r[s.orden])}</small>
  ${s.campos.filter(f=>!['nota'].includes(f.k)&&f.k!==s.tit&&f.k!==s.orden&&r[f.k]).map(f=>`<small>${f.l}: ${esc(f.t==='date'?fmtF(r[f.k]):r[f.k])}</small>`).join('')}
  ${r.nota?`<small>📝 ${esc(r.nota)}</small>`:''}${r.imgs&&r.imgs.length?`<div class="minis">${r.imgs.map((im,i)=>`<img src="${im}" data-ver="${r.id}:${i}" alt="">`).join('')}</div>`:''}${e?`<span class="tag ${e[0]}">${e[1]}</span>`:''}</div>
  <div class="noprint" style="white-space:nowrap"><button data-e="${r.id}">✏️</button> <button class="pel" data-d="${r.id}">🗑️</button></div></div>`}).join(''):'<div class="vacio">Sin registros todavía.</div>'}</div>`;
  document.getElementById('add').onclick=()=>formReg(m,k);
  c.querySelectorAll('[data-ver]').forEach(im=>im.onclick=()=>verImagen(im.src));
  if(s.imgs)c.insertAdjacentHTML('beforeend',`<p class="espacio">Espacio usado en este celular: ${espacioMB().toFixed(1)} MB de unos 5 MB.</p>`);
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
  const pintar=()=>{const p=document.getElementById('prev');if(!p)return;p.innerHTML=imgs.map((im,i)=>`<span class="mini-ed"><img src="${im}" alt=""><button data-q="${i}" title="Quitar">✕</button></span>`).join('');p.querySelectorAll('[data-q]').forEach(b=>b.onclick=()=>{imgs.splice(+b.dataset.q,1);pintar()})};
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
document.getElementById('btnExport').onclick=()=>{
  const b=new Blob([JSON.stringify(S,null,1)],{type:'application/json'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download='libreta-mascotas-'+hoyISO()+'.json';a.click();
};
document.getElementById('btnImport').onclick=()=>document.getElementById('fileImport').click();
document.getElementById('fileImport').onchange=e=>{
  const f=e.target.files[0];if(!f)return;const r=new FileReader();
  r.onload=()=>{try{const d=JSON.parse(r.result);if(!Array.isArray(d.mascotas))throw 0;
    if(confirm('Esto REEMPLAZA los datos de este dispositivo. ¿Continuar?')){S=d;guardar();vista={id:null,tab:'resumen'};render()}}catch(x){alert('Archivo no válido')}};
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
portada();
document.getElementById('modal').onclick=e=>{if(e.target.id==='modal')cerrar()};
render();
