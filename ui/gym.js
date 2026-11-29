/* Life Studio — training: workouts with exercises and sets (weight × reps, time, cardio), what was done last time, rest
   timer, routines, history, records (estimated one-rep max after Epley), the exercise library and a muscle map with the
   balance of the last seven days. The running workout is kept in the data (D.active), so it survives a restart. */
'use strict';

/* ================= Numbers of sets and workouts ================= */
const e1rm = s => s.w > 0 && s.r > 0 ? (s.r === 1 ? s.w : s.w * (1 + s.r / 30)) : 0;
const setDone = s => s.done;
function setVolume(s) { return (Number(s.w) || 0) * (Number(s.r) || 0); }
function workoutStats(w) {
  let sets = 0, volume = 0;
  for (const e of w.exercises) for (const s of e.sets) if (s.done) { sets++; volume += setVolume(s); }
  return {sets, volume, minutes: Math.round((w.end - w.start) / 60000)};
}
/* Every done set of an exercise, oldest first: [{date, w, r, t, min, km, wid}] */
function historyOf(exId) {
  const out = [];
  for (const w of D.workouts) for (const e of w.exercises) if (e.ex === exId) for (const s of e.sets) if (s.done) out.push({...s, date: w.date, wid: w.id});
  return out;
}
/* The best of an exercise so far (before a workout, when given). */
function bestOf(exId, beforeWid) {
  let best = {e1rm: 0, w: 0, r: 0, vol: 0, t: 0, km: 0};
  for (const w of D.workouts) {
    if (w.id === beforeWid) break;
    for (const e of w.exercises) if (e.ex === exId) for (const s of e.sets) if (s.done) {
      best = {e1rm: Math.max(best.e1rm, e1rm(s)), w: Math.max(best.w, s.w || 0), r: Math.max(best.r, s.r || 0), vol: Math.max(best.vol, setVolume(s)),
        t: Math.max(best.t, s.t || 0), km: Math.max(best.km, s.km || 0)};
    }
  }
  return best;
}
/* The sets of the last workout with that exercise (for „last time“). */
function lastSets(exId, notWid) {
  for (let i = D.workouts.length - 1; i >= 0; i--) {
    const w = D.workouts[i]; if (w.id === notWid) continue;
    const e = w.exercises.find(x => x.ex === exId);
    if (e) return e.sets.filter(setDone);
  }
  return [];
}
function setText(s, kind) {
  if (!s) return '–';
  if (kind === 't') return `${num(s.t || 0)} s`;
  if (kind === 'c') return `${num(s.min || 0)} min${s.km ? ' · ' + num(s.km, 2) + ' km' : ''}`;
  if (kind === 'bw') return s.w ? `+${num(s.w, 2)} kg × ${num(s.r || 0)}` : `${num(s.r || 0)} ×`;
  return `${num(s.w || 0, 2)} kg × ${num(s.r || 0)}`;
}

/* Sets per muscle in the 7 days up to a day: primary muscles count a whole set, secondary ones half. */
function muscleSets(until = UI.date, days = 7) {
  const from = addDays(until, -(days - 1)), out = Object.fromEntries(MUSCLES.map(m => [m, 0]));
  for (const w of D.workouts) {
    if (w.date < from || w.date > until) continue;
    for (const e of w.exercises) {
      const x = exById(e.ex); if (!x) continue;
      const n = e.sets.filter(setDone).length;
      for (const m of x.m) out[m] += n;
      for (const m of x.s) out[m] += n / 2;
    }
  }
  return out;
}

/* ================= The muscle map ================= */
/* Front and back of a simple figure; each muscle is a shape with data-m. Intensity: sets against ~10 per week. */
const FIG = {
  base: '<circle cx="60" cy="20" r="12"/><rect x="54" y="30" width="12" height="10" rx="3"/><circle cx="28" cy="121" r="5"/><circle cx="92" cy="121" r="5"/>' +
    '<path d="M46 112h28l2 14H44z"/><circle cx="50" cy="183" r="5"/><circle cx="70" cy="183" r="5"/><ellipse cx="50" cy="238" rx="7" ry="4"/><ellipse cx="70" cy="238" rx="7" ry="4"/>',
  front: {
    traps: '<path d="M50 40l10 4 10-4 2 6H48z"/>',
    shoulders: '<ellipse cx="38" cy="52" rx="9" ry="8"/><ellipse cx="82" cy="52" rx="9" ry="8"/>',
    chest: '<path d="M47 48q12-2 12 2v18q-9 4-15-2-2-10 3-18z"/><path d="M73 48q-12-2-12 2v18q9 4 15-2 2-10-3-18z"/>',
    biceps: '<ellipse cx="34" cy="73" rx="6" ry="12"/><ellipse cx="86" cy="73" rx="6" ry="12"/>',
    forearms: '<ellipse cx="30" cy="100" rx="5" ry="13"/><ellipse cx="90" cy="100" rx="5" ry="13"/>',
    abs: '<rect x="50" y="72" width="20" height="39" rx="6"/>',
    quads: '<ellipse cx="50" cy="152" rx="9" ry="26"/><ellipse cx="70" cy="152" rx="9" ry="26"/>',
    calves: '<ellipse cx="50" cy="211" rx="6" ry="21"/><ellipse cx="70" cy="211" rx="6" ry="21"/>'
  },
  back: {
    traps: '<path d="M60 38l14 10-14 24-14-24z"/>',
    shoulders: '<ellipse cx="38" cy="52" rx="9" ry="8"/><ellipse cx="82" cy="52" rx="9" ry="8"/>',
    back: '<path d="M46 56l12 18v26q-8-2-12-12-4-16 0-32z"/><path d="M74 56L62 74v26q8-2 12-12 4-16 0-32z"/>',
    triceps: '<ellipse cx="34" cy="73" rx="6" ry="12"/><ellipse cx="86" cy="73" rx="6" ry="12"/>',
    forearms: '<ellipse cx="30" cy="100" rx="5" ry="13"/><ellipse cx="90" cy="100" rx="5" ry="13"/>',
    lowerBack: '<rect x="51" y="101" width="18" height="12" rx="4"/>',
    glutes: '<ellipse cx="51" cy="125" rx="10" ry="10"/><ellipse cx="69" cy="125" rx="10" ry="10"/>',
    hamstrings: '<ellipse cx="50" cy="160" rx="9" ry="22"/><ellipse cx="70" cy="160" rx="9" ry="22"/>',
    calves: '<ellipse cx="50" cy="208" rx="7" ry="19"/><ellipse cx="70" cy="208" rx="7" ry="19"/>'
  }
};
function bodyMap(sets) {
  const fig = side => {
    const parts = Object.entries(FIG[side]).map(([m, shape]) => {
      const n = sets[m] || 0, lvl = n <= 0 ? 0 : n < 3 ? 1 : n < 6 ? 2 : n < 10 ? 3 : 4;
      return `<g class="mus lv${lvl}" data-m="${m}"><title>${esc(muscleName(m))}: ${esc(t('gym.setsN', {n: num(n, 1)}))}</title>${shape}</g>`;
    }).join('');
    return `<svg class="fig" viewBox="0 0 120 250"><g class="fig-base">${FIG.base}</g>${parts}</svg>`;
  };
  return `<div class="bodymap"><figure>${fig('front')}<figcaption>${esc(t('gym.front'))}</figcaption></figure><figure>${fig('back')}<figcaption>${esc(t('gym.back'))}</figcaption></figure>
    <div class="legend">${[0, 1, 2, 3, 4].map(l => `<span><i class="lv${l}"></i>${esc(t('gym.lv' + l))}</span>`).join('')}</div></div>`;
}
/* Balance of opposite muscle groups — the „symmetry“ of the training. */
const UPPER = ['chest', 'back', 'traps', 'shoulders', 'biceps', 'triceps', 'forearms'], LOWER = ['glutes', 'quads', 'hamstrings', 'calves'];
function balance(sets) {
  const sum = list => list.reduce((s, m) => s + (sets[m] || 0), 0);
  const pairs = [
    ['push', sets.chest + sets.triceps + sets.shoulders * 0.5, 'pull', sets.back + sets.biceps + sets.traps * 0.5],
    ['m.quads', sets.quads, 'm.hamstrings', sets.hamstrings + sets.glutes * 0.5],
    ['m.biceps', sets.biceps, 'm.triceps', sets.triceps],
    ['m.abs', sets.abs, 'm.lowerBack', sets.lowerBack],
    ['upper', sum(UPPER), 'lower', sum(LOWER)]
  ];
  const label = k => k.startsWith('m.') ? t(k) : t('gym.' + k);
  const rows = pairs.map(([a, va, b, vb]) => {
    const tot = va + vb, share = tot ? va / tot : 0.5, ratio = Math.max(va, vb) / Math.max(0.5, Math.min(va, vb));
    const warn = tot >= 4 && ratio >= 1.8;
    return `<div class="bal${warn ? ' warn' : ''}"><span class="a">${esc(label(a))} <b>${num(va, 1)}</b></span>
      <div class="bal-bar"><i style="width:${(share * 100).toFixed(1)}%"></i></div><span class="b"><b>${num(vb, 1)}</b> ${esc(label(b))}</span>
      ${warn ? `<small>${esc(t('gym.balWarn', {m: label(va < vb ? a : b)}))}</small>` : ''}</div>`;
  }).join('');
  return `<div class="balance">${rows}</div>`;
}

/* ================= The view ================= */
function renderGym() {
  if (D.active) return activeView();
  const tabs = ['overview', 'history', 'exercises', 'routines'].map(k => `<button class="${UI.gymTab === k ? 'active' : ''}" data-act="gymTab" data-tab="${k}">${esc(t('gym.tab.' + k))}</button>`).join('');
  const body = {overview: gymOverview, history: gymHistory, exercises: gymExercises, routines: gymRoutines}[UI.gymTab] || gymOverview;
  return `<nav class="tabs page-tabs">${tabs}</nav>${body()}`;
}
ACT.gymTab = el => { UI.gymTab = el.dataset.tab; rerender(); };

function weekStats(until = UI.date) {
  const from = addDays(until, -6), ws = D.workouts.filter(w => w.date >= from && w.date <= until);
  const s = ws.map(workoutStats);
  return {n: ws.length, sets: s.reduce((a, b) => a + b.sets, 0), volume: s.reduce((a, b) => a + b.volume, 0), minutes: s.reduce((a, b) => a + b.minutes, 0)};
}
function gymOverview() {
  const sets = muscleSets(), ws = weekStats();
  const routines = D.routines.map(r => `<div class="routine"><div><b>${esc(r.name)}</b><small>${esc(r.ex.map(e => exName(e.ex)).join(' · '))}</small></div>
      <button class="btn-sm primary" data-act="startRoutine" data-id="${r.id}">${ICON.play}${esc(t('gym.start'))}</button></div>`).join('');
  const recent = D.workouts.slice(-3).reverse().map(workoutRow).join('');
  return `<div class="page two"><div class="col">
    <section class="card start"><h2>${esc(t('gym.ready'))}</h2>
      <div class="btns"><button class="btn primary" data-act="startEmpty">${ICON.play}${esc(t('gym.startEmpty'))}</button></div>
      ${routines ? `<h3>${esc(t('gym.yourRoutines'))}</h3>${routines}` : `<p class="hint">${esc(t('gym.noRoutines'))}</p><div class="btns"><button class="btn-sm" data-act="gymTab" data-tab="routines">${esc(t('gym.toRoutines'))}</button></div>`}</section>
    <section class="card"><h3>${esc(t('gym.week'))}</h3><div class="stats">
      <div><b>${num(ws.n)}</b><small>${esc(t('gym.workouts'))}</small></div><div><b>${num(ws.sets)}</b><small>${esc(t('gym.sets'))}</small></div>
      <div><b>${num(ws.volume / 1000, 1)} t</b><small>${esc(t('gym.volume'))}</small></div><div><b>${num(ws.minutes)} min</b><small>${esc(t('gym.time'))}</small></div></div></section>
    ${recent ? `<section class="card"><h3>${esc(t('gym.recent'))}</h3>${recent}</section>` : ''}
  </div><aside class="col side"><section class="card"><h3>${esc(t('gym.muscles'))}</h3><p class="hint">${esc(t('gym.musclesHint'))}</p>${bodyMap(sets)}</section>
    <section class="card"><h3>${esc(t('gym.balance'))}</h3><p class="hint">${esc(t('gym.balanceHint'))}</p>${balance(sets)}</section></aside></div>`;
}
function workoutRow(w) {
  const s = workoutStats(w);
  return `<button class="wrow" data-act="openWorkout" data-id="${w.id}"><div><b>${esc(w.name)}</b><small>${esc(dayLabel(w.date))} · ${esc(timeOf(w.start))}</small></div>
    <span>${num(s.minutes)} min</span><span>${esc(t('gym.setsN', {n: s.sets}))}</span><span>${num(s.volume)} kg</span>${w.prs && w.prs.length ? `<span class="pr">${ICON.trophy}${w.prs.length}</span>` : '<span></span>'}</button>`;
}
function gymHistory() {
  if (!D.workouts.length) return `<div class="page"><div class="empty big">${esc(t('gym.noHistory'))}</div></div>`;
  const byMonth = {};
  for (const w of D.workouts.slice().reverse()) (byMonth[w.date.slice(0, 7)] ||= []).push(w);
  return `<div class="page narrow">${Object.entries(byMonth).map(([m, list]) => `<section class="card"><h3>${esc(parseDay(m + '-15').toLocaleDateString(locale(), {month: 'long', year: 'numeric'}))}
    <small>${esc(t('gym.workoutsN', {n: list.length}))}</small></h3>${list.map(workoutRow).join('')}</section>`).join('')}</div>`;
}

/* ================= Exercises ================= */
let exFilter = {q: '', m: ''};
function gymExercises() {
  if (UI.exDetail) return exerciseDetail(UI.exDetail);
  const list = exerciseMatches(exFilter.q, exFilter.m);
  const chips = ['', ...MUSCLES, 'cardio'].map(m => `<button class="chip${exFilter.m === m ? ' on' : ''}" data-act="exFilter" data-m="${m}">${esc(m ? (m === 'cardio' ? t('gym.cardio') : muscleName(m)) : t('gym.all'))}</button>`).join('');
  return `<div class="page narrow"><section class="card"><div class="row-top"><label class="sfield">${ICON.search}<input data-in="exQ" value="${esc(exFilter.q)}" placeholder="${esc(t('gym.findEx'))}"></label>
      <button class="btn-sm" data-act="exNew">${ICON.plus}${esc(t('gym.ownEx'))}</button></div><div class="chips">${chips}</div>
    <div class="exlist" id="exList">${exRows(list)}</div></section></div>`;
}
function exerciseMatches(q, m) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  return [...D.exercises, ...EXERCISES].filter(x => {
    if (m === 'cardio' ? x.eq !== 'cardio' : m && !x.m.includes(m) && !x.s.includes(m)) return false;
    const s = fold((x.de || '') + ' ' + (x.en || '') + ' ' + (x.name || ''));
    return words.every(w => s.includes(w));
  });
}
function exRows(list, act = 'exOpen') {
  return list.map(x => {
    const b = bestOf(x.id), n = historyOf(x.id).length;
    return `<button class="exrow" data-act="${act}" data-id="${x.id}"><div><b>${esc(exName(x))}</b><small>${esc([...x.m.map(muscleName), t('eq.' + x.eq)].join(' · '))}</small></div>
      <span>${b.e1rm ? esc(t('gym.e1rmShort', {kg: num(b.e1rm, 1)})) : n ? esc(t('gym.setsN', {n})) : ''}</span></button>`;
  }).join('') || `<div class="empty">${esc(t('gym.noEx'))}</div>`;
}
INPUT.exQ = el => { exFilter.q = el.value; $('#exList').innerHTML = exRows(exerciseMatches(exFilter.q, exFilter.m)); };
ACT.exFilter = el => { exFilter.m = el.dataset.m; rerender(); };
ACT.exOpen = el => { UI.exDetail = el.dataset.id; UI.gymTab = 'exercises'; rerender(); };
ACT.exBack = () => { UI.exDetail = null; rerender(); };
function exerciseDetail(id) {
  const x = exById(id); if (!x) { UI.exDetail = null; return gymExercises(); }
  const hist = historyOf(id), b = bestOf(id);
  const byDate = {};
  for (const s of hist) {
    const v = x.kind === 'wr' ? e1rm(s) : x.kind === 'bw' ? (s.r || 0) : x.kind === 't' ? (s.t || 0) : (s.km || s.min || 0);
    byDate[s.date] = Math.max(byDate[s.date] || 0, v);
  }
  const pts = Object.entries(byDate).sort().map(([d, v]) => ({x: d, y: round1(v)}));
  const unit = x.kind === 'wr' ? 'kg' : x.kind === 't' ? 's' : x.kind === 'c' ? (hist.some(s => s.km) ? 'km' : 'min') : '';
  const chartTitle = t(x.kind === 'wr' ? 'gym.chartE1rm' : x.kind === 'bw' ? 'gym.chartReps' : x.kind === 't' ? 'gym.chartTime' : 'gym.chartCardio');
  const sessions = {};
  for (const s of hist) (sessions[s.date] ||= []).push(s);
  const rows = Object.entries(sessions).reverse().slice(0, 30).map(([d, ss]) => `<tr><td>${esc(dayLabel(d))}</td><td>${ss.map(s => esc(setText(s, x.kind))).join('<br>')}</td>
    ${x.kind === 'wr' ? `<td>${num(Math.max(...ss.map(e1rm)), 1)} kg</td>` : '<td></td>'}</tr>`).join('');
  const own = D.exercises.some(e => e.id === id);
  return `<div class="page narrow"><section class="card"><div class="row-top"><button class="btn-sm" data-act="exBack">${ICON.left}${esc(t('a.back'))}</button><span class="flex"></span>
      ${own ? `<button class="btn-sm" data-act="exEdit" data-id="${id}">${ICON.edit}${esc(t('a.edit'))}</button>` : ''}</div>
    <h2>${esc(exName(x))}</h2><p class="hint">${esc(t('gym.primary'))}: ${esc(x.m.map(muscleName).join(', ') || '–')}${x.s.length ? ' · ' + esc(t('gym.secondary')) + ': ' + esc(x.s.map(muscleName).join(', ')) : ''} · ${esc(t('eq.' + x.eq))}</p>
    <div class="stats">${x.kind === 'wr' ? `<div><b>${num(b.e1rm, 1)} kg</b><small>${esc(t('gym.e1rm'))}</small></div><div><b>${num(b.w, 2)} kg</b><small>${esc(t('gym.heaviest'))}</small></div><div><b>${num(b.vol)} kg</b><small>${esc(t('gym.bestSet'))}</small></div>` :
      x.kind === 't' ? `<div><b>${num(b.t)} s</b><small>${esc(t('gym.longest'))}</small></div>` : x.kind === 'c' ? `<div><b>${num(b.km, 2)} km</b><small>${esc(t('gym.farthest'))}</small></div>` :
      `<div><b>${num(b.r)}</b><small>${esc(t('gym.mostReps'))}</small></div>`}<div><b>${num(Object.keys(sessions).length)}</b><small>${esc(t('gym.sessions'))}</small></div></div></section>
    <section class="card"><h3>${esc(chartTitle)}</h3>${lineChart(pts, {unit, digits: 1, title: chartTitle})}</section>
    ${rows ? `<section class="card"><h3>${esc(t('gym.history'))}</h3><table class="tbl"><tr><th>${esc(t('gym.date'))}</th><th>${esc(t('gym.sets'))}</th><th>${x.kind === 'wr' ? esc(t('gym.e1rm')) : ''}</th></tr>${rows}</table></section>` : ''}</div>`;
}
/* Own exercises */
function exForm(x = {}) {
  const ms = new Set(x.m || []), ss = new Set(x.s || []);
  return `<form class="form" data-form="ex"><input type="hidden" name="id" value="${esc(x.id || '')}">
    <label>${esc(t('own.name'))}<input name="name" value="${esc(x.name || '')}" required autofocus></label>
    <div class="grid4"><label>${esc(t('gym.kind'))}<select name="kind">${['wr', 'bw', 't', 'c'].map(k => opt(k, t('kind.' + k), x.kind || 'wr')).join('')}</select></label>
      <label>${esc(t('gym.equipment'))}<select name="eq">${['barbell', 'dumbbell', 'machine', 'cable', 'kettlebell', 'bodyweight', 'band', 'cardio', 'other'].map(k => opt(k, t('eq.' + k), x.eq || 'other')).join('')}</select></label></div>
    <h4>${esc(t('gym.primary'))}</h4><div class="checks">${MUSCLES.map(m => `<label><input type="checkbox" name="m" value="${m}"${ms.has(m) ? ' checked' : ''}>${esc(muscleName(m))}</label>`).join('')}</div>
    <h4>${esc(t('gym.secondary'))}</h4><div class="checks">${MUSCLES.map(m => `<label><input type="checkbox" name="s" value="${m}"${ss.has(m) ? ' checked' : ''}>${esc(muscleName(m))}</label>`).join('')}</div>
    <div class="btns"><button class="btn-sm primary" type="submit">${esc(t('a.save'))}</button></div></form>`;
}
ACT.exNew = () => openModal(t('gym.ownEx'), exForm());
ACT.exEdit = el => { const x = D.exercises.find(e => e.id === el.dataset.id); if (x) openModal(t('gym.ownEx'), exForm(x)); };
function submitEx(form) {
  const name = form.elements.name.value.trim(); if (!name) return;
  const checked = n => [...form.querySelectorAll(`input[name="${n}"]:checked`)].map(i => i.value);
  const x = {id: form.elements.id.value || 'own-' + uid(), name, de: name, en: name, kind: form.elements.kind.value, eq: form.elements.eq.value, m: checked('m'), s: checked('s').filter(m => !checked('m').includes(m))};
  const i = D.exercises.findIndex(e => e.id === x.id);
  if (i >= 0) D.exercises[i] = x; else D.exercises.push(x);
  save(); closeModal(); rerender(); toast(t('toast.saved'));
  if (exPickTarget) { const cb = exPickTarget; exPickTarget = null; cb(x.id); }
}

/* ================= Picking an exercise (for the workout and routines) ================= */
let exPickTarget = null, exPick = {q: '', m: ''};
function pickExercise(cb) {
  exPickTarget = cb; exPick = {q: '', m: ''};
  openModal(t('gym.addEx'), `<div class="expick"><label class="sfield">${ICON.search}<input data-in="exPickQ" placeholder="${esc(t('gym.findEx'))}" autofocus></label>
    <div class="chips" id="exPickChips">${exPickChips()}</div><div class="exlist" id="exPickList">${exRows(exerciseMatches('', ''), 'exPicked')}</div>
    <div class="btns"><button class="btn-sm" data-act="exNewPick">${ICON.plus}${esc(t('gym.ownEx'))}</button></div></div>`, {wide: true});
}
const exPickChips = () => ['', ...MUSCLES, 'cardio'].map(m => `<button class="chip${exPick.m === m ? ' on' : ''}" data-act="exPickM" data-m="${m}">${esc(m ? (m === 'cardio' ? t('gym.cardio') : muscleName(m)) : t('gym.all'))}</button>`).join('');
const exPickRedraw = () => { $('#exPickList').innerHTML = exRows(exerciseMatches(exPick.q, exPick.m), 'exPicked'); $('#exPickChips').innerHTML = exPickChips(); };
INPUT.exPickQ = el => { exPick.q = el.value; exPickRedraw(); };
ACT.exPickM = el => { exPick.m = el.dataset.m; exPickRedraw(); };
ACT.exPicked = el => { const cb = exPickTarget; exPickTarget = null; closeModal(); if (cb) cb(el.dataset.id); };
ACT.exNewPick = () => { const cb = exPickTarget; closeModal(); exPickTarget = cb; openModal(t('gym.ownEx'), exForm()); };

/* ================= The running workout ================= */
function newSet(kind, prev) {
  if (kind === 't') return {t: prev ? prev.t : 30, done: false};
  if (kind === 'c') return {min: prev ? prev.min : 20, km: prev ? prev.km : 0, done: false};
  return {w: prev ? prev.w : 0, r: prev ? prev.r : (kind === 'bw' ? 10 : 8), done: false};
}
function exEntry(exId, nSets, reps) {
  const x = exById(exId), last = lastSets(exId);
  const sets = Array.from({length: nSets || Math.max(1, last.length || 3)}, (_, i) => {
    const prev = last[i] || last[last.length - 1];
    const s = newSet(x.kind, prev);
    if (reps && (x.kind === 'wr' || x.kind === 'bw')) s.r = reps;
    if (reps && x.kind === 't') s.t = reps;
    return s;
  });
  return {ex: exId, nm: exName(x), kind: x.kind, sets, note: ''};
}
function startWorkout(name, exercises, routine) {
  if (D.active) { UI.view = 'gym'; rerender(); toast(t('toast.alreadyRunning')); return; }
  const date = UI.date === todayStr() ? UI.date : todayStr();
  D.active = {id: uid(), name, date, start: Date.now(), exercises, routine: routine || null};
  UI.view = 'gym'; save(); rerender();
}
ACT.startEmpty = () => startWorkout(t('gym.defaultName', {day: parseDay(todayStr()).toLocaleDateString(locale(), {weekday: 'long'})}), []);
ACT.startRoutine = el => {
  const r = D.routines.find(x => x.id === el.dataset.id); if (!r) return;
  startWorkout(r.name, r.ex.filter(e => exById(e.ex)).map(e => exEntry(e.ex, e.sets, e.reps)), r.id);
};
function activeView() {
  const A = D.active, now = Date.now();
  const cards = A.exercises.map((e, xi) => {
    const x = exById(e.ex) || {kind: e.kind || 'wr', m: [], s: [], eq: 'other'}, last = lastSets(e.ex, A.id), k = x.kind;
    const head = k === 't' ? `<th>${esc(t('gym.sec'))}</th>` : k === 'c' ? `<th>min</th><th>km</th>` : `<th>${esc(k === 'bw' ? t('gym.extraKg') : 'kg')}</th><th>${esc(t('gym.reps'))}</th>`;
    const rows = e.sets.map((s, si) => {
      const inp = (f, v, w) => `<input class="num${w ? ' ' + w : ''}" data-in="setVal" data-x="${xi}" data-s="${si}" data-f="${f}" value="${v ?? ''}" inputmode="decimal">`;
      const cells = k === 't' ? `<td>${inp('t', s.t)}</td>` : k === 'c' ? `<td>${inp('min', s.min)}</td><td>${inp('km', s.km)}</td>` : `<td>${inp('w', s.w)}</td><td>${inp('r', s.r)}</td>`;
      return `<tr class="${s.done ? 'done' : ''}"><td class="n">${si + 1}</td><td class="prev" data-act="usePrev" data-x="${xi}" data-s="${si}" title="${esc(t('gym.usePrev'))}">${esc(last[si] ? setText(last[si], k) : '–')}</td>${cells}
        <td><button class="tick${s.done ? ' on' : ''}" data-act="setDone" data-x="${xi}" data-s="${si}">${ICON.check}</button></td>
        <td><button class="ibtn sm" data-act="setDel" data-x="${xi}" data-s="${si}" title="${esc(t('gym.delSet'))}">${ICON.x}</button></td></tr>`;
    }).join('');
    return `<section class="card exc"><header><button class="lnk h" data-act="exOpenActive" data-id="${esc(e.ex)}">${esc(exName(e.ex) !== '?' ? exName(e.ex) : e.nm)}</button><span class="flex"></span>
        <button class="ibtn sm" data-act="exUp" data-x="${xi}" title="${esc(t('gym.up'))}" ${xi ? '' : 'disabled'}><svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button>
        <button class="ibtn sm" data-act="exDown" data-x="${xi}" title="${esc(t('gym.down'))}" ${xi < A.exercises.length - 1 ? '' : 'disabled'}><svg class="i" viewBox="0 0 24 24"><path d="M6 9l6 6 6-6"/></svg></button>
        <button class="ibtn sm" data-act="exRemove" data-x="${xi}" title="${esc(t('gym.removeEx'))}">${ICON.trash}</button></header>
      <small class="mus-line">${esc(x.m.map(muscleName).join(', '))}</small>
      <table class="sets"><tr><th>${esc(t('gym.set'))}</th><th>${esc(t('gym.last'))}</th>${head}<th></th><th></th></tr>${rows}</table>
      <div class="btns"><button class="btn-sm" data-act="setAdd" data-x="${xi}">${ICON.plus}${esc(t('gym.addSet'))}</button>
        <input class="note" data-in="exNote" data-x="${xi}" value="${esc(e.note || '')}" placeholder="${esc(t('gym.note'))}"></div></section>`;
  }).join('');
  const done = A.exercises.reduce((n, e) => n + e.sets.filter(setDone).length, 0);
  return `<div class="page narrow workout">
    <section class="card wo-head"><input class="wo-name" data-in="woName" value="${esc(A.name)}"><div class="wo-meta"><span>${ICON.timer}<b data-tick="woEl">${duration(now - A.start)}</b></span>
      <span>${esc(t('gym.setsN', {n: done}))}</span><span class="flex"></span>
      <button class="btn-sm" data-act="woCancel">${esc(t('gym.discard'))}</button><button class="btn-sm primary" data-act="woFinish">${ICON.check}${esc(t('gym.finish'))}</button></div></section>
    ${restBar()}
    ${cards || `<div class="empty">${esc(t('gym.emptyWorkout'))}</div>`}
    <div class="btns c"><button class="btn primary" data-act="exAdd">${ICON.plus}${esc(t('gym.addEx'))}</button></div></div>`;
}
const act = (el) => D.active && D.active.exercises[Number(el.dataset.x)];
INPUT.woName = el => { D.active.name = el.value; save(); };
INPUT.exNote = el => { const e = act(el); if (e) { e.note = el.value; save(); } };
INPUT.setVal = el => {
  const e = act(el); if (!e) return;
  const s = e.sets[Number(el.dataset.s)], v = parseNum(el.value);
  s[el.dataset.f] = isFinite(v) && v >= 0 ? v : 0;
  save();
};
ACT.usePrev = el => {
  const e = act(el); if (!e) return;
  const p = lastSets(e.ex, D.active.id)[Number(el.dataset.s)]; if (!p) return;
  const s = e.sets[Number(el.dataset.s)];
  for (const k of ['w', 'r', 't', 'min', 'km']) if (p[k] != null) s[k] = p[k];
  save(); rerender();
};
ACT.setDone = el => {
  const e = act(el); if (!e) return;
  const s = e.sets[Number(el.dataset.s)];
  // Typed but not yet taken over (the field still has the focus): take it now.
  const f = document.activeElement;
  if (f && f.dataset && f.dataset.in === 'setVal') INPUT.setVal(f);
  s.done = !s.done;
  if (s.done && D.settings.rest > 0) startRest(D.settings.rest);
  save(); rerender();
};
ACT.setAdd = el => { const e = act(el); if (!e) return; e.sets.push(newSet(e.kind || (exById(e.ex) || {}).kind || 'wr', e.sets[e.sets.length - 1])); save(); rerender(); };
ACT.setDel = el => { const e = act(el); if (!e) return; e.sets.splice(Number(el.dataset.s), 1); save(); rerender(); };
ACT.exRemove = el => {
  const i = Number(el.dataset.x), [gone] = D.active.exercises.splice(i, 1);
  save(); rerender();
  undoToast(t('toast.removed', {name: exName(gone.ex)}), () => { if (D.active) { D.active.exercises.splice(i, 0, gone); save(); rerender(); } });
};
ACT.exUp = el => { const i = Number(el.dataset.x), L = D.active.exercises; if (i > 0) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; save(); rerender(); } };
ACT.exDown = el => { const i = Number(el.dataset.x), L = D.active.exercises; if (i < L.length - 1) { [L[i + 1], L[i]] = [L[i], L[i + 1]]; save(); rerender(); } };
ACT.exAdd = () => pickExercise(id => { if (!D.active) return; D.active.exercises.push(exEntry(id)); save(); rerender(); });
ACT.exOpenActive = el => {
  const x = exById(el.dataset.id); if (!x) return;
  const b = bestOf(x.id), last = lastSets(x.id, D.active && D.active.id);
  openModal(exName(x), `<p class="hint">${esc(x.m.map(muscleName).join(', '))}</p><div class="stats">
    ${x.kind === 'wr' ? `<div><b>${num(b.e1rm, 1)} kg</b><small>${esc(t('gym.e1rm'))}</small></div><div><b>${num(b.w, 2)} kg</b><small>${esc(t('gym.heaviest'))}</small></div>` : ''}
    <div><b>${esc(last.map(s => setText(s, x.kind)).join(', ') || '–')}</b><small>${esc(t('gym.lastTime'))}</small></div></div>`);
};
ACT.woCancel = () => {
  const A = D.active, done = A.exercises.some(e => e.sets.some(setDone));
  if (done && !confirm(t('gym.discardAsk'))) return;
  D.active = null; stopRest(); save(); rerender(); toast(t('toast.discarded'));
};
ACT.woFinish = () => {
  const A = D.active; if (!A) return;
  const f = document.activeElement;
  if (f && f.dataset && f.dataset.in === 'setVal') INPUT.setVal(f);
  const exercises = A.exercises.map(e => ({...e, nm: exName(e.ex), sets: e.sets.filter(setDone)})).filter(e => e.sets.length);
  if (!exercises.length) { toast(t('gym.nothingDone')); return; }
  const w = {id: A.id, name: A.name.trim() || t('gym.workout'), date: A.date, start: A.start, end: Date.now(), exercises, routine: A.routine};
  // Records: a better estimated 1RM, heavier weight, more reps (body weight), longer time.
  const prs = [];
  for (const e of exercises) {
    const b = bestOf(e.ex), x = exById(e.ex) || {kind: 'wr'}, had = historyOf(e.ex).length > 0;
    if (!had) continue;
    const best = e.sets.reduce((m, s) => ({e1rm: Math.max(m.e1rm, e1rm(s)), w: Math.max(m.w, s.w || 0), r: Math.max(m.r, s.r || 0), t: Math.max(m.t, s.t || 0), km: Math.max(m.km, s.km || 0)}), {e1rm: 0, w: 0, r: 0, t: 0, km: 0});
    if (x.kind === 'wr' && best.e1rm > b.e1rm + 0.01) prs.push({ex: e.ex, kind: 'e1rm', v: round1(best.e1rm)});
    else if (x.kind === 'wr' && best.w > b.w) prs.push({ex: e.ex, kind: 'w', v: best.w});
    if (x.kind === 'bw' && best.r > b.r) prs.push({ex: e.ex, kind: 'r', v: best.r});
    if (x.kind === 't' && best.t > b.t) prs.push({ex: e.ex, kind: 't', v: best.t});
    if (x.kind === 'c' && best.km > b.km) prs.push({ex: e.ex, kind: 'km', v: best.km});
  }
  w.prs = prs;
  w.kcal = workoutKcal(w);
  D.workouts.push(w); D.workouts.sort((a, b) => a.start - b.start);
  D.active = null; stopRest(); save();
  UI.gymTab = 'history'; rerender();
  showWorkout(w.id, true);
};
function showWorkout(id, fresh) {
  const w = D.workouts.find(x => x.id === id); if (!w) return;
  const s = workoutStats(w);
  const prs = (w.prs || []).map(p => `<li>${ICON.trophy}<b>${esc(exName(p.ex))}</b> — ${esc(t('pr.' + p.kind, {v: num(p.v, 1)}))}</li>`).join('');
  const ex = w.exercises.map(e => `<tr><td>${esc(exName(e.ex) !== '?' ? exName(e.ex) : e.nm)}</td><td>${e.sets.map(x => esc(setText(x, e.kind || (exById(e.ex) || {}).kind))).join('<br>')}</td></tr>`).join('');
  openModal(w.name, `${fresh ? `<div class="note ok">${esc(t('gym.doneMsg'))}</div>` : ''}
    <p class="hint">${esc(dayLabel(w.date, true))} · ${esc(timeOf(w.start))}–${esc(timeOf(w.end))}</p>
    <div class="stats"><div><b>${num(s.minutes)} min</b><small>${esc(t('gym.time'))}</small></div><div><b>${num(s.sets)}</b><small>${esc(t('gym.sets'))}</small></div>
      <div><b>${num(s.volume)} kg</b><small>${esc(t('gym.volume'))}</small></div><div><b>~${num(w.kcal || workoutKcal(w))}</b><small>kcal</small></div></div>
    ${prs ? `<h4>${esc(t('gym.records'))}</h4><ul class="prs">${prs}</ul>` : ''}
    <table class="tbl">${ex}</table>
    <div class="btns"><button class="btn-sm" data-act="woRepeat" data-id="${w.id}">${ICON.play}${esc(t('gym.repeat'))}</button><button class="btn-sm" data-act="woToRoutine" data-id="${w.id}">${esc(t('gym.asRoutine'))}</button>
      <button class="btn-sm danger" data-act="woDelete" data-id="${w.id}">${ICON.trash}${esc(t('a.delete'))}</button></div>`);
}
ACT.openWorkout = el => showWorkout(el.dataset.id);
ACT.woRepeat = el => {
  const w = D.workouts.find(x => x.id === el.dataset.id); if (!w) return;
  closeModal();
  startWorkout(w.name, w.exercises.filter(e => exById(e.ex)).map(e => exEntry(e.ex, e.sets.length)), w.routine);
};
ACT.woToRoutine = el => {
  const w = D.workouts.find(x => x.id === el.dataset.id); if (!w) return;
  D.routines.push({id: uid(), name: w.name, ex: w.exercises.map(e => ({ex: e.ex, sets: e.sets.length, reps: e.sets[0] && (e.sets[0].r || e.sets[0].t) || 8}))});
  save(); closeModal(); UI.gymTab = 'routines'; rerender(); toast(t('toast.routineSaved'));
};
ACT.woDelete = el => {
  const i = D.workouts.findIndex(x => x.id === el.dataset.id); if (i < 0) return;
  const [gone] = D.workouts.splice(i, 1);
  save(); closeModal(); rerender();
  undoToast(t('toast.removed', {name: gone.name}), () => { D.workouts.splice(i, 0, gone); save(); rerender(); });
};

/* ================= Rest timer ================= */
let REST = null;   // {end, total}
function startRest(sec) { REST = {end: Date.now() + sec * 1000, total: sec}; }
function stopRest() { REST = null; const b = $('#restBar'); if (b) b.remove(); }
function restBar() {
  if (!REST) return '';
  const left = Math.max(0, REST.end - Date.now());
  return `<div class="rest" id="restBar"><span>${ICON.timer}${esc(t('gym.rest'))}</span><b data-tick="rest">${duration(left)}</b>
    <div class="bar"><i data-tick="restBar" style="width:${(100 * left / (REST.total * 1000)).toFixed(1)}%"></i></div>
    <button class="btn-sm" data-act="restAdd" data-s="-15">−15</button><button class="btn-sm" data-act="restAdd" data-s="15">+15</button><button class="btn-sm" data-act="restSkip">${esc(t('gym.skip'))}</button></div>`;
}
ACT.restAdd = el => { if (REST) { REST.end += Number(el.dataset.s) * 1000; REST.total = Math.max(REST.total, (REST.end - Date.now()) / 1000); } tick(); };
ACT.restSkip = () => stopRest();
function restFinished() {
  REST = null; const b = $('#restBar'); if (b) b.remove();
  toast(t('gym.restOver'));
  try {   // a short double beep
    const ac = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25].forEach(at => { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g); g.connect(ac.destination); o.start(ac.currentTime + at); o.stop(ac.currentTime + at + 0.15); });
    setTimeout(() => ac.close(), 800);
  } catch (e) {}
}

/* ================= Routines ================= */
function gymRoutines() {
  const mine = D.routines.map(r => `<section class="card routine-card"><header><h3>${esc(r.name)}</h3><span class="flex"></span>
      <button class="btn-sm" data-act="routineEdit" data-id="${r.id}">${ICON.edit}${esc(t('a.edit'))}</button><button class="btn-sm primary" data-act="startRoutine" data-id="${r.id}">${ICON.play}${esc(t('gym.start'))}</button></header>
    <ol>${r.ex.map(e => `<li>${esc(exName(e.ex))} <small>${esc(t('gym.setsXreps', {s: e.sets, r: e.reps}))}</small></li>`).join('')}</ol></section>`).join('');
  const starters = STARTER_ROUTINES.filter(s => !D.routines.some(r => r.starter === s.key)).map(s => `<div class="routine"><div><b>${esc(s[lang] || s.de)}</b><small>${esc(s.ex.map(e => exName(e[0])).join(' · '))}</small></div>
      <button class="btn-sm" data-act="routineStarter" data-key="${s.key}">${ICON.plus}${esc(t('gym.take'))}</button></div>`).join('');
  return `<div class="page narrow"><div class="btns"><button class="btn primary" data-act="routineNew">${ICON.plus}${esc(t('gym.newRoutine'))}</button></div>
    ${mine || `<div class="empty">${esc(t('gym.noRoutines'))}</div>`}
    ${starters ? `<section class="card"><h3>${esc(t('gym.starters'))}</h3><p class="hint">${esc(t('gym.startersHint'))}</p>${starters}</section>` : ''}</div>`;
}
ACT.routineStarter = el => {
  const s = STARTER_ROUTINES.find(x => x.key === el.dataset.key); if (!s) return;
  D.routines.push({id: uid(), starter: s.key, name: s[lang] || s.de, ex: s.ex.map(([ex, sets, reps]) => ({ex, sets, reps}))});
  save(); rerender(); toast(t('toast.routineSaved'));
};
let RT = null;   // the routine being edited
ACT.routineNew = () => { RT = {id: '', name: '', ex: []}; drawRoutine(); };
ACT.routineEdit = el => { const r = D.routines.find(x => x.id === el.dataset.id); if (r) { RT = JSON.parse(JSON.stringify(r)); drawRoutine(); } };
function drawRoutine() {
  const rows = RT.ex.map((e, i) => `<tr><td>${esc(exName(e.ex))}</td><td><input class="num" data-in="rtVal" data-i="${i}" data-f="sets" value="${e.sets}"></td>
    <td><input class="num" data-in="rtVal" data-i="${i}" data-f="reps" value="${e.reps}"></td>
    <td><button class="ibtn sm" data-act="rtUp" data-i="${i}" ${i ? '' : 'disabled'}><svg class="i" viewBox="0 0 24 24"><path d="M6 15l6-6 6 6"/></svg></button>
      <button class="ibtn sm" data-act="rtDel" data-i="${i}">${ICON.x}</button></td></tr>`).join('');
  openModal(t(RT.id ? 'gym.editRoutine' : 'gym.newRoutine'), `<div class="form"><label>${esc(t('own.name'))}<input data-in="rtName" value="${esc(RT.name)}" autofocus></label>
    <table class="tbl sets"><tr><th>${esc(t('gym.exercise'))}</th><th>${esc(t('gym.sets'))}</th><th>${esc(t('gym.repsOrSec'))}</th><th></th></tr>${rows}</table>
    <div class="btns"><button class="btn-sm" data-act="rtAdd">${ICON.plus}${esc(t('gym.addEx'))}</button></div>
    <div class="btns"><button class="btn-sm primary" data-act="rtSave">${esc(t('a.save'))}</button>${RT.id ? `<button class="btn-sm danger" data-act="rtDelete">${ICON.trash}${esc(t('a.delete'))}</button>` : ''}</div></div>`, {wide: true});
}
INPUT.rtName = el => { RT.name = el.value; };
INPUT.rtVal = el => { const v = parseInt(el.value, 10); RT.ex[Number(el.dataset.i)][el.dataset.f] = isFinite(v) && v > 0 ? v : 1; };
ACT.rtUp = el => { const i = Number(el.dataset.i); if (i > 0) { [RT.ex[i - 1], RT.ex[i]] = [RT.ex[i], RT.ex[i - 1]]; drawRoutine(); } };
ACT.rtDel = el => { RT.ex.splice(Number(el.dataset.i), 1); drawRoutine(); };
ACT.rtAdd = () => { const keep = RT; pickExercise(id => { RT = keep; const x = exById(id); RT.ex.push({ex: id, sets: 3, reps: x && x.kind === 't' ? 30 : 10}); drawRoutine(); }); };
ACT.rtSave = () => {
  if (!RT.name.trim()) { toast(t('toast.nameNeeded')); return; }
  if (!RT.id) { RT.id = uid(); D.routines.push(RT); } else { const i = D.routines.findIndex(r => r.id === RT.id); if (i >= 0) D.routines[i] = RT; }
  RT.name = RT.name.trim();
  save(); RT = null; closeModal(); rerender(); toast(t('toast.routineSaved'));
};
ACT.rtDelete = () => { D.routines = D.routines.filter(r => r.id !== RT.id); RT = null; save(); closeModal(); rerender(); toast(t('toast.deleted')); };
