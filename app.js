/* Logik: Lernen, Quiz, Fälle. Die Inhalte stehen in data.js. */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const KEY='pp-lerntheorien-1';
let S={ans:{},bm:{}};
try{S={...S,...JSON.parse(localStorage.getItem(KEY)||'{}')}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
const fx=(el,k,ms=360)=>{if(!still&&el?.animate)el.animate(k,{duration:ms,easing:'cubic-bezier(.2,.8,.2,1)'})};
const rise=el=>fx(el,[{opacity:0,transform:'translateY(12px)'},{opacity:1,transform:'none'}]);
const shuf=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* Segmente mit gleitender Markierung */
const pill=t=>{const p=t?.querySelector(':scope>.pill'),a=t?.querySelector(':scope>[aria-pressed=true],:scope>[aria-current]');
if(!p)return;if(!a||!a.offsetWidth){p.style.opacity=0;return}
p.style.cssText=`opacity:1;width:${a.offsetWidth}px;height:${a.offsetHeight}px;transform:translate(${a.offsetLeft}px,${a.offsetTop}px)`;
if(t.scrollWidth>t.clientWidth)t.scrollTo({left:a.offsetLeft-(t.clientWidth-a.offsetWidth)/2,behavior:still?'auto':'smooth'})};
const press=(bs,i)=>{bs.forEach((b,j)=>b.setAttribute('aria-pressed',j===i));pill(bs[0]?.parentElement)};
const pills=()=>$$('.tabs,nav').forEach(pill);

/* ---------- Teste dich: Abrufen statt nochmal lesen ---------- */
$$('.self').forEach(el=>{el.innerHTML=CARDS.filter(c=>c.t===el.dataset.t).map(c=>`<details><summary>${c.f}</summary><p>${c.b}</p></details>`).join('')});

/* ---------- Abdecken ---------- */
$('#hide').onclick=e=>{const on=$('#lernen').classList.toggle('hid');e.currentTarget.setAttribute('aria-pressed',on);e.currentTarget.querySelector('span').textContent=on?'Aufdecken':'Abdecken';e.currentTarget.setAttribute('aria-label',on?'Begriffe aufdecken':'Begriffe abdecken');$$('.k.sh').forEach(k=>k.classList.remove('sh'))};
$('#lernen').addEventListener('click',e=>{const k=e.target.closest('.k');if(k&&$('#lernen').classList.contains('hid'))k.classList.toggle('sh')});

/* ---------- Pawlow Schritt für Schritt ---------- */
const EX=[['Pawlows Hund','Futter','Glockenton','Speichelfluss'],['Marie','Angeschrien werden','Frau Grobe','Angst, Weinen'],['Spritze','Stich, Schmerz','Spritze','Angst'],['Alte Dame','Schmerz beim Sturz','Treppe','Angst'],['Nico','Speichelfluss','Kinder der Gruppe','Ekel']];
const SO=['<b>Vor dem Lernen</b>Der unbedingte Reiz löst ohne Lernprozess eine angeborene Reaktion aus.','<b>Vor dem Lernen</b>Der neutrale Reiz führt zu keiner spezifischen Reaktion.','<b>Gesetz der Kontiguität</b>Beide Reize treten (meist) mehrmals in zeitlicher und räumlicher Nähe auf.','<b>Nach dem Lernen</b>Der frühere neutrale Reiz ist jetzt der bedingte Reiz und löst allein die erlernte Reaktion aus.'];
let ei=0,si=0;$('#ex').innerHTML=EX.map(e=>`<button>${e[0]}</button>`).join('');
const eb=$$('#ex button'),sb=$$('#steps button');
const sig=()=>{const e=EX[ei],u=si===0||si===2,n=si>0;press(eb,ei);press(sb,si);
$('#n1').innerHTML=`<b>UCS</b>${e[1]}`;$('#n2').innerHTML=`<b>${si===3?'CS':'NS'}</b>${e[2]}`;
$('#n3').innerHTML=si===1?'<b>Reaktion</b>keine spezifische':`<b>${si===3?'CR':'UCR'}</b>${e[3]}${si===3?', erlernt':', angeboren'}`;
$('#n1').classList.toggle('on',u);$('#p1').classList.toggle('on',u);$('#n2').classList.toggle('on',n);$('#p2').classList.toggle('on',si>1);$('#n3').classList.toggle('on',si!==1);$('#so').innerHTML=SO[si]};
eb.forEach((b,i)=>b.onclick=()=>{ei=i;sig()});sb.forEach((b,i)=>b.onclick=()=>{si=i;sig();rise($('#so'))});

/* ---------- Thorndikes Katze ---------- */
const ACT=['Kratzen','Beißen','Miauen','Springen','Rütteln'];
let fail=5,sat=0,runs=[];
const cat=(msg,tried=[])=>{$('#cb2').innerHTML=runs.slice(-9).map((n,i,a)=>`<span class="${i===a.length-1?'new':''}"><b>${n}</b><i style="--n:${n}"></i></span>`).join('');
$('#acts').innerHTML=tried.map((t,i)=>`<span class="${t==='Hebel'?'hit':''}" style="--d:${i*80}ms">${t}</span>`).join('');$('#co').innerHTML=msg};
const run=()=>{if(sat)return cat('<b>Gesetz der Bereitschaft</b>Die Katze ist satt. Ohne Bedürfnis probiert sie nichts aus und lernt nichts.');
const t=[...shuf(ACT).slice(0,fail),'Hebel'];runs.push(t.length);const was=fail;fail=Math.max(0,fail-1);
cat(was?'<b>Effektgesetz</b>Nur der Hebel führt zum Futter. Erfolglose Versuche werden immer weniger.':'<b>Gelernt</b>Sie drückt sofort den Hebel. Das erfolgreiche Verhalten bleibt.',t)};
$('#run').onclick=run;
$('#sat').onclick=e=>{sat^=1;e.currentTarget.setAttribute('aria-pressed',!!sat);cat(sat?'<b>Gesetz der Bereitschaft</b>Die Katze ist satt. Starte einen Durchgang und schau, was passiert.':'<b>Gesetz der Bereitschaft</b>Sie hat wieder Hunger. Jetzt liegt ein Bedürfnis vor.')};
$('#rest').onclick=()=>{fail=Math.min(5,fail+2);cat('<b>Frequenzgesetz</b>Lange nicht geübt: Das Verhalten wird teilweise verlernt. Der nächste Durchgang braucht mehr Versuche.')};
run();run();

/* ---------- Quiz ---------- */
let mode=0,ql=[],qi=0,pts=0,max=0,miss=[],full=1;
const quiz=l=>{full=!l;ql=shuf(l||(mode?ZU:KP));qi=pts=max=0;miss=[];ask()};
const next=()=>{qi++;ask();rise($('#qb'))};
const ask=()=>{const q=ql[qi],B=$('#qb');
if(!q){const p=Math.round(pts/max*100);if(full&&p>(S.bm[mode]||0)){S.bm[mode]=p;save()}
B.innerHTML=`<p class="big">${p} %</p><p>${pts} von ${max} richtig. ${miss.length?`${miss.length} ${miss.length>1?'Fragen':'Frage'} mit Fehlern.`:'Kein Fehler.'}</p><p class="dim">Dein Bestwert hier: ${S.bm[mode]||p} %</p><div class="row">${miss.length?'<button class="btn" id="qr">Nur Fehler wiederholen</button>':''}<button id="qn">Neue Runde</button></div>`;
const m=[...miss];if($('#qr'))$('#qr').onclick=()=>quiz(m);$('#qn').onclick=()=>quiz();return}
const head=`<div class="prog"><i style="width:${qi/ql.length*100}%"></i></div><p class="dim sm">Frage ${qi+1} von ${ql.length}</p>`;
if(mode){B.innerHTML=head+`<h3>${q[0]}</h3><div class="op">${q[1].map(o=>`<button>${o}</button>`).join('')}</div><div id="qw"></div>`;
const bs=$$('.op button');bs.forEach((b,i)=>b.onclick=()=>{if($('#qx'))return;max++;const ok=i===q[2];if(ok)pts++;else{b.classList.add('no');miss.push(q)}bs[q[2]].classList.add('ok');
$('#qw').innerHTML=`<p class="why ${ok?'ok':''}"><b>${ok?'Richtig.':'Falsch.'}</b> ${q[3]}</p><button class="btn" id="qx">Weiter</button>`;$('#qx').onclick=next})}
else{const st=shuf(q[1]),a=[];
B.innerHTML=head+`<h3>${q[0]}</h3>${st.map(s=>`<div class="st"><span>${s[0]}</span><div class="tabs rf"><i class="pill"></i><button aria-pressed="false">Richtig</button><button aria-pressed="false">Falsch</button></div></div>`).join('')}<button class="btn" id="qc" disabled>Prüfen</button>`;
$$('.rf').forEach((r,i)=>{const bs=[...r.querySelectorAll('button')];bs.forEach((b,j)=>b.onclick=()=>{if($('#qx'))return;press(bs,j);a[i]=j?0:1;$('#qc').disabled=st.some((_,k)=>a[k]==null)})});
$('#qc').onclick=e=>{let ok=0;st.forEach((s,i)=>{const r=a[i]===s[1];ok+=r;$$('.st')[i].insertAdjacentHTML('beforeend',`<p class="why ${r?'ok':''}"><b>${r?'Stimmt.':'Leider nein.'}</b> Die Aussage ist ${s[1]?'richtig':'falsch'}. ${s[2]}</p>`)});
pts+=ok;max+=4;if(ok<4)miss.push(q);e.currentTarget.outerHTML=`<p class="score">${ok} von 4</p><button class="btn" id="qx">Weiter</button>`;$('#qx').onclick=()=>{next();$('#quiz').scrollIntoView()}}}};
const qm=$$('#qm button');qm.forEach((b,i)=>b.onclick=()=>{press(qm,i);mode=i;quiz()});press(qm,0);quiz();

/* ---------- Fälle ---------- */
const CM=new Map([...CASES,...CASEX].map(c=>[c.id,c]));
const done=id=>(S.ans[id]||'').trim().length>=200;
const list=()=>{$('#flist').innerHTML=GROUPS.map(([g,ids])=>`<h3 class="gh">${g}</h3><div class="glass list">${ids.map(i=>{const c=CM.get(i);return `<a href="#c-${i}"><span><b>${c.h}</b><small>${c.n}${c.nu?' · neuer Fall':''}${c.ln?'':c.id==='maus'?' · Material':' · ohne Zeilen'}</small></span><em>${done(i)?'Geschrieben':''}</em></a>`}).join('')}</div>`).join('')};
const zl=s=>s.replace(/\((?:vgl\. )?Z\. [^)]*\)/g,m=>`<button type="button" class="zl">${m}</button>`);
const refs=s=>{const r=new Set();for(const m of s.matchAll(/Z\.\s?(\d+)(?:\s?[–-]\s?(\d+)|\s?(ff?)\.?)?/g)){const a=+m[1],b=m[2]?+m[2]:m[3]==='ff'?a+2:m[3]==='f'?a+1:a;for(let i=a;i<=b;i++)r.add(i)}return r};
const CHECK=['Einleitung: Im Folgenden wird mit Hilfe …','Einordnung: Vertreter, Behaviorismus, Definition','Jeder nötige Begriff definiert','Jeder Begriff mit Textstelle (Z.)'];
const open_=c=>{
$('#cv').innerHTML=`<a class="back" href="#faelle">Alle Fälle</a><h2 class="lt">${c.h}</h2><p class="dim sm">${c.src}</p>
<section class="glass pad">${c.ln?`<ol class="ln">${c.ln.map((l,i)=>`<li data-n="${i+1+(c.off||0)}">${l}</li>`).join('')}</ol>`:`<p style="margin:0">${c.tx}</p>`}</section>
<section class="glass pad"><p class="task">${c.q}</p><label for="ans">Deine Antwort</label><textarea id="ans" placeholder="Einleitung, Einordnung, Begriffe, Transfer mit Zeilen"></textarea>
<p class="lab">Hast du an alles gedacht?</p><div class="check">${CHECK.map((t,i)=>`<label><input type="checkbox" id="ck${i}"><span>${t}</span></label>`).join('')}</div></section>
<details class="glass sol" id="sd"><summary>Musterlösung zeigen</summary><div class="solb"><p class="hint">Tippe auf eine Zeilenangabe, dann siehst du die Stelle im Text.</p>${zl(c.s)}</div></details>`;
const t=$('#ans');t.value=S.ans[c.id]||'';t.oninput=()=>{S.ans[c.id]=t.value;save()};
$('#sd').ontoggle=e=>{if(e.currentTarget.open)rise($('#cv .solb'));else $$('#cv .ln li').forEach(li=>li.classList.remove('hit'))};
$('#cv .solb').onclick=e=>{const z=e.target.closest('.zl');if(!z)return;const r=refs(z.textContent);let first;$$('#cv .ln li').forEach(li=>{const on=r.has(+li.dataset.n);li.classList.toggle('hit',on);if(on&&!first)first=li});$$('#cv .zl.on').forEach(x=>x.classList.remove('on'));z.classList.add('on');if(first){first.scrollIntoView({block:'center',behavior:still?'auto':'smooth'});fx(first.parentElement,[{opacity:.5},{opacity:1}],400)}};}

/* ---------- Navigation ---------- */
const V=$$('.view'),N=$$('nav a'),LT=$$('#ltabs a');let ch='l-lernen',last='';
const route=()=>{const h=location.hash.slice(1)||'lernen';let el=document.getElementById(h),v=el?.closest('.view');
const cs=h.startsWith('c-')&&CM.get(h.slice(2));if(cs)v=$('#faelle');v=v||$('#lernen');
V.forEach(x=>x.hidden=x!==v);
N.forEach(a=>{const o=a.hash==='#'+v.id;o?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});
if(v.id==='lernen'){if(el?.tagName==='ARTICLE')ch=h;$$('#lernen article').forEach(a=>a.hidden=a.id!==ch);LT.forEach(a=>a.setAttribute('aria-pressed',a.hash==='#'+ch))}
if(v.id==='faelle'){$('#fl').hidden=!!cs||h==='f-tipps';$('#f-tipps').hidden=h!=='f-tipps';$('#cv').hidden=!cs;if(cs)open_(cs);else list()}
document.title=v.id==='lernen'?'Lerntheorien Dashboard':v.id==='quiz'?'Quiz · Lerntheorien':'Fälle · Lerntheorien';
scrollTo(0,0);pills();if(last)rise(v.querySelector('.w'));last=h};
addEventListener('hashchange',route);addEventListener('resize',pills);document.fonts?.ready.then(pills);
sig();route();
}
