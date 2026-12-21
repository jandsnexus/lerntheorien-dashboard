/* Logik des Dashboards. Die Inhalte stehen in data.js. */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const KEY='pp-lerntheorien-1';
let S={plan:{},known:{},miss:{},best:0,bm:{},ans:{},t0:'09:00'};
try{S={...S,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}stats()};
const press=(bs,i)=>bs.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const bar=(l,v,p,k)=>`<button class="bar" data-k="${k}"><span>${l}</span><span>${v}</span><i style="--p:${p}%"></i></button>`;

/* ---------- Tagesplan ---------- */
const PLAN=[['Was ist Lernen?','Kapitel lesen, dann abdecken und laut aufsagen','#l-lernen',30],['Pawlow verstehen','Begriffe, Schema, zwei Gesetze, höhere Ordnung','#l-klassisch',55],['Karten: Lernen und Pawlow','Bis alle auf „Kann ich“ stehen','#karten',25],['Pause','Aufstehen, trinken, Handy weg',0,20],['Thorndike','Definition und drei Gesetze','#l-thorndike',30],['Skinner','Kontingenzschema, Verstärker, Relativität','#l-skinner',55],['Karten: Thorndike und Skinner','Danach die Verwechslungen lesen','#karten',25],['Pause','Richtig essen, raus an die Luft',0,45],['Zwei Fälle schreiben','Nico und Susi mit Zeitdruck, dann mit der Lösung vergleichen','#faelle',80],['Quiz','Beide Modi, Fehler wiederholen','#quiz',30],['Prüfungsformate','Aufbau und Gewichtung einprägen','#pruefung',15],['Letzte Runde am Abend','Alle Definitionen einmal abgedeckt aufsagen','#lernen',20]];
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
$('#s1').textContent=`${n}/${PLAN.length}`;$('#s2').textContent=`${k}/${CARDS.length}`;$('#s4').textContent=`${f}/${CASES.length}`;$('#s3').textContent=S.best?S.best+' %':'offen';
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
let ei=0,si=0;$('#ex').innerHTML=EX.map(e=>`<button>${e[0]}</button>`).join('');
const eb=$$('#ex button'),sb=$$('#steps button');
const sig=()=>{const e=EX[ei],u=si===0||si===2,n=si>0;press(eb,ei);press(sb,si);
$('#n1').innerHTML=`<b>UCS</b>${e[1]}`;$('#n2').innerHTML=`<b>${si===3?'CS':'NS'}</b>${e[2]}`;$('#n3').innerHTML=si===1?'<b>Reaktion</b>keine spezifische':`<b>${si===3?'CR':'UCR'}</b>${e[3]}${si===3?', erlernt':', angeboren'}`;
$('#n1').classList.toggle('on',u);$('#p1').classList.toggle('on',u);$('#n2').classList.toggle('on',n);$('#p2').classList.toggle('on',si>1);$('#n3').classList.toggle('on',si!==1)};
eb.forEach((b,i)=>b.onclick=()=>{ei=i;sig()});sb.forEach((b,i)=>b.onclick=()=>{si=i;sig()});

/* ---------- Kontingenz ---------- */
const KO=[[['Positive Verstärkung',1,'Ratte 1 bekommt Futter.'],['Bestrafung 2. Art',0,'Ratte 4 verliert ihr Futter.']],[['Bestrafung 1. Art',0,'Ratte 3 bekommt einen Stromschlag.'],['Negative Verstärkung',1,'Ratte 2 schaltet den Strom ab.']]];
let ka=1,kb=1;const A=$$('#ka button'),B=$$('#kb button');
const kon=()=>{press(A,ka);press(B,kb);const r=KO[ka][kb];$('#ko').className='out'+(r[1]?'':' pn');$('#ko').innerHTML=`<b>${r[0]}</b>Das Verhalten wird <strong>${r[1]?'häufiger':'seltener'}</strong> gezeigt.<br><span class="dim">${r[2]}</span>`};
A.forEach((b,i)=>b.onclick=()=>{ka=i;kon()});B.forEach((b,i)=>b.onclick=()=>{kb=i;kon()});

/* ---------- Abdecken ---------- */
$('#hide').onclick=e=>{const on=$('#lt').classList.toggle('hid');e.target.setAttribute('aria-pressed',on);e.target.textContent=on?'Aufdecken':'Abdecken';$$('.k.sh').forEach(k=>k.classList.remove('sh'))};
$('#lt').onclick=e=>{const k=e.target.closest('.k');if(k)k.classList.toggle('sh')};

/* ---------- Karten ---------- */
let top_='alle',Q=[],flip=0,hist=[];
const pool=()=>CARDS.filter(c=>top_==='alle'||c.t===top_);
const deck=()=>{Q=shuf(pool().filter(c=>!S.known[c.id]));flip=0;hist=[];card()};
const card=()=>{const n=pool(),c=Q[0],el=$('#card');$('#cinfo').textContent=`${n.filter(x=>S.known[x.id]).length} von ${n.length} sitzen`;
$('#yes').disabled=$('#no').disabled=!c;$('#undo').disabled=!hist.length;el.className=flip?'back':'';
el.innerHTML=c?(flip?`<small>${c.f}</small><span>${c.b}</span>`:`<small>${TOP[c.t]}</small><b>${c.f}</b><small>Sag die Antwort laut, dann tippen</small>`):'<b>Alles gewusst.</b><span>Wähle ein anderes Thema oder starte dieses neu.</span>'};
$('#card').onclick=()=>{if(Q[0]){flip^=1;card()}};
const go=k=>{const c=Q.shift();if(!c)return;hist.push([c,k]);if(k)S.known[c.id]=1;else{S.miss[c.id]=(S.miss[c.id]||0)+1;Q.splice(Math.min(4,Q.length),0,c)}flip=0;save();card()};
$('#yes').onclick=()=>go(1);$('#no').onclick=()=>go(0);
$('#undo').onclick=()=>{const h=hist.pop();if(!h)return;if(h[1])delete S.known[h[0].id];else{Q.splice(Q.lastIndexOf(h[0]),1);S.miss[h[0].id]--}Q.unshift(h[0]);flip=0;save();card()};
$('#creset').onclick=()=>{pool().forEach(c=>delete S.known[c.id]);save();deck()};
$('#ctop').innerHTML=[['alle','Alle'],...Object.entries(TOP)].map(([k,v])=>`<button data-k="${k}">${v}</button>`).join('');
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
const bs=$$('.op button');bs.forEach((b,i)=>b.onclick=()=>{if($('#qx'))return;max++;const ok=i===q[2];if(ok)pts++;else{b.classList.add('no');miss.push(q)}bs[q[2]].classList.add('ok');$('#qw').innerHTML=`<p class="why ${ok?'ok':'no'}"><b>${ok?'Richtig.':'Falsch.'}</b> ${q[3]}</p><br>${next}`;$('#qx').onclick=()=>{qi++;ask()}})}
else{const st=shuf(q[1]),a=[];B.innerHTML=head+`<h3 style="margin-top:0">${q[0]}</h3>${st.map((s,i)=>`<div class="st"><span>${s[0]}</span><div class="rf" data-i="${i}"><button aria-pressed="false">Richtig</button><button aria-pressed="false">Falsch</button></div></div>`).join('')}<br><button class="btn" id="qc" disabled>Prüfen</button>`;
$$('.rf').forEach((r,i)=>{const bs=[...r.children];bs.forEach((b,j)=>b.onclick=()=>{if($('#qx'))return;press(bs,j);a[i]=j?0:1;$('#qc').disabled=st.some((_,k)=>a[k]==null)})});
$('#qc').onclick=e=>{let ok=0;st.forEach((s,i)=>{const r=a[i]===s[1];ok+=r;$$('.st')[i].insertAdjacentHTML('beforeend',`<p class="why ${r?'ok':'no'}"><b>${r?'Stimmt.':'Leider nein.'}</b> Die Aussage ist ${s[1]?'richtig':'falsch'}. ${s[2]}</p>`)});pts+=ok;max+=4;if(ok<4)miss.push(q);e.target.outerHTML=`<p><b>${ok} von 4</b></p>${next}`;$('#qx').onclick=()=>{qi++;ask();$('#quiz').scrollIntoView()}}}};
const qm=$$('#qm button');qm.forEach((b,i)=>b.onclick=()=>{press(qm,i);mode=i;quiz()});

/* ---------- Fälle ---------- */
$('#cn').innerHTML=CASES.map(c=>`<button data-c="${c.id}">${c.n}</button>`).join('');
$$('#cn button').forEach(b=>b.onclick=()=>$('#c-'+b.dataset.c).scrollIntoView());
$('#cb').innerHTML=CASES.map(c=>`<div class="case" id="c-${c.id}"><h3>${c.h}</h3><p class="dim" style="font-size:14px">${c.src}</p>${c.ln?`<div class="box"><ol class="ln" style="counter-reset:l ${c.off||0}">${c.ln.map(l=>`<li><span>${l}</span></li>`).join('')}</ol></div>`:`<div class="box"><p>${c.tx}</p></div>`}<p class="task">${c.q}</p><label for="a-${c.id}">Deine Antwort</label><textarea id="a-${c.id}" placeholder="Einleitung, Einordnung, Begriffe, Transfer mit Zeilen"></textarea><details><summary>Musterlösung zeigen</summary><div class="sol">${c.s}</div></details></div>`).join('');
$$('textarea').forEach(t=>{const k=t.id.slice(2);t.value=S.ans[k]||'';t.oninput=()=>{S.ans[k]=t.value;save()}});

/* ---------- Ansichten ---------- */
const V=$$('.view'),N=$$('nav a');
const route=()=>{const h=location.hash.slice(1)||'start',el=document.getElementById(h),v=el?.closest('.view')||V[0];
V.forEach(x=>x.hidden=x!==v);document.body.dataset.view=v.id;N.forEach(a=>{const on=a.hash==='#'+v.id;a.classList.toggle('on',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
if(el&&el!==v)el.scrollIntoView();else scrollTo(0,0)};
addEventListener('hashchange',route);
plan();stats();sig();kon();deck();quiz();route();
}
