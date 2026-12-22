/* S.A.M. Zeichnungen. Zeichnet nur, was hereinkommt. */
(function(){
'use strict';
var NS='http://www.w3.org/2000/svg', uid=0;
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}
function clamp(v,a,b){return Math.max(a,Math.min(b,v))}
function ok(n){return typeof n==='number'&&isFinite(n)}
function fmt(n,d){return ok(n)?n.toLocaleString('de-DE',{maximumFractionDigits:d==null?1:d}):''}
function calm(){return window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches}
function host(el,cls){if(!el)return null;if(el._viz)el._viz();el._viz=null;el.classList.add('viz');cls&&el.classList.add(cls);el.innerHTML='';return el}
function empty(el,text){el.innerHTML='<div class="viz-empty">'+esc(text)+'</div>'}
function day(t,y){return new Date(t).toLocaleDateString('de-DE',y?{day:'numeric',month:'short',year:'2-digit'}:{day:'numeric',month:'short'})}

/* ---------- Linie ---------- */
function ticks(lo,hi){
  var raw=(hi-lo)/3||1,m=Math.pow(10,Math.floor(Math.log10(raw))),s=[1,2,2.5,5,10].map(function(k){return k*m}).find(function(k){return k>=raw})||raw,o=[];
  for(var v=Math.floor(lo/s)*s;v<=hi+s*.999;v+=s)o.push(+v.toFixed(6));
  return o;
}
function line(el,points,o){
  o=o||{};if(!host(el,'viz-line'))return;
  var P=(points||[]).map(function(p){return{x:+new Date(p.x),y:+p.y}}).filter(function(p){return ok(p.x)&&ok(p.y)}).sort(function(a,b){return a.x-b.x});
  if(!P.length){empty(el,o.empty||'Noch keine Werte. Mit dem ersten Eintrag beginnt hier die Linie.');return}
  var id='vl'+(++uid),lastW=0,tipIdx=-1;
  function draw(){
    var W=Math.max(220,el.clientWidth||320),H=o.height||(W>560?240:190);if(W===lastW)return;lastW=W;
    var ys=P.map(function(p){return p.y});if(ok(o.target))ys.push(o.target);
    var lo=Math.min.apply(0,ys),hi=Math.max.apply(0,ys),pad=(hi-lo)*.12||Math.abs(hi)*.04||1;
    var T=ticks(Math.min(lo,Math.max(lo-pad,lo>=0?0:-1e9)),hi+pad*.4),y0=T[0],y1=T[T.length-1];
    var L=10+Math.max.apply(0,T.map(function(t){return fmt(t,2).length}))*7,R=16,TP=26,B=26;
    var x0=P[0].x,x1=P[P.length-1].x;
    var X=function(v){return x1===x0?L+(W-L-R)/2:L+(v-x0)/(x1-x0)*(W-L-R)},Y=function(v){return TP+(1-(v-y0)/(y1-y0||1))*(H-TP-B)};
    var s='<svg viewBox="0 0 '+W+' '+H+'" role="img" tabindex="0" aria-label="'+esc((o.label||'Verlauf')+': '+P.length+(P.length===1?' Wert':' Werte')+', zuletzt '+fmt(P[P.length-1].y,2)+' '+(o.unit||''))+'">';
    s+='<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e6ebf5" stop-opacity=".13"/><stop offset="1" stop-color="#e6ebf5" stop-opacity="0"/></linearGradient></defs>';
    T.forEach(function(t){s+='<path d="M'+L+' '+Y(t)+'H'+(W-R)+'" stroke="#e2e8f5" stroke-opacity=".1"/><text x="'+(L-8)+'" y="'+(Y(t)+4)+'" text-anchor="end">'+fmt(t,2)+'</text>'});
    if(ok(o.target)){var ty=Y(o.target);s+='<path d="M'+L+' '+ty+'H'+(W-R)+'" stroke="#fff" stroke-opacity=".6" stroke-dasharray="2 5"/><text x="'+L+'" y="'+(ty-6)+'">Ziel '+fmt(o.target)+'</text>'}
    var d=P.map(function(p,i){return(i?'L':'M')+X(p.x).toFixed(1)+' '+Y(p.y).toFixed(1)}).join('');
    if(P.length>1)s+='<path d="'+d+'L'+X(x1)+' '+(H-B)+'L'+X(x0)+' '+(H-B)+'Z" fill="url(#'+id+')"/><path d="'+d+'" fill="none" stroke="#dcdce4" stroke-width="2" stroke-linejoin="round"/>';
    if(P.length<=14)P.slice(0,-1).forEach(function(p){s+='<circle cx="'+X(p.x)+'" cy="'+Y(p.y)+'" r="3" fill="#0e0e11" stroke="#dcdce4" stroke-width="1.5"/>'});
    var e=P[P.length-1],ex=X(e.x),ey=Y(e.y);
    s+='<path d="M'+ex+' '+(ey-7)+'l7 7-7 7-7-7z" fill="#ff2a2a" stroke="#0e0e11" stroke-width="2"/>';
    s+='<text x="'+clamp(ex,L+20,W-R+10)+'" y="'+(ey-13)+'" text-anchor="'+(P.length>1?'end':'middle')+'" style="font-size:16px;font-weight:600;fill:#fff">'+fmt(e.y,2)+(o.unit?' '+esc(o.unit):'')+'</text>';
    var yr=new Date(x0).getFullYear()!==new Date(x1).getFullYear();
    if(P.length>1)s+='<text x="'+L+'" y="'+(H-6)+'">'+day(x0,yr)+'</text>';
    s+='<text x="'+(P.length>1?W-R:X(x0))+'" y="'+(H-6)+'" text-anchor="'+(P.length>1?'end':'middle')+'">'+day(x1,yr)+'</text>';
    s+='<g class="cur" visibility="hidden"><path d="M0 '+TP+'V'+(H-B)+'" stroke="#fff" stroke-opacity=".5"/><circle r="5" fill="#fff" stroke="#0e0e11" stroke-width="2"/></g></svg><div class="viz-tip" hidden></div>';
    el.innerHTML=s;
    var svg=el.querySelector('svg'),cur=el.querySelector('.cur'),tip=el.querySelector('.viz-tip');
    function show(i){tipIdx=i=clamp(i,0,P.length-1);var p=P[i],x=X(p.x);cur.setAttribute('visibility','visible');cur.firstChild.setAttribute('transform','translate('+x+' 0)');cur.lastChild.setAttribute('cx',x);cur.lastChild.setAttribute('cy',Y(p.y));
      tip.hidden=false;tip.innerHTML='<b>'+fmt(p.y,2)+(o.unit?' '+esc(o.unit):'')+'</b>'+day(p.x,true);var k=(svg.clientWidth||W)/W,w=tip.offsetWidth;tip.style.transform='translate('+clamp(x*k+(x*k>W*k/2?-w-12:12),0,W*k-w)+'px,0)'}
    function hide(){cur.setAttribute('visibility','hidden');tip.hidden=true;tipIdx=-1}
    function at(ev){var r=svg.getBoundingClientRect(),x=(ev.clientX-r.left)*W/r.width,b=0,bd=1e9;P.forEach(function(p,i){var q=Math.abs(X(p.x)-x);if(q<bd){bd=q;b=i}});show(b)}
    svg.addEventListener('pointerdown',at);svg.addEventListener('pointermove',at);
    svg.addEventListener('pointerleave',function(ev){if(ev.pointerType==='mouse')hide()});svg.addEventListener('blur',hide);
    svg.addEventListener('keydown',function(ev){if(ev.key==='ArrowLeft'||ev.key==='ArrowRight'){ev.preventDefault();show(tipIdx<0?P.length-1:tipIdx+(ev.key==='ArrowLeft'?-1:1))}else if(ev.key==='Escape')hide()});
  }
  draw();watch(el,draw);
}
function watch(el,draw){
  if(!window.ResizeObserver)return;var q=0,ro=new ResizeObserver(function(){if(!el.isConnected){ro.disconnect();return}if(!el.clientWidth)return;cancelAnimationFrame(q);q=requestAnimationFrame(draw)});
  ro.observe(el);el._viz=function(){ro.disconnect();cancelAnimationFrame(q)};
}

/* ---------- Ring als Drehzahlmesser, 270 Grad ---------- */
function pol(cx,cy,r,a){a=a*Math.PI/180;return[(cx+r*Math.sin(a)).toFixed(2),(cy-r*Math.cos(a)).toFixed(2)]}
function arc(r,a,b){return'M'+pol(100,100,r,a)+'A'+r+' '+r+' 0 '+(b-a>180?1:0)+' 1 '+pol(100,100,r,b)}
function ring(el,v,o){
  o=o||{};if(!host(el,'viz-ring'))return;
  var has=ok(v),p=has?clamp(v,0,1):0,len=2*Math.PI*78*.75,id='vr'+(++uid),s='',i;
  for(i=0;i<=40;i++){var a=-135+i*6.75,big=i%10===0,on=has&&p>0&&i/40<=p+.001;s+='<path d="M'+pol(100,100,big?88:91,a)+'L'+pol(100,100,97,a)+'" stroke="'+(on?'#f1f1f3':'#5c5c67')+'" stroke-width="'+(big?2:1)+'"/>'}
  var val=o.value!=null?String(o.value):(has?Math.round(p*100)+' %':'0');
  var fs=val.length>7?26:val.length>4?33:44;
  el.innerHTML='<svg viewBox="0 0 200 186" role="img" aria-label="'+esc((o.label?o.label+': ':'')+val)+'"><defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="20" y1="170" x2="180" y2="60"><stop stop-color="#8e0012"/><stop offset=".55" stop-color="#d5001c"/><stop offset="1" stop-color="#ff2a2a"/></linearGradient></defs>'+s+
    '<path d="'+arc(78,-135,135)+'" fill="none" stroke="#232329" stroke-width="9"/>'+
    (p>0?'<path class="arc" d="'+arc(78,-135,135)+'" fill="none" stroke="url(#'+id+')" stroke-width="9" stroke-dasharray="'+len+' '+len*2+'" stroke-dashoffset="'+(calm()?len*(1-p):len)+'"/><g class="nd" transform="rotate('+(-135+270*p)+' 100 100)"><path d="M100 13l3.2 20h-6.4z" fill="#fff"/></g>':'')+
    '<path d="'+arc(66,-135,135)+'" fill="none" stroke="#e2e8f5" stroke-opacity=".12"/>'+
    '<text class="v" x="100" y="'+(o.label?110:114)+'" text-anchor="middle" style="font-size:'+fs+'px">'+esc(val)+'</text>'+(o.label?'<text class="l" x="100" y="136" text-anchor="middle">'+esc(o.label)+'</text>':'')+'</svg>';
  var arcEl=el.querySelector('.arc');
  if(arcEl&&!calm()){arcEl.getBoundingClientRect();requestAnimationFrame(function(){arcEl.style.strokeDashoffset=len*(1-p)});setTimeout(function(){arcEl.style.strokeDashoffset=len*(1-p)},60)}
}

/* ---------- Mini-Linie ---------- */
function spark(el,n){
  if(!host(el,'viz-spark'))return;n=(n||[]).map(Number).filter(ok);
  var W=88,H=28,s='<svg viewBox="0 0 '+W+' '+H+'" aria-hidden="true">';
  if(n.length<2)s+='<path d="M2 '+H/2+'H'+(W-6)+'" stroke="#5c5c67" stroke-dasharray="2 4"/>'+(n.length?'<path d="M'+(W-5)+' '+(H/2-4)+'l4 4-4 4-4-4z" fill="#ff2a2a"/>':'');
  else{var a=Math.min.apply(0,n),b=Math.max.apply(0,n),q=n.map(function(v,i){return[3+i/(n.length-1)*(W-9),b===a?H/2:H-5-(v-a)/(b-a)*(H-10)]}),e=q[q.length-1];
    s+='<path d="M'+q.map(function(p){return p[0].toFixed(1)+' '+p[1].toFixed(1)}).join('L')+'" fill="none" stroke="#c9c9d2" stroke-width="1.7" stroke-linejoin="round"/><path d="M'+e[0]+' '+(e[1]-4)+'l4 4-4 4-4-4z" fill="#ff2a2a"/>'}
  el.innerHTML=s+'</svg>';
}

/* ---------- Balken mit Zielbereich ---------- */
function bars(el,rows){
  if(!host(el,'viz-bars-wrap'))return;rows=(rows||[]).filter(Boolean);
  if(!rows.length){empty(el,'Noch keine Sätze in den letzten 7 Tagen.');return}
  var top=Math.max.apply(0,rows.map(function(r){return Math.max(+r.value||0,+r.max||0)}))*1.04||1;
  el.innerHTML='<div class="viz-bars">'+rows.map(function(r){
    var v=+r.value||0,z=ok(r.min)&&ok(r.max),w=Math.min(100,v/top*100);
    return'<div class="r'+(r.focus?' f':'')+'"><span class="n">'+esc(r.label)+'</span><span class="t" aria-hidden="true">'+(z?'<i class="z" style="left:'+r.min/top*100+'%;width:'+(r.max-r.min)/top*100+'%"></i>':'')+'<i class="base"></i><i class="b" style="width:'+w+'%"></i></span><span class="x">'+fmt(v)+(z?' <small>von '+fmt(r.min)+' bis '+fmt(r.max)+'</small>':'')+'</span></div>'}).join('')+'</div>';
}

/* ---------- Zahl hochzählen ---------- */
function countUp(el,z){
  if(!el)return;z=Number(z);if(!ok(z)){return}
  var dec=(String(z).split('.')[1]||'').length;dec=Math.min(dec,2);
  var put=function(v){el.textContent=v.toLocaleString('de-DE',{minimumFractionDigits:dec,maximumFractionDigits:dec})};
  cancelAnimationFrame(el._cu);clearTimeout(el._ct);
  if(calm()||document.hidden){put(z);return}
  var from=ok(el._cv)?el._cv:0,t0=performance.now();el._cv=z;
  (function f(t){var k=clamp((t-t0)/650,0,1);put(from+(z-from)*(1-Math.pow(1-k,4)));if(k<1)el._cu=requestAnimationFrame(f)})(t0);
  el._ct=setTimeout(function(){cancelAnimationFrame(el._cu);put(z)},900);
}

/* ---------- Körper ----------
   Rechte Hälfte als Punkte [x ab Mittellinie, y], wird gespiegelt.
   Dritter Wert 1 = scharfe Ecke. Zwischen den Punkten glatte Kurven. */
var BASE=[[0,7],[10,9],[16.8,17],[18,28],[16.4,39],[12.6,48],[10.6,54],[10.8,65],[20,75],[38,81],[51,86],[59,97],[62,114],[65,132],[70,148],[76,166],[79.5,186],[80,205],[85,217],[87,234],[83,249],[78,252],[74,243],[73,228],[70.5,208],[65,190],[58,172],[53.5,155],[48,138],[44,122],[42,140],[37.5,160],[33.5,178],[34.5,194],[39.5,212],[43.5,234],[44,260],[41,286],[36,309],[36,328],[38,346],[36,366],[31,388],[29,405],[31,415],[38,424],[36,430],[20,430],[16.5,420],[18,404],[15.5,386],[12,362],[13,340],[14.5,324],[13,304],[9,274],[4,244],[2,228],[0,226]];
var FRONT={
  chest:[[[1.6,89,1],[14,86],[31,87],[40,93],[44,104],[43,113],[35,121],[22,125],[9,123],[1.6,117,1]]],
  delt_front:[[[35,84,1],[45,85],[51,93],[52.5,106],[50,119],[46.5,115],[45.5,104],[42,93]]],
  delt_side:[[[47.5,85.5,1],[56,92],[60.5,104],[61.5,119],[57.5,128,1],[52.5,121],[54.5,106],[53,94]]],
  biceps:[[[47,120,1],[51.5,122.5],[57,130],[61.5,141],[63,152],[59.5,157,1],[54,149],[49,136]]],
  forearms:[[[64.5,146,1],[69.5,155],[75,169],[78,187],[78,203,1],[74.5,203,1],[73,187],[67.5,169],[62.5,157]],[[55.5,155,1],[60,160.5],[65.5,171],[71,189],[72.5,204,1],[70.5,203],[66,190],[59.5,172]]],
  abs:[[[1.4,121.5,1],[8,126.5],[14.5,128],[15.5,139,1],[8,141.5],[1.4,141,1]],[[1.4,143.6,1],[8,144],[15.4,141.8,1],[16,156,1],[8,158.6],[1.4,158.6,1]],[[1.4,161,1],[8,161],[16,158.6,1],[16.4,173,1],[8,176],[1.4,176,1]],[[1.4,178.6,1],[8,178.6],[16.4,175.6,1],[16.6,190],[12,206],[5,219],[1.4,222,1]]],
  obliques:[[[18,129,1],[29,126],[41,120,1],[40.5,134],[37,150],[32.4,168],[31,180],[32,192],[36.5,206,1],[27,202],[19.5,191],[18.4,170],[18,148]]],
  quads:[[[37.4,212,1],[41.8,232],[42.4,257],[39.5,283],[34.5,304],[32,300],[33.5,280],[35,254],[34.4,230]],[[24,215,1],[32,218],[33,238],[33,258],[31,284],[27.5,303],[23.5,301],[20,281],[17.4,254],[18.5,232]],[[14.6,252,1],[17.6,270],[20.6,290],[23.4,306],[21,315],[16,312],[13.6,298],[12.6,275]]],
  calves:[[[35,327,1],[37,345],[35.2,364],[31,383],[29.5,374],[31.5,350],[32.5,334]],[[15.4,329,1],[18.6,336],[19.6,354],[19.4,378],[17,380],[13.6,361],[13.8,343]]]
};
var HAND=[[74.6,209,1],[79.4,208,1],[83.4,219],[84.8,233],[81.6,246],[78.4,247],[76,238],[75.4,223]],FOOT=[[20.4,407,1],[27.2,407,1],[30,417],[34,426],[22,427],[18.4,419]];
var FRONT_N=[ // neutrale Flächen: Gesicht, Hals, Trapezrand, Adduktoren, Schienbein, Kniescheibe
  [[.7,12.5,1],[9,14],[14.6,21],[14.8,31],[11.6,41],[5.6,48.6],[.7,50,1]],
  [[1.6,79,1],[7.6,53.5,1],[9.6,63],[7,75]],HAND,FOOT,
  [[10.8,68,1],[20,76],[34,82,1],[14,83.5,1],[6,80]],
  [[4,229,1],[15,219],[17.4,230],[15.6,252],[11.6,268],[7.6,254]],
  [[21.6,338,1],[27,334],[30.6,340],[29.4,362],[27,392],[24.6,402],[22,386],[21.4,358]],
  [[24.6,309,1],[29,307],[32,314],[30,325],[25,326],[22.4,318]]
];
var BACK={
  back_mid:[[[1.4,58,1],[8.5,62],[11.5,70],[22,77.5],[39,83,1],[33,93],[22,103],[13,122],[7.6,142],[1.4,158,1]],[[24,104.5,1],[34,95,1],[42.6,104],[43,115],[33,120.5],[17.4,122.5,1]]],
  back_lats:[[[16,125.6,1],[31,123.6],[42.6,118.5,1],[41.6,137],[37,157],[32.6,173],[22,181],[12.6,190],[8,168],[10.6,145]]],
  delt_rear:[[[38.6,86,1],[47.6,87],[52.6,97],[52.6,111],[49,117.5,1],[44.6,111],[43.6,101]]],
  delt_side:[[[49.6,86.5,1],[57,93],[61,105],[61.6,119],[57.6,125,1],[53,117.5],[55,106],[54.4,95]]],
  triceps:[[[46,117,1],[51,120.6],[54.4,130],[55.4,143],[54.6,152,1],[50.6,143],[47.4,132]],[[53,121,1],[57.6,127.5],[63,138],[66,150],[62.6,158,1],[57.4,151],[56.6,137]]],
  forearms:[[[67.4,150,1],[72.6,162],[77.4,179],[78.4,203,1],[74.8,203,1],[73,186],[68.4,170],[64.4,160]],[[56.6,157,1],[62,162],[66.4,172],[71,188],[72.8,203,1],[70.6,203],[65.4,188],[59.6,171]]],
  glutes:[[[1.4,203,1],[13,199],[28,197.6],[36.6,206],[41.4,220],[41,234],[33,243],[18,245.6],[6,243],[1.4,233,1]]],
  hams:[[[42.4,241,1],[42.6,262],[39,287],[34.6,309],[30.6,304],[26.4,285],[25.6,262],[27,248,1],[35,246]],[[5.4,247,1],[15,249.4],[24.6,248.6,1],[23,264],[24.2,287],[23.4,303],[18,313],[14.6,300],[10.6,273]]],
  calves:[[[26.4,326,1],[33,325],[37.2,341],[36,358],[31.4,370],[27,362],[25.6,344]],[[15.4,326,1],[23.6,325,1],[24,344],[23.4,364],[19,373],[13.6,360],[13,342]],[[25,368,1],[31.4,374],[34.4,366,1],[30.6,386],[27.6,401],[21.6,401],[18.4,384],[16,371,1],[19.4,376.6]]]
};
var BACK_N=[ // Hinterkopf, Lendenwirbelsäule
  [[.7,11.5,1],[9,13],[14.8,21],[14.8,33],[10.6,43],[.7,47,1]],HAND,FOOT,
  [[1.4,163,1],[6.6,157],[9.6,176],[11.4,193],[1.4,199,1]]
];
var FALL={chest:'Brust',back_lats:'Latissimus',back_mid:'Oberer Rücken',biceps:'Bizeps',triceps:'Trizeps',delt_front:'Vordere Schulter',delt_side:'Seitliche Schulter',delt_rear:'Hintere Schulter',quads:'Quadrizeps',hams:'Beinbeuger',glutes:'Gesäß',calves:'Waden',abs:'Bauch',obliques:'Seitliche Bauchmuskeln',forearms:'Unterarme'};
function mname(id){try{return DATA.MUSCLES[id].name||FALL[id]}catch(e){return FALL[id]||id}}
function curve(pts,cx,sx,sy){ // geschlossene Catmull-Rom-Kurve mit Ecken
  var n=pts.length,q=pts.map(function(p){return[cx+sx*p[0],sy+p[1],p[2]]}),k=.17,d='M'+q[0][0].toFixed(1)+' '+q[0][1].toFixed(1);
  for(var i=0;i<n;i++){var a=q[(i-1+n)%n],b=q[i],c=q[(i+1)%n],e=q[(i+2)%n];
    var c1=b[2]?[b[0]+(c[0]-b[0])*.2,b[1]+(c[1]-b[1])*.2]:[b[0]+(c[0]-a[0])*k,b[1]+(c[1]-a[1])*k];
    var c2=c[2]?[c[0]-(c[0]-b[0])*.2,c[1]-(c[1]-b[1])*.2]:[c[0]-(e[0]-b[0])*k,c[1]-(e[1]-b[1])*k];
    d+='C'+c1[0].toFixed(1)+' '+c1[1].toFixed(1)+' '+c2[0].toFixed(1)+' '+c2[1].toFixed(1)+' '+c[0].toFixed(1)+' '+c[1].toFixed(1)}
  return d+'Z';
}
function mix(a,b,t){return'rgb('+a.map(function(v,i){return Math.round(v+(b[i]-v)*t)}).join(',')+')'}
var HEAT=[[52,20,26],[142,0,18],[213,0,28],[255,48,44]];
function heat(l){if(!(l>0))return'#26262c';l=clamp(l,.02,1)*3;var i=Math.min(2,Math.floor(l));return mix(HEAT[i],HEAT[i+1],l-i)}
function body(el,data,o){
  if(!host(el,'viz-body'))return;data=data||{};o=o||{};
  var id='vb'+(++uid),C=[100,300],first={},seen={};
  var s='<svg viewBox="4 0 392 456" role="group" aria-label="Körper von vorne und hinten"><defs>'+
    '<linearGradient id="'+id+'s" gradientUnits="objectBoundingBox" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff" stop-opacity=".26"/><stop offset=".42" stop-color="#fff" stop-opacity=".05"/><stop offset=".43" stop-color="#000" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>'+
    '<linearGradient id="'+id+'b" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#1b1b20"/><stop offset="1" stop-color="#0a0a0c"/></linearGradient></defs>';
  [[FRONT,FRONT_N],[BACK,BACK_N]].forEach(function(v,vi){
    var cx=C[vi],full=BASE.concat(BASE.slice(1,-1).reverse().map(function(p){return[-p[0],p[1]]}));
    s+='<path d="'+curve(full,cx,1,0)+'" fill="url(#'+id+'b)" stroke="#dfe6f5" stroke-opacity=".34" stroke-width=".9"/>';
    v[1].forEach(function(p){[1,-1].forEach(function(m){var d=curve(p,cx,m,0);s+='<path d="'+d+'" fill="#1d1d22"/><path d="'+d+'" fill="url(#'+id+'s)" opacity=".5"/>'})});
    if(vi===0)s+='<path d="M'+(cx-9)+' 66L'+cx+' 82L'+(cx+9)+' 66" fill="none" stroke="#dfe6f5" stroke-opacity=".16" stroke-width=".8"/>';
    Object.keys(v[0]).forEach(function(m){
      var r=data[m]||{},l=+r.load||0,tab=!seen[m];seen[m]=1;
      s+='<g class="m" data-m="'+m+'"'+(tab?' role="button" tabindex="0" aria-label="'+esc(mname(m)+(r.text?', '+r.text:''))+'"':' aria-hidden="true"')+'>';
      v[0][m].forEach(function(p){[1,-1].forEach(function(k){var d=curve(p,cx,k,0);
        s+='<path d="'+d+'" fill="'+heat(l)+'"/><path class="edge" d="'+d+'" fill="url(#'+id+'s)" stroke="'+(l>0?'#ffb3ad':'#dfe6f5')+'" stroke-opacity="'+(l>0?.38:.2)+'" stroke-width=".7"/>'})});
      s+='</g>'});
    s+='<text class="cap" x="'+cx+'" y="450" text-anchor="middle">'+(vi?'Hinten':'Vorne')+'</text>';
  });
  el.innerHTML=s+'</svg><div class="viz-note" aria-live="polite">'+(o.hint===false?'':esc(o.hint||'Tippe auf einen Muskel'))+'</div>';
  var svg=el.querySelector('svg'),note=el.querySelector('.viz-note');
  function pick(m,quiet){
    el.querySelectorAll('.m.on').forEach(function(g){g.classList.remove('on')});
    el.querySelectorAll('.m[data-m="'+m+'"]').forEach(function(g){g.classList.add('on')});
    var r=data[m]||{},n=mname(m),t=r.text||'';note.innerHTML='<b>'+esc(n)+'</b>'+(t&&t!==n?'<span>'+esc(t.indexOf(n)===0?t.slice(n.length).replace(/^[\s:,]+/,''):t)+'</span>':'');
    if(!quiet&&typeof o.onSelect==='function')o.onSelect(m);
  }
  // Nächster Muskel im Umkreis, damit auch schmale Flächen mit dem Daumen treffbar sind
  svg.addEventListener('click',function(ev){
    var g=ev.target.closest&&ev.target.closest('.m');
    for(var r=5;!g&&r<=22;r+=5)for(var a=0;!g&&a<12;a++){var t=document.elementFromPoint(ev.clientX+r*Math.cos(a*Math.PI/6),ev.clientY+r*Math.sin(a*Math.PI/6));if(t&&svg.contains(t))g=t.closest('.m')}
    if(g)pick(g.getAttribute('data-m'))});
  svg.addEventListener('keydown',function(ev){var g=ev.target.closest('.m');if(g&&(ev.key==='Enter'||ev.key===' ')){ev.preventDefault();pick(g.getAttribute('data-m'))}});
  if(o.selected)pick(o.selected,true);
}
window.VIZ={line:line,ring:ring,spark:spark,body:body,bars:bars,countUp:countUp};
})();
