/* Life Studio — nutrition, training and body in one app (Studio family). This file: the „Today“ overview, the window
   (rail, bars, status), settings, keys, and the start. Nutrition: food.js · Training: gym.js · Body and Apple Health:
   body.js · data, goals and helpers: core.js · charts: charts.js · built-in foods and exercises: data.js. */
'use strict';
const VIEWS = ['today', 'food', 'gym', 'body', 'health'];
const THEMES = ['dark', 'light', 'github', 'github-dark', 'cli', 'cli-amber', 'cli-cyan', 'cli-magenta', 'cli-white', 'midnight', 'dusk', 'graphite', 'contrast', 'sand', 'rose', 'proton', 'knowunity'];
const UI_STORE = 'life-studio.ui';
let prefs = {theme: 'dark', lang: 'auto', view: 'today'}, booted = false;
const effectiveLang = () => prefs.lang === 'auto' ? ((navigator.language || 'en').toLowerCase().startsWith('de') ? 'de' : 'en') : prefs.lang;
function savePrefs() { try { localStorage.setItem(UI_STORE, JSON.stringify(prefs)); } catch (e) {} }

/* ================= Today ================= */
function renderToday() {
  const date = UI.date, b = budget(date), tot = b.tot, h = D.health.days[date] || {};
  const meals = MEALS.map(m => `<div class="mrow"><span>${esc(t('meal.' + m))}</span><small>${esc(day(date).meals[m].map(e => e.name).slice(0, 3).join(', '))}${day(date).meals[m].length > 3 ? ' …' : ''}</small>
      <b>${num(tot.meals[m].kcal)} kcal</b><button class="ibtn sm add" data-act="addFood" data-meal="${m}" title="${esc(t('food.add'))}">${ICON.plus}</button></div>`).join('');
  const ws = D.workouts.filter(w => w.date === date), hws = D.health.workouts.filter(w => w.date === date);
  const act = activeKcal(date);
  const week = Array.from({length: 7}, (_, i) => addDays(date, i - 6)).map(d => {
    const k = Math.round(dayTotals(d).kcal);
    return {label: weekdayShort(d), v: k, title: `${dayLabel(d)}: ${num(k)} kcal`, today: d === date};
  });
  const lastW = allWeights().filter(w => w.date <= date).pop();
  return `<div class="page two"><div class="col">
    ${D.active ? `<button class="banner" data-act="goView" data-view="gym">${ICON.gym}<b>${esc(t('today.running', {name: D.active.name}))}</b><span data-tick="woEl">${duration(Date.now() - D.active.start)}</span>${ICON.right}</button>` : ''}
    ${energyCard(b)}
    <section class="card"><header><h3>${esc(t('today.meals'))}</h3><span class="flex"></span><button class="btn-sm ghost" data-act="goView" data-view="food">${esc(t('today.diary'))}${ICON.right}</button></header>${meals}</section>
    <section class="card"><h3>${esc(t('today.week'))}</h3>${barChart(week, {goal: goals(date).kcal, goalLabel: t('food.goal'), title: t('today.week')})}</section>
  </div><aside class="col side">
    <section class="card activity"><header><h3>${esc(t('today.activity'))}</h3></header>
      <div class="stats"><div><b>${h.steps != null ? num(h.steps) : '–'}</b><small>${esc(t('hk.steps'))}</small></div>
        <div><b>${act.kcal ? num(act.kcal) : '–'}</b><small>${esc(t(act.src === 'est' ? 'today.activeEst' : 'hk.active'))}</small></div>
        ${h.sleepH != null ? `<div><b>${num(h.sleepH, 1)} h</b><small>${esc(t('hk.sleep'))}</small></div>` : ''}</div>
      ${ws.map(w => `<button class="wrow" data-act="openWorkout" data-id="${w.id}"><div><b>${esc(w.name)}</b><small>${esc(t('gym.setsN', {n: workoutStats(w).sets}))} · ${num(workoutStats(w).minutes)} min</small></div></button>`).join('')}
      ${hws.map(w => `<div class="wrow flat"><div><b>${esc(t('hk.' + w.kind) !== 'hk.' + w.kind ? t('hk.' + w.kind) : w.kind)}</b><small>Apple Health · ${num(w.minutes)} min${w.kcal ? ' · ' + num(w.kcal) + ' kcal' : ''}</small></div></div>`).join('')}
      ${!D.active ? `<div class="btns"><button class="btn-sm primary" data-act="goView" data-view="gym">${ICON.play}${esc(t('today.train'))}</button></div>` : ''}
      ${!Object.keys(D.health.days).length ? `<p class="hint">${esc(t('today.noHealth'))} <button class="lnk" data-act="goView" data-view="health">${esc(t('today.toHealth'))}</button></p>` : ''}</section>
    ${waterCard(date)}
    <section class="card"><header><h3>${esc(t('body.weight'))}</h3><span class="flex"></span><b>${lastW ? num(lastW.kg, 1) + ' kg' : '–'}</b></header>
      <form class="form inline" data-form="weight"><input type="hidden" name="date" value="${date}"><input type="hidden" name="fat" value="">
        <input name="kg" placeholder="${esc(t('today.weighIn'))}" inputmode="decimal" required><button class="btn-sm" type="submit">${ICON.plus}</button></form></section>
    ${fastingCard()}
  </aside></div>`;
}

/* ================= The window ================= */
function render() {
  if (!booted) return;
  document.body.dataset.view = UI.view;
  $$('.rail button[data-view]').forEach(b => b.classList.toggle('active', b.dataset.view === UI.view));
  const view = $('#view'), top = view.scrollTop;
  view.innerHTML = ({today: renderToday, food: renderFood, gym: renderGym, body: renderBody, health: renderHealth}[UI.view] || renderToday)();
  view.scrollTop = top;
  renderOptbar(); status();
}
function renderOptbar() {
  const dated = UI.view === 'today' || UI.view === 'food';
  const isToday = UI.date === todayStr();
  const dateNav = dated ? `<div class="datenav"><button class="ibtn" data-act="dayPrev" title="${esc(t('a.dayPrev'))}">${ICON.left}</button>
      <label class="datebtn"><b>${esc(dayLabel(UI.date, true))}</b><input type="date" data-in="pickDate" value="${UI.date}"></label>
      <button class="ibtn" data-act="dayNext" title="${esc(t('a.dayNext'))}">${ICON.right}</button>${!isToday ? `<button class="btn-sm" data-act="dayToday">${esc(t('d.today'))}</button>` : ''}</div>`
    : `<h1 class="vtitle">${esc(t('view.' + UI.view))}</h1>`;
  const actions = {
    today: `<button class="btn-sm primary" data-act="addFood">${ICON.plus}${esc(t('food.add'))}</button><button class="btn-sm" data-act="water" data-ml="${D.settings.waterStep}">${ICON.water}+${num(D.settings.waterStep)} ml</button>`,
    food: `<button class="btn-sm primary" data-act="addFood">${ICON.plus}${esc(t('food.add'))}</button><button class="btn-sm" data-act="quickAdd">${esc(t('pick.quick'))}</button>`,
    gym: D.active ? '' : `<button class="btn-sm primary" data-act="startEmpty">${ICON.play}${esc(t('gym.startEmpty'))}</button>`,
    body: `<button class="btn-sm" data-act="openProfile">${esc(t('body.editGoals'))}</button>`,
    health: `<button class="btn-sm primary" data-act="hkImport">${ICON.upload}${esc(t('hk.choose'))}</button>`
  }[UI.view] || '';
  const pill = D.active && UI.view !== 'gym' ? `<button class="pill" data-act="goView" data-view="gym">${ICON.gym}<span data-tick="woEl">${duration(Date.now() - D.active.start)}</span></button>` : '';
  $('#optbar').innerHTML = `${dateNav}<span class="flex"></span>${pill}${actions}`;
}
function status() {
  if (!booted) return;
  const st = $('#stState');
  st.className = 'st-dot' + (saveError ? ' off' : dirty ? ' busy' : '');
  st.textContent = saveError ? t('st.error') : dirty ? t('st.saving') : t('st.saved');
  $('#stInfo').textContent = D.health.imported ? t('st.health', {date: new Date(D.health.imported).toLocaleDateString(locale())}) : '';
  $('#stGoal').textContent = t('st.goal', {kcal: num(goals().kcal)});
}
ACT.goView = el => setView(el.dataset.view);
function setView(v) {
  if (!VIEWS.includes(v)) return;
  if (v === 'gym' && UI.view === 'gym' && UI.exDetail) UI.exDetail = null;
  UI.view = v; prefs.view = v; savePrefs();
  if (v === 'health') refreshBridge().then(() => { if (UI.view === 'health') render(); });
  render();
  $('#view').scrollTop = 0;
}
ACT.dayPrev = () => { UI.date = addDays(UI.date, -1); render(); };
ACT.dayNext = () => { UI.date = addDays(UI.date, 1); render(); };
ACT.dayToday = () => { UI.date = todayStr(); render(); };
INPUT.pickDate = el => { if (/^\d{4}-\d{2}-\d{2}$/.test(el.value)) { UI.date = el.value; render(); } };
ACT.quickAdd = () => openPicker(defaultMeal(), 'quick');

/* ================= Events ================= */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  if (el.tagName === 'INPUT') return;
  const fn = ACT[el.dataset.act];
  if (fn) { e.preventDefault(); fn(el, e); }
});
const live = el => el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !/^(checkbox|radio|date)$/.test(el.type));
document.addEventListener('input', e => { const el = e.target.closest('[data-in]'); if (el && live(el) && INPUT[el.dataset.in]) INPUT[el.dataset.in](el, e); });
document.addEventListener('change', e => { const el = e.target.closest('[data-in]'); if (el && !live(el) && INPUT[el.dataset.in]) INPUT[el.dataset.in](el, e); });
const FORMS = {quick: f => submitQuick(f), entry: f => submitEntry(f), own: f => submitOwn(f), ex: f => submitEx(f), weight: f => submitWeight(f),
  measure: f => submitMeasure(f), profile: f => submitProfile(f)};
document.addEventListener('submit', e => {
  const f = e.target.closest('form[data-form]'); if (!f) return;
  e.preventDefault();
  if (FORMS[f.dataset.form]) FORMS[f.dataset.form](f);
});
$('#modalClose').onclick = () => closeModal();
$('#modal').addEventListener('mousedown', e => { if (e.target.id === 'modal') closeModal(); });
$$('.rail button[data-view]').forEach(b => b.onclick = () => setView(b.dataset.view));
$('#setBtn').onclick = () => openSettings();

/* ================= Keys ================= */
const KEYS = {today: 'Ctrl+1', food: 'Ctrl+2', gym: 'Ctrl+3', body: 'Ctrl+4', health: 'Ctrl+5', addFood: 'Ctrl+N', settings: 'Ctrl+,', dayPrev: 'Alt+ArrowLeft', dayNext: 'Alt+ArrowRight', dayToday: 'Ctrl+T'};
const fmtCombo = c => (MAC ? c.replace('Ctrl+', '⌘').replace('Alt+', '⌥') : (lang === 'de' ? c.replace('Ctrl', 'Strg') : c)).replace('ArrowLeft', '←').replace('ArrowRight', '→');
function comboOf(e) {
  let k = e.key.length === 1 ? e.key.toUpperCase() : e.key;
  if (e.code === 'Comma') k = ',';
  if (/^Digit\d$/.test(e.code)) k = e.code.slice(5);
  return (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + (e.shiftKey ? 'Shift+' : '') + (e.altKey ? 'Alt+' : '') + k;
}
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalOpen()) { e.preventDefault(); closeModal(); return; }
  // In the food picker: Enter picks the first hit / adds the amount; arrows move through the list.
  if (PK && modalOpen() && e.key === 'Enter') {
    if (e.target.id === 'pkAmt') { e.preventDefault(); ACT.pkAdd(); return; }
    if (e.target.id === 'pkQ') {
      e.preventDefault();
      const items = pickerItems();
      if (PK.tab === 'find' && PK.q.trim() && !items.length) ACT.pkOnline();
      else if (PK.tab === 'online' && PK.q.trim() !== PK.lastOnline) ACT.pkOnline();
      else if (items.length) selectFood(items[0]);
      return;
    }
  }
  const combo = comboOf(e);
  const a = Object.keys(KEYS).find(k => KEYS[k] === combo);
  if (!a) return;
  if (modalOpen() && a !== 'settings') return;
  if (/^Alt\+Arrow/.test(combo) && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  e.preventDefault();
  if (VIEWS.includes(a)) setView(a);
  else if (a === 'settings') openSettings();
  else if (a === 'addFood') openPicker(defaultMeal());
  else if (ACT[a] && (UI.view === 'today' || UI.view === 'food')) ACT[a]();
}, true);

/* ================= Every second: timers ================= */
function tick() {
  const now = Date.now();
  if (D.active) $$('[data-tick="woEl"]').forEach(el => { el.textContent = duration(now - D.active.start); });
  if (D.fasting.start) $$('[data-tick="fastEl"]').forEach(el => { el.textContent = duration(now - D.fasting.start); });
  if (REST) {
    const left = REST.end - now;
    if (left <= 0) restFinished();
    else {
      $$('[data-tick="rest"]').forEach(el => { el.textContent = duration(left + 999); });
      $$('[data-tick="restBar"]').forEach(el => { el.style.width = (100 * left / (REST.total * 1000)).toFixed(1) + '%'; });
      if (UI.view === 'gym' && D.active && !$('#restBar')) render();
    }
  }
}
setInterval(tick, 1000);

/* ================= Settings ================= */
let prefsSection = 'general';
function openSettings(section) {
  if (section) prefsSection = section;
  openModal(t('set.title'), '<div class="prefs" id="prefs"></div>', {wide: true});
  drawSettings();
}
function drawSettings() {
  const box = $('#prefs'); if (!box) return;
  const mock = th => `<div class="tc-mock" data-theme="${th}"><div class="tc-bar"><i></i><i></i><b></b></div><div class="tc-ed"><i></i><i style="width:70%"></i><i style="width:50%"></i></div></div>`;
  const body = {
    general: `<h3>${esc(t('set.language'))}</h3><select class="wide-sel" data-in="prefLang">${opt('auto', t('set.langAuto'), prefs.lang)}${opt('en', 'English', prefs.lang)}${opt('de', 'Deutsch', prefs.lang)}</select>
      <h3>${esc(t('set.waterStep'))}</h3><select class="wide-sel" data-in="waterStep">${[100, 150, 200, 250, 330, 500].map(v => opt(v, v + ' ml', D.settings.waterStep)).join('')}</select>
      <h3>${esc(t('set.rest'))}</h3><p class="hint">${esc(t('set.restHint'))}</p><select class="wide-sel" data-in="restDefault">${[0, 30, 60, 90, 120, 150, 180, 240, 300].map(v => opt(v, v ? duration(v * 1000) + ' min' : t('set.restOff'), D.settings.rest)).join('')}</select>
      <h3>${esc(t('set.keys'))}</h3><p class="hint">${Object.entries(KEYS).map(([a, k]) => `<span class="kbd">${esc(fmtCombo(k))}</span> ${esc(t('key.' + a))}`).join('<br>')}</p>`,
    goals: profileForm(),
    appearance: (window.Shared ? Shared.scopePicker() : '') + `<h3>${esc(t('set.theme'))}</h3><div class="theme-grid">` + THEMES.map(th =>
      `<button class="theme-card${prefs.theme === th ? ' active' : ''}" data-act="pickTheme" data-theme-pick="${th}">${mock(th)}
       <div class="theme-name">${esc(t('theme.' + th))}<span>${prefs.theme === th ? '&#10003;' : ''}</span></div></button>`).join('') + '</div>' + (window.Shared ? Shared.layoutHeading() : ''),
    data: `<h3>${esc(t('set.where'))}</h3><p class="hint">${esc(t('set.whereHint'))}</p><p class="path">${esc(dataPath || '–')}</p>
      <div class="btns"><button class="btn-sm" data-act="openDataFolder">${ICON.folder}${esc(t('set.openFolder'))}</button></div>
      <h3>${esc(t('set.backup'))}</h3><p class="hint">${esc(t('set.backupHint'))}</p>
      <div class="btns"><button class="btn-sm" data-act="exportJson">${ICON.download}${esc(t('set.exportJson'))}</button><button class="btn-sm" data-act="importJson">${ICON.upload}${esc(t('set.importJson'))}</button>
        <button class="btn-sm" data-act="exportCsv">${ICON.download}${esc(t('set.exportCsv'))}</button></div>
      <h3>${esc(t('set.sources'))}</h3><p class="hint">${esc(t('set.sourcesHint'))}</p>
      <p><button class="lnk" data-act="openOff">openfoodfacts.org</button></p>
      <h3>${esc(t('set.mcp'))}</h3><p class="hint">${esc(t('set.mcpHint'))}</p>`
  };
  const sections = ['general', 'goals', 'appearance', 'data'];
  box.innerHTML = `<nav>${sections.map(k => `<button data-act="prefSec" data-sec="${k}" class="${k === prefsSection ? 'active' : ''}">${esc(t('set.' + k))}</button>`).join('')}</nav><section>${body[prefsSection]}</section>`;
}
ACT.prefSec = el => { prefsSection = el.dataset.sec; drawSettings(); };
ACT.pickTheme = el => { prefs.theme = el.dataset.themePick; applyPrefs(); drawSettings(); };
INPUT.prefLang = el => { prefs.lang = el.value; applyPrefs(); drawSettings(); };
INPUT.waterStep = el => { D.settings.waterStep = Number(el.value); save(); render(); };
INPUT.restDefault = el => { D.settings.rest = Number(el.value); save(); };
ACT.openDataFolder = () => invoke && invoke('data_folder_open').catch(e => toast(String(e)));
ACT.openOff = () => openUrl('https://world.openfoodfacts.org');
ACT.exportJson = async () => {
  if (!invoke) return;
  const p = await invoke('export_file', {name: `life-studio-${todayStr()}.json`, label: 'JSON', ext: 'json', content: JSON.stringify(D, null, 1)}).catch(e => { toast(String(e)); return null; });
  if (p) toast(t('toast.exported'));
};
ACT.importJson = async () => {
  if (!invoke) return;
  const text = await invoke('import_file', {label: 'JSON'}).catch(e => { toast(String(e)); return null; });
  if (!text) return;
  let d;
  try { d = JSON.parse(text); } catch (e) { toast(t('toast.badBackup')); return; }
  if (!d || typeof d !== 'object' || !d.diary) { toast(t('toast.badBackup')); return; }
  if (!confirm(t('set.importAsk'))) return;
  D = normalize(d); save(); closeModal(); render(); toast(t('toast.imported'));
};
ACT.exportCsv = async () => {
  if (!invoke) return;
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [['date', 'meal', 'food', 'brand', 'amount', 'grams', 'kcal', 'protein_g', 'carbs_g', 'fat_g'].join(';')];
  for (const date of Object.keys(D.diary).sort()) for (const m of MEALS) for (const e of day(date).meals[m])
    rows.push([date, m, q(e.name), q(e.brand), q(e.amount), e.g ?? '', e.kcal, e.p, e.c, e.f].join(';'));
  const p = await invoke('export_file', {name: `life-studio-diary-${todayStr()}.csv`, label: 'CSV', ext: 'csv', content: rows.join('\r\n')}).catch(e => { toast(String(e)); return null; });
  if (p) toast(t('toast.exported'));
};

function applyPrefs() {
  if (!THEMES.includes(prefs.theme)) prefs.theme = 'dark';
  if (window.Shared) Shared.push({theme: prefs.theme, lang: prefs.lang});
  document.documentElement.dataset.theme = prefs.theme;
  const nl = effectiveLang();
  if (nl !== lang) { lang = nl; document.documentElement.lang = lang; applyTitles(); if (booted) render(); }
  savePrefs();
}
function applyTitles() {
  for (const v of VIEWS) { const b = $(`.rail button[data-view="${v}"]`); if (b) { b.title = `${t('view.' + v)} (${fmtCombo(KEYS[v])})`; b.querySelector('span').textContent = t('view.' + v); } }
  $('#setBtn').title = t('set.title');
}

/* ================= Data from elsewhere ================= */
/* Entries the MCP server put into the inbox. */
async function takeInbox() {
  if (!invoke) return;
  const list = await invoke('inbox_take').catch(() => []);
  let n = 0;
  for (const e of list) {
    if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.date || '')) continue;
    if (e.kind === 'food' && MEALS.includes(e.meal)) {
      day(e.date, true).meals[e.meal].push({id: uid(), name: String(e.name || '?'), brand: '', g: e.g || null, amount: e.g ? num(e.g) + ' g' : '',
        kcal: Math.round(Number(e.kcal) || 0), p: Number(e.p) || 0, c: Number(e.c) || 0, f: Number(e.f) || 0, ref: 'mcp'});
      n++;
    } else if (e.kind === 'weight' && e.kg > 0) {
      D.weights = D.weights.filter(w => w.date !== e.date); D.weights.push({date: e.date, kg: Number(e.kg)}); D.weights.sort((a, b) => a.date < b.date ? -1 : 1); n++;
    } else if (e.kind === 'water' && e.ml > 0) { const d = day(e.date, true); d.water = (d.water || 0) + Number(e.ml); n++; }
  }
  if (n) { save(); render(); toast(t('toast.inbox', {n})); }
}
/* The window got the focus: the file may have changed on the other computer. */
let dataPath = '';
async function onFocus() {
  if (!invoke || !booted) return;
  const s = await invoke('data_stamp').catch(() => 0);
  if (s && s !== stamp && !dirty) {
    const r = await invoke('data_load').catch(() => null);
    if (r && r.data) { D = normalize(r.data); stamp = r.stamp; render(); toast(t('toast.reloaded')); }
  }
  await takeInbox();
  if (UI.view === 'health') { await refreshBridge(); render(); } else refreshBridge();
  kitMaybe();
}
window.addEventListener('focus', onFocus);
window.addEventListener('beforeunload', () => { if (dirty) saveNow(); });

/* Right-click on a diary entry or a workout. */
if (window.Native) {
  let target = null;
  Native.setProvider(e => {
    const en = e.target.closest('.entry[data-id]');
    if (en) { target = {entry: en.dataset.id, meal: en.dataset.meal}; return [{id: 'ctx:edit', label: t('a.edit')}, {id: 'ctx:dup', label: t('a.duplicate')}, null, {id: 'ctx:del', label: t('a.delete')}]; }
    return null;
  });
  Native.setHandler(id => {
    if (!target) return;
    const list = day(UI.date, true).meals[target.meal], i = list.findIndex(x => x.id === target.entry);
    if (i < 0) return;
    if (id === 'ctx:edit') ACT.editEntry({dataset: {meal: target.meal, id: target.entry}});
    else if (id === 'ctx:dup') { list.splice(i + 1, 0, {...list[i], id: uid()}); save(); render(); }
    else if (id === 'ctx:del') ACT.delEntry({dataset: {meal: target.meal, id: target.entry}}, {stopPropagation() {}});
  });
}
/* An export.zip dropped on the window is read as Apple Health export. */
if (window.__TAURI__) window.__TAURI__.event.listen('tauri://drag-drop', ev => {
  const p = (ev.payload && ev.payload.paths || []).find(x => /\.(zip|xml)$/i.test(x));
  if (p) { setView('health'); importHealth(p); }
});

/* Test hook (like the other apps' __lx / __md). */
window.__lf = {get D() { return D; }, set D(v) { D = normalize(v); render(); }, UI, ACT, INPUT, goals, budget, dayTotals, render, setView, scaled, localMatches,
  muscleSets, bestOf, e1rm, pendingOut, kitSync, get kit() { return kit; }, set kit(v) { kit = v; }, allWeights, takeInbox, get PK() { return PK; }};

/* ================= Start ================= */
(async function boot() {
  await loadTexts();
  try { prefs = {...prefs, ...JSON.parse(localStorage.getItem(UI_STORE) || '{}')}; } catch (e) {}
  if (window.Shared) await Shared.init({app: 'lf', apply: sh => {
    if (sh.theme) prefs.theme = sh.theme;
    if (sh.lang) prefs.lang = sh.lang;
    if (booted) applyPrefs();
  }});
  lang = effectiveLang(); document.documentElement.lang = lang;
  try { await loadData(); } catch (e) { D = newData(); toast(t('toast.loadFailed', {e: String(e)})); }
  if (invoke) { const r = await invoke('data_load').catch(() => null); dataPath = r ? r.path : ''; }
  if (VIEWS.includes(prefs.view)) UI.view = prefs.view;
  applyTitles();
  booted = true;
  applyPrefs();
  render();
  await takeInbox();
  // On the iPhone Apple Health is read and written directly (HealthKit); elsewhere the export and the Shortcuts bridge.
  if (await kitCheck()) { render(); kitSync(true); } else refreshBridge();
  // First start: ask for the profile so the goals fit.
  if (!D.weights.length && !Object.keys(D.diary).length && !D.profile.startWeight) setTimeout(() => openWelcome(), 300);
})();

function openWelcome() {
  openModal(t('welcome.title'), `<p>${esc(t('welcome.text'))}</p><form class="form" data-form="welcome">
    <div class="grid4"><label>${esc(t('prof.sex'))}<select name="sex">${opt('m', t('prof.m'), D.profile.sex)}${opt('f', t('prof.f'), D.profile.sex)}</select></label>
      <label>${esc(t('prof.born'))}<input name="born" value="${D.profile.born}" inputmode="numeric"></label>
      <label>${esc(t('prof.height'))}<input name="height" value="${D.profile.height}" inputmode="decimal"></label>
      <label>${esc(t('welcome.weight'))}<input name="kg" inputmode="decimal" required autofocus></label></div>
    <label>${esc(t('prof.goal'))}<select name="goal">${['lose', 'keep', 'gain'].map(k => opt(k, t('prof.goal.' + k), D.profile.goal)).join('')}</select></label>
    <div class="btns"><button class="btn-sm primary" type="submit">${esc(t('welcome.go'))}</button><button class="btn-sm" type="button" data-act="welcomeSkip">${esc(t('welcome.later'))}</button></div></form>`);
}
FORMS.welcome = f => {
  const v = k => parseNum(f.elements[k].value), p = D.profile;
  const kg = v('kg');
  if (!isFinite(kg) || kg < 20 || kg > 400) { toast(t('toast.kg')); return; }
  p.sex = f.elements.sex.value; p.goal = f.elements.goal.value;
  if (isFinite(v('born')) && v('born') > 1900) p.born = Math.round(v('born'));
  if (isFinite(v('height')) && v('height') > 80) p.height = v('height');
  p.startWeight = kg;
  D.weights.push({date: todayStr(), kg: Math.round(kg * 100) / 100});
  save(); closeModal(); render(); toast(t('welcome.done', {kcal: num(goals().kcal)}));
};
ACT.welcomeSkip = () => { D.profile.startWeight = D.profile.startWeight || 75; save(); closeModal(); };
