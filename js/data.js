/* Trainingswissen für S.A.M. Keine Personendaten in dieser Datei. */
(function (root, factory) {
  var data = factory();
  if (typeof module === 'object' && module.exports) module.exports = data;
  if (root) root.DATA = data;
})(typeof window !== 'undefined' ? window : null, function () {
  'use strict';

  /* weekly = Orientierungsbereich in gewichteten Sätzen pro Woche:
     direkter Satz 1, Mithilfe 0,5. Gilt für 6 Einheiten, LOGIC.weeklyTargets rechnet auf das
     eigene Wochenziel um. Die Grenzen sind Planungswerte dieser App,
     keine Messwerte aus einer Studie. Arme liegen höher, weil jedes Drücken
     und Ziehen dort halb mitzählt. */
  var MUSCLES = {
    chest:      { name: 'Brust',             group: 'Brust',     focus: false, weekly: [10, 18] },
    back_lats:  { name: 'Latissimus',        group: 'Rücken',    focus: false, weekly: [10, 18] },
    back_mid:   { name: 'Oberer Rücken',     group: 'Rücken',    focus: false, weekly: [10, 18] },
    biceps:     { name: 'Bizeps',            group: 'Arme',      focus: true,  weekly: [12, 24] },
    triceps:    { name: 'Trizeps',           group: 'Arme',      focus: true,  weekly: [12, 24] },
    delt_front: { name: 'Vordere Schulter',  group: 'Schultern', focus: true,  weekly: [6, 12] },
    delt_side:  { name: 'Seitliche Schulter', group: 'Schultern', focus: true, weekly: [8, 16] },
    delt_rear:  { name: 'Hintere Schulter',  group: 'Schultern', focus: true,  weekly: [8, 16] },
    quads:      { name: 'Quadrizeps',      group: 'Beine',     focus: false, weekly: [8, 18] },
    hams:       { name: 'Beinrückseite',        group: 'Beine',     focus: false, weekly: [6, 12] },
    glutes:     { name: 'Gesäß',             group: 'Beine',     focus: false, weekly: [4, 12] },
    calves:     { name: 'Waden',             group: 'Beine',     focus: false, weekly: [6, 12] },
    abs:        { name: 'Bauch',             group: 'Rumpf',     focus: false, weekly: [6, 12] },
    obliques:   { name: 'Seitlicher Bauch',  group: 'Rumpf',     focus: false, weekly: [4, 10] },
    forearms:   { name: 'Unterarme',         group: 'Arme',      focus: false, weekly: [2, 8] }
  };

  function ex(id, name, muscle, secondary, sets, min, max, rest, step, note) {
    var e = { id: id, name: name, muscle: muscle, secondary: secondary, sets: sets,
              reps: [min, max], rest: rest, step: step, unit: 'kg' };
    if (note) e.note = note;
    return e;
  }
  var HAND = 'Gewicht pro Hantel eintragen';

  var seiten = ex('seiten_eigene', 'Seiten: eigene Übung eintragen', 'obliques', [], 3, 10, 15, 60, 2.5,
    'Platzhalter für Seiten und Rippen');
  seiten.placeholder = true;

  var PLAN = [
    { id: 'tag1', name: 'Brust & Rücken', short: 'Brust/Rücken', exercises: [
      ex('schraegbank_kh', 'Schrägbankdrücken Kurzhanteln', 'chest', ['delt_front', 'triceps'], 4, 6, 10, 150, 2, HAND),
      ex('butterfly', 'Butterfly', 'chest', [], 3, 10, 15, 90, 5),
      ex('latzug_breit', 'Lat-Pulldown breit', 'back_lats', ['back_mid', 'biceps'], 3, 8, 12, 120, 5),
      ex('latzug_eng', 'Lat-Pulldown eng', 'back_lats', ['back_mid', 'biceps'], 2, 8, 12, 120, 5),
      ex('rudern', 'Rudern', 'back_mid', ['back_lats', 'biceps', 'delt_rear'], 3, 8, 12, 120, 5),
      ex('tbar_rows', 'T-Bar Rows', 'back_mid', ['back_lats', 'biceps', 'delt_rear'], 2, 8, 12, 120, 2.5, 'Nur die aufgelegten Scheiben eintragen')
    ] },
    { id: 'tag2', name: 'Arme & Schultern', short: 'Arme/Schultern', exercises: [
      ex('hammer_curls', 'Hammer Curls', 'biceps', ['forearms'], 3, 8, 12, 90, 2, HAND),
      ex('preacher_curls', 'Preacher Curls', 'biceps', [], 3, 8, 12, 90, 2.5),
      ex('katana_extensions', 'Katana Extensions', 'triceps', [], 3, 10, 15, 90, 2.5),
      ex('trizeps_pushdown', 'Trizeps Pushdown', 'triceps', [], 3, 10, 15, 90, 2.5),
      ex('military_press', 'Military Press', 'delt_front', ['delt_side', 'triceps'], 3, 6, 10, 150, 2.5, 'Gesamtgewicht mit Stange eintragen'),
      ex('seitheben', 'Seitheben', 'delt_side', [], 5, 12, 20, 75, 1, HAND),
      ex('reverse_butterfly', 'Reverse Butterfly', 'delt_rear', [], 4, 12, 20, 75, 5)
    ] },
    { id: 'tag3', name: 'Beine & Bauch', short: 'Beine/Bauch', exercises: [
      ex('beinstrecker', 'Beinstrecker', 'quads', [], 3, 10, 15, 90, 5),
      ex('beinbeuger', 'Beinbeuger', 'hams', [], 4, 8, 12, 90, 5),
      ex('beinpresse', 'Beinpresse', 'quads', ['glutes'], 4, 8, 12, 150, 10),
      ex('wadenheber', 'Wadenheber', 'calves', [], 4, 10, 15, 75, 5),
      ex('decline_situps', 'Decline Sit-ups mit Zusatzgewicht', 'abs', [], 4, 10, 15, 75, 2.5, 'Nur das Zusatzgewicht eintragen, ohne Gewicht 0'),
      seiten
    ] }
  ];

  var LIBRARY = [
    ex('bankdruecken_lh', 'Bankdrücken Langhantel', 'chest', ['delt_front', 'triceps'], 3, 6, 10, 150, 2.5),
    ex('bankdruecken_kh', 'Bankdrücken Kurzhanteln', 'chest', ['delt_front', 'triceps'], 3, 8, 12, 120, 2, HAND),
    ex('schraegbank_lh', 'Schrägbankdrücken Langhantel', 'chest', ['delt_front', 'triceps'], 3, 6, 10, 150, 2.5),
    ex('brustpresse', 'Brustpresse Maschine', 'chest', ['delt_front', 'triceps'], 3, 8, 12, 120, 5),
    ex('kabelzug_fliegende', 'Fliegende am Kabel', 'chest', [], 3, 10, 15, 75, 2.5),
    ex('dips', 'Dips', 'chest', ['triceps', 'delt_front'], 3, 6, 12, 120, 2.5, 'Nur Zusatzgewicht eintragen'),
    ex('liegestuetze', 'Liegestütze', 'chest', ['triceps', 'delt_front'], 3, 10, 20, 90, 2.5, 'Nur Zusatzgewicht eintragen'),
    ex('klimmzuege', 'Klimmzüge', 'back_lats', ['biceps', 'back_mid'], 3, 5, 10, 150, 2.5, 'Nur Zusatzgewicht eintragen'),
    ex('latzug_untergriff', 'Lat-Pulldown Untergriff', 'back_lats', ['biceps'], 3, 8, 12, 120, 5),
    ex('ueberzug_kabel', 'Überzüge am Kabel', 'back_lats', [], 3, 10, 15, 75, 2.5),
    ex('rudern_kh', 'Einarmiges Rudern Kurzhantel', 'back_lats', ['back_mid', 'biceps'], 3, 8, 12, 90, 2, HAND),
    ex('rudern_lh', 'Langhantelrudern', 'back_mid', ['back_lats', 'biceps', 'delt_rear'], 3, 6, 10, 150, 2.5),
    ex('rudern_brust', 'Rudern brustgestützt', 'back_mid', ['back_lats', 'biceps', 'delt_rear'], 3, 8, 12, 120, 5),
    ex('shrugs', 'Shrugs Kurzhanteln', 'back_mid', ['forearms'], 3, 10, 15, 90, 2, HAND),
    ex('kreuzheben', 'Kreuzheben', 'hams', ['glutes', 'back_mid'], 3, 4, 8, 180, 5),
    ex('curls_sz', 'SZ-Curls', 'biceps', ['forearms'], 3, 8, 12, 90, 2.5),
    ex('curls_schraeg', 'Schrägbank-Curls', 'biceps', [], 3, 8, 12, 90, 2, HAND),
    ex('curls_kabel', 'Kabel-Curls', 'biceps', [], 3, 10, 15, 75, 2.5),
    ex('bayesian_curls', 'Bayesian Curls', 'biceps', [], 3, 10, 15, 75, 2.5),
    ex('konzentrationscurls', 'Konzentrationscurls', 'biceps', [], 3, 10, 15, 75, 2, HAND),
    ex('enges_bankdruecken', 'Enges Bankdrücken', 'triceps', ['chest', 'delt_front'], 3, 6, 10, 150, 2.5),
    ex('skull_crusher', 'Skull Crusher', 'triceps', [], 3, 8, 12, 90, 2.5),
    ex('trizeps_ueberkopf', 'Trizeps über Kopf am Kabel', 'triceps', [], 3, 10, 15, 90, 2.5),
    ex('pushdown_einarmig', 'Pushdown einarmig', 'triceps', [], 3, 12, 15, 60, 2.5),
    ex('schulterdruecken_kh', 'Schulterdrücken Kurzhanteln', 'delt_front', ['delt_side', 'triceps'], 3, 8, 12, 120, 2, HAND),
    ex('schulterpresse', 'Schulterpresse Maschine', 'delt_front', ['delt_side', 'triceps'], 3, 8, 12, 120, 5),
    ex('frontheben', 'Frontheben', 'delt_front', [], 3, 10, 15, 75, 1, HAND),
    ex('seitheben_kabel', 'Seitheben am Kabel', 'delt_side', [], 3, 12, 20, 60, 2.5),
    ex('seitheben_maschine', 'Seitheben Maschine', 'delt_side', [], 3, 12, 20, 75, 5),
    ex('face_pulls', 'Face Pulls', 'delt_rear', ['back_mid'], 3, 12, 20, 75, 2.5),
    ex('reverse_fly_kabel', 'Reverse Fly am Kabel', 'delt_rear', [], 3, 12, 20, 60, 2.5),
    ex('kniebeuge', 'Kniebeuge', 'quads', ['glutes'], 3, 6, 10, 180, 2.5),
    ex('hackenschmidt', 'Hackenschmidt-Kniebeuge', 'quads', ['glutes'], 3, 8, 12, 150, 5),
    ex('bulgarian_split', 'Bulgarian Split Squats', 'quads', ['glutes'], 3, 8, 12, 120, 2, HAND),
    ex('ausfallschritte', 'Ausfallschritte', 'quads', ['glutes'], 3, 10, 14, 120, 2, HAND),
    ex('rdl', 'Rumänisches Kreuzheben', 'hams', ['glutes'], 3, 8, 12, 150, 5),
    ex('beinbeuger_sitzend', 'Beinbeuger sitzend', 'hams', [], 3, 8, 12, 90, 5),
    ex('hip_thrust', 'Hip Thrust', 'glutes', ['hams'], 3, 8, 12, 120, 5),
    ex('abduktoren', 'Abduktoren-Maschine', 'glutes', [], 3, 12, 20, 60, 5),
    ex('wadenheber_sitzend', 'Wadenheber sitzend', 'calves', [], 3, 12, 20, 60, 5),
    ex('kabel_crunch', 'Kabel-Crunch', 'abs', [], 3, 10, 15, 60, 2.5),
    ex('beinheben', 'Hängendes Beinheben', 'abs', [], 3, 8, 15, 75, 2.5, 'Nur Zusatzgewicht eintragen'),
    ex('woodchopper', 'Woodchopper am Kabel', 'obliques', ['abs'], 3, 10, 15, 60, 2.5, 'Pro Seite'),
    ex('seitbeugen', 'Seitbeugen Kurzhantel', 'obliques', [], 3, 10, 15, 60, 2, 'Pro Seite'),
    ex('russian_twist', 'Russian Twist', 'obliques', ['abs'], 3, 12, 20, 60, 2.5),
    ex('handgelenkcurls', 'Handgelenkcurls', 'forearms', [], 3, 12, 20, 60, 2.5),
    ex('reverse_curls', 'Reverse Curls', 'forearms', ['biceps'], 3, 10, 15, 75, 2.5)
  ];

  var TECH = {
    schraegbank_kh: ['Bank auf etwa 30 Grad', 'Schulterblätter nach hinten unten, Füße fest', 'Tief und kontrolliert ablassen'],
    butterfly: ['Griffe auf Brusthöhe', 'Ellbogen leicht gebeugt, Winkel bleibt', 'Öffnen, bis die Brust gedehnt ist'],
    latzug_breit: ['Ellbogen Richtung Hosentasche ziehen', 'Stange zur oberen Brust', 'Oben ganz lang werden'],
    latzug_eng: ['Oberkörper nur leicht zurück', 'Ellbogen eng am Körper führen', 'Langsam zurücklassen'],
    rudern: ['Brust raus, Rücken bleibt ruhig', 'Ellbogen nach hinten ziehen', 'Vorne die Schulterblätter auseinander lassen'],
    tbar_rows: ['Hüfte beugen, Rücken gerade', 'Zum unteren Brustkorb ziehen', 'Kein Schwung aus den Beinen'],
    hammer_curls: ['Daumen zeigt nach oben', 'Oberarme bleiben am Körper', 'Langsam ablassen'],
    preacher_curls: ['Oberarme liegen ganz auf', 'Unten fast strecken, nicht fallen lassen', 'Handgelenke gerade'],
    katana_extensions: ['Start hinter dem Kopf, Ellbogen zeigt nach oben', 'Schräg nach oben ausstrecken', 'In der Dehnung nicht hetzen'],
    trizeps_pushdown: ['Ellbogen fest an der Seite', 'Unten ganz strecken', 'Schultern bleiben unten'],
    military_press: ['Bauch und Gesäß anspannen', 'Stange nah am Gesicht vorbei', 'Oben Kopf leicht nach vorn'],
    seitheben: ['Arme leicht vor dem Körper', 'Mit dem Ellbogen führen, bis Schulterhöhe', 'Ohne Schwung, langsam runter'],
    reverse_butterfly: ['Brust ans Polster', 'Arme weit nach außen führen', 'Schulterblätter nicht hart zusammenziehen'],
    beinstrecker: ['Knie auf Höhe der Drehachse', 'Oben kurz halten', 'Tief ablassen, solange es angenehm ist'],
    beinbeuger: ['Hüfte bleibt auf dem Polster', 'Ganz beugen', 'Langsam strecken'],
    beinpresse: ['Ganze Fußsohle drückt', 'So tief, wie das Becken liegen bleibt', 'Knie folgen den Zehen'],
    wadenheber: ['Ferse tief absenken', 'Unten kurz halten', 'Oben ganz auf die Ballen'],
    decline_situps: ['Gewicht nah an der Brust', 'Wirbel für Wirbel aufrollen', 'Langsam zurück'],
    seiten_eigene: ['Eigene Übung eintragen, zum Beispiel Woodchopper', 'Beide Seiten gleich trainieren']
  };

  var SOURCES = {
    volume: { label: 'Pelland et al., Dosis-Wirkung im Krafttraining (Preprint)', url: 'https://sportrxiv.org/index.php/server/preprint/view/460' },
    rest: { label: 'Singer et al. 2024, Satzpausen und Muskelaufbau', url: 'https://www.frontiersin.org/articles/10.3389/fspor.2024.1429789/full' },
    nutrition: { label: 'Iraki et al. 2019, Ernährung in der Aufbauphase', url: 'https://pubmed.ncbi.nlm.nih.gov/31247944/' },
    protein: { label: 'Morton et al. 2018, Protein und Krafttraining', url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5867436/' },
    whoBmi: { label: 'WHO-Expertengruppe 2004, BMI in asiatischen Bevölkerungen', url: 'https://pubmed.ncbi.nlm.nih.gov/14726171' },
    southAsianTraining: { label: 'Krafttraining bei südasiatischen und weißen europäischen Männern, Scientific Reports 2022', url: 'https://www.nature.com/articles/s41598-022-06446-7' },
    waist: { label: 'NICE NG246, Taille im Verhältnis zur Größe', url: 'https://www.nice.org.uk/guidance/NG246/chapter/identifying-and-assessing-overweight-obesity-and-central-adiposity' }
  };

  var GENETICS = {
    none: {
      label: 'Keine Angabe',
      bmi: { over: 25, high: 30 },
      points: [
        { title: 'Taille mitmessen', text: 'Der BMI trennt nicht zwischen Muskeln und Fett. Eine Taille unter der halben Körpergröße ist ein nützlicher Zusatzwert.', source: SOURCES.waist.url },
        { title: 'Sauber aufbauen', text: 'Als Richtwert gelten 0,25 bis 0,5 % Zunahme pro Woche.', source: SOURCES.nutrition.url }
      ]
    },
    south_asian: {
      label: 'Südasiatisch',
      bmi: { over: 23, high: 27.5 },
      points: [
        { title: 'BMI früher einordnen', text: 'Die WHO-Expertengruppe nennt für asiatische Bevölkerungen zusätzliche Marken bei 23 und 27,5. Es sind Hinweise für Gruppen, keine Diagnose.', source: SOURCES.whoBmi.url },
        { title: 'Muskelmasse lohnt sich', text: 'Bei gleichem BMI ist die fettfreie Masse im Durchschnitt etwas geringer, untersucht hier an Männern. Über dich allein sagt das nichts. Praktisch zählen Kraft, Protein und ein sauberer Aufbau.', source: SOURCES.southAsianTraining.url },
        { title: 'Taille mitmessen', text: 'Bleibt die Taille unter der halben Körpergröße, ist das ein gutes Zeichen. Miss alle zwei bis vier Wochen an derselben Stelle.', source: SOURCES.waist.url },
        { title: 'Tempo beim Aufbau', text: '0,25 bis 0,5 % pro Woche, dazu 1,6 bis 2,2 g Protein pro kg am Tag. Das gilt unabhängig von der Herkunft.', source: SOURCES.nutrition.url },
        { title: 'Keine Grenze für Schultern und Arme', text: 'In einer kleinen Studie mit 34 Männern über 12 Wochen wuchs die Muskelmasse in beiden Gruppen ähnlich, die Kraft im Oberkörper stieg bei den südasiatischen Männern im Schnitt weniger. Dein eigener Verlauf zählt mehr als jeder Gruppenwert.', source: SOURCES.southAsianTraining.url }
      ]
    }
  };

  return { MUSCLES: MUSCLES, PLAN: PLAN, LIBRARY: LIBRARY, TECH: TECH, GENETICS: GENETICS, SOURCES: SOURCES };
});
