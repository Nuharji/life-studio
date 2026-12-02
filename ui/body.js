/* Life Studio — body and Apple Health.
   Body: weight log with chart and goal, BMI, body fat, measurements.
   Apple Health: reading the export of the Health app (export.zip; Rust: health.rs) — steps, active energy, sleep, resting
   heart rate, weight, workouts per day — and a bridge for Apple Shortcuts in a folder (iCloud Drive): Life Studio writes
   health-out.json (what was eaten and drunk, weight) for a Shortcut to put into Health, and reads health-in.json (steps,
   active energy … that a Shortcut took out of Health). A Mac app cannot reach the Health data on the iPhone directly. */
'use strict';

/* ================= Weights ================= */
/* Own entries and (when wanted) Apple Health's, one per day; an own entry wins. */
function allWeights() {
  const by = {};
  if (D.settings.healthWeights) for (const [d, h] of Object.entries(D.health.days)) if (h.weightKg) by[d] = {date: d, kg: h.weightKg, fat: h.bodyFat, src: 'health'};
  for (const w of D.weights) by[w.date] = {...w, src: 'own'};
  return Object.values(by).sort((a, b) => a.date < b.date ? -1 : 1);
}
function renderBody() {
  const ws = allWeights(), last = ws[ws.length - 1], p = D.profile;
  const from = UI.bodyRange ? addDays(todayStr(), -UI.bodyRange) : '0000';
  const shown = ws.filter(w => w.date >= from);
  const change = days => {
    if (!last) return null;
    const ref = ws.filter(w => w.date <= addDays(last.date, -days)).pop();
    return ref ? round1(last.kg - ref.kg) : null;
  };
  const delta = v => v == null ? '–' : (v > 0 ? '+' : '') + num(v, 1) + ' kg';
  const bmi = last && p.height ? last.kg / Math.pow(p.height / 100, 2) : null;
  const bmiCls = bmi == null ? '' : bmi < 18.5 ? 'under' : bmi < 25 ? 'normal' : bmi < 30 ? 'over' : 'obese';
  const goal = Number(p.weightGoal) || null;
  const toGoal = goal && last ? round1(last.kg - goal) : null;
  const ranges = [[30, '30 T'], [90, '90 T'], [365, t('body.year')], [0, t('body.all')]].map(([d, l]) => `<button class="${UI.bodyRange === d ? 'active' : ''}" data-act="bodyRange" data-d="${d}">${esc(l.replace('T', t('body.daysShort')))}</button>`).join('');
  const list = ws.slice().reverse().slice(0, 40).map(w => `<tr><td>${esc(dayLabel(w.date))}</td><td><b>${num(w.kg, 1)} kg</b></td><td>${w.fat ? num(w.fat, 1) + ' %' : ''}</td>
      <td>${w.src === 'health' ? `<span class="tag">${esc(t('body.fromHealth'))}</span>` : `<button class="ibtn sm" data-act="weightDel" data-date="${w.date}" title="${esc(t('a.delete'))}">${ICON.x}</button>`}</td></tr>`).join('');
  const M = ['waist', 'chest', 'hips', 'arm', 'thigh'];
  const ms = D.measures.slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const mrows = ms.slice(0, 12).map(m => `<tr><td>${esc(shortDate(m.date))}</td>${M.map(k => `<td>${m[k] ? num(m[k], 1) : ''}</td>`).join('')}<td><button class="ibtn sm" data-act="measureDel" data-date="${m.date}">${ICON.x}</button></td></tr>`).join('');
  return `<div class="page two"><div class="col">
    <section class="card"><header><h3>${esc(t('body.weight'))}</h3><span class="flex"></span><nav class="seg">${ranges}</nav></header>
      ${lineChart(shown.map(w => ({x: w.date, y: w.kg, label: w.src === 'health' ? 'Apple Health' : ''})), {unit: 'kg', digits: 1, goal, goalLabel: goal ? t('body.goalLine', {kg: num(goal, 1)}) : '', title: t('body.weight')})}</section>
    <section class="card"><h3>${esc(t('body.log'))}</h3>
      <form class="form inline" data-form="weight"><input type="date" name="date" value="${UI.date}"><input name="kg" placeholder="kg" inputmode="decimal" required>
        <input name="fat" placeholder="${esc(t('body.fatPh'))}" inputmode="decimal"><button class="btn-sm primary" type="submit">${ICON.plus}${esc(t('body.add'))}</button></form>
      ${list ? `<table class="tbl">${list}</table>` : `<p class="hint">${esc(t('body.noWeights'))}</p>`}</section>
    <section class="card"><h3>${esc(t('body.measures'))}</h3><p class="hint">${esc(t('body.measuresHint'))}</p>
      <form class="form inline wrap" data-form="measure"><input type="date" name="date" value="${UI.date}">${M.map(k => `<input name="${k}" placeholder="${esc(t('ms.' + k))}" inputmode="decimal">`).join('')}
        <button class="btn-sm primary" type="submit">${ICON.plus}${esc(t('body.add'))}</button></form>
      ${mrows ? `<table class="tbl"><tr><th></th>${M.map(k => `<th>${esc(t('ms.' + k))}</th>`).join('')}<th></th></tr>${mrows}</table>` : ''}</section>
  </div><aside class="col side">
    <section class="card"><div class="stats one"><div><b>${last ? num(last.kg, 1) + ' kg' : '–'}</b><small>${esc(last ? t('body.lastOn', {date: dayLabel(last.date)}) : t('body.noWeights'))}</small></div></div>
      <div class="kv"><span>${esc(t('body.week'))}</span><b>${delta(change(7))}</b><span>${esc(t('body.month'))}</span><b>${delta(change(30))}</b>
        <span>${esc(t('body.bmi'))}</span><b class="bmi ${bmiCls}">${bmi ? num(bmi, 1) + ' · ' + esc(t('bmi.' + bmiCls)) : '–'}</b>
        ${goal ? `<span>${esc(t('body.goal'))}</span><b>${num(goal, 1)} kg${toGoal != null ? ` (${toGoal > 0 ? num(toGoal, 1) + ' ' + esc(t('body.toGo')) : esc(t('body.reached'))})` : ''}</b>` : ''}</div>
      <div class="btns"><button class="btn-sm" data-act="openProfile">${esc(t('body.editGoals'))}</button></div></section>
    ${goalsCard()}</aside></div>`;
}
function goalsCard() {
  const g = goals(), p = D.profile;
  return `<section class="card"><h3>${esc(t('goals.title'))}</h3><div class="kv">
    <span>${esc(t('goals.bmr'))}</span><b>${num(g.bmr)} kcal</b><span>${esc(t('goals.tdee'))}</span><b>${num(g.tdee)} kcal</b>
    <span>${esc(t('goals.target'))}</span><b>${num(g.kcal)} kcal</b><span>${esc(t('mac.c'))}</span><b>${num(g.c)} g</b><span>${esc(t('mac.p'))}</span><b>${num(g.p)} g</b>
    <span>${esc(t('mac.f'))}</span><b>${num(g.f)} g</b><span>${esc(t('water.title'))}</span><b>${num(g.water / 1000, 1)} l</b></div>
    <p class="hint">${esc(t('goals.plan.' + p.goal, {kg: num(p.pace, 2)}))}${p.kcalManual ? ' · ' + esc(t('goals.manual')) : ''}</p></section>`;
}
ACT.bodyRange = el => { UI.bodyRange = Number(el.dataset.d); rerender(); };
function submitWeight(form) {
  const kg = parseNum(form.elements.kg.value), fat = parseNum(form.elements.fat.value), date = form.elements.date.value || UI.date;
  if (!isFinite(kg) || kg < 20 || kg > 400) { toast(t('toast.kg')); return; }
  D.weights = D.weights.filter(w => w.date !== date);
  D.weights.push({date, kg: Math.round(kg * 100) / 100, ...(isFinite(fat) && fat > 0 && fat < 70 ? {fat: round1(fat)} : {})});
  D.weights.sort((a, b) => a.date < b.date ? -1 : 1);
  if (!D.profile.startWeight) D.profile.startWeight = kg;
  save(); rerender(); toast(t('toast.weightSaved', {kg: num(kg, 1)}));
}
ACT.weightDel = el => {
  const i = D.weights.findIndex(w => w.date === el.dataset.date); if (i < 0) return;
  const [gone] = D.weights.splice(i, 1);
  save(); rerender();
  undoToast(t('toast.removed', {name: num(gone.kg, 1) + ' kg'}), () => { D.weights.splice(i, 0, gone); save(); rerender(); });
};
function submitMeasure(form) {
  const m = {date: form.elements.date.value || UI.date};
  let any = false;
  for (const k of ['waist', 'chest', 'hips', 'arm', 'thigh']) { const v = parseNum(form.elements[k].value); if (isFinite(v) && v > 0) { m[k] = v; any = true; } }
  if (!any) { toast(t('toast.measureNeeded')); return; }
  D.measures = D.measures.filter(x => x.date !== m.date); D.measures.push(m);
  save(); rerender(); toast(t('toast.saved'));
}
ACT.measureDel = el => { D.measures = D.measures.filter(x => x.date !== el.dataset.date); save(); rerender(); };

/* ================= Profile and goals ================= */
function profileForm() {
  const p = D.profile, g = goals();
  const acts = [[1.2, 'act.1'], [1.375, 'act.2'], [1.55, 'act.3'], [1.725, 'act.4'], [1.9, 'act.5']];
  return `<form class="form" data-form="profile">
    <div class="grid4"><label>${esc(t('prof.sex'))}<select name="sex">${opt('m', t('prof.m'), p.sex)}${opt('f', t('prof.f'), p.sex)}</select></label>
      <label>${esc(t('prof.born'))}<input name="born" value="${p.born}" inputmode="numeric"></label>
      <label>${esc(t('prof.height'))}<input name="height" value="${p.height}" inputmode="decimal"></label>
      <label>${esc(t('prof.weightGoal'))}<input name="weightGoal" value="${p.weightGoal || ''}" inputmode="decimal"></label></div>
    <label>${esc(t('prof.activity'))}<select name="activity">${acts.map(([v, k]) => opt(v, t(k), p.activity)).join('')}</select></label>
    <div class="grid4"><label>${esc(t('prof.goal'))}<select name="goal">${['lose', 'keep', 'gain'].map(k => opt(k, t('prof.goal.' + k), p.goal)).join('')}</select></label>
      <label>${esc(t('prof.pace'))}<select name="pace">${[0.25, 0.5, 0.75, 1].map(v => opt(v, num(v, 2) + ' kg', p.pace)).join('')}</select></label>
      <label>${esc(t('prof.kcalManual'))}<input name="kcalManual" value="${p.kcalManual || ''}" placeholder="${esc(t('prof.auto', {kcal: num(g.kcal)}))}" inputmode="numeric"></label>
      <label>${esc(t('prof.water'))}<input name="water" value="${p.water}" inputmode="numeric"></label></div>
    <h4>${esc(t('prof.macros'))}</h4><p class="hint">${esc(t('prof.macrosHint'))}</p>
    <div class="grid4"><label>${esc(t('mac.c'))} %<input name="mc" value="${p.macros.c}" inputmode="numeric"></label><label>${esc(t('mac.p'))} %<input name="mp" value="${p.macros.p}" inputmode="numeric"></label>
      <label>${esc(t('mac.f'))} %<input name="mf" value="${p.macros.f}" inputmode="numeric"></label></div>
    <div class="btns"><button class="btn-sm primary" type="submit">${esc(t('a.save'))}</button></div></form>`;
}
ACT.openProfile = () => openModal(t('prof.title'), profileForm());
function submitProfile(form) {
  const v = k => parseNum(form.elements[k].value), p = D.profile;
  const mc = v('mc'), mp = v('mp'), mf = v('mf');
  if (![mc, mp, mf].every(isFinite) || Math.round(mc + mp + mf) !== 100) { toast(t('toast.macros100')); return; }
  p.sex = form.elements.sex.value; p.goal = form.elements.goal.value; p.pace = v('pace'); p.activity = v('activity');
  if (isFinite(v('born')) && v('born') > 1900 && v('born') < 2030) p.born = Math.round(v('born'));
  if (isFinite(v('height')) && v('height') > 80 && v('height') < 260) p.height = v('height');
  p.weightGoal = isFinite(v('weightGoal')) && v('weightGoal') > 20 ? v('weightGoal') : null;
  p.kcalManual = isFinite(v('kcalManual')) && v('kcalManual') >= 800 ? Math.round(v('kcalManual')) : null;
  if (isFinite(v('water')) && v('water') >= 500) p.water = Math.round(v('water'));
  p.macros = {c: mc, p: mp, f: mf};
  save(); closeModal(); rerender(); toast(t('toast.saved'));
}

/* ================= Apple Health ================= */
let healthBusy = false, bridge = null;
function renderHealth() {
  const H = D.health, days = Object.keys(H.days).sort().reverse();
  const recent = days.slice(0, 14).map(d => { const h = H.days[d];
    return `<tr><td>${esc(dayLabel(d))}</td><td>${h.steps != null ? num(h.steps) : ''}</td><td>${h.activeKcal != null ? num(h.activeKcal) : ''}</td><td>${h.distanceKm != null ? num(h.distanceKm, 1) : ''}</td>
      <td>${h.sleepH != null ? num(h.sleepH, 1) + ' h' : ''}</td><td>${h.restingHr != null ? num(h.restingHr) : ''}</td><td>${h.weightKg != null ? num(h.weightKg, 1) : ''}</td></tr>`; }).join('');
  const hw = H.workouts.slice(-8).reverse().map(w => `<tr><td>${esc(dayLabel(w.date))}</td><td>${esc(t('hk.' + w.kind) !== 'hk.' + w.kind ? t('hk.' + w.kind) : w.kind.replace(/([a-z])([A-Z])/g, '$1 $2'))}</td>
      <td>${num(w.minutes)} min</td><td>${w.kcal ? num(w.kcal) + ' kcal' : ''}</td><td>${w.km ? num(w.km, 2) + ' km' : ''}</td></tr>`).join('');
  const steps7 = Array.from({length: 7}, (_, i) => addDays(todayStr(), i - 6)).map(d => ({label: weekdayShort(d), v: (H.days[d] || {}).steps || 0, title: `${dayLabel(d)}: ${num((H.days[d] || {}).steps || 0)}`, today: d === todayStr()}));
  const b = bridge || {};
  return `<div class="page two"><div class="col">
    ${hkDirect() ? renderKit() : `<section class="card hk-import" id="hkDrop"><h3>${ICON.health}${esc(t('hk.importTitle'))}</h3>
      <ol class="steps"><li>${esc(t('hk.step1'))}</li><li>${esc(t('hk.step2'))}</li><li>${esc(t('hk.step3'))}</li></ol>
      <div class="btns"><button class="btn primary" data-act="hkImport" ${healthBusy ? 'disabled' : ''}>${healthBusy ? '<span class="spin"></span>' + esc(t('hk.reading')) : ICON.upload + esc(t('hk.choose'))}</button></div>
      <p class="hint">${esc(H.imported ? t('hk.last', {date: new Date(H.imported).toLocaleString(locale()), file: H.file, n: num(H.records), days: num(Object.keys(H.days).length)}) : t('hk.never'))}</p>
      ${H.sources.length ? `<p class="hint">${esc(t('hk.sources'))}: ${esc(H.sources.slice(0, 12).join(', '))}${H.sources.length > 12 ? ' …' : ''}</p>` : ''}</section>`}
    ${days.length ? `<section class="card"><h3>${esc(t('hk.steps7'))}</h3>${barChart(steps7, {goal: 10000, goalLabel: '10.000', title: t('hk.steps7')})}</section>
    <section class="card"><h3>${esc(t('hk.days'))}</h3><table class="tbl num-right"><tr><th></th><th>${esc(t('hk.steps'))}</th><th>${esc(t('hk.active'))}</th><th>km</th><th>${esc(t('hk.sleep'))}</th><th>${esc(t('hk.rhr'))}</th><th>kg</th></tr>${recent}</table></section>` : ''}
    ${hw ? `<section class="card"><h3>${esc(t('hk.workouts'))}</h3><table class="tbl">${hw}</table></section>` : ''}
  </div><aside class="col side">
    <section class="card"><h3>${esc(t('hk.use'))}</h3>
      <label class="switch"><input type="checkbox" data-in="setFlag" data-k="addActive"${D.settings.addActive ? ' checked' : ''}><span></span>${esc(t('hk.addActive'))}</label>
      <label class="switch"><input type="checkbox" data-in="setFlag" data-k="healthWeights"${D.settings.healthWeights ? ' checked' : ''}><span></span>${esc(t('hk.weights'))}</label></section>
    ${hkDirect() ? '' : `<section class="card"><h3>${esc(t('br.title'))}</h3><p class="hint">${esc(t('br.hint'))}</p>
      <div class="kv"><span>${esc(t('br.folder'))}</span><b class="path">${esc(b.dir || '…')}</b></div>
      <div class="btns"><button class="btn-sm" data-act="brPick">${ICON.folder}${esc(t('br.choose'))}</button><button class="btn-sm" data-act="brOpen">${esc(t('br.open'))}</button></div>
      <h4>${esc(t('br.out'))}</h4><p class="hint">${esc(t('br.outHint', {n: pendingOut().items.length}))}</p>
      <div class="btns"><button class="btn-sm primary" data-act="brWrite">${ICON.download}${esc(t('br.write'))}</button></div>
      <h4>${esc(t('br.in'))}</h4><p class="hint">${esc(b.in ? t('br.inFound') : t('br.inNone'))}</p>
      <div class="btns"><button class="btn-sm" data-act="brRead">${ICON.upload}${esc(t('br.read'))}</button><button class="btn-sm" data-act="brHelp">${esc(t('br.how'))}</button></div></section>`}
  </aside></div>`;
}
INPUT.setFlag = el => { D.settings[el.dataset.k] = el.checked; save(); rerender(); };
ACT.hkImport = async () => {
  if (!invoke || healthBusy) return;
  const path = await invoke('health_pick', {label: t('hk.fileLabel')}).catch(() => null);
  if (path) importHealth(path);
};
/* New days replace old ones of the same date; days only in the old import stay; workouts are added once. */
function mergeHealth(r) {
  D.health.days = {...D.health.days, ...r.days};
  const key = w => w.start + w.kind;
  const have = new Set(D.health.workouts.map(key));
  D.health.workouts = D.health.workouts.concat(r.workouts.filter(w => !have.has(key(w)))).sort((a, b) => a.start < b.start ? -1 : 1).slice(-1500);
}
async function importHealth(path) {
  healthBusy = true; rerender();
  try {
    const r = await invoke('health_import', {path});
    mergeHealth(r);
    Object.assign(D.health, {imported: Date.now(), file: path.split(/[\\/]/).pop(), records: r.records, sources: r.sources});
    save();
    toast(t('toast.hkImported', {days: num(Object.keys(r.days).length), w: num(r.workouts.length)}));
  } catch (e) { toast(t('toast.hkFailed', {e: String(e)})); }
  healthBusy = false; rerender();
}

/* ----- The Shortcuts bridge ----- */
async function refreshBridge() {
  if (!invoke || hkDirect()) return;
  bridge = await invoke('bridge_info', {dir: D.health.bridgeDir || ''}).catch(() => null);
  // A new health-in.json (written by the Shortcut) is read by itself.
  if (bridge && bridge.in && bridge.inStamp && bridge.inStamp !== D.health.bridgeStamp) await readBridge(true);
}
ACT.brPick = async () => { const d = invoke && await invoke('bridge_pick').catch(() => null); if (d) { D.health.bridgeDir = d; save(); await refreshBridge(); rerender(); } };
ACT.brOpen = () => invoke && invoke('bridge_open', {dir: D.health.bridgeDir || ''}).catch(e => toast(String(e)));
/* What goes to Apple Health: finished days (before today) not sent yet — energy, macros and water as one sample per
   day at noon — and weights not sent yet. Today is left for tomorrow, so nothing is sent twice. */
function pendingOut() {
  const sent = new Set(D.health.sent.days), sentW = new Set(D.health.sent.weights), today = todayStr(), items = [], days = [], weights = [];
  for (const date of Object.keys(D.diary).sort()) {
    if (date >= today || sent.has(date)) continue;
    const tot = dayTotals(date);
    if (!tot.kcal && !tot.water) continue;
    const at = date + 'T12:00:00';
    if (tot.kcal) items.push({type: 'dietaryEnergy', value: Math.round(tot.kcal), unit: 'kcal', date: at},
      {type: 'protein', value: round1(tot.p), unit: 'g', date: at}, {type: 'carbohydrates', value: round1(tot.c), unit: 'g', date: at},
      {type: 'fat', value: round1(tot.f), unit: 'g', date: at});
    if (tot.water) items.push({type: 'water', value: Math.round(tot.water), unit: 'mL', date: at});
    days.push(date);
  }
  for (const w of D.weights) if (!sentW.has(w.date)) { items.push({type: 'weight', value: w.kg, unit: 'kg', date: w.date + 'T08:00:00'}); weights.push(w.date); }
  return {items, days, weights};
}
const outItems = p => p.items.map((x, i) => ({id: `${x.date}-${x.type}-${i}`, ...x}));
function markSent(p) {
  D.health.sent.days.push(...p.days); D.health.sent.weights.push(...p.weights);
  D.health.sent.days = D.health.sent.days.slice(-800); D.health.sent.weights = D.health.sent.weights.slice(-800);
}
ACT.brWrite = async () => {
  const p = pendingOut();
  if (!p.items.length) { toast(t('br.nothing')); return; }
  const content = JSON.stringify({app: 'Life Studio', written: new Date().toISOString(), items: outItems(p)}, null, 1);
  try {
    const path = await invoke('bridge_write', {dir: D.health.bridgeDir || '', content});
    markSent(p);
    save(); await refreshBridge(); rerender();
    toast(t('br.written', {n: p.items.length, file: path.split(/[\\/]/).pop()}));
  } catch (e) { toast(String(e)); }
};
async function readBridge(quiet) {
  if (!invoke) return;
  try {
    const days = await invoke('bridge_read', {dir: D.health.bridgeDir || ''});
    if (!days) { if (!quiet) toast(t('br.inNone')); return; }
    for (const [d, v] of Object.entries(days)) D.health.days[d] = {...(D.health.days[d] || {}), ...v};
    D.health.bridgeStamp = bridge ? bridge.inStamp : 0;
    save(); rerender();
    if (!quiet || Object.keys(days).length) toast(t('br.readDone', {n: Object.keys(days).length}));
  } catch (e) { if (!quiet) toast(String(e)); }
}
ACT.brRead = () => readBridge(false);
ACT.brHelp = () => openModal(t('br.how'), `<div class="howto">
  <p>${esc(t('br.h.intro'))}</p>
  <h4>${esc(t('br.h.outTitle'))}</h4><ol>${[1, 2, 3, 4, 5, 6].map(i => `<li>${esc(t('br.h.out' + i))}</li>`).join('')}</ol>
  <h4>${esc(t('br.h.inTitle'))}</h4><ol>${[1, 2, 3, 4, 5].map(i => `<li>${esc(t('br.h.in' + i))}</li>`).join('')}</ol>
  <pre>{"days": [{"date": "2026-11-29", "steps": 8412, "activeKcal": 420,
  "distanceKm": 6.1, "sleepH": 7.2, "restingHr": 58, "weightKg": 72.4}]}</pre>
  <p class="hint">${esc(t('br.h.note'))}</p></div>`, {wide: true});

/* ----- Apple Health straight through HealthKit (iPhone): no export, no Shortcuts ----- */
let kit = null, kitBusy = false;
const hkDirect = () => !!(kit && kit.direct);
/* Asks Rust once whether this device reaches HealthKit (only the iPhone does). */
async function kitCheck() {
  if (!invoke) return false;
  if (!kit) kit = await invoke('hk_status').catch(() => ({direct: false}));
  if (kit.direct) document.documentElement.dataset.hk = 'direct';
  return kit.direct;
}
/* One sync: finished days and weights go to Health (like health-out.json), then the days since the last sync (the
   first time 90 days) and their workouts come back (like the export). quiet: started by itself, only news is told. */
async function kitSync(quiet) {
  if (!hkDirect() || kitBusy) return;
  kitBusy = true; if (UI.view === 'health') rerender();
  try {
    await invoke('hk_authorize');
    const p = pendingOut();
    let written = 0;
    // A stable id per day and kind: sent again, HealthKit replaces the sample instead of adding a second one.
    if (p.items.length) { written = await invoke('hk_write', {items: p.items.map(x => ({id: `${x.date.slice(0, 10)}-${x.type}`, ...x}))}); markSent(p); }
    const to = todayStr(), from = D.health.kitSynced ? addDays(D.health.kitSynced, -3) : addDays(to, -90);
    const r = await invoke('hk_read', {from, to});
    mergeHealth(r);
    const sources = [...new Set([...(D.health.sources || []), ...r.sources])].sort();
    Object.assign(D.health, {imported: Date.now(), file: 'HealthKit', records: r.records, sources, kitSynced: to});
    save();
    if (!quiet || written) toast(t('kit.done', {days: num(Object.keys(r.days).length), w: num(r.workouts.length), out: num(written)}));
  } catch (e) { if (!quiet) toast(t('kit.failed', {e: String(e)})); }
  kitBusy = false; rerender();
}
/* Coming back to the app syncs again, at most every five minutes. */
function kitMaybe() { if (hkDirect() && Date.now() - (D.health.imported || 0) > 5 * 60e3) kitSync(true); }
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') kitMaybe(); });
ACT.kitSync = () => kitSync(false);
ACT.kitSettings = () => openModal(t('kit.title'), `<p>${esc(t('kit.permHint'))}</p>`);
function renderKit() {
  const H = D.health, n = pendingOut().items.length;
  return `<section class="card hk-import"><h3>${ICON.health}${esc(t('kit.title'))}</h3>
    <p class="hint">${esc(t('kit.hint'))}</p>
    <div class="btns"><button class="btn primary" data-act="kitSync" ${kitBusy ? 'disabled' : ''}>${kitBusy ? '<span class="spin"></span>' + esc(t('kit.syncing')) : esc(t('kit.sync'))}</button>
      <button class="btn-sm ghost" data-act="kitSettings">${esc(t('kit.perm'))}</button></div>
    <p class="hint">${esc(H.kitSynced ? t('kit.last', {date: new Date(H.imported).toLocaleString(locale()), days: num(Object.keys(H.days).length)}) : t('kit.never'))}</p>
    <p class="hint">${esc(t('kit.pending', {n: num(n)}))}</p>
    ${H.sources.length ? `<p class="hint">${esc(t('hk.sources'))}: ${esc(H.sources.slice(0, 12).join(', '))}${H.sources.length > 12 ? ' …' : ''}</p>` : ''}</section>`;
}
