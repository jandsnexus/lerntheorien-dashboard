/* app.js: Ansichten, Bedienung, Live-Training. Rechnet nichts selbst (LOGIC) und zeichnet nichts selbst (VIZ). */
(() => {
  'use strict';

  const DATA = window.DATA, LOGIC = window.LOGIC, STORE = window.STORE, VIZ = window.VIZ || {};
  const M = DATA.MUSCLES;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ================= Text und HTML ================= */
  /* h`...` maskiert jeden eingesetzten Wert. Nur bereits gebautes HTML (Raw) geht unverändert durch. */
  class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const enc = v => v == null || v === false || v === true ? '' : v instanceof Raw ? v.s : Array.isArray(v) ? v.map(enc).join('') : String(v).replace(/[&<>"']/g, c => ESC[c]);
  const h = (st, ...v) => new Raw(st.reduce((a, s, i) => a + s + (i < v.length ? enc(v[i]) : ''), ''));
  const attr = (name, on) => new Raw(on ? ` ${name}` : '');
  const ico = n => new Raw(`<svg class="ico" aria-hidden="true"><use href="#i-${n}"></use></svg>`);

  const own = (o, k) => !!o && Object.prototype.hasOwnProperty.call(o, k);
  const fmt = (n, d = 2) => n == null || !isFinite(n) ? '' : Number(n).toLocaleString('de-DE', { maximumFractionDigits: d });
  const raw = n => n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ',');
  const plural = (n, one, many) => `${fmt(n, 1)} ${n === 1 ? one : many}`;
  /* "12,5" und "12.5" gelten beide. Ungültig = NaN, leer = null */
  const parse = s => {
    s = String(s == null ? '' : s).replace(/\s/g, '');
    if (!s) return null;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    return /^\d*\.?\d*$/.test(s) && /\d/.test(s) ? Number(s) : NaN;
  };
  const today = () => STORE.dayKey();
  const dayMs = v => { if (typeof v !== 'string') return +v; const p = v.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2], 12).getTime(); };
  const dDay = v => new Date(dayMs(v)).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: 'numeric' });
  const dShort = v => new Date(dayMs(v)).toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
  const daysBetween = (a, b) => Math.round((dayMs(b) - dayMs(a)) / 864e5);
  const two = n => String(n).padStart(2, '0');
  const clock = s => { s = Math.max(0, Math.round(s)); const H = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return H ? `${H}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`; };
  const mins = ms => { const m = Math.max(1, Math.round(ms / 6e4)); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`; };
  /* 23 kg × 7, 7, 6: gleiches Gewicht nur einmal nennen */
  const setsText = sets => sets.map((s, i) => i && sets[i - 1].kg === s.kg ? s.reps : s.kg > 0 ? `${fmt(s.kg)} kg × ${s.reps}` : `${sets.some(x => x.kg > 0) ? 'ohne Gewicht × ' : ''}${s.reps}`).join(', ') + (sets.some(x => x.kg > 0) ? '' : ' Wdh.');
  const setText = s => s.kg > 0 ? `${fmt(s.kg)} kg × ${s.reps}` : `${s.reps} Wdh.`;
  const copy = x => JSON.parse(JSON.stringify(x));
  const byDate = (a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0;

  /* ================= Zustand der Oberfläche ================= */
  const ui = {
    view: 'heute', sub: '', dayPick: null, map: 'rec', allPrs: false, muscle: null, sort: null, openEx: 0,
    metric: null, exId: null, logCount: 8, measure: 'ratio', draft: {},
    photos: null, photoErr: '', pose: null, cmpA: null, cmpB: null, cmpMode: 'slider', pos: 50, persisted: null
  };
  const VIEWS = ['heute', 'training', 'fortschritt', 'koerper'];
  const TITLES = { heute: 'Heute', training: 'Training', fortschritt: 'Fortschritt', koerper: 'Körper' };
  const POSE = { vorne: 'Vorne', seite: 'Seite', hinten: 'Hinten' };
  const MEAS = { shoulder: 'Schultern', chest: 'Brust', waist: 'Taille', armL: 'Arm links', armR: 'Arm rechts', thigh: 'Oberschenkel', calf: 'Wade' };
  const S = () => STORE.get();
  const A = {}, I = {}, F = {}; /* Klicks, Eingaben, Formulare */

  let idxFor = null, idx = null;
  /* Alle bekannten Übungen: Bibliothek, Plan und was nur noch im Verlauf steht */
  function index() {
    const s = S();
    if (idxFor === s) return idx;
    idx = LOGIC.exerciseIndex(s.plan, DATA.LIBRARY);
    const all = s.active ? s.sessions.concat(s.active) : s.sessions;
    for (let i = all.length - 1; i >= 0; i--) for (const e of all[i].entries) {
      if (!own(idx, e.exId)) idx[e.exId] = Object.assign({ sets: 3, reps: [8, 12], rest: 90, step: 2.5, unit: 'kg' }, e.cfg, { id: e.exId, name: e.name, muscle: e.muscle, secondary: e.secondary });
    }
    idxFor = s;
    return idx;
  }
  const mName = id => own(M, id) ? M[id].name : 'Ohne Muskel';
  /* Wochenziele passend zu den geplanten Trainings pro Woche */
  const targets = () => {
    const p = S().profile, t = LOGIC.weeklyTargets ? LOGIC.weeklyTargets(M, p ? p.goalPerWeek : 3) : null;
    return Object.fromEntries(Object.keys(M).map(k => [k, t && t[k] || M[k].weekly]));
  };
  const isFocus = id => own(M, id) && M[id].focus;
  const real = d => d.exercises.filter(e => !e.placeholder);
  const setSum = d => real(d).reduce((n, e) => n + e.sets, 0);
  const dayTime = d => Math.max(5, Math.round(real(d).reduce((a, e) => a + e.sets * (e.rest + 40), 0) / 300) * 5);

  /* ================= Zeichnen ================= */
  let painting = false;
  const sigOf = e => [e.tagName, e.name || '', e.id || '', JSON.stringify(e.dataset || {})].join('|');
  /* innerHTML ersetzen, Fokus, Cursor und angefangene Eingabe behalten */
  function paint(root, html) {
    const f = document.activeElement, keep = f && f !== root && root.contains(f) ? { sig: sigOf(f), tag: f.tagName, v: f.value, text: f.tagName === 'INPUT' || f.tagName === 'TEXTAREA' } : null;
    if (keep && keep.text) try { keep.a = f.selectionStart; keep.b = f.selectionEnd; } catch (e) { /* z. B. date */ }
    painting = true;
    root.innerHTML = enc(html);
    if (keep) {
      const t = $$(keep.tag, root).find(x => sigOf(x) === keep.sig);
      if (t) {
        if (keep.text && !['checkbox', 'radio', 'file'].includes(t.type)) t.value = keep.v;
        t.focus({ preventScroll: true });
        if (keep.a != null) try { t.setSelectionRange(keep.a, keep.b); } catch (e) { /* egal */ }
      }
    }
    painting = false;
  }
  const mount = (id, fn) => { const el = $('#' + id); if (el) try { fn(el); } catch (e) { console.error(e); } };

  function render() {
    const root = $(`.view[data-view="${ui.view}"]`), y = scrollY;
    if (!root) return;
    const v = V[ui.view]();
    paint(root, v.html);
    if (v.after) v.after();
    fillPhotos(root);
    if (Math.abs(scrollY - y) > 1) scrollTo(0, y);
    status();
  }
  function route() {
    const p = location.hash.slice(1).split('/');
    if (location.hash.length > 1 && !VIEWS.includes(p[0])) return false; /* z. B. #main vom Sprunglink */
    const next = p[0] || 'heute', changed = next !== ui.view || (p[1] || '') !== ui.sub;
    ui.view = next;
    ui.sub = p[1] || '';
    if (next === 'fortschritt' && p[1] === 'uebung' && p[2]) {
      let id = p[2];
      try { id = decodeURIComponent(id); } catch (e) { /* so lassen */ }
      if (own(index(), id)) ui.exId = id;
    }
    $$('.view').forEach(s => { s.hidden = s.dataset.view !== next; });
    $$('.dock a').forEach(a => { if (a.getAttribute('href') === '#' + next) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = `${TITLES[next]} · S.A.M.`;
    render();
    if (changed) scrollTo(0, 0);
    return true;
  }
  const go = hash => { if (location.hash === hash) route(); else location.hash = hash; };

  /* ================= Bausteine ================= */
  const seg = (act, value, opts, label) => h`<div class="seg" role="group" aria-label="${label}">${opts.map(([v, t]) => h`<button type="button" data-act="${act}" data-v="${v}" aria-pressed="${String(v === value)}">${t}</button>`)}</div>`;
  /* Auswahl in Formularen: Knöpfe plus verstecktes Feld, ohne Neuzeichnen */
  const segField = (name, label, value, opts) => h`<div class="field"><label id="l-${name}">${label}</label><div class="seg" role="group" aria-labelledby="l-${name}">${opts.map(([v, t]) => h`<button type="button" data-act="pick" data-v="${v}" aria-pressed="${String(v === value)}">${t}</button>`)}<input type="hidden" name="${name}" value="${value}"></div></div>`;
  A.pick = el => {
    const box = el.parentElement;
    $$('button', box).forEach(b => b.setAttribute('aria-pressed', String(b === el)));
    $('input', box).value = el.dataset.v;
  };
  const field = (name, label, value, o = {}) => h`<div class="field"><label for="f-${name}">${label}</label><input id="f-${name}" name="${name}" type="${o.type || 'text'}" value="${value == null ? '' : value}" autocomplete="off" placeholder="${o.ph || ''}"${o.type ? h` max="${o.max}"` : o.text ? h` maxlength="${o.text}"` : h` inputmode="${o.int ? 'numeric' : 'decimal'}"`}>${o.hint ? h`<p class="small dim">${o.hint}</p>` : ''}</div>`;
  const selectF = (name, label, value, opts) => h`<div class="field"><label for="f-${name}">${label}</label><select id="f-${name}" name="${name}">${opts.map(([v, t]) => h`<option value="${v}"${attr('selected', v === value)}>${t}</option>`)}</select></div>`;
  const muscleOpts = none => (none ? [['', 'Ohne Muskel']] : []).concat(Object.keys(M).map(k => [k, M[k].name]));
  const btn = (act, icon, label, o = {}) => h`<button class="btn${o.c ? ' ' + o.c : ''}" type="button" data-act="${act}"${o.v != null ? h` data-v="${o.v}"` : ''}${attr('disabled', o.off)}>${icon ? ico(icon) : ''}${label}</button>`;

  /* Formular lesen und prüfen. Fehler stehen am Feld. */
  function read(form, schema) {
    const out = {};
    let bad = null;
    $$('.err', form).forEach(e => e.remove());
    for (const k of Object.keys(schema)) {
      const r = schema[k], el = form.elements[k];
      if (!el) continue;
      let v = String(el.value).trim(), msg = '';
      if (r.t === 'num' || r.t === 'int') {
        v = parse(v);
        if (v !== null && r.fix) v = r.fix(v);
        if (v === null) { if (r.req) msg = 'Bitte ausfüllen.'; }
        else if (isNaN(v)) msg = 'Nur Zahlen, zum Beispiel 12,5.';
        else if (v < r.min || v > r.max) msg = `Zwischen ${raw(r.min)} und ${raw(r.max)}.`;
        else if (r.t === 'int' && v !== Math.round(v)) msg = 'Bitte eine ganze Zahl.';
      } else if (r.t === 'date') {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) msg = 'Bitte ein Datum wählen.';
        else if (v > today()) msg = 'Das Datum liegt in der Zukunft.';
      } else if (r.req && !v) msg = 'Bitte ausfüllen.';
      el.removeAttribute('aria-invalid');
      if (msg) {
        el.setAttribute('aria-invalid', 'true');
        el.insertAdjacentHTML('afterend', enc(h`<p class="small warn err" role="alert">${msg}</p>`));
        bad = bad || el;
      }
      out[k] = v;
    }
    if (bad) { bad.focus(); return null; }
    return out;
  }

  /* ================= Toast ================= */
  const toastEl = $('#toast');
  let toastT = 0, toastFn = null;
  function toast(text, o = {}) {
    clearTimeout(toastT);
    toastFn = o.fn || null;
    toastEl.innerHTML = enc(h`<div class="row"><span class="${o.warn ? 'warn' : ''}">${text}</span>${o.fn ? h`<button class="btn" type="button" data-act="toast">${o.label || 'Rückgängig'}</button>` : ''}</div>`);
    placeToast();
    toastT = setTimeout(hideToast, o.ms || (o.fn ? 7000 : o.warn ? 6000 : 2800));
  }
  function hideToast() {
    clearTimeout(toastT);
    toastFn = null;
    if (toastEl.popover && toastEl.matches(':popover-open')) toastEl.hidePopover();
    toastEl.innerHTML = '';
  }
  /* Ein offener Dialog liegt über allem und sperrt den Rest. Darum zieht der Toast solange hinein. */
  function placeToast() {
    const inside = sheetEl.open;
    if (inside && toastEl.parentElement !== sheetEl) sheetEl.append(toastEl);
    if (!inside && toastEl.parentElement === sheetEl) sheetEl.after(toastEl);
    if (!('popover' in HTMLElement.prototype)) return;
    toastEl.popover = 'manual';
    toastEl.style.cssText = 'top:auto;right:auto;margin:0;color:var(--ink)';
    if (toastEl.innerHTML && !toastEl.matches(':popover-open')) toastEl.showPopover();
  }
  A.toast = () => { const f = toastFn; hideToast(); if (f) f(); };

  /* ================= Sheet ================= */
  const sheetEl = $('#sheet'), sheetBody = $('#sheet-body');
  let stack = [];
  const top = () => stack[stack.length - 1];
  function openSheet(spec) {
    stack.push(spec);
    drawSheet();
    if (!sheetEl.open) sheetEl.showModal();
    sheetEl.scrollTop = 0;
    if (toastFn) placeToast(); else hideToast();
  }
  function drawSheet() {
    const s = top();
    if (!s) return;
    paint(sheetBody, h`<div class="between"><div class="row">${stack.length > 1 ? h`<button class="btn btn--icon btn--ghost" type="button" data-act="sheet-back" aria-label="Zurück">${ico('back')}</button>` : ''}<h2 class="h2" id="sheet-title" tabindex="-1" autofocus style="outline:none">${s.title}</h2></div>${s.first ? '' : h`<button class="btn btn--icon btn--ghost" type="button" data-act="sheet-close" aria-label="Schließen">${ico('close')}</button>`}</div>${s.body(s)}`);
    fillPhotos(sheetBody);
  }
  const redrawSheet = () => { if (sheetEl.open) drawSheet(); };
  const closeSheet = () => { if (sheetEl.open) sheetEl.close(); };
  const backSheet = () => { if (stack.length > 1) { stack.pop(); drawSheet(); sheetEl.scrollTop = 0; } else closeSheet(); };
  A['sheet-close'] = closeSheet;
  A['sheet-back'] = backSheet;
  sheetEl.setAttribute('aria-labelledby', 'sheet-title');
  sheetEl.addEventListener('close', () => {
    if (sheetEl.open) return; /* wurde sofort neu geöffnet */
    const s = stack;
    stack = [];
    sheetBody.innerHTML = '';
    placeToast();
    s.forEach(x => x.onClose && x.onClose());
    render();
  });
  sheetEl.addEventListener('cancel', ev => { if (ev.target === sheetEl && stack.length > 1) { ev.preventDefault(); backSheet(); } });
  let onBackdrop = false;
  sheetEl.addEventListener('pointerdown', ev => { onBackdrop = ev.target === sheetEl; });
  sheetEl.addEventListener('click', ev => {
    if (ev.target !== sheetEl || !onBackdrop) return;
    const dirty = $$('form input:not([type=hidden]), form textarea', sheetBody).some(e => e.value !== e.defaultValue);
    if (dirty) toast('Noch nicht gespeichert.');
    else closeSheet();
  });
  function confirmSheet(title, text, label, fn, extra) {
    openSheet({
      title, confirm: fn,
      body: () => h`<p class="dim">${text}</p>${extra || ''}<div class="stack">${btn('confirm', '', label, { c: 'btn--danger btn--block' })}${btn('sheet-back', '', 'Abbrechen', { c: 'btn--ghost btn--block' })}</div>`
    });
  }
  A.confirm = () => { const s = top(); if (s && s.confirm) s.confirm(); };

  /* ================= Ansicht: Heute ================= */
  const V = {};
  const pickedDay = () => {
    const s = S(), n = LOGIC.nextDay(s.plan, s.sessions);
    return s.plan.find(d => d.id === ui.dayPick) || s.plan.find(d => d.id === n) || s.plan[0] || null;
  };
  const activeCount = a => a.entries.reduce((c, e) => { e.sets.forEach(x => { c.all++; if (x.done) c.done++; }); return c; }, { all: 0, done: 0 });
  const bar = c => h`<div class="progress" style="--p:${c.all ? (c.done / c.all).toFixed(3) : 0}" role="img" aria-label="${c.done} von ${c.all} Sätzen erledigt"><i></i></div>`;

  function hero() {
    const s = S(), a = s.active;
    if (a) {
      const c = activeCount(a);
      return h`<div class="panel panel--hero stack"><h1 class="h1">${a.dayName}</h1><div class="num">${c.done}<span class="unit">von ${plural(c.all, 'Satz', 'Sätzen')}</span></div>${bar(c)}<p class="dim">Läuft seit ${mins(Date.now() - a.start)}.</p><a class="btn btn--primary btn--block" href="#training">${ico('play')}Weiter trainieren</a></div>`;
    }
    const d = pickedDay();
    if (!d) return h`<div class="panel panel--hero stack"><h1 class="h1">Kein Trainingstag im Plan</h1><p class="dim">Leg einen Tag an, dann kann es losgehen.</p>${btn('day-new', 'plus', 'Tag anlegen', { c: 'btn--primary btn--block' })}</div>`;
    const ex = real(d), last = s.sessions.filter(x => x.dayId === d.id).pop(), ago = last ? daysBetween(STORE.dayKey(last.start), today()) : null;
    return h`<div class="panel panel--hero stack">
      <h1 class="h1">${d.name}</h1>
      ${ex.length ? h`<div class="num">${setSum(d)}<span class="unit">${setSum(d) === 1 ? 'Satz' : 'Sätze'}</span></div>` : ''}
      <p class="dim">${ex.length ? `${plural(ex.length, 'Übung', 'Übungen')}, etwa ${dayTime(d)} Minuten.` : 'Noch keine Übung an diesem Tag.'}${ago === null ? '' : ago === 0 ? ' Heute schon gemacht.' : ago === 1 ? ' Zuletzt gestern.' : ` Zuletzt vor ${ago} Tagen.`}</p>
      <button class="btn btn--primary btn--block" type="button" data-act="start" data-day="${d.id}"${attr('disabled', !ex.length)}>${ico('play')}Training starten</button>
      ${s.plan.length > 1 ? h`<div class="row wrap" role="group" aria-label="Anderen Tag wählen">${s.plan.map(x => h`<button class="chip" type="button" data-act="day-pick" data-v="${x.id}" aria-pressed="${String(x.id === d.id)}">${x.short || x.name}</button>`)}</div>` : ''}
      ${ex.length ? h`<ol class="hero-list">${ex.map(e => h`<li class="${isFocus(e.muscle) ? 'is-focus' : ''}"><span>${e.name}</span><span class="dim">${e.sets} × ${e.reps[0]} bis ${e.reps[1]}</span></li>`)}</ol>` : ''}
    </div>`;
  }
  A['day-pick'] = el => { ui.dayPick = el.dataset.v; render(); };

  const lastWeight = () => { const w = S().weights; return w.length ? w[w.length - 1] : null; };
  const planFor = id => {
    const n = [...new Set(S().plan.flatMap(d => real(d).filter(e => e.muscle === id).map(e => e.name)))];
    return n.length ? 'Im Plan: ' + n.join(', ') + '.' : 'Keine direkte Übung im Plan.';
  };

  V.heute = () => {
    const s = S(), now = Date.now(), ix = index(), w = LOGIC.weeklySets(s.sessions, now, ix), rec = LOGIC.recovery(s.sessions, now, ix);
    const T = targets(), goal = s.profile ? s.profile.goalPerWeek : 3, st = LOGIC.streak(s.sessions, now, goal), tips = LOGIC.coach(s, now);
    const focus = Object.keys(M).filter(isFocus), total = Object.values(w).reduce((a, b) => a + b, 0), fsum = focus.reduce((a, k) => a + w[k], 0);
    const lw = lastWeight(), draft = ui.draft.weight != null ? ui.draft.weight : lw ? raw(lw.kg) : '';
    const since = s.settings.lastBackup || 0, open = s.sessions.filter(x => x.end > since).length;
    const muscles = h`<div class="panel"><h2 class="h2">Muskeln</h2>${seg('map', ui.map, [['rec', 'Erholung'], ['sets', 'Letzte 7 Tage']], 'Anzeige')}<div id="v-body"></div><p class="small dim" id="v-body-ex">${ui.muscle ? planFor(ui.muscle) : ui.map === 'rec' ? 'Rot heißt noch nicht erholt. Grobe Schätzung aus deinen Sätzen.' : 'Kräftiges Rot heißt Wochenziel erreicht, dunkles Rot noch darunter.'}</p></div>`;
    const html = h`${hero()}<div class="grid">
      ${ui.photos && !ui.photos.length && !ui.photoErr ? h`<div class="panel panel--quiet span-all"><div class="between"><p>Mach ein Tag-1-Foto. Dann siehst du später den Unterschied.</p>${btn('photo-cam', 'camera', 'Foto')}</div></div>` : ''}
      <div class="stack">
      ${tips.length ? h`<div class="panel panel--quiet"><h2 class="h2">Coach</h2><div>${tips.map(t => h`<div class="coach-item" data-level="${t.level}"><h3 class="h3">${t.title}</h3><p>${t.text}</p></div>`)}</div></div>` : ''}
      <div class="panel"><div class="col-2">
        <div class="stat"><span class="num">${st.thisWeek}<span class="unit">von ${goal}</span></span><span class="dim">Trainings diese Woche</span></div>
        <div class="stat"><span class="num">${st.weeks}</span><span class="dim">${st.weeks === 1 ? 'Woche' : 'Wochen'} in Folge am Ziel</span></div>
      </div></div>
      <div class="panel"><h2 class="h2">Fokus: Schultern und Arme</h2><div id="v-focus"></div><p class="small dim">${total > 0 ? `${Math.round(fsum / total * 100)} % deiner Sätze der letzten 7 Tage gingen in den Fokus.` : 'Sätze der letzten 7 Tage gegen das Wochenziel.'} Mithilfe zählt halb.${LOGIC.weeklyTargets && goal < 6 ? ` Die Ziele passen zu ${plural(goal, 'Training', 'Trainings')} pro Woche. Mehr Einheiten heben sie an.` : ''}</p></div>
      <div class="panel"><h2 class="h2">Gewicht heute</h2><form class="stack" data-form="quick-weight" novalidate><div class="row"><div class="stepper" style="flex:1">
        <button type="button" data-act="w-step" data-d="-0.1" aria-label="0,1 kg weniger">${ico('minus')}</button><input name="kg" data-in="w-draft" inputmode="decimal" autocomplete="off" aria-label="Gewicht in kg" placeholder="kg" value="${draft}"><button type="button" data-act="w-step" data-d="0.1" aria-label="0,1 kg mehr">${ico('plus')}</button></div><button class="btn" type="submit">Speichern</button></div>
        <p class="small dim">${lw ? (lw.date === today() ? `Heute eingetragen: ${fmt(lw.kg)} kg. Speichern überschreibt den Wert.` : `Zuletzt ${fmt(lw.kg)} kg am ${dDay(lw.date)}.`) : 'Am besten morgens, vor dem Essen.'}</p></form></div></div>
      ${muscles}
${open >= 8 ? h`<div class="panel panel--quiet span-all"><div class="between"><p>${open} Trainings sind noch in keinem Backup.</p>${btn('export', 'download', 'Sichern')}</div></div>` : ''}
    </div>`;
    return {
      html, after: () => {
        mount('v-body', el => {
          const d = {};
          Object.keys(M).forEach(k => {
            const [lo, hi] = T[k], v = w[k];
            /* Unter dem Minimum gedämpft, damit Lücken auffallen */
            const load = v < lo ? 0.45 * v / lo : 0.6 + 0.4 * Math.min(1, (v - lo) / Math.max(1, hi - lo));
            d[k] = ui.map === 'rec' ? { load: 1 - rec[k], text: `zu ${Math.round(rec[k] * 100)} % erholt, geschätzt` } : { load, text: `${plural(v, 'Satz', 'Sätze')}, Ziel ${lo} bis ${hi}` };
          });
          VIZ.body(el, d, { selected: ui.muscle, onSelect: id => { ui.muscle = id; const p = $('#v-body-ex'); if (p) p.textContent = planFor(id); } });
        });
        mount('v-focus', el => VIZ.bars(el, focus.map(k => ({ label: M[k].name, value: w[k], min: T[k][0], max: T[k][1], focus: true }))));
      }
    };
  };
  A.map = el => { ui.map = el.dataset.v; render(); };
  I['w-draft'] = el => { ui.draft.weight = el.value; };
  A['w-step'] = el => {
    const inp = $('input', el.parentElement), v = parse(inp.value) || (lastWeight() || {}).kg;
    if (!v) { inp.focus(); return; }
    inp.value = raw(Math.max(25, Math.min(400, Math.round((v + Number(el.dataset.d)) * 10) / 10)));
    ui.draft.weight = inp.value;
  };
  F['quick-weight'] = form => {
    const inp = form.elements.kg, kg = parse(inp.value);
    if (kg === null || isNaN(kg) || kg < 25 || kg > 400) { inp.setAttribute('aria-invalid', 'true'); inp.focus(); toast('Trag ein Gewicht zwischen 25 und 400 kg ein.', { warn: true }); return; }
    inp.blur();
    delete ui.draft.weight;
    saveWeight(today(), kg);
  };
  function saveWeight(date, kg) {
    const old = S().weights.find(w => w.date === date);
    const put = v => STORE.update(s => { s.weights = s.weights.filter(w => w.date !== date).concat(v == null ? [] : { date, kg: v }).sort(byDate); });
    if (put(kg)) toast(`${fmt(kg)} kg gespeichert.`, { fn: () => { put(old ? old.kg : null); redrawSheet(); } });
    askPersist();
  }

  /* ================= Ansicht: Training ================= */
  V.training = () => S().active && ui.sub !== 'plan' ? liveView() : planView();

  function planView() {
    const s = S();
    return {
      html: h`<div class="between"><h1 class="h1">Trainingsplan</h1>${btn('day-new', 'plus', 'Tag')}</div>
      ${s.active ? h`<div class="panel panel--quiet"><div class="between"><p>${s.active.dayName} läuft noch.</p><a class="btn btn--primary" href="#training">Weiter</a></div></div>` : ''}
      ${s.plan.length ? '' : h`<div class="empty">${ico('dumbbell')}<h3 class="h3">Noch kein Trainingstag</h3><p>Leg selbst einen an oder hol den Startplan zurück.</p>${btn('plan-default', '', 'Startplan laden')}</div>`}
      <div class="grid">${s.plan.map((d, di) => dayPanel(d, di, s))}</div>`
    };
  }
  function dayPanel(d, di, s) {
    const sort = ui.sort === d.id, n = d.exercises.length, allFocus = real(d).length > 0 && real(d).every(e => isFocus(e.muscle));
    const at = (act, i, o = {}) => h`<button class="btn btn--icon${o.c ? ' ' + o.c : ''}" type="button" data-act="${act}" data-day="${d.id}" data-i="${i}"${o.d ? h` data-d="${o.d}"` : ''} aria-label="${o.label}"${attr('disabled', o.off)}>${ico(o.icon)}</button>`;
    return h`<div class="panel"><div class="panel-head"><h2 class="h2">${d.name}</h2><div class="row">${allFocus ? h`<span class="badge is-focus">Fokus</span>` : ''}
        <button class="chip" type="button" data-act="sort" data-day="${d.id}" aria-pressed="${String(sort)}">${sort ? 'Fertig' : 'Ordnen'}</button>
        <button class="btn btn--icon btn--ghost" type="button" data-act="day-edit" data-day="${d.id}" aria-label="${d.name} bearbeiten">${ico('edit')}</button></div></div>
      ${sort && s.plan.length > 1 ? h`<div class="row wrap"><button class="btn" type="button" data-act="day-move" data-day="${d.id}" data-d="-1"${attr('disabled', di === 0)}>${ico('up')}Tag früher</button><button class="btn" type="button" data-act="day-move" data-day="${d.id}" data-d="1"${attr('disabled', di === s.plan.length - 1)}>${ico('down')}Tag später</button></div>` : ''}
      ${n ? h`<div class="list">${d.exercises.map((e, i) => sort ? h`<div class="list-item"><span class="stack"><span class="h3">${e.name}</span></span>${at('ex-move', i, { d: '-1', icon: 'up', off: i === 0, label: e.name + ' nach oben' })}${at('ex-move', i, { d: '1', icon: 'down', off: i === n - 1, label: e.name + ' nach unten' })}${at('ex-del', i, { icon: 'trash', c: 'btn--danger', label: e.name + ' löschen' })}</div>`
        : e.placeholder ? h`<button class="list-item" type="button" data-act="ex-fill" data-day="${d.id}" data-i="${i}"><span class="stack"><span class="h3">${e.name}</span><span class="small dim">Tippen und Übung aussuchen</span></span>${ico('plus')}</button>`
        : h`<button class="list-item${!allFocus && isFocus(e.muscle) ? ' is-focus' : ''}" type="button" data-act="ex-open" data-day="${d.id}" data-i="${i}"><span class="stack"><span class="h3">${e.name}</span><span class="small dim">${mName(e.muscle)}, ${e.sets} × ${e.reps[0]} bis ${e.reps[1]}</span></span>${ico('edit')}</button>`)}</div>`
        : h`<p class="dim">Noch keine Übung an diesem Tag.</p>`}
      <div class="row wrap"><button class="btn" type="button" data-act="ex-add" data-day="${d.id}">${ico('plus')}Übung</button>${s.active ? '' : h`<button class="btn" type="button" data-act="start" data-day="${d.id}"${attr('disabled', !real(d).length)}>${ico('play')}Starten</button>`}</div></div>`;
  }
  const withDay = (id, fn, meta) => STORE.update(s => { const d = s.plan.find(x => x.id === id); if (d) fn(d, s); }, meta);
  const swap = (a, i, d) => { const j = i + d; if (i >= 0 && j >= 0 && j < a.length) [a[i], a[j]] = [a[j], a[i]]; };
  A.sort = el => { ui.sort = ui.sort === el.dataset.day ? null : el.dataset.day; render(); };
  A['ex-move'] = el => {
    const { day, i, d } = el.dataset, to = Number(i) + Number(d);
    withDay(day, x => swap(x.exercises, Number(i), Number(d)));
    /* Fokus wandert mit der Übung */
    const b = $$('[data-act="ex-move"]').filter(x => x.dataset.day === day && Number(x.dataset.i) === to && !x.disabled), t = b.find(x => x.dataset.d === d) || b[0];
    if (t) t.focus({ preventScroll: true });
  };
  A['day-move'] = el => { STORE.update(s => { swap(s.plan, s.plan.findIndex(x => x.id === el.dataset.day), Number(el.dataset.d)); }); };
  A['plan-default'] = () => { STORE.update(s => { s.plan = copy(DATA.PLAN); }); };
  function removeEx(day, i) {
    const d = S().plan.find(x => x.id === day), e = d && d.exercises[i];
    if (!e) return;
    withDay(day, x => { x.exercises.splice(i, 1); });
    toast(`${e.name} gelöscht. Der Verlauf bleibt.`, { fn: () => withDay(day, x => { x.exercises.splice(Math.min(i, x.exercises.length), 0, e); }) });
  }
  A['ex-del'] = el => removeEx(el.dataset.day, Number(el.dataset.i));

  /* ---------- Tag ---------- */
  const dayForm = d => ({
    title: d ? 'Tag bearbeiten' : 'Neuer Tag', day: d,
    body: () => h`<form class="stack" data-form="day" novalidate>${field('name', 'Name', d ? d.name : '', { text: 60, ph: 'z. B. Schultern extra' })}${field('short', 'Kurzname für die Auswahl', d ? d.short : '', { text: 24, ph: 'optional' })}<button class="btn btn--primary btn--block" type="submit">Speichern</button></form>${d ? btn('day-del', 'trash', 'Tag löschen', { c: 'btn--danger btn--block' }) : ''}`
  });
  A['day-new'] = () => openSheet(dayForm(null));
  A['day-edit'] = el => { const d = S().plan.find(x => x.id === el.dataset.day); if (d) openSheet(dayForm(d)); };
  F.day = form => {
    const v = read(form, { name: { req: true }, short: {} }), d = top().day;
    if (!v) return;
    /* Ein Kurzname, der nur den alten Namen wiederholt, zieht mit um */
    const follows = d && v.short === d.short && d.short === d.name.slice(0, 24), short = v.short && !follows ? v.short : v.name.slice(0, 24);
    if (d) withDay(d.id, x => { x.name = v.name; x.short = short; });
    else STORE.update(s => { s.plan.push({ id: STORE.uid('day'), name: v.name, short, exercises: [] }); });
    closeSheet();
    if (!d) go('#training/plan');
    toast(d ? 'Tag gespeichert.' : 'Tag angelegt. Füge jetzt Übungen hinzu.');
  };
  A['day-del'] = () => {
    const id = top().day.id, i = S().plan.findIndex(x => x.id === id), was = S().plan[i];
    closeSheet();
    if (i < 0) return;
    STORE.update(s => { s.plan.splice(i, 1); });
    toast(`${was.name} gelöscht. Der Verlauf bleibt.`, { fn: () => STORE.update(s => { s.plan.splice(Math.min(i, s.plan.length), 0, was); }) });
  };

  /* ---------- Übung auswählen ---------- */
  const fold = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ß/g, 'ss');
  const groups = [...new Set(Object.values(M).map(m => m.group))];
  const groupOf = m => own(M, m) ? M[m].group : '';
  /* onPick(exercise). used = Ids, die schon da sind */
  const picker = o => ({
    title: o.title, q: '', group: o.group || '', onPick: o.onPick, used: o.used || [], muscle: o.muscle,
    body: s => h`<div class="field"><label for="ex-q">Suchen</label><input id="ex-q" type="search" data-in="ex-q" autocomplete="off" enterkeyhint="search" value="${s.q}" placeholder="Name oder Muskel"></div>
      <div class="row wrap">${[''].concat(groups).map(g => h`<button class="chip" type="button" data-act="ex-group" data-v="${g}" aria-pressed="${String(s.group === g)}">${g || 'Alle'}</button>`)}</div>
      ${btn('ex-new', 'plus', 'Eigene Übung anlegen', { c: 'btn--block' })}
      <div class="list" id="ex-list">${pickList(s)}</div>`
  });
  function pickList(s) {
    const ix = index(), q = fold(s.q).split(/\s+/).filter(Boolean);
    const rows = Object.keys(ix).map(k => ix[k]).filter(e => !e.placeholder && (!s.group || groupOf(e.muscle) === s.group) && q.every(w => fold(`${e.name} ${mName(e.muscle)} ${groupOf(e.muscle)}`).includes(w)))
      .sort((a, b) => a.name.localeCompare(b.name, 'de'));
    return rows.length ? rows.map(e => h`<button class="list-item" type="button" data-act="ex-choose" data-v="${e.id}"${attr('disabled', s.used.includes(e.id))}><span class="stack"><span class="h3">${e.name}</span><span class="small dim">${mName(e.muscle)}</span></span>${s.used.includes(e.id) ? h`<span class="badge">Schon drin</span>` : ico('plus')}</button>`) : h`<div class="empty"><p>Nichts gefunden. Leg die Übung selbst an, der Name wird übernommen.</p></div>`;
  }
  /* Nur beim Tippen: change kommt erst beim Antippen eines Treffers und würde ihn unter dem Finger austauschen */
  I['ex-q'] = (el, final) => { if (final) return; const s = top(); s.q = el.value; $('#ex-list').innerHTML = enc(pickList(s)); };
  A['ex-group'] = el => { top().group = el.dataset.v; drawSheet(); };
  A['ex-choose'] = el => { const s = top(), e = index()[el.dataset.v]; if (e) s.onPick(copy(e)); };
  A['ex-new'] = () => {
    const s = top(), m = s.muscle || Object.keys(M).find(k => M[k].group === s.group) || 'delt_side';
    openSheet(exForm({ name: s.q.trim(), muscle: m, secondary: [], sets: 3, reps: [8, 12], rest: 90, step: 2.5 }, { title: 'Eigene Übung', onSave: s.onPick, fresh: true }));
  };
  const usedIn = d => d.exercises.map(e => e.id);
  A['ex-add'] = el => {
    const d = S().plan.find(x => x.id === el.dataset.day);
    if (d) openSheet(picker({ title: 'Übung hinzufügen', used: usedIn(d), onPick: e => { withDay(d.id, x => { x.exercises.push(e); }); closeSheet(); toast(`${e.name} ist im Plan.`); } }));
  };
  function fillPlaceholder(day, i, then) {
    const d = S().plan.find(x => x.id === day), ph = d && d.exercises[i];
    if (!ph) return;
    openSheet(picker({
      title: 'Platz im Plan füllen', group: groupOf(ph.muscle), muscle: ph.muscle, used: usedIn(d),
      onPick: e => { withDay(day, x => { x.exercises[i] = e; }); closeSheet(); toast(`${e.name} ist im Plan.`); if (then) then(e); }
    }));
  }
  A['ex-fill'] = el => fillPlaceholder(el.dataset.day, Number(el.dataset.i));

  /* ---------- Übung bearbeiten ---------- */
  const cueList = id => own(DATA.TECH, id) ? h`<ul class="list">${DATA.TECH[id].map(c => h`<li class="list-item">${ico('check')}<span>${c}</span></li>`)}</ul>` : '';
  function exForm(e, o) {
    return {
      title: o.title || e.name, ex: e, opt: o,
      body: () => h`${cueList(e.id)}
        <form class="stack" data-form="ex" novalidate>${field('name', 'Name', e.name, { text: 80, ph: 'z. B. Woodchopper am Kabel' })}
        ${selectF('muscle', 'Hauptmuskel', e.muscle, muscleOpts(!e.muscle))}
        <div class="field"><label id="l-sec">Hilft mit (zählt halb)</label><div class="row wrap" role="group" aria-labelledby="l-sec">${Object.keys(M).map(k => h`<button class="chip" type="button" data-act="toggle" data-sec="${k}" aria-pressed="${String((e.secondary || []).includes(k))}">${M[k].name}</button>`)}</div></div>
        <div class="col-2">${field('sets', 'Sätze', e.sets, { int: 1 })}${field('rest', 'Pause in Sekunden', e.rest, { int: 1 })}${field('lo', 'Wdh. von', e.reps[0], { int: 1 })}${field('hi', 'Wdh. bis', e.reps[1], { int: 1 })}</div>
        ${field('step', 'Gewichtsschritt in kg', raw(e.step), { hint: 'Der kleinste Sprung am Gerät. Danach richtet sich der Vorschlag.' })}
        ${field('note', 'Notiz', e.note || '', { text: 300, ph: 'z. B. Sitz auf Stufe 4' })}
        <button class="btn btn--primary btn--block" type="submit">Speichern</button></form>
        ${o.fresh ? '' : h`<div class="stack"><a class="btn btn--block" href="#fortschritt/uebung/${encodeURIComponent(e.id)}" data-act="sheet-link">${ico('chart')}Fortschritt ansehen</a>${btn('ex-del-form', 'trash', 'Aus dem Plan löschen', { c: 'btn--danger btn--block' })}</div>`}`
    };
  }
  A.toggle = el => el.setAttribute('aria-pressed', String(el.getAttribute('aria-pressed') !== 'true'));
  A['sheet-link'] = () => { setTimeout(closeSheet, 0); };
  A['ex-open'] = el => {
    const day = el.dataset.day, i = Number(el.dataset.i), e = S().plan.find(x => x.id === day).exercises[i];
    openSheet(exForm(e, {
      day, i, onSave: n => {
        STORE.update(s => {
          const d = s.plan.find(x => x.id === day);
          if (d && d.exercises[i]) d.exercises[i] = n;
          /* Name und Muskel gelten für dieselbe Übung an jedem Tag */
          s.plan.forEach(x => x.exercises.forEach(y => { if (y.id === n.id) { y.name = n.name; y.muscle = n.muscle; y.secondary = n.secondary; } }));
        });
        closeSheet();
        toast('Gespeichert.');
      }
    }));
  };
  A['ex-del-form'] = () => { const o = top().opt; closeSheet(); removeEx(o.day, o.i); };
  F.ex = form => {
    const s = top(), e = s.ex, v = read(form, {
      name: { req: true }, muscle: {}, sets: { t: 'int', min: 1, max: 20, req: true }, rest: { t: 'int', min: 0, max: 1200, req: true },
      lo: { t: 'int', min: 1, max: 200, req: true }, hi: { t: 'int', min: 1, max: 200, req: true }, step: { t: 'num', min: 0.1, max: 50, req: true }, note: {}
    });
    if (!v) return;
    const sec = $$('[data-sec][aria-pressed="true"]', form).map(b => b.dataset.sec).filter(k => k !== v.muscle);
    s.opt.onSave(STORE.cleanExercise(Object.assign({}, e, { id: e.id || STORE.uid('ex'), name: v.name, muscle: v.muscle, secondary: sec, sets: v.sets, rest: v.rest, reps: [v.lo, v.hi], step: v.step, note: v.note, placeholder: false, custom: !e.id || e.custom })));
  };

  /* ================= Live-Training ================= */
  function newEntry(ex) {
    const g = LOGIC.suggest(ex, S().sessions, Date.now()), first = !lastSets(ex.id);
    return {
      exId: ex.id, name: ex.name, muscle: ex.muscle, secondary: ex.secondary || [],
      cfg: { sets: ex.sets, reps: ex.reps, rest: ex.rest, step: ex.step }, hint: g.reason, goalKg: g.kg,
      sets: Array.from({ length: ex.sets }, () => ({ kg: g.kg, reps: first ? null : g.reps, done: false, t: null, auto: true }))
    };
  }
  A.start = el => {
    const s = S(), d = s.plan.find(x => x.id === el.dataset.day);
    if (s.active) { go('#training'); return; }
    if (!d || !real(d).length) return;
    unlockAudio();
    const entries = real(d).map(newEntry);
    ui.openEx = 0;
    ui.dayPick = null;
    STORE.update(x => { x.active = { id: STORE.uid('s'), dayId: d.id, dayName: d.name, start: Date.now(), end: null, entries, note: '' }; }, { silent: true });
    go('#training');
    scrollTo(0, 0);
    wake();
    askPersist();
  };
  const live = (fn, meta) => STORE.update(s => { if (s.active) fn(s.active); }, meta);
  const quiet = { silent: true };
  /* Bester Satz der Übung, falls er alles Bisherige schlägt */
  function prIndex(e) {
    const b = LOGIC.bestSet(e.sets);
    if (!b || !LOGIC.isPR(S().sessions, e.exId, b)) return -1;
    return e.sets.findIndex(x => x.done && x.kg === b.kg && x.reps === b.reps);
  }
  const lastSets = exId => {
    const ss = S().sessions;
    for (let i = ss.length - 1; i >= 0; i--) {
      const sets = ss[i].entries.filter(e => e.exId === exId).flatMap(e => e.sets.filter(x => x.done));
      if (sets.length) return { date: ss[i].start, sets };
    }
    return null;
  };
  function stepper(ei, si, f, v, label, name) {
    const b = (d, t) => h`<button type="button" data-act="step" data-e="${ei}" data-s="${si}" data-f="${f}" data-d="${d}" aria-label="${name}, Satz ${si + 1}: ${t} ${label}">${ico(d < 0 ? 'minus' : 'plus')}</button>`;
    return h`<div class="stepper" data-unit="${label}">${b(-1, 'weniger')}<input data-in="set" data-e="${ei}" data-s="${si}" data-f="${f}" inputmode="${f === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" enterkeyhint="done" maxlength="7" aria-label="${name}, Satz ${si + 1}: ${label}" placeholder="${label}" value="${raw(v)}">${b(1, 'mehr')}</div>`;
  }

  function liveView() {
    const s = S(), a = s.active, c = activeCount(a), plan = s.plan.find(d => d.id === a.dayId), ph = plan ? plan.exercises.findIndex(e => e.placeholder) : -1;
    return {
      html: h`<div class="stack"><div class="between"><h1 class="h1">${a.dayName}</h1><a class="btn btn--ghost" href="#training/plan">Plan</a></div>
        ${bar(c)}<p class="dim">${c.done} von ${plural(c.all, 'Satz', 'Sätzen')} erledigt</p></div>
      <div class="stack">${a.entries.map(liveCard)}
        ${a.entries.length ? '' : h`<div class="empty"><p>Keine Übung mehr in diesem Training.</p></div>`}
        ${ph >= 0 ? h`<button class="btn btn--block" type="button" data-act="live-fill" data-day="${plan.id}" data-i="${ph}">${ico('plus')}${plan.exercises[ph].name}</button>` : ''}
        ${btn('live-add', 'plus', 'Übung für heute ergänzen', { c: 'btn--block' })}</div>
      <div class="panel panel--quiet"><div class="field"><label for="live-note">Notiz zum Training</label><textarea id="live-note" data-in="live-note" maxlength="2000" rows="2" placeholder="Schlaf, Energie, Schmerzen">${a.note}</textarea></div></div>
      <div class="stack">${btn('finish', 'check', 'Training beenden', { c: 'btn--primary btn--block' })}${btn('discard', '', 'Verwerfen', { c: 'btn--ghost btn--block' })}</div>`
    };
  }
  function liveCard(e, ei) {
    const done = e.sets.filter(x => x.done).length, all = e.sets.length, open = ui.openEx === ei, full = all > 0 && done === all, pr = prIndex(e);
    const last = open ? lastSets(e.exId) : null, ix = index(), note = own(ix, e.exId) ? ix[e.exId].note : '';
    return h`<article class="ex-card${open ? ' is-open' : ''}${full ? ' is-done' : ''}${isFocus(e.muscle) ? ' is-focus' : ''}" data-card="${ei}">
      <button class="ex-head" type="button" data-act="ex-toggle" data-e="${ei}" aria-expanded="${String(open)}"><span><span class="h3">${e.name}</span><br><span class="small dim">${mName(e.muscle)}, ${e.cfg.reps[0]} bis ${e.cfg.reps[1]} Wdh.</span></span>${pr >= 0 ? h`<span class="badge is-pr">${ico('trophy')}Rekord</span>` : ''}<span class="badge">${done}/${all}</span>${ico(full ? 'check' : open ? 'up' : 'down')}</button>
      ${open ? h`<div class="ex-body">
        ${e.hint ? h`<div class="suggest">${e.goalKg > 0 ? h`<span class="num">${fmt(e.goalKg)}<span class="unit">kg</span></span>` : ''}<span style="flex:1 1 60%">${e.hint}</span></div>` : ''}
        ${note ? h`<p class="small dim">${note}</p>` : ''}
        ${all && innerWidth <= 384 ? h`<p class="small dim">Oben kg, unten Wiederholungen.</p>` : all ? h`<div class="set-row small dim" aria-hidden="true"><span></span><span style="text-align:center">kg</span><span style="text-align:center">Wdh.</span><span></span></div>` : ''}
        ${e.sets.map((x, si) => h`<div class="set-row${x.done ? ' is-done' : ''}${si === pr ? ' is-pr' : ''}"><span>${si + 1}</span>${stepper(ei, si, 'kg', x.kg, 'kg', e.name)}${stepper(ei, si, 'reps', x.reps, 'Wdh.', e.name)}<button class="set-check" type="button" data-act="check" data-e="${ei}" data-s="${si}" aria-pressed="${String(x.done)}" aria-label="${e.name}, Satz ${si + 1} erledigt">${ico('check')}</button></div>`)}
        ${last ? h`<p class="last">Letztes Mal, ${dShort(last.date)}: <b>${setsText(last.sets)}</b></p>` : ''}
        <div class="row wrap"><button class="btn" type="button" data-act="set-add" data-e="${ei}">${ico('plus')}Satz</button><button class="btn" type="button" data-act="set-del" data-e="${ei}"${attr('disabled', !all)}>${ico('minus')}Satz</button><button class="btn btn--ghost" type="button" data-act="live-more" data-e="${ei}" aria-label="Mehr zu ${e.name}">${ico('more')}Mehr</button></div>
      </div>` : ''}</article>`;
  }
  A['ex-toggle'] = el => { const i = Number(el.dataset.e); ui.openEx = ui.openEx === i ? -1 : i; render(); };
  const LIMIT = { kg: 2000, reps: 1000 };
  const badSet = (f, v) => v !== null && (isNaN(v) || v > LIMIT[f] || (f === 'reps' && v !== Math.round(v)));
  /* Speichert still und zieht die Felder nach, damit beim Tippen nichts neu gezeichnet wird */
  function putSet(ei, si, f, v) {
    live(a => {
      const sets = a.entries[ei] && a.entries[ei].sets, x = sets && sets[si];
      if (!x) return;
      x[f] = v;
      delete x.auto;
      /* Noch unberührte Sätze darunter übernehmen den Wert */
      sets.slice(si + 1).forEach(y => { if (!y.done && y.auto) y[f] = v; });
    }, quiet);
    const e = S().active.entries[ei];
    $$(`[data-in="set"][data-e="${ei}"]`).forEach(inp => {
      if (inp.dataset.f !== f || Number(inp.dataset.s) <= si) return;
      const x = e.sets[Number(inp.dataset.s)];
      if (x && !x.done && x.auto) { inp.value = raw(x[f]); inp.removeAttribute('aria-invalid'); }
    });
  }
  I.set = (el, final) => {
    if (!S().active) return;
    const { e, s, f } = el.dataset, v = parse(el.value), bad = badSet(f, v);
    if (bad) { el.setAttribute('aria-invalid', 'true'); return; }
    el.removeAttribute('aria-invalid');
    const n = v === null ? null : Math.round(v * 100) / 100, x = S().active.entries[Number(e)].sets[Number(s)];
    if (x && x[f] !== n) putSet(Number(e), Number(s), f, n);
    if (final) el.value = raw(n);
  };
  A.step = el => {
    const ei = Number(el.dataset.e), si = Number(el.dataset.s), f = el.dataset.f, en = S().active && S().active.entries[ei];
    if (!en || !en.sets[si]) return;
    const inp = $('input', el.parentElement), step = f === 'kg' ? en.cfg.step : 1;
    const v = Math.min(LIMIT[f], Math.max(0, Math.round((f === 'reps' && en.sets[si].reps == null ? en.cfg.reps[0] : (en.sets[si][f] || 0) + Number(el.dataset.d) * step) * 100) / 100));
    putSet(ei, si, f, v);
    inp.value = raw(v);
    inp.removeAttribute('aria-invalid');
  };
  A.check = el => {
    const ei = Number(el.dataset.e), si = Number(el.dataset.s), e = S().active.entries[ei], x = e.sets[si];
    unlockAudio();
    if (x.done) { live(a => { Object.assign(a.entries[ei].sets[si], { done: false, t: null }); }); return; }
    for (const inp of $$('input', el.closest('.set-row'))) {
      const f = inp.dataset.f, v = parse(inp.value);
      if (v === null || badSet(f, v) || (f === 'reps' && v < 1)) {
        inp.setAttribute('aria-invalid', 'true');
        inp.focus();
        toast(f === 'reps' ? 'Wie viele Wiederholungen hast du geschafft?' : v === null ? 'Welches Gewicht? Ohne Gewicht trägst du 0 ein.' : 'Das Gewicht passt nicht. Beispiel: 12,5.', { warn: true });
        return;
      }
    }
    if (!toastFn) hideToast();
    const hadPr = prIndex(e) >= 0; // Meldung nur einmal je Übung und Training
    live(a => {
      const y = a.entries[ei].sets[si];
      y.done = true;
      y.t = Date.now();
      delete y.auto;
      delete a.rest;
      if (e.cfg.rest > 0 && a.entries.some(z => z.sets.some(q => !q.done))) a.rest = { end: Date.now() + e.cfg.rest * 1000, total: e.cfg.rest, name: e.name, rung: false };
    }, quiet);
    const es = S().active.entries, e2 = es[ei], pr = prIndex(e2), openSet = z => z.sets.some(q => !q.done);
    if (!openSet(e2)) {
      const next = es.findIndex((z, i) => i > ei && openSet(z));
      ui.openEx = next >= 0 ? next : es.findIndex(openSet);
    }
    render();
    drawRest();
    if (ui.openEx !== ei && ui.openEx >= 0) {
      const c = $(`[data-card="${ui.openEx}"]`);
      if (c) c.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' });
    }
    const b = LOGIC.bestSet(e2.sets);
    if (pr === si && !hadPr) { toast(`Neuer Rekord: ${e.name}, ${setText(b)}`, { ms: 4000 }); buzz([60, 40, 60, 40, 140]); }
    else buzz(25);
  };
  A['set-add'] = el => live(a => {
    const e = a.entries[Number(el.dataset.e)], l = e.sets[e.sets.length - 1];
    e.sets.push({ kg: l ? l.kg : null, reps: l ? l.reps : e.cfg.reps[0], done: false, t: null, auto: true });
  });
  A['set-del'] = el => {
    const ei = Number(el.dataset.e), id = S().active.id, x = S().active.entries[ei].sets.slice(-1)[0];
    live(a => { a.entries[ei].sets.pop(); });
    if (x && x.done) toast('Erledigter Satz entfernt.', { fn: () => live(a => { if (a.id === id && a.entries[ei]) a.entries[ei].sets.push(x); }) });
  };
  I['live-note'] = el => { live(a => { a.note = el.value; }, quiet); };

  const liveUsed = () => S().active.entries.map(e => e.exId);
  function liveInsert(ex, at) {
    const e = newEntry(ex);
    live(a => { a.entries.splice(at, 0, e); }, quiet);
    ui.openEx = at;
    render();
  }
  A['live-add'] = () => openSheet(picker({ title: 'Übung für heute', used: liveUsed(), onPick: e => { closeSheet(); liveInsert(e, S().active.entries.length); } }));
  A['live-fill'] = el => fillPlaceholder(el.dataset.day, Number(el.dataset.i), e => { if (S().active && !liveUsed().includes(e.id)) liveInsert(e, S().active.entries.length); });
  A['live-more'] = el => {
    const ei = Number(el.dataset.e), e = S().active.entries[ei];
    openSheet({
      title: e.name, ei,
      body: () => h`${cueList(e.exId)}<div class="stack">
        ${btn('live-swap', 'swap', 'Für heute tauschen', { c: 'btn--block' })}
        ${btn('live-move', 'up', 'Früher machen', { c: 'btn--block', v: -1, off: ei === 0 })}${btn('live-move', 'down', 'Später machen', { c: 'btn--block', v: 1, off: ei === S().active.entries.length - 1 })}
        <a class="btn btn--block" href="#fortschritt/uebung/${encodeURIComponent(e.exId)}" data-act="sheet-link">${ico('chart')}Fortschritt ansehen</a>
        ${btn('live-remove', 'trash', 'Heute weglassen', { c: 'btn--danger btn--block' })}</div>`
    });
  };
  A['live-move'] = el => { const ei = top().ei, d = Number(el.dataset.v); live(a => swap(a.entries, ei, d), quiet); ui.openEx = ei + d; closeSheet(); };
  A['live-remove'] = () => {
    const ei = top().ei, was = S().active, e = was.entries[ei];
    live(a => { a.entries.splice(ei, 1); }, quiet);
    ui.openEx = Math.min(ei, was.entries.length - 2);
    closeSheet();
    toast(`${e.name} fällt heute weg.`, { fn: () => live(a => { if (a.id === was.id) a.entries.splice(Math.min(ei, a.entries.length), 0, e); }) });
  };
  A['live-swap'] = () => {
    const ei = top().ei, old = S().active.entries[ei];
    openSheet(picker({
      title: 'Tauschen gegen', group: groupOf(old.muscle), muscle: old.muscle, used: liveUsed(),
      onPick: x => {
        const n = newEntry(x), kept = old.sets.some(q => q.done);
        live(a => {
          /* Schon erledigte Sätze der alten Übung bleiben stehen */
          if (kept) { a.entries[ei].sets = a.entries[ei].sets.filter(q => q.done); a.entries.splice(ei + 1, 0, n); }
          else a.entries[ei] = n;
        }, quiet);
        ui.openEx = kept ? ei + 1 : ei;
        closeSheet();
        toast(`Heute ${x.name} statt ${old.name}. Der Plan bleibt.`);
      }
    }));
  };
  A.discard = () => confirmSheet('Training verwerfen?', 'Alle Sätze aus diesem Training gehen verloren.', 'Verwerfen', () => {
    const was = S().active;
    STORE.update(s => { s.active = null; }, quiet);
    endLive();
    closeSheet();
    go('#heute');
    toast('Training verworfen.', { fn: () => { STORE.update(s => { if (!s.active) s.active = was; }); wake(); go('#training'); } });
  });
  A.finish = () => {
    const c = activeCount(S().active), n = c.all - c.done;
    if (!c.done) { toast('Noch kein Satz abgehakt. Hak einen ab oder verwirf das Training.', { warn: true }); return; }
    if (n) confirmSheet('Training beenden?', `${plural(n, 'Satz ist', 'Sätze sind')} noch offen und ${n === 1 ? 'wird' : 'werden'} nicht gespeichert.`, 'Beenden', finish);
    else finish();
  };
  function finish() {
    const s = S(), a = s.active, now = Date.now(), lastT = Math.max(...a.entries.flatMap(e => e.sets.filter(x => x.done).map(x => x.t || a.start)));
    const done = {
      id: a.id, dayId: a.dayId, dayName: a.dayName, start: a.start,
      /* Vergessenes Training: Ende ist der letzte Satz, nicht der nächste Morgen */
      end: Math.max(a.start, now - lastT > 45 * 6e4 ? lastT + 6e4 : now), note: a.note.trim(),
      entries: a.entries.map(e => ({ exId: e.exId, name: e.name, muscle: e.muscle, secondary: e.secondary, sets: e.sets.filter(x => x.done).map(x => ({ kg: x.kg, reps: x.reps, done: true, t: x.t })) })).filter(e => e.sets.length)
    };
    const prs = a.entries.map(e => { const i = prIndex(e); return i < 0 ? null : { name: e.name, set: e.sets[i] }; }).filter(Boolean);
    const prev = s.sessions.filter(x => x.dayId && x.dayId === a.dayId).pop(), vol = LOGIC.sessionVolume(done), pv = prev ? LOGIC.sessionVolume(prev) : 0;
    STORE.update(x => { x.sessions.push(done); x.sessions.sort((p, q) => p.start - q.start); x.active = null; }, quiet);
    endLive();
    const stat = (v, u, l) => h`<div class="stat"><span class="num">${v}${u ? h`<span class="unit">${u}</span>` : ''}</span><span class="dim">${l}</span></div>`;
    stack = [];
    openSheet({
      title: 'Training gespeichert', keep: true,
      body: () => h`<p class="dim">${done.dayName}, ${dDay(done.start)}</p><div class="col-2">${stat(Math.max(1, Math.round((done.end - done.start) / 6e4)), 'min', 'Dauer')}${stat(done.entries.reduce((q, e) => q + e.sets.length, 0), '', 'Sätze')}${stat(fmt(vol, 0), 'kg', 'Volumen')}${stat(prs.length, '', prs.length === 1 ? 'Rekord' : 'Rekorde')}</div>
        ${pv > 0 ? h`<p>${vol === pv ? 'Gleiches Volumen wie' : `${fmt(Math.abs(vol - pv), 0)} kg ${vol > pv ? 'mehr' : 'weniger'} Volumen als`} am ${dShort(prev.start).replace(/\.$/, '')}.</p>` : ''}
        ${prs.length ? h`<div class="list">${prs.map(p => h`<div class="list-item">${ico('trophy')}<span class="stack"><span class="h3">${p.name}</span></span><span class="badge is-pr">${setText(p.set)}</span></div>`)}</div>` : ''}
        ${btn('sheet-close', '', 'Fertig', { c: 'btn--primary btn--block' })}`
    });
    go('#heute');
  }
  function endLive() { ui.openEx = 0; drawRest(); unwake(); }

  /* ---------- Pausentimer: rechnet mit Zeitstempeln, darum stimmt er auch nach dem Sperrbildschirm ---------- */
  const restEl = $('#resttimer');
  let restKey = '', restSec = null;
  function hideRest() { restEl.hidden = true; restKey = ''; }
  function drawRest() {
    const a = S().active, r = a && a.rest;
    if (!r) { if (!restEl.hidden || restKey) hideRest(); return; }
    const left = (r.end - Date.now()) / 1000, over = left <= 0, key = [a.id, r.name, over].join('|');
    if (left < -60) { live(x => { delete x.rest; }, quiet); hideRest(); return; }
    if (key !== restKey) {
      restKey = key;
      restSec = null;
      restEl.innerHTML = enc(h`<span class="num"></span><span class="small dim">${over ? 'Pause vorbei. Nächster Satz.' : 'Pause'}</span>${over ? '' : h`<button class="btn" type="button" data-act="rest" data-d="-15" aria-label="15 Sekunden weniger">−15</button><button class="btn" type="button" data-act="rest" data-d="15" aria-label="15 Sekunden mehr">+15</button>`}<button class="btn btn--icon" type="button" data-act="rest-stop" aria-label="Pause ausblenden">${ico('close')}</button><div class="progress"><i></i></div>`);
      restEl.hidden = false;
    }
    const sec = Math.max(0, Math.ceil(left));
    if (sec !== restSec) {
      restSec = sec;
      $('.num', restEl).textContent = clock(sec);
      $('.progress', restEl).style.setProperty('--p', Math.max(0, Math.min(1, left / r.total)).toFixed(3));
    }
    if (over && !r.rung) {
      live(x => { if (x.rest) x.rest.rung = true; }, quiet);
      if (left > -8) { beep(); buzz([220, 110, 220]); }
    }
  }
  A.rest = el => { const d = Number(el.dataset.d); live(a => { if (a.rest) { a.rest.end += d * 1000; a.rest.total = Math.max(1, a.rest.total + d); } }, quiet); restSec = null; drawRest(); };
  A['rest-stop'] = () => { live(a => { delete a.rest; }, quiet); drawRest(); };

  let ctx = null;
  /* Handys erlauben Ton nur nach einem Tippen, darum wird er dort vorbereitet */
  function unlockAudio() {
    if (!S().settings.sound) return;
    try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state !== 'running') ctx.resume().catch(() => {}); } catch (e) { ctx = null; }
  }
  function beep() {
    if (!S().settings.sound || !ctx || ctx.state !== 'running') return;
    [0, 0.2, 0.4].forEach((t, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), at = ctx.currentTime + t, len = i === 2 ? 0.32 : 0.14;
      o.frequency.value = i === 2 ? 1175 : 784;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.3, at + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(at);
      o.stop(at + len + 0.02);
    });
  }
  const canBuzz = () => typeof navigator.vibrate === 'function' && matchMedia('(pointer:coarse)').matches;
  function buzz(p) { if (S().settings.vibrate && canBuzz()) try { navigator.vibrate(p); } catch (e) { /* egal */ } }

  let lock = null, asking = false;
  async function wake() {
    if (!S().active || lock || asking || !navigator.wakeLock || document.visibilityState !== 'visible') return;
    asking = true;
    try { const l = await navigator.wakeLock.request('screen'); lock = l; l.addEventListener('release', () => { if (lock === l) lock = null; }); if (!S().active) unwake(); } catch (e) { lock = null; }
    asking = false;
  }
  function unwake() { if (lock) { lock.release().catch(() => {}); lock = null; } }
  let shownDay = today();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    wake();
    drawRest();
    status();
    if (today() !== shownDay) { shownDay = today(); if (!sheetEl.open) render(); }
  });

  const statusEl = $('#top-status');
  function status() {
    const a = S().active, t = a ? `Training ${clock((Date.now() - a.start) / 1000)}` : new Date().toLocaleDateString('de-DE', { weekday: 'short', day: 'numeric', month: 'short' });
    if (statusEl.textContent !== t) statusEl.textContent = t;
  }
  setInterval(() => { status(); if (S().active) drawRest(); }, 250);

  /* ================= Ansicht: Fortschritt ================= */
  const METRICS = {
    e1rm: { t: 'Maximum', u: 'kg', d: 'Geschätztes Maximum für eine Wiederholung', f: x => x.e1rm }, top: { t: 'Topgewicht', u: 'kg', d: 'Schwerster Satz', f: x => x.topKg },
    vol: { t: 'Volumen', u: 'kg', d: 'Gewicht mal Wiederholungen', f: x => x.volume }, reps: { t: 'Wdh.', u: 'Wdh.', d: 'Wiederholungen im schwersten Satz', f: x => x.topReps }
  };
  V.fortschritt = () => {
    const s = S(), ix = index(), best = LOGIC.prs(s.sessions), ids = Object.keys(best), name = id => own(ix, id) ? ix[id].name : id;
    if (!ids.length) return { html: h`<h1 class="h1">Fortschritt</h1><div class="empty">${ico('chart')}<h3 class="h3">Noch kein Training</h3><p>Nach der ersten Einheit siehst du hier Kurven, Rekorde und deine Wochensätze.</p><a class="btn" href="#heute">Zum Training</a></div>` };
    const foc = k => own(ix, k) && isFocus(ix[k].muscle) ? 1 : 0;
    ids.sort((a, b) => foc(b) - foc(a) || name(a).localeCompare(name(b), 'de'));
    const recent = s.sessions.slice().reverse().flatMap(x => x.entries), exId = ui.exId && own(ix, ui.exId) ? ui.exId : (recent.find(e => isFocus(e.muscle)) || recent[0]).exId, T = targets();
    const hist = LOGIC.exerciseHistory(s.sessions, exId), noKg = hist.length > 0 && hist.every(x => !x.topKg), metric = noKg ? 'reps' : ui.metric || (own(ix, exId) && ix[exId].reps && ix[exId].reps[0] >= 12 ? 'top' : 'e1rm'), m = METRICS[metric], b = own(best, exId) ? best[exId] : null;
    const diff = hist.length > 1 ? m.f(hist[hist.length - 1]) - m.f(hist[0]) : null, w = LOGIC.weeklySets(s.sessions, Date.now(), ix), log = s.sessions.slice().reverse();
    return {
      html: h`<h1 class="h1">Fortschritt</h1><div class="grid">
        <div class="panel span-all"><div class="field"><label for="p-ex">Übung</label><select id="p-ex" data-in="p-ex">${(ids.includes(exId) ? ids : [exId].concat(ids)).map(k => h`<option value="${k}"${attr('selected', k === exId)}>${name(k)}</option>`)}</select></div>
          ${noKg ? '' : seg('metric', metric, Object.keys(METRICS).map(k => [k, METRICS[k].t]), 'Kennzahl')}
          <p class="small dim">${m.d}.${diff !== null ? h` Seit ${dDay(hist[0].date)}: <span class="${diff > 0 ? 'good' : ''}">${diff > 0 ? '+' : ''}${fmt(diff, 1)} ${m.u}</span>` : ''}</p><div id="v-line"></div>
          ${b ? h`<div class="col-2"><div class="stat"><span class="num">${b.kg > 0 ? fmt(b.kg) : b.reps}<span class="unit">${b.kg > 0 ? `kg × ${b.reps}` : 'Wdh.'}</span></span><span class="dim">Bester Satz, ${dDay(b.date)}</span></div>${b.e1rm > 0 ? h`<div class="stat"><span class="num">${fmt(b.e1rm, 1)}<span class="unit">kg</span></span><span class="dim">Maximum, geschätzt</span></div>` : ''}</div>` : ''}</div>
        <div class="panel"><h2 class="h2">Sätze pro Muskel</h2><p class="small dim">Letzte 7 Tage. Schraffiert ist der Zielbereich, Mithilfe zählt halb.</p><div id="v-bars"></div></div>
        <div class="panel"><h2 class="h2">Rekorde</h2><div class="list">${(ui.allPrs ? ids : ids.slice(0, 6)).map(k => h`<button class="list-item" type="button" data-act="p-pick" data-v="${k}"><span class="stack"><span class="h3">${name(k)}</span><span class="small dim">${dDay(best[k].date)}</span></span><span class="badge">${setText(best[k])}</span></button>`)}</div>${ids.length > 6 && !ui.allPrs ? btn('prs-all', '', 'Alle Rekorde', { c: 'btn--ghost btn--block' }) : ''}</div>
        <div class="panel span-all"><h2 class="h2">Verlauf</h2><div class="list">${log.slice(0, ui.logCount).map(x => h`<button class="list-item" type="button" data-act="log-open" data-v="${x.id}"><span class="stack"><span class="h3">${x.dayName}</span><span class="small dim">${dShort(x.start)}, ${mins(x.end - x.start)}, ${plural(x.entries.reduce((n, e) => n + e.sets.length, 0), 'Satz', 'Sätze')}</span></span><span class="badge">${fmt(LOGIC.sessionVolume(x), 0)} kg</span>${ico('edit')}</button>`)}</div>
          ${log.length > ui.logCount ? btn('log-more', '', 'Ältere anzeigen', { c: 'btn--block' }) : ''}</div></div>`,
      after: () => {
        mount('v-line', el => VIZ.line(el, hist.map(x => ({ x: x.date, y: m.f(x) })), { unit: m.u, label: `${name(exId)}, ${m.t}`, empty: 'Für diese Übung gibt es noch keinen Satz.' }));
        mount('v-bars', el => VIZ.bars(el, Object.keys(M).sort((p, q) => M[q].focus - M[p].focus).map(k => ({ label: M[k].name, value: w[k], min: T[k][0], max: T[k][1], focus: M[k].focus }))));
      }
    };
  };
  I['p-ex'] = (el, final) => { if (final) { ui.exId = el.value; render(); } };
  A['p-pick'] = el => { ui.exId = el.dataset.v; render(); scrollTo(0, 0); };
  A.metric = el => { ui.metric = el.dataset.v; render(); };
  A['prs-all'] = () => { ui.allPrs = true; render(); };
  A['log-more'] = () => { ui.logCount += 20; render(); };

  /* ---------- Vergangenes Training korrigieren: Arbeitskopie bis zum Speichern ---------- */
  A['log-open'] = el => {
    const src = S().sessions.find(x => x.id === el.dataset.v);
    if (!src) return;
    const t = new Date(src.start);
    openSheet({
      title: src.dayName, d: copy(src), date: STORE.dayKey(src.start), time: `${two(t.getHours())}:${two(t.getMinutes())}`,
      body: s => h`<form class="stack" data-form="log" novalidate><div class="col-2"><div class="field"><label for="log-date">Datum</label><input id="log-date" type="date" name="date" data-in="log-meta" max="${today()}" value="${s.date}"></div><div class="field"><label for="log-time">Beginn</label><input id="log-time" type="time" name="time" data-in="log-meta" value="${s.time}"></div></div>
        ${s.d.entries.map((e, ei) => h`<div class="panel panel--quiet"><h3 class="h3">${e.name}</h3><div class="stack">${e.sets.map((x, si) => { const f = (k, l) => h`<div class="field" style="flex:1"><input data-in="log-set" data-e="${ei}" data-s="${si}" data-f="${k}" inputmode="${k === 'kg' ? 'decimal' : 'numeric'}" autocomplete="off" aria-label="${e.name}, Satz ${si + 1}: ${l}" value="${raw(x[k])}"></div>`; return h`<div class="row">${f('kg', 'kg')}<span class="dim">kg ×</span>${f('reps', 'Wiederholungen')}<button class="btn btn--icon btn--ghost" type="button" data-act="log-set-del" data-e="${ei}" data-s="${si}" aria-label="${e.name}, Satz ${si + 1} löschen">${ico('trash')}</button></div>`; })}<div class="row wrap"><button class="btn" type="button" data-act="log-set-add" data-e="${ei}">${ico('plus')}Satz</button></div></div></div>`)}
        <div class="field"><label for="log-note">Notiz</label><textarea id="log-note" name="note" data-in="log-meta" maxlength="2000" rows="2">${s.d.note}</textarea></div>
        <button class="btn btn--primary btn--block" type="submit">Speichern</button></form>${btn('log-del', 'trash', 'Training löschen', { c: 'btn--danger btn--block' })}`
    });
  };
  I['log-meta'] = el => { const s = top(); if (el.name === 'note') s.d.note = el.value; else s[el.name] = el.value; };
  I['log-set'] = el => {
    const v = parse(el.value), f = el.dataset.f, bad = v === null || badSet(f, v) || (f === 'reps' && v < 1);
    if (bad) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    top().d.entries[Number(el.dataset.e)].sets[Number(el.dataset.s)][f] = bad ? null : Math.round(v * 100) / 100;
  };
  A['log-set-del'] = el => { const es = top().d.entries, ei = Number(el.dataset.e); es[ei].sets.splice(Number(el.dataset.s), 1); if (!es[ei].sets.length) es.splice(ei, 1); drawSheet(); };
  A['log-set-add'] = el => { const e = top().d.entries[Number(el.dataset.e)]; e.sets.push(copy(e.sets[e.sets.length - 1])); drawSheet(); };
  F.log = form => {
    const s = top(), bad = $('[data-in="log-set"][aria-invalid="true"]', form), start = new Date(`${s.date}T${s.time}`).getTime();
    if (bad || s.d.entries.some(e => e.sets.some(x => x.kg === null || x.reps === null))) { if (bad) bad.focus(); toast('Ein Satz ist unvollständig.', { warn: true }); return; }
    if (!s.d.entries.length) { toast('Ohne Sätze bleibt nichts übrig. Lösche das Training stattdessen.', { warn: true }); return; }
    if (!isFinite(start) || start > Date.now()) { toast('Datum und Uhrzeit müssen in der Vergangenheit liegen.', { warn: true }); return; }
    const shift = start - Math.floor(s.d.start / 6e4) * 6e4;
    if (shift) { s.d.start += shift; s.d.end += shift; s.d.entries.forEach(e => e.sets.forEach(x => { if (x.t) x.t += shift; })); }
    s.d.note = s.d.note.trim();
    STORE.update(x => { x.sessions = x.sessions.map(y => y.id === s.d.id ? s.d : y).sort((a, b) => a.start - b.start); });
    closeSheet();
    toast('Training gespeichert.');
  };
  A['log-del'] = () => {
    const id = top().d.id, was = S().sessions.find(x => x.id === id);
    STORE.update(s => { s.sessions = s.sessions.filter(x => x.id !== id); });
    closeSheet();
    toast('Training gelöscht.', { fn: () => STORE.update(s => { s.sessions = s.sessions.filter(x => x.id !== id).concat(was).sort((a, b) => a.start - b.start); }) });
  };

  /* ================= Ansicht: Körper ================= */
  V.koerper = () => {
    const s = S(), now = Date.now(), p = s.profile || {}, tr = LOGIC.weightTrend(s.weights), adv = LOGIC.weightAdvice(p, s.weights, now), b = LOGIC.body(p, s.weights, s.measures, now), lw = lastWeight();
    const ms = s.measures, ratios = ms.map(m => ({ x: dayMs(m.date), y: LOGIC.shoulderWaist(m) })).filter(x => x.y !== null), hasR = ratios.length > 0;
    const gen = p.ancestry !== 'none' && own(DATA.GENETICS, p.ancestry) ? DATA.GENETICS[p.ancestry] : null;
    const val = (v, unit, label) => h`<div class="stat"><span class="num">${v}${unit ? h`<span class="unit">${unit}</span>` : ''}</span><span class="dim">${label}</span></div>`;
    const stats = [
      b.bmi !== null && val(fmt(b.bmi, 1), '', b.bmiZone ? `BMI, ${b.bmiZone}` : 'BMI'), b.whtr !== null && val(fmt(b.whtr), '', 'Taille zu Größe'),
      b.proteinG && val(`${b.proteinG[0]}–${b.proteinG[1]}`, 'g', 'Protein am Tag'), b.kcal && val(fmt(b.kcal.target, 0), 'kcal', `Ziel am Tag, Erhalt etwa ${fmt(b.kcal.maintain, 0)}`)
    ].filter(Boolean);
    const missing = !p.heightCm || (!lw && !p.startWeight) || !p.birthYear;
    const mk = Object.keys(MEAS).filter(k => ms.some(m => m[k] != null)), opts = (hasR ? [['ratio', 'Schulter : Taille']] : []).concat(mk.map(k => [k, MEAS[k]])), cur = opts.some(o => o[0] === ui.measure) ? ui.measure : (opts[0] || [''])[0];
    return {
      html: h`<h1 class="h1">Körper</h1><div class="grid">
        <div class="panel span-all"><div class="panel-head"><h2 class="h2">Fotos</h2>${ui.photos && ui.photos.length ? h`<div class="row">${btn('photo-pick', 'upload', 'Galerie')}${btn('photo-cam', 'camera', 'Foto')}</div>` : ''}</div>${photoPart()}</div>
        <div class="panel"><div class="panel-head"><h2 class="h2">Gewicht</h2>${btn('weight-open', 'plus', 'Eintragen')}</div>
          ${lw ? h`<div class="col-2">${val(fmt(lw.kg), 'kg', dDay(lw.date))}${tr && tr.perWeekKg !== null ? val((tr.perWeekKg > 0 ? '+' : '') + fmt(tr.perWeekKg), 'kg', 'pro Woche') : tr ? val(fmt(tr.avg7, 1), 'kg', 'Schnitt aus 7 Tagen') : ''}</div>` : ''}
          <div id="v-weight"></div><p class="dim">${adv.text}</p>
          ${s.weights.length ? btn('weight-list', '', 'Alle Werte', { c: 'btn--ghost btn--block' }) : ''}</div>
        <div class="panel"><div class="panel-head"><h2 class="h2">Umfänge</h2>${btn('meas-open', 'plus', 'Messen')}</div>
          ${ms.length ? h`${opts.length > 1 ? seg('meas-pick', cur, opts, 'Umfang') : ''}<div id="v-meas"></div>
          ${cur === 'ratio' ? h`<p class="small dim">Schulterumfang geteilt durch Taille. Steigt der Wert, wird die V-Form deutlicher.</p>` : ''}
          <div class="list">${mk.map(k => { const r = ms.filter(m => m[k] != null), l = r[r.length - 1], d = r.length > 1 ? l[k] - r[0][k] : null; return h`<div class="list-item"><span class="stack"><span class="h3">${MEAS[k]}</span><span class="small dim">${dDay(l.date)}${d !== null ? `, ${d > 0 ? '+' : ''}${fmt(d, 1)} cm seit Beginn` : ''}</span></span><span class="num">${fmt(l[k], 1)}<span class="unit">cm</span></span></div>`; })}</div>
          ${btn('meas-list', '', 'Alle Messungen', { c: 'btn--ghost btn--block' })}` : h`<div class="empty">${ico('ruler')}<p>Miss Schultern, Taille und Arme. Alle zwei bis vier Wochen reicht.</p></div>`}</div>
        <div class="panel"><div class="panel-head"><h2 class="h2">Richtwerte</h2>${btn('profile', '', 'Profil', { c: 'btn--ghost' })}</div>
          ${stats.length ? h`<div class="col-2">${stats}</div><p class="small dim">Schätzungen aus deinen Angaben, keine Diagnose.</p>` : ''}${missing ? h`<p class="small dim">Mit Größe, Gewicht und Geburtsjahr im Profil rechnet die App hier Protein und Kalorien aus.</p>` : ''}</div>
        ${gen ? h`<details class="panel"><summary class="h2">Genetik: ${gen.label}</summary><p class="small dim">Durchschnitte aus Studien. Dein eigener Verlauf zählt mehr.</p><div class="list">${gen.points.map(x => h`<div class="list-item"><span class="stack"><span class="h3">${x.title}</span><span class="dim">${x.text}</span>${/^https:\/\//.test(x.source) ? h`<a class="small dim" href="${x.source}" target="_blank" rel="noopener noreferrer">Quelle</a>` : ''}</span></div>`)}</div></details>` : ''}
      </div>`,
      after: () => {
        mount('v-weight', el => VIZ.line(el, s.weights.map(w => ({ x: dayMs(w.date), y: w.kg })), { unit: 'kg', label: 'Gewicht', target: p.goalWeight || undefined, empty: 'Mit dem ersten Wert beginnt hier deine Kurve.' }));
        mount('v-meas', el => VIZ.line(el, cur === 'ratio' ? ratios : ms.filter(m => m[cur] != null).map(m => ({ x: dayMs(m.date), y: m[cur] })), { unit: cur === 'ratio' ? '' : 'cm', label: cur === 'ratio' ? 'Schulter zu Taille' : MEAS[cur] }));
      }
    };
  };
  A['meas-pick'] = el => { ui.measure = el.dataset.v; render(); };
  A['weight-open'] = () => openSheet({ title: 'Gewicht eintragen', body: () => h`<form class="stack" data-form="weight" novalidate>${field('kg', 'Gewicht in kg', '', { ph: raw((lastWeight() || {}).kg) })}${field('date', 'Datum', today(), { type: 'date', max: today() })}<button class="btn btn--primary btn--block" type="submit">Speichern</button></form>` });
  F.weight = form => { const v = read(form, { kg: { t: 'num', min: 25, max: 400, req: true }, date: { t: 'date' } }); if (!v) return; backSheet(); saveWeight(v.date, v.kg); redrawSheet(); };
  A['weight-list'] = () => openSheet({ title: 'Alle Gewichte', body: () => h`${btn('weight-open', 'plus', 'Eintragen', { c: 'btn--block' })}<div class="list">${S().weights.slice().reverse().map(w => h`<div class="list-item"><span class="stack"><span>${dDay(w.date)}</span></span><span class="num">${fmt(w.kg)}<span class="unit">kg</span></span><button class="btn btn--icon btn--ghost" type="button" data-act="weight-del" data-v="${w.date}" aria-label="Wert vom ${dDay(w.date)} löschen">${ico('trash')}</button></div>`)}</div>` });
  const removeRow = (key, date, text) => {
    const was = S()[key].find(x => x.date === date);
    STORE.update(s => { s[key] = s[key].filter(x => x.date !== date); });
    redrawSheet();
    toast(text, { fn: () => { STORE.update(s => { s[key] = s[key].filter(x => x.date !== date).concat(was).sort(byDate); }); redrawSheet(); } });
  };
  A['weight-del'] = el => removeRow('weights', el.dataset.v, 'Wert gelöscht.');
  A['meas-open'] = el => {
    const old = el.dataset.v, date = old || today(), all = S().measures, m = all.find(x => x.date === date) || {}, l = all[all.length - 1] || {};
    openSheet({ title: old ? 'Messung ändern' : 'Umfänge messen', old, body: () => h`<form class="stack" data-form="meas" novalidate>${field('date', 'Datum', date, { type: 'date', max: today() })}<div class="col-2">${Object.keys(MEAS).map(k => field(k, `${MEAS[k]} in cm`, raw(m[k]), { ph: raw(l[k]) }))}</div><p class="small dim">Felder dürfen leer bleiben. Miss immer an derselben Stelle, Arme angespannt, Taille entspannt.</p><button class="btn btn--primary btn--block" type="submit">Speichern</button></form>` });
  };
  F.meas = form => {
    const sch = { date: { t: 'date' } }, old = top().old;
    Object.keys(MEAS).forEach(k => { sch[k] = { t: 'num', min: 5, max: 300 }; });
    const v = read(form, sch);
    if (!v) return;
    if (!Object.keys(MEAS).some(k => v[k] !== null)) { toast('Trag mindestens einen Wert ein.', { warn: true }); return; }
    STORE.update(s => { s.measures = s.measures.filter(m => m.date !== v.date && m.date !== old).concat(v).sort(byDate); });
    askPersist();
    backSheet();
    toast('Messung gespeichert.');
  };
  A['meas-list'] = () => openSheet({ title: 'Alle Messungen', body: () => h`<div class="list">${S().measures.slice().reverse().map(m => h`<div class="list-item"><span class="stack"><span class="h3">${dDay(m.date)}</span><span class="small dim">${Object.keys(MEAS).filter(k => m[k] != null).map(k => `${MEAS[k]} ${fmt(m[k], 1)}`).join(', ')}</span></span><button class="btn btn--icon btn--ghost" type="button" data-act="meas-open" data-v="${m.date}" aria-label="Messung vom ${dDay(m.date)} ändern">${ico('edit')}</button><button class="btn btn--icon btn--ghost" type="button" data-act="meas-del" data-v="${m.date}" aria-label="Messung vom ${dDay(m.date)} löschen">${ico('trash')}</button></div>`)}</div>` });
  A['meas-del'] = el => removeRow('measures', el.dataset.v, 'Messung gelöscht.');

  /* ---------- Fotos ---------- */
  const img = (id, alt) => h`<img data-photo="${id}" alt="${alt}" draggable="false">`;
  const srcs = {};
  function fillPhotos(root) {
    $$('img[data-photo]', root).forEach(el => {
      const id = el.dataset.photo;
      if (own(srcs, id)) { el.src = srcs[id]; return; }
      STORE.photos.url(id).then(u => { if (u) { srcs[id] = u; el.src = u; } }).catch(() => {});
    });
  }
  async function loadPhotos() {
    try { ui.photos = await STORE.photos.list(); ui.photoErr = ''; } catch (e) { ui.photos = []; ui.photoErr = e.message; }
    if (ui.view === 'koerper' || ui.view === 'heute') render();
  }
  function comparePair() {
    const all = ui.photos, poses = STORE.photos.POSES.filter(p => all.some(x => x.pose === p));
    const pose = poses.includes(ui.pose) ? ui.pose : poses.find(p => all.filter(x => x.pose === p).length > 1) || poses[0], set = all.filter(x => x.pose === pose);
    return { poses, pose, set, a: set.find(x => x.id === ui.cmpA) || set[0], b: set.find(x => x.id === ui.cmpB) || set[set.length - 1] };
  }
  /* Gewicht dazu, wenn es höchstens eine Woche vom Foto entfernt gemessen wurde */
  function caption(x, first) {
    const w = S().weights.map(y => ({ kg: y.kg, d: Math.abs(daysBetween(y.date, x.date)) })).filter(y => y.d <= 7).sort((p, q) => p.d - q.d)[0];
    return (x.id === first ? 'Tag 1, ' : '') + dDay(x.date) + (w ? `, ${fmt(w.kg, 1)} kg` : '');
  }
  function photoPart() {
    const all = ui.photos;
    if (!all) return h`<div class="skeleton"></div>`;
    if (ui.photoErr) return h`<p class="warn">${ui.photoErr}</p>`;
    if (!all.length) return h`<div class="empty">${ico('camera')}<h3 class="h3">Tag 1 festhalten</h3><p>Gleiches Licht, gleicher Abstand, gleiche Pose. Die Bilder bleiben auf diesem Gerät.</p><div class="row wrap">${btn('photo-cam', 'camera', 'Tag-1-Foto machen', { c: 'btn--primary' })}${btn('photo-pick', 'upload', 'Aus der Galerie')}</div></div>`;
    const c = comparePair(), n = Math.abs(daysBetween(c.a.date, c.b.date)), sel = (k, v, l) => h`<div class="field"><label for="${k}">${l}</label><select id="${k}" data-in="cmp">${c.set.map((x, i) => h`<option value="${x.id}"${attr('selected', x.id === v.id)}>${new Date(dayMs(x.date)).toLocaleDateString('de-DE', { day: 'numeric', month: 'short', year: '2-digit' })}</option>`)}</select></div>`;
    const A1 = img(c.a.id, `Vorher, ${dDay(c.a.date)}`), B1 = img(c.b.id, `Nachher, ${dDay(c.b.date)}`);
    return h`${c.poses.length > 1 ? seg('pose', c.pose, c.poses.map(p => [p, POSE[p]]), 'Pose') : ''}
      ${c.set.length > 1 ? h`<div class="grid"><div>${ui.cmpMode === 'slider' ? h`<div class="compare" style="--pos:${ui.pos}%"><div class="compare-a">${A1}<span>${caption(c.a, c.set[0].id)}</span></div><div class="compare-b">${B1}<span>${caption(c.b, c.set[0].id)}</span></div><div class="compare-handle"></div><input type="range" min="0" max="100" value="${ui.pos}" data-in="cmp-pos" aria-label="Vorher und Nachher überblenden"></div>`
          : h`<div class="compare-side"><figure>${A1}<figcaption>${caption(c.a, c.set[0].id)}</figcaption></figure><figure>${B1}<figcaption>${caption(c.b, c.set[0].id)}</figcaption></figure></div>`}</div>
        <div class="stack">${seg('cmp-mode', ui.cmpMode, [['slider', 'Regler'], ['side', 'Nebeneinander']], 'Vergleich')}<div class="col-2">${sel('cmpA', c.a, 'Vorher')}${sel('cmpB', c.b, 'Nachher')}</div><p class="dim">${n ? `${n === 1 ? 'Ein Tag liegt' : `${n} Tage liegen`} dazwischen.` : 'Beide Bilder sind vom selben Tag.'}</p></div></div>` : h`<p class="dim">${c.poses.length > 1 ? `${POSE[c.pose]}: ` : ''}Tag 1 steht. Das nächste in etwa 4 Wochen, gleiche Pose.</p>`}
      <div class="photo-grid">${all.slice().reverse().map(x => h`<button class="photo" type="button" data-act="photo-open" data-v="${x.id}">${img(x.id, `Foto ${POSE[x.pose]}, ${dDay(x.date)}`)}<span>${POSE[x.pose]}<br>${dDay(x.date)}</span></button>`)}</div>`;
  }
  A.pose = el => { ui.pose = el.dataset.v; ui.cmpA = ui.cmpB = null; render(); };
  A['cmp-mode'] = el => { ui.cmpMode = el.dataset.v; render(); };
  I.cmp = (el, final) => { if (final) { ui[el.id] = el.value; render(); } };
  I['cmp-pos'] = el => { ui.pos = Number(el.value); el.parentElement.style.setProperty('--pos', ui.pos + '%'); };

  function chooseFile(accept, camera, fn) {
    const old = $('#file-in');
    if (old) old.remove();
    const i = document.createElement('input');
    Object.assign(i, { type: 'file', id: 'file-in', accept, hidden: true });
    if (camera) i.setAttribute('capture', 'environment');
    i.addEventListener('change', () => { const f = i.files[0]; i.remove(); if (f) fn(f); });
    document.body.append(i);
    i.click();
  }
  const photoFields = (pose, date, note) => h`${segField('pose', 'Pose', pose, Object.keys(POSE).map(k => [k, POSE[k]]))}${field('date', 'Datum', date, { type: 'date', max: today() })}${field('note', 'Notiz', note, { text: 300, ph: 'optional' })}`;
  function newPhoto(file) {
    const u = URL.createObjectURL(file), t = file.lastModified && file.lastModified <= Date.now() ? STORE.dayKey(file.lastModified) : today();
    /* Nächste Pose, die an diesem Tag noch fehlt */
    const did = (ui.photos || []).filter(x => x.date === t).map(x => x.pose), pose = STORE.photos.POSES.find(p => !did.includes(p)) || 'vorne';
    openSheet({
      title: 'Foto speichern', file, onClose: () => URL.revokeObjectURL(u),
      body: () => h`<img src="${u}" alt="Vorschau" style="max-height:40dvh;margin-inline:auto"><form class="stack" data-form="photo" novalidate>${photoFields(pose, t, '')}<button class="btn btn--primary btn--block" type="submit">Speichern</button><p class="small dim">Bleibt auf diesem Gerät. Standortdaten im Bild werden entfernt.</p></form>`
    });
  }
  A['photo-cam'] = () => chooseFile('image/*', true, newPhoto);
  A['photo-pick'] = () => chooseFile('image/*', false, newPhoto);
  const PHOTO = { date: { t: 'date' }, pose: {}, note: {} };
  F.photo = async form => {
    const v = read(form, PHOTO), s = top(), b = $('[type=submit]', form);
    if (!v || b.disabled) return;
    b.disabled = true;
    b.textContent = 'Speichert …';
    try {
      await STORE.photos.add({ blob: s.file, date: v.date, pose: v.pose, note: v.note });
      Object.assign(ui, { pose: v.pose, cmpA: null, cmpB: null });
      closeSheet();
      toast('Foto gespeichert.');
      askPersist();
      loadPhotos();
    } catch (e) {
      b.disabled = false;
      b.textContent = 'Speichern';
      toast(e.message, { warn: true });
    }
  };
  A['photo-open'] = el => {
    const x = (ui.photos || []).find(p => p.id === el.dataset.v);
    if (x) openSheet({ title: `${POSE[x.pose]}, ${dDay(x.date)}`, photo: x, body: () => h`${img(x.id, `Foto ${POSE[x.pose]}, ${dDay(x.date)}`)}<form class="stack" data-form="photo-edit" novalidate>${photoFields(x.pose, x.date, x.note)}<button class="btn btn--block" type="submit">Änderung speichern</button></form>${btn('photo-del', 'trash', 'Foto löschen', { c: 'btn--danger btn--block' })}` });
  };
  F['photo-edit'] = async form => {
    const v = read(form, PHOTO);
    if (!v) return;
    try { await STORE.photos.update(top().photo.id, v); closeSheet(); toast('Gespeichert.'); loadPhotos(); } catch (e) { toast(e.message, { warn: true }); }
  };
  A['photo-del'] = () => {
    const x = top().photo;
    confirmSheet('Foto löschen?', `${POSE[x.pose]} vom ${dDay(x.date)}. Das lässt sich nicht rückgängig machen.`, 'Löschen', async () => {
      try { await STORE.photos.remove(x.id); delete srcs[x.id]; closeSheet(); toast('Foto gelöscht.'); loadPhotos(); } catch (e) { toast(e.message, { warn: true }); }
    });
  };

  /* ================= Profil, Onboarding, Einstellungen ================= */
  const ACT = [['low', 'Viel Sitzen'], ['light', 'Etwas Bewegung'], ['medium', 'Viel auf den Beinen'], ['high', 'Körperliche Arbeit']];
  const cm = v => v > 0 && v < 3 ? Math.round(v * 1000) / 10 : v; /* Meter werden zu Zentimetern */
  function profileForm(first) {
    const p = S().profile || {};
    return h`<form class="stack" data-form="profile" novalidate><div class="col-2">${field('heightCm', 'Größe in cm', raw(p.heightCm))}${first ? field('weight', 'Gewicht in kg', raw((lastWeight() || {}).kg)) : ''}${field('birthYear', 'Geburtsjahr', p.birthYear, { int: 1, ph: 'JJJJ' })}${field('goalWeight', 'Zielgewicht in kg', raw(p.goalWeight), { ph: 'optional' })}</div>
      ${segField('goalPerWeek', 'Trainings pro Woche', first ? '' : String(p.goalPerWeek || 3), ['1', '2', '3', '4', '5', '6', '7'].map(n => [n, n]))}
      ${selectF('activity', 'Alltag ohne Training', p.activity || 'light', ACT)}
      ${selectF('ancestry', 'Herkunft für Genetik-Hinweise', p.ancestry || 'none', Object.keys(DATA.GENETICS).map(k => [k, DATA.GENETICS[k].label]))}
      <button class="btn btn--primary btn--block" type="submit">${first ? 'Los geht es' : 'Speichern'}</button></form><p class="small dim">Alles ist freiwillig und bleibt nur auf diesem Gerät.</p>`;
  }
  const emptyProfile = () => ({ name: 'Sam', heightCm: null, startWeight: null, birthYear: null, ancestry: 'none', goalPerWeek: 3, goalWeight: null, activity: 'light', createdAt: Date.now() });
  function onboarding() {
    openSheet({
      title: 'Kurz zu dir', first: true, keep: true,
      body: () => h`<p class="dim">Daraus schätzt die App Protein, Kalorien und dein Tempo. Dein Trainingsplan ist schon drin.</p>${profileForm(true)}${btn('skip-profile', '', 'Überspringen', { c: 'btn--ghost btn--block' })}`,
      onClose: () => { if (!S().profile) STORE.update(s => { s.profile = emptyProfile(); }, quiet); }
    });
  }
  A['skip-profile'] = () => { closeSheet(); toast('Das Profil findest du später oben rechts.', { ms: 4000 }); };
  A.profile = () => openSheet({ title: 'Profil', body: () => profileForm(false) });
  F.profile = form => {
    const first = top().first, v = read(form, {
      heightCm: { t: 'num', min: 100, max: 250, fix: cm }, weight: { t: 'num', min: 25, max: 400 }, birthYear: { t: 'int', min: 1920, max: new Date().getFullYear() - 10 },
      goalWeight: { t: 'num', min: 25, max: 400 }, goalPerWeek: { t: 'int', min: 1, max: 7 }, activity: {}, ancestry: {}
    });
    if (!v) return;
    const kg = v.weight;
    if (!v.goalPerWeek) v.goalPerWeek = 3;
    delete v.weight;
    STORE.update(s => {
      s.profile = Object.assign(emptyProfile(), s.profile || {}, v);
      if (first && kg) {
        s.profile.startWeight = kg;
        s.weights = s.weights.filter(w => w.date !== today()).concat({ date: today(), kg }).sort(byDate);
      }
    }, quiet);
    askPersist();
    backSheet();
    toast('Profil gespeichert.');
  };

  const standalone = () => matchMedia('(display-mode:standalone)').matches || navigator.standalone === true;
  function settings() {
    const sw = (k, t) => h`<label class="switch"><span>${t}</span><input type="checkbox" role="switch" data-in="set-flag" data-v="${k}"${attr('checked', S().settings[k])}></label>`;
    openSheet({
      title: 'Einstellungen',
      body: () => {
        const g = S().settings;
        return h`${btn('profile', 'body', 'Profil bearbeiten', { c: 'btn--block' })}
          <div>${sw('sound', 'Ton am Ende der Pause')}${canBuzz() ? sw('vibrate', 'Vibration') : ''}</div>
          <div class="field"><label>Startsequenz</label>${seg('set-boot', g.boot, [['full', 'Voll'], ['short', 'Kurz'], ['off', 'Aus']], 'Startsequenz')}<p class="small dim">Voll läuft einmal am Tag, danach kurz.</p></div>
          <div class="panel panel--quiet"><h3 class="h3">Backup</h3><p class="small dim">${g.lastBackup ? `Zuletzt am ${dDay(g.lastBackup)}.` : 'Noch kein Backup.'} Die Datei enthält Training, Körperwerte und Fotos. Bewahre sie privat auf.${standalone() ? '' : ' Leg die App auf den Startbildschirm, dann löscht der Browser die Daten nicht so leicht.'}</p>
            <div class="row wrap">${btn('export', 'download', 'Exportieren')}${btn('import', 'upload', 'Importieren')}</div></div>
          ${btn('reset', 'trash', 'Alles zurücksetzen', { c: 'btn--danger btn--block' })}`;
      }
    });
  }
  $('#open-settings').addEventListener('click', settings);
  I['set-flag'] = (el, final) => {
    if (!final) return;
    STORE.update(s => { s.settings[el.dataset.v] = el.checked; }, quiet);
    if (!el.checked) return;
    if (el.dataset.v === 'sound') { unlockAudio(); setTimeout(beep, 120); } else buzz(80);
  };
  A['set-boot'] = el => { STORE.update(s => { s.settings.boot = el.dataset.v; }, quiet); drawSheet(); };

  A.export = async el => {
    el.disabled = true;
    try {
      const b = await STORE.exportAll(), a = document.createElement('a'), u = URL.createObjectURL(b);
      Object.assign(a, { href: u, download: `sam-gym-backup-${today()}.json` });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 60000);
      STORE.update(s => { s.settings.lastBackup = Date.now(); });
      redrawSheet();
      toast('Backup erstellt.');
    } catch (e) { toast(e.message || 'Das Backup ist fehlgeschlagen.', { warn: true }); }
    el.disabled = false;
  };
  A.import = () => chooseFile('.json,application/json', false, f => confirmSheet('Backup einspielen?', `${f.name} ersetzt alles, was jetzt in der App ist, auch die Fotos.`, 'Ersetzen', async () => {
    const b = $('[data-act="confirm"]', sheetBody);
    b.disabled = true;
    b.textContent = 'Prüft und lädt …';
    try {
      const r = await STORE.importAll(f);
      closeSheet();
      toast(`Eingespielt: ${plural(r.sessions, 'Training', 'Trainings')}, ${plural(r.photos, 'Foto', 'Fotos')}.${r.skipped ? ` ${plural(r.skipped, 'Bild war', 'Bilder waren')} unlesbar.` : ''}`, { ms: 5000 });
    } catch (e) { backSheet(); toast(e.message, { warn: true }); }
  }));
  A.reset = () => confirmSheet('Alles zurücksetzen?', 'Training, Körperwerte, Fotos und Einstellungen werden von diesem Gerät gelöscht. Das lässt sich nicht rückgängig machen.', 'Endgültig löschen', async () => {
    const ok = await STORE.reset();
    try { localStorage.removeItem(BOOT_KEY); } catch (e) { /* egal */ }
    endLive();
    closeSheet();
    go('#heute');
    toast(ok ? 'Alles gelöscht.' : 'Nicht alles ließ sich löschen. Lade die Seite neu und versuch es noch einmal.', { warn: !ok });
    setTimeout(() => { if (!S().profile && !sheetEl.open) onboarding(); }, 500);
  }, btn('export', 'download', 'Vorher Backup sichern', { c: 'btn--block' }));

  function askPersist() {
    if (ui.persisted !== null || !navigator.storage || !navigator.storage.persist) return;
    ui.persisted = false;
    navigator.storage.persist().then(v => { ui.persisted = v; }).catch(() => {});
  }

  /* ================= Ereignisse ================= */
  let held = false, holdT = 0;
  const isStep = el => el.dataset.act === 'step' || el.dataset.act === 'w-step';
  document.addEventListener('click', ev => {
    const el = ev.target.closest && ev.target.closest('[data-act]');
    if (!el || el.disabled) return;
    if (held && isStep(el)) { held = false; return; }
    if (own(A, el.dataset.act)) A[el.dataset.act](el, ev);
  });
  /* Gedrückt halten zählt weiter */
  document.addEventListener('pointerdown', ev => {
    held = false;
    clearTimeout(holdT);
    const el = ev.target.closest && ev.target.closest('[data-act]');
    if (!el || ev.button || !isStep(el)) return;
    const run = () => { if (!el.isConnected) return; held = true; A[el.dataset.act](el); holdT = setTimeout(run, 90); };
    holdT = setTimeout(run, 450);
  });
  ['pointerup', 'pointercancel', 'scroll', 'blur'].forEach(t => window.addEventListener(t, () => clearTimeout(holdT), { passive: true, capture: true }));
  document.addEventListener('contextmenu', ev => { if (ev.target.closest('.stepper button')) ev.preventDefault(); });
  const onInput = final => ev => { if (painting) return; const el = ev.target; if (el.isConnected && el.dataset && own(I, el.dataset.in)) I[el.dataset.in](el, final); };
  document.addEventListener('input', onInput(false));
  document.addEventListener('change', onInput(true));
  document.addEventListener('focusin', ev => {
    const el = ev.target;
    if (!painting && el.matches('.stepper input')) setTimeout(() => { if (document.activeElement === el) el.select(); }, 0);
  });
  document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.matches('[data-in="set"]')) { ev.preventDefault(); ev.target.blur(); } });
  document.addEventListener('submit', ev => { ev.preventDefault(); const f = ev.target; if (own(F, f.dataset.form)) F[f.dataset.form](f); });
  addEventListener('hashchange', () => { if (sheetEl.open && !(top() || {}).keep) closeSheet(); route(); });

  STORE.onError(e => toast(e.text, { warn: true, ms: 9000 }));
  STORE.subscribe((s, m) => {
    if (m.silent) return;
    if (m.replaced) {
      Object.assign(ui, { photos: null, cmpA: null, cmpB: null, pose: null, exId: null, muscle: null, dayPick: null, sort: null, draft: {} });
      Object.keys(srcs).forEach(k => delete srcs[k]);
      loadPhotos();
      wake();
    }
    drawRest();
    render();
  });

  /* ================= Start ================= */
  const BOOT_KEY = 'samgym.boot';
  async function boot() {
    const s = S(), last = s.sessions[s.sessions.length - 1];
    let mode = s.settings.boot;
    try {
      if (mode === 'full') { if (localStorage.getItem(BOOT_KEY) === today()) mode = 'short'; else localStorage.setItem(BOOT_KEY, today()); }
    } catch (e) { /* ohne Speicher eben voll */ }
    const lines = [
      `${plural(s.plan.length, 'Trainingstag', 'Trainingstage')}, ${plural(s.plan.reduce((a, d) => a + real(d).length, 0), 'Übung', 'Übungen')}`,
      last ? `${plural(s.sessions.length, 'Training', 'Trainings')}, zuletzt ${dShort(last.start)}` : 'Verlauf noch leer', 'Daten nur auf diesem Gerät', s.active ? 'Training läuft weiter' : 'Bereit'
    ];
    try { if (window.BOOT) await window.BOOT.run({ mode, lines }); } catch (e) { console.error(e); }
    const el = $('#boot');
    if (el) el.hidden = true;
    if (!S().profile && !sheetEl.open) onboarding();
  }
  const a0 = S().active;
  if (a0) ui.openEx = Math.max(0, a0.entries.findIndex(e => e.sets.some(x => !x.done)));
  if (!route()) render();
  drawRest();
  wake();
  loadPhotos();
  boot();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    addEventListener('load', () => {
      const had = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.register('sw.js').catch(() => {});
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) toast('Neue Version bereit.', { label: 'Neu laden', fn: () => location.reload(), ms: 12000 }); });
    });
  }
})();
