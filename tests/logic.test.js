/* Start: node --test  Alle Werte sind erfunden und gehören zu keiner echten Person. */
'use strict';
process.env.TZ = 'Europe/Berlin';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../js/data.js');
const L = require('../js/logic.js');

const DAY = 86400000;
const NOW = new Date(2026, 5, 17, 18).getTime(); // Mittwoch
const IDX = L.exerciseIndex(D.PLAN, D.LIBRARY);
const S = (kg, reps, done = true) => ({ kg, reps, done });
const sess = (start, exId, sets, extra) => ({
  id: 's' + start, dayId: 'tag1', dayName: 'x', start, end: start + 3600000,
  entries: [{ exId, name: 'Übung', muscle: 'chest', secondary: [], sets }], ...extra
});
const full = (day, start) => ({
  id: 'f' + start, dayId: day.id, dayName: day.name, start, end: start + 4500000,
  entries: day.exercises.filter(e => !e.placeholder).map(e => ({
    exId: e.id, name: e.name, muscle: e.muscle, secondary: e.secondary,
    sets: Array.from({ length: e.sets }, () => S(20, e.reps[0]))
  }))
});
const EX = { id: 'a', name: 'A', sets: 3, reps: [8, 12], step: 2.5, muscle: 'chest' };

test('Daten: ids eindeutig, Muskeln gültig, Technik für den ganzen Plan', () => {
  const all = D.PLAN.flatMap(d => d.exercises).concat(D.LIBRARY), ids = all.map(e => e.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const e of all) {
    assert.ok(D.MUSCLES[e.muscle], e.id);
    e.secondary.forEach(m => assert.ok(D.MUSCLES[m] && m !== e.muscle, e.id));
    assert.ok(e.sets > 0 && e.reps[0] <= e.reps[1] && e.step > 0 && e.rest > 0 && e.unit === 'kg', e.id);
  }
  assert.deepEqual(D.PLAN.map(d => d.exercises.length), [6, 7, 6]);
  D.PLAN.flatMap(d => d.exercises).forEach(e => assert.ok(D.TECH[e.id].length >= 2 && D.TECH[e.id].length <= 3, e.id));
  Object.values(D.GENETICS).forEach(g => g.points.forEach(p => assert.match(p.source, /^https:\/\//)));
});

test('Wochensätze: Zyklus zweimal pro Woche trifft die Ziele', () => {
  const sessions = [];
  for (let i = 0; i < 6; i++) sessions.push(full(D.PLAN[i % 3], NOW - (5 - i) * DAY - 7200000));
  const w = L.weeklySets(sessions, NOW, IDX);
  assert.deepEqual(w, {
    chest: 14, back_lats: 15, back_mid: 15, biceps: 22, triceps: 19, delt_front: 10, delt_side: 13, delt_rear: 13,
    quads: 14, hams: 8, glutes: 4, calves: 8, abs: 8, obliques: 0, forearms: 3
  });
  const pos = id => (w[id] - D.MUSCLES[id].weekly[0]) / (D.MUSCLES[id].weekly[1] - D.MUSCLES[id].weekly[0]);
  for (const id of Object.keys(D.MUSCLES).filter(m => D.MUSCLES[m].focus)) assert.ok(pos(id) > 0.5 && pos(id) <= 1, id + ' ' + pos(id));
  for (const id of ['chest', 'back_lats', 'back_mid', 'quads', 'hams', 'calves', 'abs']) assert.ok(pos(id) >= 0.25 && pos(id) <= 0.75, id + ' ' + pos(id));
});

test('Wochenziele: erreichbar für 1 bis 7 Einheiten', () => {
  const T = g => L.weeklyTargets(D.MUSCLES, g);
  assert.deepEqual(T(6).biceps, [12, 24]);
  assert.deepEqual(T(7), T(6));
  assert.deepEqual(T(3).biceps, [6, 12]);
  assert.deepEqual(T(1), T(3));
  assert.deepEqual(T(null), T(3));
  assert.deepEqual(L.weeklyTargets(null, 3), {});
  // Wer 3 bis 6 Einheiten schafft, erreicht im Schnitt jedes Fokus-Minimum
  const all = [0, 1, 2].map(i => L.weeklySets([full(D.PLAN[i], NOW - 7200000)], NOW, IDX));
  for (const g of [3, 4, 5, 6]) for (const id of Object.keys(D.MUSCLES).filter(m => D.MUSCLES[m].focus)) {
    const avg = all.reduce((a, w) => a + w[id], 0) / 3 * g;
    assert.ok(avg >= T(g)[id][0] && avg <= T(g)[id][1], g + ' ' + id + ' ' + avg);
  }
});

test('Coach: wer sein Ziel von 3 Einheiten schafft, hört nie "Fokus kommt zu kurz"', () => {
  const sessions = [];
  for (let i = 0; i < 15; i++) sessions.push(full(D.PLAN[i % 3], NOW - Math.round((14 - i) * 7 / 3) * DAY - 7200000));
  for (let k = 3; k <= 15; k++) for (const h of [1, 24, 48]) {
    const t = NOW - Math.round((15 - k) * 7 / 3) * DAY + h * 3600000;
    const c = L.coach({ plan: D.PLAN, profile: { goalPerWeek: 3 }, sessions: sessions.slice(0, k), weights: [], measures: [] }, t);
    assert.ok(!c.some(x => x.title === 'Fokus kommt zu kurz'), k + ' ' + h + ' ' + JSON.stringify(c));
  }
  const legs = [8, 5, 2].map(n => full(D.PLAN[2], NOW - n * DAY));
  assert.ok(L.coach({ plan: D.PLAN, profile: { goalPerWeek: 3 }, sessions: legs, weights: [], measures: [] }, NOW).some(x => x.title === 'Fokus kommt zu kurz'));
});

test('Vorschlag: nach 14 Tagen Pause leichter, ohne now wie bisher', () => {
  const list = [sess(NOW - 14 * DAY, 'a', [S(50, 12), S(50, 12), S(50, 12)])];
  assert.equal(L.suggest(EX, list, NOW).kg, 45);
  assert.equal(L.suggest(EX, list, NOW - DAY).kg, 52.5);
  assert.equal(L.suggest(EX, list).kg, 52.5);
});

test('Wochensätze: offene Sätze, alte und künftige Einheiten zählen nicht', () => {
  const list = [sess(NOW - DAY, 'a', [S(50, 8), S(50, 8, false), { kg: 50, reps: 8 }]), sess(NOW - 7 * DAY, 'a', [S(50, 8)]), sess(NOW + DAY, 'a', [S(50, 8)])];
  assert.equal(L.weeklySets(list, NOW, {}).chest, 1);
});

test('Kraft: e1RM, bester Satz, Volumen', () => {
  assert.equal(L.e1rm(100, 1), 100);
  assert.equal(L.e1rm(60, 10), 80);
  assert.equal(L.e1rm(0, 10), 0);
  assert.equal(L.e1rm(null, 5), 0);
  assert.deepEqual(L.bestSet([S(60, 5), S(50, 12), S(90, 5, false)]), { kg: 60, reps: 5 });
  assert.equal(L.bestSet([]), null);
  assert.equal(L.sessionVolume(sess(NOW, 'a', [S(50, 10), S(50, 8, false), S(0, 12)])), 500);
  assert.equal(L.sessionVolume(null), 0);
});

test('Verlauf ist sortiert und lässt Leeres weg', () => {
  const h = L.exerciseHistory([sess(NOW, 'a', [S(52.5, 8)]), sess(NOW - DAY, 'a', [S(50, 8), S(50, 10)]), sess(NOW - 2 * DAY, 'a', [S(50, 8, false)])], 'a');
  assert.deepEqual(h.map(x => [x.topKg, x.topReps]), [[50, 10], [52.5, 8]]);
});

test('Vorschlag: doppelte Progression', () => {
  assert.equal(L.suggest(EX, []).kg, null);
  const one = sets => L.suggest(EX, [sess(NOW, 'a', sets)]);
  assert.deepEqual([one([S(40, 12), S(40, 12), S(40, 12)])].map(r => [r.kg, r.reps])[0], [42.5, 8]);
  assert.equal(one([S(20, 12), S(40, 12), S(40, 12)]).kg, 42.5, 'Aufwärmsatz stört nicht');
  assert.equal(one([S(40, 12)]).kg, 40, 'ein Satz reicht nicht');
  assert.equal(one([S(40, 12), S(40, 12), S(40, 12, false)]).kg, 40, 'offener Satz zählt nicht');
  const same = one([S(40, 11), S(40, 10), S(40, 9)]);
  assert.deepEqual([same.kg, same.reps], [40, 10]);
  assert.equal(one([S(40, 6), S(40, 5), S(40, 5)]).kg, 40, 'einmal unter Minimum');
});

test('Vorschlag: Rücknahme nur auf erreichbare Schritte', () => {
  const fail = (kg, step) => L.suggest({ ...EX, step }, [sess(NOW - DAY, 'a', [S(kg, 6), S(kg, 5)]), sess(NOW, 'a', [S(kg, 6), S(kg, 5)])]).kg;
  assert.equal(fail(50, 2.5), 45);
  assert.equal(fail(47, 5), 42);
  assert.equal(fail(10, 2), 8);
  assert.equal(fail(5, 5), 5);
  assert.equal(fail(0, 2.5), 0);
  const drop = L.suggest(EX, [sess(NOW - DAY, 'a', [S(50, 5)]), sess(NOW, 'a', [S(45, 6)])]);
  assert.equal(drop.kg, 45, 'nach einer Rücknahme nicht gleich noch eine');
});

test('Vorschlag: Körpergewicht steigert von 0 auf den ersten Schritt', () => {
  assert.equal(L.suggest(EX, [sess(NOW, 'a', [S(0, 12), S(0, 13), S(0, 12)])]).kg, 2.5);
});

test('Rekorde', () => {
  const list = [sess(NOW - DAY, 'a', [S(50, 8)])];
  assert.equal(L.isPR([], 'a', S(50, 8)), false);
  assert.equal(L.isPR(list, 'a', S(50, 8)), false);
  assert.equal(L.isPR(list, 'a', S(50, 9)), true);
  assert.equal(L.isPR([sess(NOW, 'a', [S(0, 10)])], 'a', S(0, 11)), true);
  assert.equal(L.prs(list).a.kg, 50);
});

test('Nächster Tag', () => {
  assert.equal(L.nextDay([], []), null);
  assert.equal(L.nextDay(D.PLAN, []), 'tag1');
  assert.equal(L.nextDay(D.PLAN, [sess(NOW, 'a', [S(1, 1)], { dayId: 'tag3' })]), 'tag1');
  assert.equal(L.nextDay(D.PLAN, [sess(NOW - DAY, 'a', [S(1, 1)]), sess(NOW, 'a', [S(1, 1)], { dayId: 'geloescht' })]), 'tag2');
  assert.equal(L.nextDay(D.PLAN, [sess(NOW, 'a', [S(1, 1, false)])]), 'tag1');
});

test('Erholung liegt zwischen 0 und 1 und steigt mit der Zeit', () => {
  const s = [full(D.PLAN[0], NOW - 2 * 3600000)];
  const a = L.recovery(s, NOW, IDX), b = L.recovery(s, NOW + 2 * DAY, IDX), c = L.recovery(s, NOW + 4 * DAY, IDX);
  assert.ok(a.chest < 0.3 && b.chest > a.chest && c.chest === 1 && a.quads === 1);
  Object.values(a).forEach(v => assert.ok(v >= 0 && v <= 1));
});

test('Serie: laufende Woche bricht nicht, zwei Einheiten am Tag zählen einmal', () => {
  const at = n => sess(NOW - n * DAY, 'a', [S(1, 1)]);
  const list = [at(1), at(7), at(8), at(14), at(15)];
  assert.deepEqual(L.streak(list, NOW, 2), { weeks: 2, thisWeek: 1 });
  assert.equal(L.streak([at(0), at(0)], NOW, 2).thisWeek, 1);
  assert.deepEqual(L.streak([], NOW, 3), { weeks: 0, thisWeek: 0 });
});

test('Zeitumstellung im März und Oktober', () => {
  for (const [y, m, d] of [[2026, 2, 29], [2026, 9, 25]]) {
    const now = new Date(y, m, d + 3, 0, 30).getTime();
    assert.equal(L.weeklySets([sess(new Date(y, m, d - 3, 23, 30).getTime(), 'a', [S(1, 1)])], now, {}).chest, 1);
    assert.equal(L.weeklySets([sess(new Date(y, m, d - 4, 23, 30).getTime(), 'a', [S(1, 1)])], now, {}).chest, 0);
    const sunday = new Date(y, m, d, 23, 30).getTime(), monday = new Date(y, m, d + 1, 0, 30).getTime();
    assert.deepEqual(L.streak([sess(sunday, 'a', [S(1, 1)])], monday, 1), { weeks: 1, thisWeek: 0 });
  }
});

const line = (from, perWeek, n = 25) => Array.from({ length: n }, (_, i) => {
  const d = new Date(2026, 5, 17 - (n - 1 - i));
  return { date: `2026-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`, kg: from + perWeek * i / 7 };
});
const P = { heightCm: 180, startWeight: 80, birthYear: 1990, ancestry: 'none' };

test('Gewichtstrend und Hinweise', () => {
  assert.equal(L.weightTrend([]), null);
  assert.equal(L.weightTrend([{ date: '2026-06-17', kg: 80 }]).perWeekKg, null);
  assert.equal(L.weightTrend(line(80, 0.4)).perWeekKg, 0.4);
  const st = v => L.weightAdvice(P, v, NOW).status;
  assert.deepEqual([[], line(80, 0.3), line(80, 0), line(80, -0.5), line(80, 1), line(80, 0.3, 3), line(80, 1, 15), line(80, 0.45)].map(st), ['empty', 'ok', 'low', 'loss', 'high', 'few', 'few', 'ok']);
  assert.equal(L.weightAdvice(P, line(80, 0.3), NOW + 20 * DAY).status, 'stale');
});

test('Nie zum Abnehmen drängen', () => {
  for (const kg of [50, 80, 120]) for (const pace of [-0.5, 0, 0.3, 1]) for (const ancestry of ['none', 'south_asian']) {
    assert.doesNotMatch(L.weightAdvice({ ...P, ancestry, goalWeight: 60 }, line(kg, pace), NOW).text, /abnehmen|Defizit|Diät/i);
    const k = L.body({ ...P, ancestry }, line(kg, pace), [], NOW).kcal;
    assert.ok(k.target >= k.maintain);
  }
});

test('Körperwerte', () => {
  const b = L.body({ ...P, activity: 1.6 }, [], [{ date: '2026-06-01', waist: 81 }], NOW);
  // (800 + 1125 - 180 - 78) * 1,6 = 2667,2
  assert.deepEqual(b, { bmi: 24.7, bmiZone: 'mittlerer Bereich', whtr: 0.45, proteinG: [128, 176], kcal: { maintain: 2650, target: 2950 } });
  assert.equal(L.body({ ...P, ancestry: 'south_asian' }, [], []).bmiZone, 'ab 23');
  assert.equal(L.body({ ...P, birthYear: 2012 }, [], [], NOW).bmiZone, null);
  assert.equal(L.body({ ...P, birthYear: null }, [], [], NOW).kcal, null);
  assert.deepEqual(L.body(null, null, null), { bmi: null, bmiZone: null, whtr: null, proteinG: null, kcal: null });
  assert.equal(L.shoulderWaist({ shoulder: 120, waist: 80 }), 1.5);
  assert.equal(L.shoulderWaist({ shoulder: 120, waist: null }), null);
});

test('Coach: höchstens drei Hinweise, nur aus Daten', () => {
  const base = { plan: D.PLAN, profile: P, sessions: [], weights: [], measures: [] };
  assert.deepEqual(L.coach(base, NOW).map(c => c.title), ['Erste Einheit']);
  assert.match(L.coach({ ...base, sessions: [sess(NOW - 9 * DAY, 'butterfly', [S(40, 10)])] }, NOW)[0].title, /vor 9 Tagen/);
  const pr = L.coach({ ...base, sessions: [sess(NOW - 4 * DAY, 'butterfly', [S(40, 10)]), sess(NOW - DAY, 'butterfly', [S(45, 10)])] }, NOW);
  assert.ok(pr.some(c => c.title === 'Neuer Rekord' && c.text.includes('45 kg × 10')));
  const flat = [16, 13, 10, 7, 4, 1].map(n => sess(NOW - n * DAY, 'butterfly', [S(40, 11)]));
  const c = L.coach({ ...base, sessions: flat, weights: line(80, -0.5) }, NOW);
  assert.ok(c.length >= 2 && c.length <= 3);
  assert.equal(c[0].title, 'Gewicht sinkt');
  c.concat(pr).forEach(x => { assert.ok(['info', 'good', 'warn'].includes(x.level)); assert.doesNotMatch(x.title + x.text, /NaN|undefined|null/); });
});

test('Kaputte Eingaben werfen nicht', () => {
  const junk = [null, {}, { start: 'x' }, { start: NOW }, { start: NOW, entries: [null, {}, { exId: 'a', sets: [null, {}, S(null, 5), S(5, null), S('42,5', '8')] }] }];
  assert.equal(L.exerciseHistory(junk, 'a')[0].topKg, 42.5);
  for (const v of [undefined, null, [], junk]) {
    L.suggest(null, v); L.weeklySets(v, NOW); L.recovery(v, NOW); L.prs(v); L.isPR(v, 'a', null); L.nextDay(v, v); L.streak(v, NOW);
    L.weightTrend(v); L.weightAdvice(null, v, NOW); L.body({}, v, v, NOW); L.shoulderWaist(v); L.coach({ plan: v, sessions: v, weights: v, measures: v }, NOW);
  }
  L.coach(null, NOW); L.coach({}, NOW);
});

test('Eingaben bleiben unverändert', () => {
  const st = { plan: D.PLAN, profile: P, sessions: [full(D.PLAN[1], NOW - DAY), full(D.PLAN[0], NOW - 2 * DAY)], weights: line(80, 1), measures: [] };
  const before = JSON.stringify(st);
  L.coach(st, NOW); L.prs(st.sessions); L.body(P, st.weights, []);
  assert.equal(JSON.stringify(st), before);
});

test('Service Worker nennt nur vorhandene Dateien, alle Pfade sind relativ', () => {
  const root = path.join(__dirname, '..'), sw = fs.readFileSync(path.join(root, 'sw.js'), 'utf8');
  const files = [...sw.match(/FILES = \[([\s\S]*?)\]/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
  assert.ok(files.includes('./'));
  for (const f of files.filter(x => x !== './')) {
    assert.doesNotMatch(f, /^(\/|https?:)/);
    assert.ok(fs.existsSync(path.join(root, f)), f + ' fehlt');
  }
  const man = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
  man.icons.forEach(i => assert.ok(fs.existsSync(path.join(root, i.src)), i.src + ' fehlt'));
});
