/* Rechenlogik für S.A.M. Reine Funktionen: kein DOM, kein Speicher, keine Uhr. "now" kommt immer von außen. */
(function (root, factory) {
  var data = root && root.DATA;
  if (!data && typeof module === 'object' && module.exports) data = require('./data.js');
  var logic = factory(data || { MUSCLES: {}, GENETICS: {} });
  if (typeof module === 'object' && module.exports) module.exports = logic;
  if (root) root.LOGIC = logic;
})(typeof window !== 'undefined' ? window : null, function (DATA) {
  'use strict';

  var HOUR = 3600000, DAY = 86400000;
  var ACTIVITY = {
    low: 1.4, niedrig: 1.4, wenig: 1.4, sitzend: 1.4, sedentary: 1.4,
    light: 1.5, leicht: 1.5,
    medium: 1.6, mittel: 1.6, moderate: 1.6, normal: 1.6,
    high: 1.75, hoch: 1.75, viel: 1.75, aktiv: 1.75, active: 1.75
  };

  /* ---------- Helfer ---------- */
  function arr(v) { return Array.isArray(v) ? v : []; }
  function num(v) {
    if (typeof v === 'string') v = v.trim() === '' ? NaN : Number(v.replace(',', '.'));
    return typeof v === 'number' && isFinite(v) ? v : null;
  }
  function round(v, d) { var f = Math.pow(10, d || 0); return Math.round((v + Number.EPSILON) * f) / f; }
  function de(v, d) { return String(round(v, d === undefined ? 1 : d)).replace('.', ','); }
  function own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }

  /* Reines Datum als Ortszeit-Mittag lesen, sonst rutscht es über UTC auf den falschen Tag. */
  function ts(v) {
    if (v instanceof Date) v = v.getTime();
    if (typeof v === 'number') return isFinite(v) ? v : null;
    if (typeof v !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
    var t = m ? new Date(+m[1], +m[2] - 1, +m[3], 12).getTime() : Date.parse(v);
    return isFinite(t) ? t : null;
  }
  /* Laufende Nummer des Kalendertags, unabhängig von 23- und 25-Stunden-Tagen */
  function dayNo(v) {
    var t = ts(v);
    if (t === null) return null;
    var d = new Date(t);
    return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY);
  }
  /* Woche beginnt am Montag (Tag 0 = Donnerstag, 1.1.1970) */
  function weekNo(day) { return Math.floor((day + 3) / 7); }

  function doneSets(sets) {
    return arr(sets).map(function (s) {
      if (!s || s.done !== true) return null;
      var kg = num(s.kg), reps = num(s.reps);
      if (reps === null || reps <= 0) return null;
      if (kg === null || kg < 0) kg = 0;
      return { kg: kg, reps: reps };
    }).filter(Boolean);
  }
  /* Einheiten mit mindestens einem fertigen Satz, alt -> neu */
  function valid(sessions, now) {
    var limit = now === undefined ? null : ts(now);
    return arr(sessions).filter(function (s) {
      var t = s && ts(s.start);
      return s && t !== null && (limit === null || t <= limit) &&
        arr(s.entries).some(function (e) { return e && doneSets(e.sets).length; });
    }).sort(function (a, b) { return ts(a.start) - ts(b.start); });
  }
  /* Dieselbe Übung kann zweimal in einer Einheit stehen */
  function setsOf(session, exId) {
    var out = [];
    arr(session && session.entries).forEach(function (e) { if (e && e.exId === exId) out = out.concat(doneSets(e.sets)); });
    return out;
  }
  function cleanRows(rows, key, now) {
    var limit = now === undefined || now === null ? null : dayNo(now), byDay = {};
    arr(rows).forEach(function (r) {
      var d = r && dayNo(r.date), v = r && num(r[key]);
      if (d === null || d === undefined || v === null || v <= 0 || (limit !== null && d > limit)) return;
      byDay[d] = { day: d, v: v, date: r.date };
    });
    return Object.keys(byDay).map(function (k) { return byDay[k]; }).sort(function (a, b) { return a.day - b.day; });
  }

  function exerciseIndex(plan, library) {
    var idx = {};
    arr(library).forEach(function (e) { if (e && e.id) idx[e.id] = e; });
    arr(plan).forEach(function (d) { arr(d && d.exercises).forEach(function (e) { if (e && e.id) idx[e.id] = e; }); });
    return idx;
  }
  function musclesOf(entry, index) {
    var src = own(index, entry.exId) && index[entry.exId] && index[entry.exId].muscle ? index[entry.exId] : entry;
    var seen = {};
    if (own(DATA.MUSCLES, src.muscle)) seen[src.muscle] = 1;
    arr(src.secondary).forEach(function (m) { if (own(DATA.MUSCLES, m) && !own(seen, m)) seen[m] = 0.5; });
    return seen;
  }
  function addSets(target, session, index) {
    arr(session.entries).forEach(function (e) {
      if (!e) return;
      var n = doneSets(e.sets).length;
      if (!n) return;
      var m = musclesOf(e, index);
      Object.keys(m).forEach(function (id) { target[id] = (target[id] || 0) + n * m[id]; });
    });
    return target;
  }

  /* ---------- Kraft ---------- */
  /* Epley-Schätzung. Über etwa 12 Wiederholungen wird sie ungenau. */
  function e1rm(kg, reps) {
    kg = num(kg); reps = num(reps);
    if (kg === null || reps === null || kg <= 0 || reps <= 0) return 0;
    return round(reps === 1 ? kg : kg * (1 + reps / 30), 1);
  }
  function better(a, b) {
    var ea = e1rm(a.kg, a.reps), eb = e1rm(b.kg, b.reps);
    if (ea !== eb) return ea > eb;
    if (a.kg !== b.kg) return a.kg > b.kg;
    return a.reps > b.reps;
  }
  function bestSet(sets) {
    return doneSets(sets).reduce(function (best, s) { return !best || better(s, best) ? s : best; }, null);
  }
  function volume(sets) { return round(sets.reduce(function (sum, s) { return sum + s.kg * s.reps; }, 0), 1); }
  function sessionVolume(session) {
    return round(arr(session && session.entries).reduce(function (sum, e) { return sum + volume(doneSets(e && e.sets)); }, 0), 1);
  }
  function topSet(sets) {
    return sets.reduce(function (t, s) { return !t || s.kg > t.kg || (s.kg === t.kg && s.reps > t.reps) ? s : t; }, null);
  }
  function exerciseHistory(sessions, exId) {
    return valid(sessions).map(function (s) {
      var sets = setsOf(s, exId);
      if (!sets.length) return null;
      var top = topSet(sets), best = sets.reduce(function (b, x) { return !b || better(x, b) ? x : b; }, null);
      return { date: ts(s.start), topKg: top.kg, topReps: top.reps, e1rm: e1rm(best.kg, best.reps), volume: volume(sets) };
    }).filter(Boolean);
  }
  function prs(sessions) {
    var out = {};
    valid(sessions).forEach(function (s) {
      arr(s.entries).forEach(function (e) {
        if (!e || !e.exId) return;
        doneSets(e.sets).forEach(function (x) {
          if (!own(out, e.exId) || better(x, out[e.exId])) {
            out[e.exId] = { e1rm: e1rm(x.kg, x.reps), kg: x.kg, reps: x.reps, date: ts(s.start) };
          }
        });
      });
    });
    return out;
  }
  /* Der allererste Eintrag ist die Ausgangsbasis und kein Rekord. */
  function isPR(sessions, exId, set) {
    var s = set && doneSets([{ kg: set.kg, reps: set.reps, done: true }])[0];
    var all = prs(sessions);
    return !!s && own(all, exId) && better(s, all[exId]);
  }

  /* ---------- Vorschlag: doppelte Progression ---------- */
  /* now ist optional: Damit geht es nach 14 Tagen Pause leichter weiter. */
  function suggest(exercise, sessions, now) {
    var ex = exercise || {}, r = arr(ex.reps);
    var min = num(r[0]) || 8, max = Math.max(min, num(r[1]) || 12);
    var step = num(ex.step) > 0 ? num(ex.step) : 2.5;
    var planned = Math.max(1, num(ex.sets) || 1);
    var list = valid(sessions, now).filter(function (s) { return setsOf(s, ex.id).length; });
    var past = list.map(function (s) { return setsOf(s, ex.id); });
    if (!past.length) {
      return { kg: null, reps: min, reason: 'Noch kein Eintrag. Wähle ein Gewicht für ' + min + ' bis ' + max + ' saubere Wiederholungen, bei dem am Ende noch 1 bis 2 gehen würden.' };
    }
    function look(sets) {
      var kg = topSet(sets).kg, work = sets.filter(function (s) { return s.kg === kg; });
      return {
        kg: kg, work: work, total: sets.length,
        low: Math.min.apply(null, work.map(function (s) { return s.reps; })),
        avg: work.reduce(function (a, s) { return a + s.reps; }, 0) / work.length
      };
    }
    var last = look(past[past.length - 1]);
    var prev = past.length > 1 ? look(past[past.length - 2]) : null;
    var label = last.kg > 0 ? de(last.kg, 2) + ' kg' : 'ohne Zusatzgewicht';

    /* In ganzen Schritten vom echten Gewicht herunter, damit es am Gerät einstellbar bleibt */
    var down = round(last.kg - Math.max(1, Math.round(last.kg * 0.1 / step)) * step, 2);
    var gap = dayNo(now) === null ? 0 : dayNo(now) - dayNo(list[list.length - 1].start);

    if (gap >= 14 && down > 0) {
      return { kg: down, reps: min, reason: gap + ' Tage Pause bei dieser Übung. Steig mit ' + de(down, 2) + ' kg ein, das alte Gewicht kommt schnell zurück.' };
    }
    if (last.low >= max && last.total >= planned && last.work.length >= Math.min(2, planned)) {
      return { kg: round(last.kg + step, 2), reps: min, reason: 'Alle Arbeitssätze bei ' + max + ' oder mehr. Jetzt ' + de(step, 2) + ' kg mehr, ' + min + ' Wiederholungen reichen.' };
    }
    if (last.avg < min && prev && prev.avg < min && prev.kg === last.kg) {
      if (down > 0) {
        return { kg: down, reps: min, reason: 'Zweimal unter ' + min + ' Wiederholungen. Geh auf ' + de(down, 2) + ' kg zurück und bau sauber neu auf.' };
      }
      return { kg: last.kg, reps: min, reason: 'Zweimal unter ' + min + ' Wiederholungen. Leichter geht es mit diesem Schritt nicht, also längere Pausen und saubere Technik.' };
    }
    if (last.low >= max) {
      return { kg: last.kg, reps: max, reason: 'Oberes Ende erreicht, aber noch nicht in ' + planned + ' Sätzen. Gleiches Gewicht, alle Sätze voll machen.' };
    }
    var next = Math.min(max, Math.floor(last.low) + 1);
    return { kg: last.kg, reps: next, reason: 'Letztes Mal ' + label + ', schwächster Satz ' + de(last.low, 0) + '. Heute überall mindestens ' + next + '.' };
  }

  /* ---------- Umfang und Erholung ---------- */
  /* Die Bereiche in DATA gelten für 6 Einheiten pro Woche. Weniger Einheiten senken das Ziel, höchstens auf die Hälfte. */
  function weeklyTargets(muscles, goalPerWeek) {
    var goal = num(goalPerWeek), f = Math.min(1, Math.max(0.5, (goal > 0 ? goal : 3) / 6)), out = {};
    Object.keys(muscles || {}).forEach(function (id) {
      var w = arr(muscles[id] && muscles[id].weekly), lo = num(w[0]), hi = num(w[1]);
      if (lo === null || hi === null) return;
      lo = Math.max(1, Math.round(lo * f));
      out[id] = [lo, Math.max(lo, Math.round(hi * f))];
    });
    return out;
  }
  function weeklySets(sessions, now, index) {
    var out = {}, today = dayNo(now);
    Object.keys(DATA.MUSCLES).forEach(function (id) { out[id] = 0; });
    if (today === null) return out;
    valid(sessions, now).forEach(function (s) { if (today - dayNo(s.start) < 7) addSets(out, s, index); });
    return out;
  }
  /* Grobe Faustformel, keine Messung: viele Sätze ermüden stärker und länger (48 bis 72 Stunden). */
  function recovery(sessions, now, index) {
    var fatigue = {}, t = ts(now), out = {};
    if (t !== null) {
      valid(sessions, now).forEach(function (s) {
        var end = ts(s.end), start = ts(s.start);
        var h = Math.max(0, (t - (end !== null && end >= start ? end : start)) / HOUR);
        if (h >= 72) return;
        var sets = addSets({}, s, index);
        Object.keys(sets).forEach(function (id) {
          var load = Math.min(1, sets[id] / 6), left = 1 - h / (48 + 24 * load);
          if (left > 0) fatigue[id] = (fatigue[id] || 0) + 0.9 * load * left;
        });
      });
    }
    Object.keys(DATA.MUSCLES).forEach(function (id) { out[id] = round(1 - Math.min(1, fatigue[id] || 0), 2); });
    return out;
  }

  /* ---------- Rhythmus ---------- */
  function nextDay(plan, sessions) {
    var days = arr(plan).filter(function (d) { return d && d.id; });
    if (!days.length) return null;
    var done = valid(sessions).filter(function (s) { return ts(s.end) !== null; })
      .sort(function (a, b) { return ts(a.end) - ts(b.end); });
    for (var i = done.length - 1; i >= 0; i--) {
      for (var k = 0; k < days.length; k++) if (days[k].id === done[i].dayId) return days[(k + 1) % days.length].id;
    }
    return days[0].id;
  }
  /* Zählt Trainingstage je Kalenderwoche. Die laufende Woche bricht die Serie nicht. */
  function streak(sessions, now, goalPerWeek) {
    var today = dayNo(now), goal = Math.max(1, num(goalPerWeek) || 3), weeks = {};
    if (today === null) return { weeks: 0, thisWeek: 0 };
    valid(sessions, now).forEach(function (s) {
      var d = dayNo(s.start), w = weekNo(d);
      (weeks[w] = weeks[w] || {})[d] = 1;
    });
    function count(w) { return weeks[w] ? Object.keys(weeks[w]).length : 0; }
    var cur = weekNo(today), n = count(cur) >= goal ? 1 : 0;
    for (var w = cur - 1; count(w) >= goal; w--) n++;
    return { weeks: n, thisWeek: count(cur) };
  }

  /* ---------- Körper ---------- */
  /* Tempo erst ab 4 Werten über 10 Tage, vorher ist es Wasserrauschen. Dann perWeek = null. */
  function trendOf(rows) {
    if (!rows.length) return null;
    var last = rows[rows.length - 1].day;
    var week = rows.filter(function (r) { return last - r.day < 7; });
    var avg = week.reduce(function (a, r) { return a + r.v; }, 0) / week.length;
    var win = rows.filter(function (r) { return last - r.day <= 28; });
    var out = { avg7: round(avg, 1), perWeekKg: null, perWeekPct: null, days: last - win[0].day };
    if (win.length >= 4 && last - win[0].day >= 10) {
      var mx = 0, my = 0, a = 0, b = 0;
      win.forEach(function (r) { mx += r.day / win.length; my += r.v / win.length; });
      win.forEach(function (r) { a += (r.day - mx) * (r.v - my); b += (r.day - mx) * (r.day - mx); });
      out.perWeekKg = round(a / b * 7, 2);
      out.perWeekPct = round(a / b * 7 / my * 100, 2);
    }
    return out;
  }
  function weightTrend(weights) { return trendOf(cleanRows(weights, 'kg')); }

  function bmiLimits(profile) {
    var g = DATA.GENETICS || {}, a = profile && own(g, profile.ancestry) ? g[profile.ancestry] : g.none;
    return (a && a.bmi) || { over: 25, high: 30 };
  }
  function bmiOf(profile, kg) {
    var h = num(profile && profile.heightCm);
    return h > 0 && kg > 0 ? kg / Math.pow(h / 100, 2) : null;
  }

  function weightAdvice(profile, weights, now) {
    var rows = cleanRows(weights, 'kg', now), t = trendOf(rows);
    if (!t) return { status: 'empty', text: 'Trag dein erstes Gewicht ein. Am besten morgens, vor dem Essen.' };
    var last = rows[rows.length - 1], ago = dayNo(now) === null ? 0 : dayNo(now) - last.day;
    if (ago > 14) return { status: 'stale', text: 'Dein letzter Wert ist ' + ago + ' Tage alt. Wieg dich wieder, dann stimmt der Trend.' };
    if (t.perWeekPct === null) return { status: 'few', text: 'Noch zu wenig Werte für einen Trend. Zwei bis drei pro Woche reichen.' };
    var bmi = bmiOf(profile, t.avg7), goal = num(profile && profile.goalWeight);
    /* Auf 100 g gerundet und mit Toleranz: 50 g pro Woche sind Messrauschen */
    var kgw = round(t.perWeekKg, 1), pace = kgw === 0 ? 'Etwa gleich' : 'Etwa ' + (kgw > 0 ? '+' : '') + de(kgw) + ' kg pro Woche';
    var lo = de(t.avg7 * 0.0025), hi = de(t.avg7 * 0.005), range = lo === hi ? 'etwa ' + lo : lo + ' bis ' + hi;
    if (t.days < 21) return { status: 'few', text: pace + '. Das ist eine erste Tendenz, verlässlich wird sie nach drei Wochen.' };
    if (bmi !== null && bmi >= bmiLimits(profile).high) {
      return { status: 'ok', text: pace + '. Ein Überschuss ist gerade nicht nötig. Kraft, Protein und Taille sagen dir mehr als die Waage.' };
    }
    if (goal && t.avg7 >= goal && rows[0].v < goal) {
      return { status: 'ok', text: 'Zielgewicht erreicht. Halte es ein paar Wochen oder setz dir ein neues Ziel.' };
    }
    if (t.perWeekPct < -0.15) {
      return { status: 'loss', text: pace + '. Für den Aufbau brauchst du mehr Energie: etwa 200 kcal am Tag dazu.' +
        (bmi !== null && bmi < 18.5 ? ' Nimmst du ungewollt ab, lass es ärztlich abklären.' : '') };
    }
    if (t.perWeekPct < 0.15) return { status: 'low', text: pace + '. Für den Aufbau passen ' + range + ' kg. Leg rund 150 kcal am Tag drauf.' };
    if (t.perWeekPct <= 0.7) return { status: 'ok', text: pace + '. Das passt zum Aufbau.' };
    return { status: 'high', text: pace + '. Für den Aufbau reichen ' + range + ' kg. Bleibt es so, genügt ein kleinerer Überschuss.' };
  }

  /* 4. Parameter now ist optional. Ohne ihn gilt das jüngste Datum aus den Daten. */
  function body(profile, weights, measures, now) {
    var rows = cleanRows(weights, 'kg', now), waist = cleanRows(measures, 'waist', now);
    var kg = rows.length ? rows[rows.length - 1].v : num(profile && profile.startWeight);
    var h = num(profile && profile.heightCm), born = num(profile && profile.birthYear);
    var out = { bmi: null, bmiZone: null, whtr: null, proteinG: null, kcal: null };
    if (!(h > 0)) h = null;
    if (!(kg > 0)) kg = null;
    var dates = [rows, waist].map(function (r) { return r.length ? ts(r[r.length - 1].date) : null; })
      .concat(ts(profile && profile.createdAt)).filter(function (x) { return x !== null; });
    var ref = ts(now);
    if (ref === null && dates.length) ref = Math.max.apply(null, dates);
    var age = born && ref !== null ? new Date(ref).getFullYear() - born : null;
    if (age !== null && (age < 10 || age > 110)) age = null;

    var limits = bmiLimits(profile), bmi = bmiOf(profile, kg);
    if (bmi !== null) {
      out.bmi = round(bmi, 1);
      /* Die Schwellen gelten für Erwachsene */
      if (age === null || age >= 18) {
        out.bmiZone = out.bmi < 18.5 ? 'Aufbau sinnvoll' : out.bmi < limits.over ? 'mittlerer Bereich' : 'ab ' + de(out.bmi < limits.high ? limits.over : limits.high);
      }
    }
    if (h && waist.length) out.whtr = round(waist[waist.length - 1].v / h, 2);
    if (kg) out.proteinG = [Math.round(kg * 1.6), Math.round(kg * 2.2)];
    if (kg && h && age !== null) {
      /* Mifflin-St Jeor mit -78, dem Mittel der beiden Konstanten +5 und -161: ohne Annahme zum Geschlecht */
      var act = profile.activity, f = num(act);
      if (f === null || f < 1 || f > 3) f = own(ACTIVITY, String(act).toLowerCase()) ? ACTIVITY[String(act).toLowerCase()] : 1.6;
      var maintain = (10 * kg + 6.25 * h - 5 * age - 78) * f;
      out.kcal = {
        maintain: Math.round(maintain / 50) * 50,
        target: Math.round(maintain * (bmi >= limits.high ? 1 : 1.1) / 50) * 50
      };
    }
    return out;
  }
  function shoulderWaist(m) {
    var s = num(m && m.shoulder), w = num(m && m.waist);
    return s > 0 && w > 0 ? round(s / w, 2) : null;
  }

  /* ---------- Coach ---------- */
  function coach(state, now) {
    state = state || {};
    var plan = arr(state.plan), sessions = valid(state.sessions, now), profile = state.profile || {};
    var today = dayNo(now), index = exerciseIndex(plan), tips = [];
    function tip(prio, level, title, text) { tips.push({ p: prio, level: level, title: title, text: text }); }
    var nextId = nextDay(plan, sessions), next = plan.filter(function (d) { return d && d.id === nextId; })[0];

    var weights = cleanRows(state.weights, 'kg', now);
    if (weights.length) {
      var adv = weightAdvice(profile, state.weights, now);
      if (adv.status === 'loss') tip(90, 'warn', 'Gewicht sinkt', 'Für den Aufbau fehlt Energie. Iss etwa 200 kcal am Tag mehr.');
      else if (adv.status === 'low') tip(60, 'info', 'Kaum Zunahme', 'Rund 150 kcal am Tag mehr bringen dich in den Zielbereich.');
      else if (adv.status === 'high') tip(55, 'info', 'Zunahme recht schnell', 'Miss die Taille mit. Mehr dazu unter Körper.');
      else if (adv.status === 'stale') tip(30, 'info', 'Gewicht fehlt', adv.text);
    }
    if (!sessions.length) {
      if (next) tip(100, 'info', 'Erste Einheit', 'Los geht es mit ' + next.name + '. Deine ersten Gewichte sind die Basis für alle Vorschläge.');
      return finish();
    }

    var last = sessions[sessions.length - 1], gap = today - dayNo(last.start);
    var turn = next ? ' Dran ist ' + next.name + '.' : '';
    if (gap >= 14) tip(95, 'warn', gap + ' Tage Pause', 'Steig mit etwas weniger Gewicht ein.' + turn);
    else if (gap >= 7) tip(95, 'info', 'Letztes Training vor ' + gap + ' Tagen', 'Deine Gewichte gelten weiter.' + turn);

    /* Rekorde der letzten Einheit gegen alles davor */
    if (gap < 7) {
      var before = prs(sessions.slice(0, -1)), now1 = prs([last]), found = [];
      arr(last.entries).forEach(function (e) {
        if (e && own(now1, e.exId) && own(before, e.exId) && better(now1[e.exId], before[e.exId]) &&
          !found.some(function (f) { return f.id === e.exId; })) {
          found.push({ id: e.exId, name: e.name || (index[e.exId] || {}).name || 'Übung', set: now1[e.exId] });
        }
      });
      function focus(x) { return (DATA.MUSCLES[musclesMain(x.id)] || {}).focus ? 0 : 1; }
      found.sort(function (a, b) { return focus(a) - focus(b); });
      if (found.length) {
        var f = found[0];
        tip(80, 'good', found.length === 1 ? 'Neuer Rekord' : found.length + ' neue Rekorde',
          f.name + ': ' + (f.set.kg > 0 ? de(f.set.kg, 2) + ' kg × ' : '') + f.set.reps + (f.set.kg > 0 ? '' : ' Wiederholungen') +
          (found.length > 1 ? ', dazu ' + found.slice(1, 3).map(function (x) { return x.name; }).join(' und ') : '') + '.');
      }
    }

    if (next && gap < 7) {
      var rec = recovery(sessions, now, index), tired = {};
      arr(next.exercises).forEach(function (e) { if (e && own(rec, e.muscle) && rec[e.muscle] < 0.4) tired[e.muscle] = rec[e.muscle]; });
      var ids = Object.keys(tired).sort(function (a, b) { return tired[a] - tired[b]; });
      if (ids.length) tip(70, 'info', 'Noch nicht erholt', 'Zuletzt viel Arbeit: ' + names(ids.slice(0, 2)) + '. Geschätzt hilft vor ' + next.name + ' ein weiterer Ruhetag.');
      var up = arr(next.exercises).map(function (e) {
        if (!e || !e.id) return null;
        var h = exerciseHistory(sessions, e.id), s = suggest(e, sessions, now);
        return h.length && s.kg !== null && s.kg > h[h.length - 1].topKg ? { name: e.name, kg: s.kg } : null;
      }).filter(Boolean);
      if (up.length) tip(75, 'good', 'Bereit für mehr Gewicht', up.slice(0, 2).map(function (u) { return u.name + ': ' + de(u.kg, 2) + ' kg'; }).join(', ') + '.');
    }

    /* Stillstand: die letzten drei Einheiten einer Übung schlagen den Stand davor nicht */
    var stuck = null;
    plan.forEach(function (d) {
      arr(d && d.exercises).forEach(function (e) {
        var h = e && e.id ? exerciseHistory(sessions, e.id) : [];
        if (h.length < 5 || today - dayNo(h[h.length - 1].date) > 14) return;
        function top(list) { return list.reduce(function (m, x) { return better({ kg: x.topKg, reps: x.topReps }, m) ? { kg: x.topKg, reps: x.topReps } : m; }, { kg: 0, reps: 0 }); }
        if (better(top(h.slice(-3)), top(h.slice(0, -3)))) return;
        var focus = (DATA.MUSCLES[e.muscle] || {}).focus ? 1 : 0;
        if (!stuck || focus > stuck.focus) stuck = { name: e.name, focus: focus };
      });
    });
    if (stuck) tip(65, 'warn', stuck.name + ' steht', 'Seit drei Einheiten kein Fortschritt. Prüfe Schlaf, Essen und Pausen, oder tausche die Übung für ein paar Wochen.');

    /* Umfang erst beurteilen, wenn eine volle Woche an Daten da ist */
    if (gap < 7 && today - dayNo(sessions[0].start) >= 6) {
      /* Was der nächste Trainingstag ohnehin bringt, ist keine Lücke */
      var week = weeklySets(sessions, now, index), goals = weeklyTargets(DATA.MUSCLES, profile.goalPerWeek), soon = {};
      arr(next && next.exercises).forEach(function (e) {
        if (!e || e.placeholder) return;
        var m = musclesOf({ exId: e.id, muscle: e.muscle, secondary: e.secondary }, index);
        Object.keys(m).forEach(function (id) { soon[id] = (soon[id] || 0) + (num(e.sets) || 0) * m[id]; });
      });
      function share(id) { return (week[id] + (soon[id] || 0)) / goals[id][0]; }
      var lack = Object.keys(DATA.MUSCLES).filter(function (id) { return DATA.MUSCLES[id].focus && share(id) < 1; })
        .sort(function (a, b) { return share(a) - share(b); });
      if (lack.length) {
        var m = DATA.MUSCLES[lack[0]], g = goals[lack[0]];
        tip(68, 'warn', 'Fokus kommt zu kurz', m.name + ': ' + de(week[lack[0]]) + ' Sätze in 7 Tagen, Ziel ' + g[0] + ' bis ' + g[1] + '.');
      }
    }

    var waist = cleanRows(state.measures, 'waist', now);
    if (waist.length > 1) {
      var w1 = waist[waist.length - 1], w0 = waist.filter(function (r) { return w1.day - r.day >= 21 && w1.day - r.day <= 70; })[0];
      if (w0 && today - w1.day <= 21 && w1.v - w0.v >= 2) {
        tip(58, 'info', 'Taille wächst mit', '+' + de(w1.v - w0.v) + ' cm in ' + (w1.day - w0.day) + ' Tagen. Miss noch einmal nach. Stimmt es, reicht ein kleinerer Überschuss.');
      }
    }
    return finish();

    function musclesMain(id) { return (index[id] || {}).muscle; }
    function names(list) { return list.map(function (id) { return DATA.MUSCLES[id].name; }).join(' und '); }
    function finish() {
      return tips.sort(function (a, b) { return b.p - a.p; }).slice(0, 3)
        .map(function (x) { return { level: x.level, title: x.title, text: x.text }; });
    }
  }

  return {
    e1rm: e1rm, bestSet: bestSet, sessionVolume: sessionVolume, exerciseHistory: exerciseHistory,
    suggest: suggest, exerciseIndex: exerciseIndex, weeklyTargets: weeklyTargets, weeklySets: weeklySets, recovery: recovery,
    prs: prs, isPR: isPR, nextDay: nextDay, streak: streak, weightTrend: weightTrend,
    weightAdvice: weightAdvice, body: body, shoulderWaist: shoulderWaist, coach: coach
  };
});
