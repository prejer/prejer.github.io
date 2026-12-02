{
const M=window.MAPA;
const T=M.T.map(([id,d,n,s,t])=>({id,d,n,s,t,kind:'t'}));
const P=M.P.map(([id,n])=>({id,n,kind:'p'}));
const L=M.L.map(([t,p,x,m])=>({t,p,x,m:!!m}));
const tBy=Object.fromEntries(T.map(t=>[t.id,t])),pBy=Object.fromEntries(P.map(p=>[p.id,p]));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DZ=['Wszystkie',...new Set(T.map(t=>t.d))];
const HUE={Mechanika:'#7fb6ff',Drgania:'#b48cff',Ogólne:'#9fe0c0',EM:'#ff8fc7',Fale:'#6fe3ff',Ciepło:'#ff9f6b'};
let filt='Wszystkie',sel=null;
document.getElementById('stat').textContent=`${T.length} trików · ${P.length} zadań · ${L.length} połączeń · aktualizacja ${M.updated}`;

const svg=d3.select('#map'),root=svg.append('g');
const gL=root.append('g'),gN=root.append('g');
let curK=1;
const fs=d=>(d.kind==='t'?17:13.5)/Math.min(1,Math.pow(curK,.65));
const zoom=d3.zoom().scaleExtent([.25,3]).on('zoom',e=>{root.attr('transform',e.transform);curK=e.transform.k;if(nSel)nSel.select('text').attr('font-size',fs).attr('dy',d=>d.kind==='t'?-(12+d.deg*1.4)-fs(d)*.15:fs(d)*1.25)});
svg.call(zoom).on('dblclick.zoom',null);
svg.on('click',e=>{if(e.target===svg.node()){sel=null;paint();drawer()}});

let sim,nodes,links,lSel,nSel;
function build(){
  const ts=T.filter(t=>filt==='Wszystkie'||t.d===filt),tid=new Set(ts.map(t=>t.id));
  const ls=L.filter(l=>tid.has(l.t)),pid=new Set(ls.map(l=>l.p));
  const deg={};ls.forEach(l=>{deg[l.t]=(deg[l.t]||0)+1;deg[l.p]=(deg[l.p]||0)+1});
  const old=Object.fromEntries((nodes||[]).map(n=>[n.id,n]));
  nodes=[...ts,...P.filter(p=>pid.has(p.id))].map(n=>({...n,deg:deg[n.id]||1,x:old[n.id]?.x,y:old[n.id]?.y}));
  links=ls.map(l=>({...l,source:l.t,target:l.p}));
  const W=innerWidth,H=innerHeight;
  lSel=gL.selectAll('path').data(links,d=>d.t+'|'+d.p).join('path')
    .attr('fill','none').attr('stroke-linecap','round')
    .attr('stroke',d=>d.m?'#ff6b5b':'#7fb6ff').attr('stroke-dasharray',d=>d.m?'6 5':null);
  nSel=gN.selectAll('g.node').data(nodes,d=>d.id).join(en=>{
    const g=en.append('g').attr('class','node').style('cursor','pointer');
    g.append('circle').attr('class','halo');
    g.append('circle').attr('class','core');
    g.append('text');
    return g});
  nSel.select('.halo').attr('r',d=>d.kind==='t'?16+d.deg*3:10).attr('fill',d=>d.kind==='t'?(HUE[d.d]||'#7fb6ff'):'#ffb36b').attr('opacity',.14);
  nSel.select('.core').attr('r',d=>d.kind==='t'?7+d.deg*1.4:5).attr('fill',d=>d.kind==='t'?'#ffe45c':'#ffb36b').attr('stroke',d=>d.kind==='t'?(HUE[d.d]||'#7fb6ff'):'none').attr('stroke-width',2);
  nSel.select('text').text(d=>d.n).attr('fill',d=>d.kind==='t'?'#ffe45c':'#eef1f5')
    .attr('font-size',fs).attr('font-weight',d=>d.kind==='t'?700:400)
    .attr('dy',d=>d.kind==='t'?-(12+d.deg*1.4):17).attr('text-anchor','middle');
  nSel.on('click',(e,d)=>{e.stopPropagation();sel=sel&&sel.id===d.id?null:d;paint();drawer();if(sel)focus(d)})
    .call(d3.drag().on('start',(e,d)=>{if(!e.active)sim.alphaTarget(.2).restart();d.fx=d.x;d.fy=d.y})
      .on('drag',(e,d)=>{d.fx=e.x;d.fy=e.y}).on('end',(e,d)=>{if(!e.active)sim.alphaTarget(0);d.fx=null;d.fy=null}));
  if(sim)sim.stop();
  sim=d3.forceSimulation(nodes)
    .force('link',d3.forceLink(links).id(d=>d.id).distance(d=>70+(d.source.deg||1)*4).strength(.7))
    .force('charge',d3.forceManyBody().strength(d=>d.kind==='t'?-420:-140))
    .force('collide',d3.forceCollide(d=>d.kind==='t'?Math.max(48,d.n.length*5.4):Math.max(26,d.n.length*4.0)).iterations(2))
    .force('x',d3.forceX(W/2).strength(W<H?.16:.04)).force('y',d3.forceY(H/2+20).strength(W<H?.015:.05))
    .stop();
  for(let i=0;i<320;i++)sim.tick();
  tick();fit(0);
  sim.on('tick',tick).alpha(.05).restart();
  paint();
}
function fit(ms){const xs=nodes.map(n=>n.x),ys=nodes.map(n=>n.y);if(!xs.length)return;
  const x0=Math.min(...xs)-90,x1=Math.max(...xs)+90,y0=Math.min(...ys)-50,y1=Math.max(...ys)+40;
  const W=innerWidth,H=innerHeight,top=document.querySelector('.top').offsetHeight+10,right=W>700?380:16,bot=W>700?50:20;
  const aw=W-16-right,ah=H-top-bot,k=Math.min(1.4,aw/(x1-x0),ah/(y1-y0));
  const t=d3.zoomIdentity.translate(16+aw/2-k*(x0+x1)/2,top+ah/2-k*(y0+y1)/2).scale(k);
  (ms?svg.transition().duration(ms):svg).call(zoom.transform,t)}
function tick(){
  lSel.attr('d',d=>{const dx=d.target.x-d.source.x,dy=d.target.y-d.source.y,dr=Math.hypot(dx,dy)*1.6;return`M${d.source.x},${d.source.y}A${dr},${dr} 0 0,1 ${d.target.x},${d.target.y}`});
  nSel.attr('transform',d=>`translate(${d.x},${d.y})`);
}
function near(d){const s=new Set([d.id]);links.forEach(l=>{const a=l.source.id,b=l.target.id;if(a===d.id)s.add(b);if(b===d.id)s.add(a)});
  if(d.kind==='p'){[...s].forEach(id=>{});}return s}
function paint(){
  const s=sel?near(sel):null;
  nSel.attr('opacity',d=>!s||s.has(d.id)?1:.15);
  nSel.select('.halo').attr('opacity',d=>sel&&sel.id===d.id?.35:.14);
  lSel.attr('opacity',d=>!s?.5:(d.source.id===sel.id||d.target.id===sel.id)?.95:.04)
      .attr('stroke-width',d=>s&&(d.source.id===sel.id||d.target.id===sel.id)?2.6:1.4);
}
function focus(d){const W=innerWidth,H=innerHeight,k=d3.zoomTransform(svg.node()).k;
  const dx=W<=700?W/2:(W-360)/2,dy=W<=700?H*0.33:H/2;
  svg.transition().duration(600).call(zoom.transform,d3.zoomIdentity.translate(dx-d.x*k,dy-d.y*k).scale(k))}
const dEl=document.getElementById('drawer');
function drawer(){
  dEl.classList.toggle('idle',!sel);
  if(!sel){const cnt={};L.filter(l=>l.m).forEach(l=>cnt[l.t]=(cnt[l.t]||0)+1);
    const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,5);
    dEl.innerHTML=`<h2>Na co uważać</h2><div class="meta">Triki, które były w zeszycie, a nie przyszły do głowy. Kliknij gwiazdę albo zadanie na mapie.</div><ul>${top.map(([id,c])=>`<li class="miss" data-id="${esc(id)}"><b>${esc(tBy[id].n)}</b>${c}× nieskojarzony · ${esc(tBy[id].s)}</li>`).join('')}</ul>`;}
  else if(sel.kind==='t'){const ls=L.filter(l=>l.t===sel.id);
    dEl.innerHTML=`<h2 class="y">${esc(sel.n)}</h2><div class="meta">${esc(sel.d)} · ${ls.length} zadań</div><p><b>Sygnał:</b> ${esc(sel.s)}</p><p><b>Trik:</b> ${esc(sel.t)}</p><ul>${ls.map(l=>`<li class="${l.m?'miss':''}" data-id="${esc(l.p)}"><b>${esc(pBy[l.p].n)}</b>${l.m?'nie skojarzyłem: ':''}${esc(l.x)}</li>`).join('')}</ul>`}
  else{const ls=L.filter(l=>l.p===sel.id);
    dEl.innerHTML=`<h2 class="o">${esc(sel.n)}</h2><div class="meta">${ls.length} trik${ls.length===1?'':'i'} w tym zadaniu</div><ul>${ls.map(l=>`<li class="${l.m?'miss':''}" data-id="${esc(l.t)}"><b>${esc(tBy[l.t].n)}</b>${l.m?'nie skojarzyłem: ':''}${esc(l.x)}</li>`).join('')}</ul>`}
}
dEl.addEventListener('click',e=>{const li=e.target.closest('li[data-id]');if(!li)return;const n=nodes.find(n=>n.id===li.dataset.id);if(!n)return;sel=n;paint();drawer();focus(n)});
const fEl=document.getElementById('filters');
const drawF=()=>{fEl.innerHTML=DZ.map(d=>`<button aria-pressed="${d===filt}" data-d="${esc(d)}">${esc(d)}</button>`).join('')};
fEl.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;filt=b.dataset.d;sel=null;drawF();build();drawer()});

// powtórka: najpierw triki częściej nieskojarzone
const rv=document.getElementById('review'),rAns=document.getElementById('rAns');
let order=[],ri=0;
function shuffle(){const w=T.map(t=>({t,k:Math.random()/(1+L.filter(l=>l.t===t.id&&l.m).length)}));order=w.sort((a,b)=>a.k-b.k).map(x=>x.t);ri=0}
function showR(){const t=order[ri];document.getElementById('rSig').textContent=t.s;document.getElementById('rTrik').textContent=t.t;
  document.getElementById('rChips').innerHTML=L.filter(l=>l.t===t.id).map(l=>`<span class="chip${l.m?' miss':''}">${esc(pBy[l.p].n)}: ${esc(l.x)}</span>`).join('');
  document.getElementById('rCnt').textContent=`${ri+1} / ${order.length}`;rAns.hidden=true}
document.getElementById('openReview').onclick=()=>{shuffle();showR();rv.hidden=false};
document.getElementById('rShow').onclick=()=>{rAns.hidden=false};
document.getElementById('rNext').onclick=()=>{ri=(ri+1)%order.length;showR()};
document.getElementById('rClose').onclick=()=>{rv.hidden=true};
rv.addEventListener('click',e=>{if(e.target===rv)rv.hidden=true});
addEventListener('keydown',e=>{if(rv.hidden)return;if(e.key==='Escape')rv.hidden=true;if(e.key===' '||e.key==='Enter'){e.preventDefault();rAns.hidden?rAns.hidden=false:document.getElementById('rNext').click()}});
addEventListener('resize',()=>fit(300));

drawF();build();drawer();
}
