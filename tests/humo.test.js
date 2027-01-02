// Prueba de humo: carga index.html en jsdom con una mascota en localStorage y verifica que render() pinta su nombre.
const fs=require('fs'),path=require('path'),assert=require('assert');
const {JSDOM}=require('jsdom');
const raiz=path.join(__dirname,'..');
const html=fs.readFileSync(path.join(raiz,'index.html'),'utf8').replace(/<link[^>]*fonts\.[^>]*>/g,'').replace(/<script[^>]*src=[^>]*><\/script>/g,'');
const dom=new JSDOM(html,{runScripts:'dangerously',url:'https://libreta.test/',beforeParse(w){
  w.localStorage.setItem('libretaMascotas_v1',JSON.stringify({mascotas:[{id:'m1',nombre:'Firulais',especie:'Perro'}]}));
  w.alert=()=>{};
}});
const w=dom.window;
const s=w.document.createElement('script');
s.textContent=fs.readFileSync(path.join(raiz,'nube.js'),'utf8')+'\n'+fs.readFileSync(path.join(raiz,'app.js'),'utf8');
w.document.body.appendChild(s);
assert(w.document.getElementById('app').innerHTML.includes('Firulais'),'render() no pintó el nombre de la mascota');
console.log('OK humo');
