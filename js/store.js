/* store.js: Zustand, Speicherung, Backup und Fotos. Alles bleibt auf diesem Gerät. */
(function () {
  'use strict';

  var KEY = 'samgym.v1';
  var DB_NAME = 'samgym-photos';
  var DB_STORE = 'photos';
  var MAX_EDGE = 1600;
  var POSES = ['vorne', 'seite', 'hinten'];
  var MEASURES = ['shoulder', 'chest', 'waist', 'armL', 'armR', 'thigh', 'calf'];

  /* ---------- Helfer ---------- */
  function clone(x) { return x === undefined ? undefined : JSON.parse(JSON.stringify(x)); }
  function has(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function uid(prefix) {
    var r;
    try {
      var a = new Uint32Array(2);
      crypto.getRandomValues(a);
      r = a[0].toString(36) + a[1].toString(36);
    } catch (e) { r = Math.random().toString(36).slice(2, 12); }
    return (prefix || 'x') + '-' + Date.now().toString(36) + '-' + r.slice(0, 8);
  }
  function pad(n) { return String(n).padStart(2, '0'); }
  /* Kalendertag in Ortszeit, nie UTC */
  function dayKey(ms) {
    var d = ms === undefined ? new Date() : new Date(ms);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }
  function num(v, min, max, fallback) {
    if (v === null || v === undefined || v === '' || typeof v === 'boolean') return fallback;
    var n = Number(v);
    if (!isFinite(n) || n < min || n > max) return fallback;
    return n;
  }
  function int(v, min, max, fallback) {
    var n = num(v, min, max, null);
    return n === null ? fallback : Math.round(n);
  }
  function str(v, max) { return typeof v === 'string' ? v.slice(0, max) : ''; }
  function safeId(v, prefix) {
    if (typeof v === 'number') v = String(v);
    if (typeof v !== 'string' || !v) return uid(prefix);
    var s = v.replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 80);
    if (s in Object.prototype) s = 'x_' + s;
    return s;
  }
  function safeDay(v) {
    if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null;
    var p = v.split('-').map(Number);
    var d = new Date(p[0], p[1] - 1, p[2], 12);
    return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2] && p[0] >= 1950 ? v : null;
  }
  function safeTime(v) {
    var n = typeof v === 'string' ? Date.parse(v) : v;
    return typeof n === 'number' && isFinite(n) && n > 0 && n < 4102444800000 ? Math.round(n) : null;
  }
  function safeMuscle(m) { return window.DATA && has(DATA.MUSCLES, m) ? m : ''; }
  function list(v, max) { return Array.isArray(v) ? v.slice(0, max) : []; }

  /* ---------- Prüfen und Säubern (Laden und Import) ---------- */
  function cleanExercise(e) {
    if (!isObj(e)) return null;
    var name = str(e.name, 80).trim();
    if (!name) return null;
    var reps = list(e.reps, 2);
    var lo = int(reps[0], 1, 200, 8), hi = int(reps[1], 1, 200, 12);
    var out = {
      id: safeId(e.id, 'ex'), name: name, muscle: safeMuscle(e.muscle),
      secondary: list(e.secondary, 15).map(safeMuscle).filter(Boolean),
      sets: int(e.sets, 1, 20, 3), reps: [Math.min(lo, hi), Math.max(lo, hi)],
      rest: int(e.rest, 0, 1200, 90), step: num(e.step, 0.1, 50, 2.5), unit: 'kg'
    };
    if (str(e.note, 500)) out.note = str(e.note, 500);
    if (e.placeholder === true) out.placeholder = true;
    if (e.custom === true) out.custom = true;
    return out;
  }
  function cleanPlan(p) {
    var seen = {};
    return list(p, 30).map(function (d) {
      if (!isObj(d)) return null;
      var id = safeId(d.id, 'day');
      if (has(seen, id)) id = uid('day');
      seen[id] = 1;
      var name = str(d.name, 60).trim() || 'Trainingstag';
      return { id: id, name: name, short: str(d.short, 24).trim() || name.slice(0, 24), exercises: list(d.exercises, 60).map(cleanExercise).filter(Boolean) };
    }).filter(Boolean);
  }
  function cleanSet(s) {
    if (!isObj(s)) return null;
    var out = { kg: num(s.kg, 0, 2000, null), reps: int(s.reps, 0, 1000, null), done: s.done === true, t: safeTime(s.t) };
    var rir = num(s.rir, 0, 10, null);
    if (rir !== null) out.rir = rir;
    if (s.auto === true) out.auto = true;
    return out;
  }
  function cleanSession(s, active) {
    if (!isObj(s)) return null;
    var start = safeTime(s.start);
    if (!start) return null;
    var end = safeTime(s.end);
    var out = {
      id: safeId(s.id, 's'), dayId: s.dayId ? safeId(s.dayId, 'day') : '', dayName: str(s.dayName, 60) || 'Training',
      start: start, end: active ? null : Math.max(start, end || start),
      entries: list(s.entries, 80).map(function (e) {
        if (!isObj(e)) return null;
        var o = {
          exId: safeId(e.exId, 'ex'), name: str(e.name, 80).trim() || 'Übung', muscle: safeMuscle(e.muscle),
          secondary: list(e.secondary, 15).map(safeMuscle).filter(Boolean),
          sets: list(e.sets, 60).map(cleanSet).filter(Boolean)
        };
        if (active) {
          var c = cleanExercise(Object.assign({ name: o.name }, isObj(e.cfg) ? e.cfg : {}));
          o.cfg = { sets: c.sets, reps: c.reps, rest: c.rest, step: c.step };
          if (num(e.goalKg, 0, 2000, null) !== null) o.goalKg = num(e.goalKg, 0, 2000, null);
          if (typeof e.hint === 'string') o.hint = str(e.hint, 300);
        } else {
          o.sets = o.sets.filter(function (x) { return x.done && x.kg !== null && x.reps !== null; });
        }
        return o;
      }).filter(function (e) { return e && (active || e.sets.length); }),
      note: str(s.note, 2000)
    };
    if (active && isObj(s.rest)) {
      var re = safeTime(s.rest.end);
      if (re) out.rest = { end: re, total: num(s.rest.total, 1, 7200, 90), name: str(s.rest.name, 80), rung: s.rest.rung === true };
    }
    return out;
  }
  function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; }
  function onePerDay(rows) {
    var m = {};
    rows.forEach(function (r) { m[r.date] = r; });
    return Object.keys(m).map(function (k) { return m[k]; }).sort(byDate);
  }
  function cleanProfile(p) {
    if (!isObj(p)) return null;
    return {
      name: str(p.name, 40).trim() || 'Sam',
      heightCm: num(p.heightCm, 100, 250, null), startWeight: num(p.startWeight, 25, 400, null),
      birthYear: int(p.birthYear, 1920, new Date().getFullYear() - 10, null),
      ancestry: p.ancestry === 'south_asian' ? 'south_asian' : 'none',
      goalPerWeek: int(p.goalPerWeek, 1, 7, 3), goalWeight: num(p.goalWeight, 25, 400, null),
      activity: typeof p.activity === 'number' ? num(p.activity, 1, 3, null) : (str(p.activity, 30) || null),
      createdAt: safeTime(p.createdAt) || Date.now()
    };
  }
  function cleanSettings(s) {
    s = isObj(s) ? s : {};
    return {
      sound: s.sound !== false, vibrate: s.vibrate !== false,
      boot: ['full', 'short', 'off'].indexOf(s.boot) >= 0 ? s.boot : 'full',
      lastBackup: safeTime(s.lastBackup)
    };
  }
  function fresh() {
    return {
      v: 1, profile: null, plan: cleanPlan(clone((window.DATA && DATA.PLAN) || [])), sessions: [], active: null,
      weights: [], measures: [], settings: cleanSettings(null)
    };
  }
  function clean(raw) {
    var base = fresh();
    if (!isObj(raw)) return base;
    var seen = {};
    return {
      v: 1,
      profile: cleanProfile(raw.profile),
      plan: Array.isArray(raw.plan) ? cleanPlan(raw.plan) : base.plan,
      sessions: list(raw.sessions, 20000).map(function (s) { return cleanSession(s, false); }).filter(function (s) {
        if (!s || has(seen, s.id)) return false;
        seen[s.id] = 1;
        return true;
      }).sort(function (a, b) { return a.start - b.start; }),
      active: raw.active ? cleanSession(raw.active, true) : null,
      weights: onePerDay(list(raw.weights, 20000).map(function (w) {
        var d = isObj(w) && safeDay(w.date), kg = isObj(w) ? num(w.kg, 25, 400, null) : null;
        return d && kg !== null ? { date: d, kg: kg } : null;
      }).filter(Boolean)),
      measures: onePerDay(list(raw.measures, 5000).map(function (m) {
        var d = isObj(m) && safeDay(m.date);
        if (!d) return null;
        var o = { date: d }, any = false;
        MEASURES.forEach(function (k) { o[k] = num(m[k], 5, 300, null); if (o[k] !== null) any = true; });
        return any ? o : null;
      }).filter(Boolean)),
      settings: cleanSettings(raw.settings)
    };
  }

  /* ---------- localStorage ---------- */
  var subs = [], errSubs = [], state, memoryOnly = false;

  function fail(kind, text) {
    errSubs.forEach(function (f) { try { f({ kind: kind, text: text }); } catch (e) { console.error(e); } });
  }
  function quota(e) { return !!e && (e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22); }
  function errText(e) {
    if (quota(e)) return 'Der Speicher ist voll. Sichere ein Backup und lösche alte Fotos.';
    return 'Der Browser erlaubt hier kein Speichern, zum Beispiel im privaten Modus. Einträge gehen beim Schließen verloren.';
  }
  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { memoryOnly = true; return fresh(); }
    if (raw === null) return fresh();
    try {
      var p = JSON.parse(raw);
      if (!isObj(p)) throw new Error('Format');
      return clean(p);
    } catch (e) {
      /* Beschädigte Daten nicht wegwerfen, sondern beiseitelegen */
      try { localStorage.setItem(KEY + '.defekt', raw); } catch (e2) { /* egal */ }
      setTimeout(function () { fail('corrupt', 'Die gespeicherten Daten waren beschädigt. Spiele dein letztes Backup ein.'); }, 0);
      return fresh();
    }
  }
  function persist(s) {
    try {
      localStorage.setItem(KEY, JSON.stringify(s));
      memoryOnly = false;
      return null;
    } catch (e) {
      memoryOnly = !quota(e);
      return e;
    }
  }
  function emit(meta) { subs.slice().forEach(function (f) { try { f(state, meta || {}); } catch (e) { console.error(e); } }); }

  state = load();

  window.addEventListener('storage', function (e) {
    if (e.key !== KEY && e.key !== null) return;
    state = load();
    emit({ external: true });
  });

  /* ---------- IndexedDB ---------- */
  var dbP = null, urls = {};
  function db() {
    if (dbP) return dbP;
    dbP = new Promise(function (ok, no) {
      var r;
      try { r = indexedDB.open(DB_NAME, 1); } catch (e) { no(e); return; }
      r.onupgradeneeded = function () {
        if (!r.result.objectStoreNames.contains(DB_STORE)) r.result.createObjectStore(DB_STORE, { keyPath: 'id' });
      };
      r.onsuccess = function () {
        r.result.onversionchange = function () { r.result.close(); dbP = null; };
        r.result.onclose = function () { dbP = null; };
        ok(r.result);
      };
      r.onerror = function () { no(r.error); };
      r.onblocked = function () { no(new Error('blockiert')); };
    });
    dbP.catch(function () { dbP = null; });
    return dbP;
  }
  /* run bekommt den ObjectStore, das Ergebnis des zurückgegebenen Requests wird geliefert */
  function tx(mode, run) {
    return db().then(function (d) {
      return new Promise(function (ok, no) {
        var t = d.transaction(DB_STORE, mode), req = run(t.objectStore(DB_STORE));
        t.oncomplete = function () { ok(req ? req.result : undefined); };
        t.onerror = t.onabort = function () { no(t.error || new Error('Abbruch')); };
      });
    }).catch(function (e) {
      var err = new Error(quota(e) ? 'Der Speicher ist voll. Das Foto wurde nicht gesichert.' : 'Der Fotospeicher ist in diesem Browser nicht verfügbar.');
      err.cause = e;
      throw err;
    });
  }

  /* ---------- Bilder ---------- */
  function decode(blob) {
    function viaImg() {
      return new Promise(function (ok, no) {
        var u = URL.createObjectURL(blob), i = new Image();
        i.onload = function () { ok({ src: i, w: i.naturalWidth, h: i.naturalHeight, free: function () { URL.revokeObjectURL(u); } }); };
        i.onerror = function () { URL.revokeObjectURL(u); no(new Error('Dieses Bild kann der Browser nicht lesen. Nimm ein JPEG oder PNG.')); };
        i.src = u;
      });
    }
    if (!window.createImageBitmap) return viaImg();
    return createImageBitmap(blob, { imageOrientation: 'from-image' }).then(function (b) {
      return { src: b, w: b.width, h: b.height, free: function () { if (b.close) b.close(); } };
    }, viaImg);
  }
  /* Neu zeichnen entfernt EXIF samt Standort */
  function shrink(blob) {
    return decode(blob).then(function (im) {
      if (!im.w || !im.h) { im.free(); throw new Error('Das Bild ist leer.'); }
      var f = Math.min(1, MAX_EDGE / Math.max(im.w, im.h));
      var c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(im.w * f));
      c.height = Math.max(1, Math.round(im.h * f));
      var g = c.getContext('2d');
      g.fillStyle = '#000';
      g.fillRect(0, 0, c.width, c.height);
      g.drawImage(im.src, 0, 0, c.width, c.height);
      im.free();
      return new Promise(function (ok, no) {
        c.toBlob(function (b) { if (b) ok({ blob: b, w: c.width, h: c.height }); else no(new Error('Das Bild ließ sich nicht umwandeln.')); }, 'image/jpeg', 0.86);
      });
    });
  }
  function buffer(blob) {
    return blob.arrayBuffer ? blob.arrayBuffer() : new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
      r.readAsArrayBuffer(blob);
    });
  }
  function toDataUrl(blob) {
    return new Promise(function (ok, no) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = function () { no(r.error); };
      r.readAsDataURL(blob);
    });
  }
  function fromDataUrl(s) {
    var m = typeof s === 'string' && /^data:(image\/(?:jpeg|png|webp));base64,/.exec(s);
    if (!m) return null;
    try {
      var bin = atob(s.slice(m[0].length)), a = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      return new Blob([a], { type: m[1] });
    } catch (e) { return null; }
  }
  function record(meta, img) {
    return buffer(img.blob).then(function (buf) {
      return {
        id: meta.id, date: safeDay(meta.date) || dayKey(), pose: POSES.indexOf(meta.pose) >= 0 ? meta.pose : 'vorne',
        note: str(meta.note, 300), w: img.w, h: img.h, createdAt: safeTime(meta.createdAt) || Date.now(), type: 'image/jpeg', buf: buf
      };
    });
  }
  function metaOf(r) { return { id: r.id, date: r.date, pose: r.pose, note: r.note, w: r.w, h: r.h, createdAt: r.createdAt }; }
  function dropUrls() {
    Object.keys(urls).forEach(function (k) { urls[k].then(function (u) { if (u) URL.revokeObjectURL(u); }, function () {}); });
    urls = {};
  }

  var photos = {
    POSES: POSES,
    add: function (p) {
      return shrink(p.blob).then(function (img) {
        return record({ id: uid('p'), date: p.date, pose: p.pose, note: p.note }, img);
      }).then(function (rec) {
        return tx('readwrite', function (s) { return s.put(rec); }).then(function () { return metaOf(rec); });
      });
    },
    list: function () {
      return tx('readonly', function (s) { return s.getAll(); }).then(function (rows) {
        return rows.map(metaOf).sort(function (a, b) { return byDate(a, b) || a.createdAt - b.createdAt; });
      });
    },
    update: function (id, patch) {
      return tx('readonly', function (s) { return s.get(id); }).then(function (r) {
        if (!r) throw new Error('Das Foto gibt es nicht mehr.');
        r.date = safeDay(patch.date) || r.date;
        if (POSES.indexOf(patch.pose) >= 0) r.pose = patch.pose;
        if (typeof patch.note === 'string') r.note = str(patch.note, 300);
        return tx('readwrite', function (s) { return s.put(r); });
      });
    },
    remove: function (id) {
      return tx('readwrite', function (s) { return s.delete(id); }).then(function () {
        if (has(urls, id)) { urls[id].then(function (u) { if (u) URL.revokeObjectURL(u); }, function () {}); delete urls[id]; }
      });
    },
    url: function (id) {
      if (!has(urls, id)) {
        urls[id] = tx('readonly', function (s) { return s.get(id); }).then(function (r) {
          return r ? URL.createObjectURL(new Blob([r.buf], { type: 'image/jpeg' })) : null;
        });
        urls[id].catch(function () { delete urls[id]; });
      }
      return urls[id];
    }
  };

  /* ---------- Backup ---------- */
  function exportAll() {
    return tx('readonly', function (s) { return s.getAll(); }).then(function (rows) {
      /* Bild für Bild als eigenes Blob-Stück, damit kein riesiger String entsteht */
      var parts = ['{"app":"samgym","v":1,"exportedAt":' + Date.now() + ',"state":' + JSON.stringify(state) + ',"photos":['];
      return rows.reduce(function (p, r, i) {
        return p.then(function () { return toDataUrl(new Blob([r.buf], { type: 'image/jpeg' })); }).then(function (d) {
          var o = metaOf(r);
          o.data = d;
          parts.push(new Blob([(i ? ',' : '') + JSON.stringify(o)]));
        });
      }, Promise.resolve()).then(function () {
        parts.push(']}');
        return new Blob(parts, { type: 'application/json' });
      });
    });
  }
  function readBackup(file) {
    if (!file || file.size > 500 * 1024 * 1024) return Promise.reject(new Error('Die Datei ist zu groß.'));
    return buffer(file).then(function (b) {
      var j;
      try { j = JSON.parse(new TextDecoder().decode(b)); } catch (e) { throw new Error('Das ist keine lesbare Backup-Datei.'); }
      if (!isObj(j) || j.app !== 'samgym' || !isObj(j.state)) throw new Error('Diese Datei ist kein Backup dieser App.');
      if (typeof j.v !== 'number' || j.v > 1) throw new Error('Das Backup stammt aus einer neueren Version. Lade die App neu.');
      return j;
    });
  }
  /* Erst alles prüfen, dann ersetzen. Scheitert etwas, bleibt der alte Stand. */
  function importAll(file) {
    return readBackup(file).then(function (j) {
      var next = clean(j.state), recs = [], skipped = 0, ids = {};
      return list(j.photos, 5000).reduce(function (p, ph) {
        return p.then(function () {
          var blob = isObj(ph) ? fromDataUrl(ph.data) : null;
          if (!blob) { skipped++; return null; }
          return shrink(blob).then(function (img) {
            var id = safeId(ph.id, 'p');
            if (has(ids, id)) id = uid('p');
            ids[id] = 1;
            return record({ id: id, date: ph.date, pose: ph.pose, note: ph.note, createdAt: ph.createdAt }, img);
          }).then(function (r) { recs.push(r); }, function () { skipped++; });
        });
      }, Promise.resolve()).then(function () {
        var before = state, e = persist(next);
        if (e) { persist(before); throw new Error(errText(e)); }
        return tx('readwrite', function (s) { s.clear(); recs.forEach(function (r) { s.put(r); }); return null; }).catch(function (err) {
          if (!recs.length && !quota(err.cause)) return; /* ohne Fotos geht es auch ohne Fotospeicher */
          persist(before);
          throw err;
        });
      }).then(function () {
        state = next;
        dropUrls();
        emit({ replaced: true });
        return { sessions: next.sessions.length, weights: next.weights.length, photos: recs.length, skipped: skipped };
      });
    });
  }
  function reset() {
    var e = null;
    try { localStorage.removeItem(KEY); localStorage.removeItem(KEY + '.defekt'); } catch (x) { e = x; }
    state = fresh();
    return tx('readwrite', function (s) { return s.clear(); }).then(function () { return !e; }, function () { return false; }).then(function (ok) {
      dropUrls();
      emit({ replaced: true });
      return ok;
    });
  }

  window.STORE = {
    get: function () { return state; },
    /* meta.silent: speichern, ohne neu zu zeichnen */
    update: function (fn, meta) {
      var next = clone(state);
      var r = fn(next);
      if (isObj(r)) next = r;
      state = next;
      var e = persist(state);
      if (e) fail(quota(e) ? 'quota' : 'blocked', errText(e));
      emit(meta);
      return !e;
    },
    subscribe: function (fn) { subs.push(fn); return function () { subs = subs.filter(function (f) { return f !== fn; }); }; },
    onError: function (fn) { errSubs.push(fn); if (memoryOnly) fn({ kind: 'blocked', text: errText(null) }); },
    exportAll: exportAll, importAll: importAll, reset: reset, photos: photos,
    uid: uid, dayKey: dayKey, cleanExercise: cleanExercise, MEASURES: MEASURES
  };
})();
