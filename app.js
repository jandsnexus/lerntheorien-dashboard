/* Logik des Dashboards. Die Inhalte stehen in data.js. */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const KEY='pp-lerntheorien-1';
let S={plan:{},known:{},miss:{},best:0,bm:{},ans:{},t0:'09:00'};
try{S={...S,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
/* Version 2: Skinner-Block entfernt, gespeicherte Häkchen rücken auf */
if((S.v||1)<2){const p={};for(const i in S.plan)if(+i!==5)p[+i>5?i-1:i]=1;S.plan=p;S.v=2}
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const fx=(el,k,ms=420,o={})=>{if(!still&&el?.animate)el.animate(k,{duration:ms,easing:'cubic-bezier(.2,.8,.2,1)',...o})};
const cut=el=>{if(still)return;const s=document.createElement('i');s.className='cut';el.append(s);s.onanimationend=()=>s.remove();setTimeout(()=>s.remove(),700)};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}stats()};
const pill=t=>{const p=t?.querySelector('.pill'),a=t?.querySelector('[aria-pressed=true],[aria-current]');if(p&&a&&a.offsetWidth){p.style.cssText=`width:${a.offsetWidth}px;height:${a.offsetHeight}px;transform:translate(${a.offsetLeft}px,${a.offsetTop}px)`;if(t.scrollWidth>t.clientWidth)t.scrollTo({left:a.offsetLeft-(t.clientWidth-a.offsetWidth)/2,behavior:'smooth'})}};
const press=(bs,i)=>{bs.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));pill(bs[0]?.closest('.tabs'))};
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const bar=(l,v,p,k)=>`<button class="bar" data-k="${k}"><span>${l}</span><span>${v}</span><i style="--p:${p}%"></i></button>`;

/* ---------- Tagesplan ---------- */
const PLAN=[['Was ist Lernen?','Kapitel lesen, dann abdecken und laut aufsagen','#l-lernen',30],['Pawlow verstehen','Begriffe, Schema, zwei Gesetze, höhere Ordnung','#l-klassisch',55],['Karten: Lernen und Pawlow','Bis alle auf „Kann ich“ stehen','#karten',25],['Pause','Aufstehen, trinken, Handy weg',0,15],['Thorndike','Definition und drei Gesetze','#l-thorndike',30],['Karten: Thorndike','Danach die Verwechslungen lesen','#karten',15],['Pause','Richtig essen, raus an die Luft',0,30],['Zwei Fälle schreiben','Nico und die Maus mit Zeitdruck, dann mit der Lösung vergleichen','#faelle',75],['Quiz','Beide Modi, Fehler wiederholen','#quiz',25],['Prüfungsformate','Aufbau und Gewichtung einprägen','#pruefung',15],['Letzte Runde','Alle Definitionen einmal abgedeckt aufsagen','#lernen',15]];
const hm=m=>String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
const plan=()=>{const [h,m]=(S.t0||'09:00').split(':').map(Number),s=h*60+m,cur=PLAN.findIndex((_,i)=>!S.plan[i]);let t=s,at=s;
$('#plan').innerHTML=PLAN.map((p,i)=>{if(i===cur)at=t;const o=`<li class="${S.plan[i]?'done':i===cur?'cur':''}"><time>${hm(t)}</time><div>${p[2]?`<a href="${p[2]}">${p[0]}</a>`:`<b>${p[0]}</b>`}<small>${p[3]} Min. ${p[1]}</small></div><input type="checkbox" id="pl${i}" aria-label="${p[0]} erledigt" ${S.plan[i]?'checked':''}></li>`;t+=p[3];return o}).join('');
$('#tend').textContent=`fertig gegen ${hm(t)} Uhr, ${Math.floor((t-s)/60)} Std. ${(t-s)%60} Min. mit Pausen`;
const p=PLAN[cur];$('#now').innerHTML=p?`<div><span class="t">Jetzt dran, Block ${cur+1} von ${PLAN.length}</span><h3>${p[0]}</h3><p class="dim">${p[1]}. ${p[3]} Minuten, geplant ab ${hm(at)} Uhr.</p></div><div class="row">${p[2]?`<a class="btn" href="${p[2]}">Loslegen</a>`:''}<button id="nd">Erledigt</button></div>`:`<div><span class="t">Alle ${PLAN.length} Blöcke geschafft</span><h3>Du bist durch.</h3><p class="dim">Wenn noch Zeit ist: Schreib einen weiteren Fall.</p></div><div class="row"><a class="btn" href="#faelle">Zu den Fällen</a></div>`;
if(p)$('#nd').onclick=()=>{S.plan[cur]=1;save();plan()}};
$('#plan').onchange=e=>{const id=e.target.id,i=id.slice(2);if(e.target.checked)S.plan[i]=1;else delete S.plan[i];save();plan();document.getElementById(id).focus()};
$('#t0').value=S.t0;$('#t0').onchange=e=>{if(e.target.value){S.t0=e.target.value;save();plan()}};

/* ---------- Kennzahlen ---------- */
const stats=()=>{const n=Object.keys(S.plan).length,k=CARDS.filter(c=>S.known[c.id]).length,f=CASES.filter(c=>(S.ans[c.id]||'').trim().length>=200).length;
$('#s1').textContent=`${n}/${PLAN.length}`;$('#s2').textContent=`${k}/${CARDS.length}`;$('#s4').textContent=`${f}/${CASES.length}`;$('#s3').textContent=S.best?S.best+' %':'offen';$$('[data-s]').forEach(e=>{const t=$('#s'+e.dataset.s).textContent;e.textContent=e.dataset.s==='3'?(S.best?'bestes: '+t:'noch offen'):t+(e.dataset.s==='2'?' sitzen':' geschrieben')});
const g=Math.round((n/PLAN.length+k/CARDS.length+f/CASES.length+S.best/100)*25);$('#rt').textContent=g+' %';$('#rv').style.strokeDashoffset=100-g;$('#rv').style.opacity=g?1:0;
$('#tb').innerHTML=Object.entries(TOP).map(([t,l])=>{const a=CARDS.filter(c=>c.t===t),b=a.filter(c=>S.known[c.id]).length;return bar(l,`${b} von ${a.length}`,b/a.length*100,t)}).join('');
$('#qbars').innerHTML=['Kprim','Begriff zuordnen'].map((l,i)=>bar(l,S.bm[i]?`bestes ${S.bm[i]} %`:'noch offen',S.bm[i]||0,i)).join('');
const w=CARDS.filter(c=>S.miss[c.id]&&!S.known[c.id]).sort((a,b)=>S.miss[b.id]-S.miss[a.id]).slice(0,4);
$('#weak').innerHTML=w.length?w.map(c=>`<li><b>${c.f}</b><small>${c.b}</small></li>`).join(''):'<li class="dim">Karten, bei denen du „Nochmal“ tippst, stehen hier mit Lösung.</li>'};
$('#tb').onclick=e=>{const b=e.target.closest('.bar');if(b){location.hash='karten';cb.find(x=>x.dataset.k===b.dataset.k).click()}};
$('#qbars').onclick=e=>{const b=e.target.closest('.bar');if(b){location.hash='quiz';qm[+b.dataset.k].click()}};

/* ---------- Suche ---------- */
$('#q').oninput=e=>{const v=e.target.value.trim().toLowerCase(),h=$('#hits');h.hidden=v.length<2;if(h.hidden)return;
const f=c=>c.f.toLowerCase().includes(v),r=CARDS.filter(c=>f(c)||c.b.toLowerCase().includes(v)).sort((a,b)=>f(b)-f(a)).slice(0,6);
h.innerHTML=r.length?r.map(c=>`<dt>${c.f}</dt><dd>${c.b}</dd>`).join(''):'<dd style="padding-top:12px">Kein Treffer. Versuch es mit einem kürzeren Wort.</dd>'};

/* ---------- Schema: klassisches Konditionieren ---------- */
const EX=[['Pawlows Hund','Futter','Glockenton','Speichelfluss'],['Marie','Angeschrien werden','Frau Grobe','Angst, Weinen'],['Spritze','Stich, Schmerz','Spritze','Angst'],['Alte Dame','Schmerz beim Sturz','Treppe','Angst'],['Nico','Speichelfluss','Kinder der Gruppe','Ekel']];
const SO=['<b>Vor dem Lernen</b>Der unbedingte Reiz löst ohne Lernprozess eine angeborene Reaktion aus.','<b>Vor dem Lernen</b>Der neutrale Reiz führt zu keiner spezifischen Reaktion.','<b>Gesetz der Kontiguität</b>Beide Reize treten (meist) mehrmals in zeitlicher und räumlicher Nähe auf.','<b>Nach dem Lernen</b>Der frühere neutrale Reiz ist jetzt der bedingte Reiz und löst allein die erlernte Reaktion aus.'];
let ei=0,si=0;$('#ex').innerHTML=EX.map(e=>`<button>${e[0]}</button>`).join('');
const eb=$$('#ex button'),sb=$$('#steps button');
const sig=()=>{const e=EX[ei],u=si===0||si===2,n=si>0;press(eb,ei);press(sb,si);
$('#n1').innerHTML=`<b>UCS</b>${e[1]}`;$('#n2').innerHTML=`<b>${si===3?'CS':'NS'}</b>${e[2]}`;$('#n3').innerHTML=si===1?'<b>Reaktion</b>keine spezifische':`<b>${si===3?'CR':'UCR'}</b>${e[3]}${si===3?', erlernt':', angeboren'}`;
$('#n1').classList.toggle('on',u);$('#p1').classList.toggle('on',u);$('#n2').classList.toggle('on',n);$('#p2').classList.toggle('on',si>1);$('#n3').classList.toggle('on',si!==1);$('#so').innerHTML=SO[si]};
eb.forEach((b,i)=>b.onclick=()=>{ei=i;sig()});sb.forEach((b,i)=>b.onclick=()=>{si=i;sig()});

/* ---------- Thorndikes Katze ---------- */
const ACT=['Kratzen','Beißen','Miauen','Springen','Rütteln'];
let fail=5,sat=0,runs=[];
const cat=(msg,tried=[])=>{$('#cb2').innerHTML=runs.slice(-9).map((n,i,a)=>`<span class="${i===a.length-1?'new':''}" style="--n:${n}"><b>${n}</b><i></i></span>`).join('');
$('#acts').innerHTML=tried.map((t,i)=>`<span class="${t==='Hebel'?'hit':''}" style="--d:${i*90}ms">${t}</span>`).join('');$('#co').innerHTML=msg};
const run=()=>{if(sat)return cat('<b>Gesetz der Bereitschaft</b>Die Katze ist satt. Ohne Bedürfnis probiert sie nichts aus und lernt nichts.');
const t=[...shuf(ACT).slice(0,fail),'Hebel'];runs.push(t.length);const was=fail;fail=Math.max(0,fail-1);
cat(was?'<b>Effektgesetz</b>Nur der Hebel führt zum Futter. Erfolglose Versuche werden immer weniger.':'<b>Gelernt</b>Sie drückt sofort den Hebel. Das erfolgreiche Verhalten bleibt.',t)};
$('#run').onclick=()=>{run();cut($('#co'))};
$('#sat').onclick=e=>{sat^=1;e.currentTarget.setAttribute('aria-pressed',!!sat);cat(sat?'<b>Gesetz der Bereitschaft</b>Die Katze ist satt. Starte einen Durchgang und schau, was passiert.':'<b>Gesetz der Bereitschaft</b>Sie hat wieder Hunger. Jetzt liegt ein Bedürfnis vor.')};
$('#rest').onclick=()=>{fail=Math.min(5,fail+2);cat('<b>Frequenzgesetz</b>Lange nicht geübt: Das Verhalten wird teilweise verlernt. Der nächste Durchgang braucht mehr Versuche.')};
run();run();

/* ---------- Abdecken ---------- */
$('#hide').onclick=e=>{const on=$('#lt').classList.toggle('hid');e.target.setAttribute('aria-pressed',on);e.target.textContent=on?'Begriffe aufdecken':'Begriffe abdecken';$$('.k.sh').forEach(k=>k.classList.remove('sh'))};
$('#lt').onclick=e=>{const k=e.target.closest('.k');if(k)k.classList.toggle('sh')};

/* ---------- Karten ---------- */
let top_='alle',Q=[],flip=0,hist=[];
const pool=()=>CARDS.filter(c=>top_==='alle'||c.t===top_);
const deck=()=>{Q=shuf(pool().filter(c=>!S.known[c.id]));flip=0;hist=[];card()};
const card=()=>{const n=pool(),c=Q[0],el=$('#card');$('#cinfo').textContent=`${n.filter(x=>S.known[x.id]).length} von ${n.length} sitzen`;
$('#yes').disabled=$('#no').disabled=!c;$('#undo').disabled=!hist.length;el.className=flip?'back':'';
el.innerHTML=c?(flip?`<small>${c.f}</small><span>${c.b}</span>`:`<small>${TOP[c.t]}</small><b>${c.f}</b><small>Sag die Antwort laut, dann tippen</small>`):'<b>Alles gewusst.</b><span>Wähle ein anderes Thema oder starte dieses neu.</span>'};
$('#card').onclick=()=>{if(Q[0]){flip^=1;card();fx($('#card'),[{transform:'perspective(1000px) rotateY(88deg)',filter:'brightness(2)'},{transform:'none',filter:'none'}],460)}};
const go=k=>{const c=Q.shift();if(!c)return;hist.push([c,k]);if(k)S.known[c.id]=1;else{S.miss[c.id]=(S.miss[c.id]||0)+1;Q.splice(Math.min(4,Q.length),0,c)}flip=0;save();card();const C=$('#card');if(k){cut(C);fx(C,[{transform:'translateY(-26px) scale(1.03)',opacity:.2},{transform:'none',opacity:1}],380)}else fx(C,[{transform:'translateX(-9px)'},{transform:'translateX(8px)'},{transform:'translateX(-5px)'},{transform:'none'}],300)};
$('#yes').onclick=()=>go(1);$('#no').onclick=()=>go(0);
$('#undo').onclick=()=>{const h=hist.pop();if(!h)return;if(h[1])delete S.known[h[0].id];else{Q.splice(Q.lastIndexOf(h[0]),1);S.miss[h[0].id]--}Q.unshift(h[0]);flip=0;save();card()};
$('#creset').onclick=()=>{pool().forEach(c=>delete S.known[c.id]);save();deck()};
$('#ctop').innerHTML='<i class="pill"></i>'+[['alle','Alle'],...Object.entries(TOP)].map(([k,v])=>`<button data-k="${k}">${v}</button>`).join('');
const cb=$$('#ctop button');cb.forEach((b,i)=>b.onclick=()=>{press(cb,i);top_=b.dataset.k;deck()});press(cb,0);
$('#clist').innerHTML=CARDS.map(c=>`<dt>${c.f}</dt><dd>${c.b}</dd>`).join('');

/* ---------- Quiz ---------- */
let mode=0,ql=[],qi=0,pts=0,max=0,miss=[],full=1;
const quiz=l=>{full=!l;ql=shuf(l||(mode?ZU:KP));qi=pts=max=0;miss=[];ask()};
const ask=()=>{const q=ql[qi],B=$('#qb');
if(!q){const p=Math.round(pts/max*100);if(full&&p>(S.bm[mode]||0)){S.bm[mode]=p;S.best=Math.max(S.best,p);save()}
B.innerHTML=`<p class="big">${p} %</p><p>${pts} von ${max} richtig. ${miss.length?`${miss.length} ${miss.length>1?'Fragen':'Frage'} mit Fehlern.`:'Kein Fehler.'}</p><div class="row">${miss.length?'<button class="btn" id="qr">Nur Fehler wiederholen</button>':''}<button class="btn b" id="qn">Neue Runde</button></div>`;
const m=[...miss];if($('#qr'))$('#qr').onclick=()=>quiz(m);$('#qn').onclick=()=>quiz();return}
const head=`<p class="dim">Frage ${qi+1} von ${ql.length}</p>`,next='<button class="btn b" id="qx">Weiter</button>';
if(mode){B.innerHTML=head+`<h3 style="margin-top:0">${q[0]}</h3><div class="op">${q[1].map(o=>`<button>${o}</button>`).join('')}</div><div id="qw"></div>`;
const bs=$$('.op button');bs.forEach((b,i)=>b.onclick=()=>{if($('#qx'))return;max++;const ok=i===q[2];if(ok)pts++;else{b.classList.add('no');miss.push(q)}bs[q[2]].classList.add('ok');$('#qw').innerHTML=`<p class="why ${ok?'ok':'no'}"><b>${ok?'Richtig.':'Falsch.'}</b> ${q[3]}</p><br>${next}`;cut(ok?b:bs[q[2]]);if(!ok)fx(b,[{transform:'translateX(-8px)'},{transform:'translateX(7px)'},{transform:'none'}],260);$('#qx').onclick=()=>{qi++;ask();fx($('#qb'),[{opacity:.1,transform:'translateX(36px)'},{opacity:1,transform:'none'}],340)}})}
else{const st=shuf(q[1]),a=[];B.innerHTML=head+`<h3 style="margin-top:0">${q[0]}</h3>${st.map((s,i)=>`<div class="st"><span>${s[0]}</span><div class="rf" data-i="${i}"><button aria-pressed="false">Richtig</button><button aria-pressed="false">Falsch</button></div></div>`).join('')}<br><button class="btn" id="qc" disabled>Prüfen</button>`;
$$('.rf').forEach((r,i)=>{const bs=[...r.children];bs.forEach((b,j)=>b.onclick=()=>{if($('#qx'))return;press(bs,j);a[i]=j?0:1;$('#qc').disabled=st.some((_,k)=>a[k]==null)})});
$('#qc').onclick=e=>{let ok=0;st.forEach((s,i)=>{const r=a[i]===s[1];ok+=r;$$('.st')[i].insertAdjacentHTML('beforeend',`<p class="why ${r?'ok':'no'}"><b>${r?'Stimmt.':'Leider nein.'}</b> Die Aussage ist ${s[1]?'richtig':'falsch'}. ${s[2]}</p>`)});pts+=ok;max+=4;if(ok<4)miss.push(q);$$('.why.ok').forEach(cut);e.target.outerHTML=`<p><b>${ok} von 4</b></p>${next}`;$('#qx').onclick=()=>{qi++;ask();$('#quiz').scrollIntoView();fx($('#qb'),[{opacity:.1,transform:'translateX(36px)'},{opacity:1,transform:'none'}],340)}}}};
const qm=$$('#qm button');qm.forEach((b,i)=>b.onclick=()=>{press(qm,i);mode=i;quiz()});

/* ---------- Fälle ---------- */
$('#cn').innerHTML='<i class="pill"></i>'+CASES.map(c=>`<a href="#c-${c.id}">${c.n}</a>`).join('');
$('#cb').innerHTML=CASES.map(c=>`<div class="case glass2 pad" id="c-${c.id}"><h3>${c.h}</h3><p class="dim" style="font-size:14px">${c.src}</p>${c.ln?`<div class="box"><ol class="ln" style="counter-reset:l ${c.off||0}">${c.ln.map(l=>`<li><span>${l}</span></li>`).join('')}</ol></div>`:`<div class="box"><p>${c.tx}</p></div>`}<p class="task">${c.q}</p><label for="a-${c.id}">Deine Antwort</label><textarea id="a-${c.id}" placeholder="Einleitung, Einordnung, Begriffe, Transfer mit Zeilen"></textarea><details><summary>Musterlösung zeigen</summary><div class="sol">${c.s}</div></details></div>`).join('');
$$('textarea').forEach(t=>{const k=t.id.slice(2);t.value=S.ans[k]||'';t.oninput=()=>{S.ans[k]=t.value;save()}});

/* ---------- Ansichten ---------- */
const V=$$('.view'),N=$$('nav a');let last='',sub={lernen:'l-lernen',faelle:'c-'+CASES[0].id};
const sbt=$$('#st button'),tps=$$('.tp'),tab=i=>{press(sbt,i);tps.forEach((t,k)=>t.hidden=k!==i);fx(tps[i],[{opacity:0,transform:'translateY(14px)'},{opacity:1,transform:'none'}],320)};sbt.forEach((b,i)=>b.onclick=()=>tab(i));

/* Glühwürmchen im Wald: pausieren, wenn der Tab im Hintergrund ist */
const ac=$('#ash'),ax=ac.getContext('2d');let ap=[],ar=0,on=0,tl=0;
const size=()=>{const r=ac.getBoundingClientRect(),k=Math.min(devicePixelRatio||1,2);ac.width=r.width*k;ac.height=r.height*k;ax.setTransform(k,0,0,k,0,0);ac.w=r.width;ac.h=r.height};
const born=y=>({x:Math.random()*ac.w,y:y??ac.h+8,r:Math.random()*1.9+.6,v:Math.random()*26+12,s:Math.random()*6,h:Math.random()<.45});
const tick=t=>{ar=0;if(!on)return;const dt=Math.min(.05,(t-tl)/1000||0);tl=t;ax.clearRect(0,0,ac.w,ac.h);for(const p of ap){p.y-=p.v*.45*dt;p.x+=Math.sin(t/1400+p.s)*12*dt;if(p.y<-8||p.x>ac.w+8)Object.assign(p,born());ax.globalAlpha=(.35+.65*Math.abs(Math.sin(t/1100+p.s)))*(p.h?1:.55);ax.fillStyle=p.h?'#f3ffa8':'#cfdd8a';ax.beginPath();ax.arc(p.x,p.y,p.r,0,7);ax.fill()}ar=requestAnimationFrame(tick)};
const ashes=v=>{on=v&&!still&&!document.hidden;if(on){size();if(!ap.length)ap=Array.from({length:34},()=>born(Math.random()*ac.h));if(!ar)ar=requestAnimationFrame(tick)}};
addEventListener('resize',()=>{if(on)size();$$('.tabs,nav').forEach(pill)});document.addEventListener('visibilitychange',()=>ashes(true));
const route=()=>{const h=location.hash.slice(1)||'start',el=document.getElementById(h),v=el?.closest('.view')||V[0],same=last===v.id;
V.forEach(x=>x.hidden=x!==v);
if(sub[v.id]){if(el!==v){const c=el?.closest('article,.case');if(c)sub[v.id]=c.id}
v.querySelectorAll('article,.case').forEach(x=>x.hidden=x.id!==sub[v.id]);v.querySelectorAll('.tabs a').forEach(a=>a.setAttribute('aria-pressed',a.hash==='#'+sub[v.id]))}
N.forEach(a=>{const o=a.hash==='#'+v.id;a.classList.toggle('on',o);o?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
document.body.dataset.view=v.id;pill($('nav'));v.querySelectorAll('.tabs').forEach(pill);
scrollTo(0,0);if(last)fx(same&&sub[v.id]?document.getElementById(sub[v.id]):v,[{opacity:0,transform:'translateY(18px) scale(.985)'},{opacity:1,transform:'none'}],380);last=v.id;ashes(true)};
document.fonts?.ready.then(()=>$$('.tabs,nav').forEach(pill));
addEventListener('hashchange',route);
tab(0);plan();stats();sig();deck();quiz();route();
}
