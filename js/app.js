const $=s=>document.querySelector(s),h=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
let D,cart=JSON.parse(localStorage.getItem('es_cart')||'[]'),sel={};
const bs=n=>'Bs '+n,save=()=>{localStorage.setItem('es_cart',JSON.stringify(cart));$('#cnt').textContent=cart.reduce((a,i)=>a+i.n,0)};
const foto=(p,i=0)=>p.imagenes?.[i]?`<img loading="lazy" decoding="async" src="${h(p.imagenes[i])}" alt="${h(p.titulo)}">`:'<div class="ph">👕</div>';
fetch('data/catalogo.json').then(r=>r.json()).then(d=>{D=d;init()});
function init(){
 $('#nom').textContent=D.tienda.nombre;$('#info').textContent=[D.tienda.info,D.tienda.ciudad,D.tienda.horario].filter(Boolean).join(' · ');
 const lg=[...new Set(D.productos.map(p=>p.liga).filter(Boolean))];$('#liga').innerHTML+=lg.map(l=>`<option>${h(l)}</option>`).join('');
 const sl=D.carrusel?.length?D.carrusel:[{titulo:D.tienda.nombre}];
 $('#hero').innerHTML=sl.map((s,i)=>`<div class="sl${i?'':' on'}">${s.img?`<img src="${h(s.img)}" alt="">`:''}<h2>${h(s.titulo)}</h2><p>${h(s.texto)}</p></div>`).join('');
 let k=0;if(sl.length>1)setInterval(()=>{const e=document.querySelectorAll('.sl');e[k].classList.remove('on');k=(k+1)%e.length;e[k].classList.add('on')},4500);
 $('#q').oninput=$('#liga').onchange=draw;draw();save();musica();
 document.addEventListener('click',e=>{if(e.target.hasAttribute('data-x')||e.target.classList.contains('modal'))e.target.closest('.modal').hidden=true});
 $('#btnCar').onclick=carrito;
}
function draw(){const q=$('#q').value.toLowerCase(),l=$('#liga').value;
 $('#grid').innerHTML=D.productos.filter(p=>(!l||p.liga===l)&&p.titulo.toLowerCase().includes(q)).map(p=>`<article class="card" data-id="${p.id}"><div class="ph" style="font-size:0">${foto(p)}</div><div class="t"><h4>${h(p.titulo)}</h4><span class="pr">${bs(p.precio)}</span>${p.stock<=0?' <span class="ag">Agotado</span>':''}</div></article>`).join('')||'<p>Sin resultados</p>';
 document.querySelectorAll('.card').forEach(c=>c.onclick=()=>ver(+c.dataset.id))}
function ver(id){const p=D.productos.find(x=>x.id===id);sel={id,talla:null};
 const n=Math.max(p.imagenes?.length||0,1);
 $('#mbody').innerHTML=`<div class="gal">${Array.from({length:n},(_,i)=>foto(p,i)).join('')}</div><h3>${h(p.titulo)}</h3><p>${h(p.descripcion)}</p><p class="pr">${bs(p.precio)} · ${h(p.temporada)}</p><div class="tallas">${(p.tallas||[]).map(t=>`<button data-t="${h(t)}">${h(t)}</button>`).join('')}</div><button class="btn" id="add">Agregar al pedido</button>`;
 $('#modal').hidden=false;
 document.querySelectorAll('.tallas button').forEach(b=>b.onclick=()=>{document.querySelectorAll('.tallas button').forEach(x=>x.classList.remove('sel'));b.classList.add('sel');sel.talla=b.dataset.t});
 $('#add').onclick=()=>{if(p.tallas?.length&&!sel.talla)return alert('Elige una talla');const f=cart.find(i=>i.id===id&&i.t===sel.talla);f?f.n++:cart.push({id,t:sel.talla,n:1});save();$('#modal').hidden=true}}
function carrito(){const L=cart.map((c,i)=>({c,i,p:D.productos.find(x=>x.id===c.id)})).filter(x=>x.p),tot=L.reduce((a,x)=>a+x.p.precio*x.c.n,0);
 $('#cbody').innerHTML=L.length?L.map(x=>`<div class="it"><span>${x.c.n}× ${h(x.p.titulo)} ${x.c.t?'('+h(x.c.t)+')':''}</span><span>${bs(x.p.precio*x.c.n)} <button class="ib" data-d="${x.i}">✕</button></span></div>`).join('')+`<p><b>Total: ${bs(tot)}</b></p><button class="btn" id="wa">Enviar pedido por WhatsApp</button><p style="color:var(--muted);font-size:.85rem">Sin pagos en línea: te confirmamos disponibilidad por WhatsApp.</p>`:'<p>Tu pedido está vacío.</p>';
 $('#cart').hidden=false;
 document.querySelectorAll('[data-d]').forEach(b=>b.onclick=()=>{cart.splice(+b.dataset.d,1);save();carrito()});
 if(L.length)$('#wa').onclick=()=>{const m=`Hola ${D.tienda.nombre}, quiero pedir:\n`+L.map(x=>`• ${x.c.n}× ${x.p.titulo}${x.c.t?' – Talla '+x.c.t:''} – ${bs(x.p.precio*x.c.n)}`).join('\n')+`\nTotal: ${bs(tot)}\n¿Está disponible?`;open(`https://wa.me/${D.tienda.whatsapp}?text=${encodeURIComponent(m)}`,'_blank')}}
function musica(){const m=D.musica||[];if(!m.length)return;const a=new Audio(),b=$('#btnMus');let i=0;b.hidden=false;a.src=m[0];a.loop=m.length===1;
 a.onended=()=>{i=(i+1)%m.length;a.src=m[i];a.play()};
 b.onclick=()=>{if(a.paused){a.play();b.style.opacity=1}else{a.pause();b.style.opacity=.5}};b.style.opacity=.5}
let ev;addEventListener('beforeinstallprompt',e=>{e.preventDefault();ev=e;$('#btnInst').hidden=false});
$('#btnInst').onclick=async()=>{ev.prompt();await ev.userChoice;$('#btnInst').hidden=true};
if(/iphone|ipad/i.test(navigator.userAgent)&&!navigator.standalone){$('#btnInst').hidden=false;$('#btnInst').onclick=()=>alert('Toca Compartir y «Agregar a pantalla de inicio»')}
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js');
