/* S.A.M. Boot: Zündung, Drehzahl, Splitter, Bruch. Läuft in einem Canvas und endet immer. */
(function(){
'use strict';
var TAU=Math.PI*2;
/* Zeichen: gebrochener Stein, oben breit, unten spitz. 64er Raster */
var F=[[[3,20],[25,6],[28.6,24],[14,33]],[[14,33],[28.6,24],[24.6,40],[31.6,59]],[[61,20],[31.4,6],[34.6,23],[49,31]],[[49,31],[34.6,23],[30.8,39],[36.4,59]]];
var G=[['#ff5a4a','#f01024'],['#b00018','#5c000c'],['#e2061f','#93000f'],['#ff3a30','#c0001a']];
var SHINE='3,20 25,6 26.4,13 7,24.6',n=0;
function logo(){
  var k='lg'+(++n),d='',b='';
  F.forEach(function(p,i){d+='<linearGradient id="'+k+i+'" x1="0" y1="0" x2="'+(i%2?.3:1)+'" y2="1"><stop stop-color="'+G[i][0]+'"/><stop offset="1" stop-color="'+G[i][1]+'"/></linearGradient>';b+='<polygon points="'+p.join(' ')+'" fill="url(#'+k+i+')"/>'});
  return'<svg viewBox="0 0 64 64" aria-hidden="true" focusable="false"><defs>'+d+'</defs>'+b+'<polygon points="'+SHINE+'" fill="#fff" opacity=".3"/><path d="M3 20L25 6 25.2 7.1 4 20.9zM61 20L31.4 6 31.6 7.2 60 20.9z" fill="#ffd0cb"/></svg>';
}
function cl(v){return v<0?0:v>1?1:v}
function seg(t,a,b){return cl((t-a)/(b-a))}
function out(t){return 1-Math.pow(1-t,3)}
function io(t){return t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2}
function back(t){var c=1.4;return 1+(c+1)*Math.pow(t-1,3)+c*Math.pow(t-1,2)}
function rng(s){return function(){s=(s*16807)%2147483647;return(s-1)/2147483646}}

function run(o){
  o=o||{};var el=document.getElementById('boot');
  function kill(){if(el){el.hidden=true;el.innerHTML='';el.classList.remove('is-live')}document.documentElement.classList.remove('booting')}
  return new Promise(function(res){
    var done=false,raf=0,timer=0;
    function fin(){if(done)return;done=true;cancelAnimationFrame(raf);clearTimeout(timer);document.removeEventListener('keydown',skip);window.removeEventListener('resize',fin);kill();res()}
    var skip=fin;
    try{
      if(!el||o.mode==='off'||document.hidden||(window.matchMedia&&matchMedia('(prefers-reduced-motion:reduce)').matches))return fin();
      var short=o.mode==='short',c=document.createElement('canvas'),x=c.getContext('2d');if(!x)return fin();
      var W=innerWidth,H=innerHeight,D=Math.min(2,devicePixelRatio||1);c.width=W*D;c.height=H*D;el.innerHTML='';el.hidden=false;el.appendChild(c);el.classList.add('is-live');document.documentElement.classList.add('booting');
      var CX=W/2,CY=H*(W<700?.41:.45),R=Math.min(W*.4,H*.29,250),L=(o.lines&&o.lines.length?o.lines:['Trainingsplan','Verlauf','Erholung','Bereit']).slice(0,6).map(String);
      // Zeitplan in ms
      var T=short?{fly:0,lock:330,crack:400,open:500,end:900}:{fly:1080,lock:1960,crack:2260,open:2440,end:3080};
      var rnd=rng(97),shards=[],i,j;
      // Bruchnetz vom Einschlagpunkt aus: gleiche Flächen am Anfang und beim Öffnen
      var N=W<700?11:15,ang=[],far=Math.hypot(Math.max(CX,W-CX),Math.max(CY,H-CY))*1.15,rad=[0,.15,.38,.68,1];
      for(i=0;i<N;i++)ang.push((i+.15+rnd()*.7)/N*TAU);
      var net=rad.map(function(r,ri){return ang.map(function(a){var q=far*r*(ri&&ri<4?.8+rnd()*.42:1);return[CX+Math.cos(a)*q,CY+Math.sin(a)*q]})});
      for(j=0;j<4;j++)for(i=0;i<N;i++){var k=(i+1)%N,p=j?[net[j][i],net[j][k],net[j+1][k],net[j+1][i]]:[[CX,CY],net[1][i],net[1][k]];
        // Vierecke mal ganz lassen, mal diagonal brechen
        var parts=j&&rnd()<.5?[[p[0],p[1],p[2]],[p[0],p[2],p[3]]]:[p];
        parts.forEach(function(q){var mx=0,my=0;q.forEach(function(v){mx+=v[0]/q.length;my+=v[1]/q.length});var dx=mx-CX,dy=my-CY,d=Math.hypot(dx,dy)||1;
          shards.push({p:q,mx:mx,my:my,dx:dx/d,dy:dy/d,d:d/far,tone:rnd(),rot:(rnd()-.5)*.5,sp:.55+rnd()*.6})})}
      // Logo-Splitter: jede Fläche in zwei Dreiecke
      var S=R*.0195,chips=[];
      F.forEach(function(q,qi){[[q[0],q[1],q[2]],[q[0],q[2],q[3]]].forEach(function(t,ti){var a=(qi*2+ti)/8*TAU+rnd()*.8,r=R*(1.7+rnd()*1.4),mx=(t[0][0]+t[1][0]+t[2][0])/3,my=(t[0][1]+t[1][1]+t[2][1])/3;
        chips.push({t:t,g:qi,mx:mx,my:my,fx:Math.cos(a)*r/S,fy:Math.sin(a)*r/S,rot:(rnd()-.5)*7,del:rnd()*.35})})});
      var to=null;function target(){if(to)return to;var m=document.querySelector('.brand-mark'),r=m&&m.getBoundingClientRect();return to=r&&r.width?{x:r.left+r.width/2,y:r.top+r.height/2,s:r.width/64}:{x:CX,y:CY,s:S}}

      function poly(p){x.beginPath();x.moveTo(p[0][0],p[0][1]);for(var i=1;i<p.length;i++)x.lineTo(p[i][0],p[i][1]);x.closePath()}
      function arc(r,a,b,w,col){if(b<=a)return;x.beginPath();x.arc(CX,CY,r,a,b);x.lineWidth=w;x.strokeStyle=col;x.stroke()}
      function stone(t){
        var open=seg(t,T.open,T.end),crack=seg(t,T.crack,T.open),lit=short?1:seg(t,0,900);
        if(!open){x.fillStyle='#050506';x.fillRect(0,0,W,H)}
        shards.forEach(function(s){
          // Welle: innen zuerst
          var e=open?seg(open,s.d*.34,s.d*.34+.66):0,m=e*e*(3-2*e);if(open&&e>=1)return;
          x.save();if(m){var go=m*far*.5*s.sp;x.translate(s.mx+s.dx*go,s.my+s.dy*go+m*m*60);x.rotate(s.rot*m);x.scale(1-m*.25,1-m*.25);x.translate(-s.mx,-s.my);x.globalAlpha=1-Math.pow(e,2.6)}
          poly(s.p);var v=5+s.tone*8*lit;if(open){var g=x.createLinearGradient(s.p[0][0],s.p[0][1],s.p[2][0],s.p[2][1]);g.addColorStop(0,'rgb('+(v+22)+','+(v+22)+','+(v+27)+')');g.addColorStop(.5,'rgb('+(v+2)+','+(v+2)+','+(v+4)+')');x.fillStyle=g}else x.fillStyle='rgb('+(v|0)+','+(v|0)+','+((v+1.5)|0)+')';x.fill();
          var wave=crack?seg(crack,s.d*.7,s.d*.7+.3):0,al=.035*lit+wave*.5;if(open)al=.55*(1-e);
          x.lineWidth=wave||open?1.1:.7;x.strokeStyle='rgba(226,234,250,'+al+')';x.stroke();x.restore()});
      }
      function hud(t){
        var f=1-seg(t,T.crack-60,T.open);if(f<=0)return;x.save();x.globalAlpha=f;
        var s0=-Math.PI*1.25,sw=Math.PI*1.5,grow=out(seg(t,120,900)),q,a,on;
        // Zündfunke und Horizontlinie
        var h=out(seg(t,0,420)),hf=1-seg(t,420,900);if(hf>0){var g=x.createLinearGradient(CX-W*.6*h,0,CX+W*.6*h,0);g.addColorStop(0,'rgba(255,42,42,0)');g.addColorStop(.5,'rgba(255,90,82,'+hf+')');g.addColorStop(1,'rgba(255,42,42,0)');x.fillStyle=g;x.fillRect(CX-W*.6*h,CY-.75,W*1.2*h,1.5)}
        // Drehzahl: zwei Gasstöße, dann in den roten Bereich
        var rev=.62*io(seg(t,480,860))-.34*io(seg(t,860,1080))+.72*io(seg(t,1080,1880)),jit=t>1880&&t<T.crack?Math.sin(t/11)*.004:0;rev=cl(rev+jit);
        // Skala
        for(i=0;i<=80;i++){q=i/80;if(q>grow)break;a=s0+sw*q;on=q<=rev&&rev>0;var big=i%10===0,red=i>=66;x.beginPath();x.moveTo(CX+Math.cos(a)*R*(big?.9:.945),CY+Math.sin(a)*R*(big?.9:.945));x.lineTo(CX+Math.cos(a)*R,CY+Math.sin(a)*R);x.lineWidth=big?2:1;x.strokeStyle=red?(on?'#ff2a2a':'#8e0012'):on?'#f1f1f3':'#4a4a54';x.stroke();
          if(big){x.fillStyle=red?'#ff5a52':on?'#f1f1f3':'#8f8f9a';x.font='500 '+Math.round(R*.085)+'px Saira,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(String(i/10),CX+Math.cos(a)*R*.81,CY+Math.sin(a)*R*.81)}}
        arc(R*1.035,s0,s0+sw*grow,1,'rgba(226,234,250,.28)');arc(R*1.035,s0+sw*.825,s0+sw*Math.max(.825,grow),3,'#d5001c');
        // Gegenläufige Ringe
        var spin=t/1000;
        [[1.13,.9,5,.62,1.2,.3],[1.19,-.55,3,.38,2.5,.16],[.69,-1.1,8,.7,1,.26],[.64,.7,2,.22,2,.6]].forEach(function(r,ri){var gg=out(seg(t,200+ri*130,1000+ri*130));for(var k=0;k<r[2];k++){var b=spin*r[1]+k*TAU/r[2]+(1-gg)*2.4*(ri%2?1:-1);arc(R*r[0],b,b+TAU/r[2]*r[3]*gg,r[4],ri===3?'rgba(255,42,42,.8)':'rgba(226,234,250,'+r[5]+')')}});
        // Zeiger
        if(t>420){a=s0+sw*rev;var nf=seg(t,420,560);x.save();x.translate(CX,CY);x.rotate(a);x.globalAlpha=f*nf;var tr=x.createConicGradient?1:0;
          if(tr&&rev>.02){x.save();x.rotate(-sw*Math.min(rev,.24));var cg=x.createConicGradient(0,0,0);cg.addColorStop(0,'rgba(255,42,42,0)');cg.addColorStop(sw*Math.min(rev,.24)/TAU,'rgba(255,42,42,.34)');cg.addColorStop(Math.min(1,sw*Math.min(rev,.24)/TAU+.001),'rgba(255,42,42,0)');x.fillStyle=cg;x.beginPath();x.arc(0,0,R*.94,0,sw*Math.min(rev,.24));x.arc(0,0,R*.69,sw*Math.min(rev,.24),0,true);x.fill();x.restore()}
          x.fillStyle='#ff2a2a';x.beginPath();x.moveTo(R*.985,0);x.lineTo(R*.7,-R*.014);x.lineTo(R*.7,R*.014);x.fill();x.restore()}
        // Scanlinie
        var sc=seg(t,560,1500);if(sc>0&&sc<1){var y=CY-R*1.25+R*2.5*io(sc),sg=x.createLinearGradient(0,y-46,0,y);sg.addColorStop(0,'rgba(255,42,42,0)');sg.addColorStop(1,'rgba(255,42,42,.13)');x.fillStyle=sg;x.fillRect(CX-R*1.3,y-46,R*2.6,46);x.fillStyle='rgba(255,120,112,.85)';x.fillRect(CX-R*1.3,y,R*2.6,1)}
        // Statuszeilen
        var bw=Math.min(330,W-56),bx=CX-bw/2,lh=25,by=Math.min(CY+R*1.36,H-lh*L.length-26);x.textBaseline='alphabetic';
        L.forEach(function(s,k){var a0=460+k*(1300/L.length),p=seg(t,a0,a0+190);if(!p)return;var ok=t>a0+300,last=k===L.length-1;x.font=(last?'600 ':'450 ')+'15px Saira,sans-serif';x.textAlign='left';x.fillStyle=ok?'#d6d6dc':'#8f8f9a';x.fillText(s.slice(0,Math.ceil(s.length*p)),bx,by+k*lh);
          var ww=x.measureText(s).width;x.fillStyle='rgba(226,234,250,.18)';if(p>=1)x.fillRect(bx+ww+12,by+k*lh-5,(bw-ww-40)*seg(t,a0+120,a0+300),1);
          if(ok){var ex=bx+bw-7,ey=by+k*lh-5;x.fillStyle=last?'#ff2a2a':'#f1f1f3';x.beginPath();x.moveTo(ex,ey-5);x.lineTo(ex+5,ey);x.lineTo(ex,ey+5);x.lineTo(ex-5,ey);x.fill()}});
        x.restore();
      }
      function mark(t){
        if(t<T.fly)return;var g=target(),mv=io(seg(t,T.open,T.end-60)),px=CX+(g.x-CX)*mv,py=CY+(g.y-CY)*mv,s=S+(g.s-S)*mv,lk=seg(t,T.lock,T.lock+(short?150:320));
        if(t>=T.lock&&lk<1){var fl=1-lk,rg=x.createRadialGradient(CX,CY,0,CX,CY,R*1.5);rg.addColorStop(0,'rgba(255,60,50,'+.5*fl+')');rg.addColorStop(1,'rgba(255,42,42,0)');x.fillStyle=rg;x.fillRect(CX-R*1.5,CY-R*1.5,R*3,R*3);x.beginPath();x.arc(CX,CY,R*(.6+out(lk)*1.1),0,TAU);x.lineWidth=2.5*fl;x.strokeStyle='rgba(255,200,195,'+fl+')';x.stroke()}
        x.save();x.translate(px,py);x.scale(s,s);x.translate(-32,-32);
        if(t>=T.lock+40)F.forEach(function(p,i){poly(p);var lg=x.createLinearGradient(p[0][0],p[1][1],p[2][0],p[3][1]);lg.addColorStop(0,G[i][0]);lg.addColorStop(1,G[i][1]);x.fillStyle=lg;x.fill()});
        else chips.forEach(function(q){var k=seg(t,T.fly+q.del*(T.lock-T.fly),T.lock),e=back(k),r=1-e;if(k<=0)return;x.save();x.globalAlpha=cl(k*3);x.translate(q.mx+q.fx*(1-out(k))*.9,q.my+q.fy*(1-out(k))*.9);x.rotate(q.rot*(1-out(k)));var z=1+r*.8;x.scale(z,z);x.translate(-q.mx,-q.my);poly(q.t);
          var hot=seg(t,T.lock-160,T.lock+40);
          if(hot<1){var og=x.createLinearGradient(q.t[0][0],q.t[0][1],q.t[2][0],q.t[2][1]);og.addColorStop(0,'#565662');og.addColorStop(.38,'#1c1c22');og.addColorStop(.4,'#0c0c0f');og.addColorStop(1,'#25252c');x.fillStyle=og;x.fill();x.beginPath();x.moveTo(q.t[0][0],q.t[0][1]);x.lineTo(q.t[1][0],q.t[1][1]);x.lineWidth=.5;x.strokeStyle='rgba(236,242,255,.9)';x.stroke();poly(q.t);x.lineWidth=.22;x.strokeStyle='rgba(226,234,250,.4)';x.stroke()}
          if(hot>0){x.globalAlpha*=hot;var b=F[q.g],lg=x.createLinearGradient(b[0][0],b[1][1],b[2][0],b[3][1]);lg.addColorStop(0,G[q.g][0]);lg.addColorStop(1,G[q.g][1]);x.fillStyle=lg;x.fill();x.lineWidth=.15;x.strokeStyle=lg;x.stroke()}
          x.restore()});
        // Glaslicht läuft einmal über das Zeichen
        if(t>=T.lock){x.beginPath();F.forEach(function(p){x.moveTo(p[0][0],p[0][1]);p.slice(1).forEach(function(v){x.lineTo(v[0],v[1])});x.closePath()});x.clip();x.fillStyle='rgba(255,255,255,.3)';x.beginPath();x.moveTo(3,20);x.lineTo(25,6);x.lineTo(26.4,13);x.lineTo(7,24.6);x.fill();var w=-20+110*seg(t,T.lock,T.lock+(short?220:420));x.fillStyle='rgba(255,255,255,.55)';x.beginPath();x.moveTo(w,0);x.lineTo(w+9,0);x.lineTo(w-9,64);x.lineTo(w-18,64);x.fill()}
        x.restore();
      }
      function frame(t){x.setTransform(D,0,0,D,0,0);x.clearRect(0,0,W,H);stone(t);if(!short)hud(t);mark(t)}
      if(o._frame){window.__bootFrame=frame} // nur für die Demo-Seite: Einzelbilder
      var t0=0,off=0,skipped=false;
      skip=function(){if(skipped||done||o._frame)return;skipped=true;var now=performance.now()-t0+off;if(now<T.open)off+=T.open-now};
      function tick(now){if(done)return;try{if(!t0)t0=now;var t=now-t0+off;if(t>=T.end)return fin();frame(t);raf=requestAnimationFrame(tick)}catch(e){fin()}}
      el.addEventListener('pointerdown',function(){skip()});document.addEventListener('keydown',skip);window.addEventListener('resize',fin);
      if(o._frame)return;
      raf=requestAnimationFrame(tick);timer=setTimeout(fin,T.end+120);
    }catch(e){fin()}
  });
}
window.BOOT={run:run};
Object.defineProperty(window.BOOT,'logo',{get:logo,enumerable:true}); // jedes Mal eigene Verlaufs-IDs
try{document.querySelectorAll('.brand-mark').forEach(function(m){if(!m.firstElementChild)m.innerHTML=logo()})}catch(e){}
})();
