/* Life Studio — the core: helpers, texts, the data (one JSON file kept by Rust, store.rs), goals and day totals.
   The views live in food.js (nutrition), gym.js (training), body.js (body + Apple Health); app.js wires them up. */
'use strict';
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const invoke = window.__TAURI__ ? window.__TAURI__.core.invoke : null;
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
const MAC = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const SV = p => `<svg class="i" viewBox="0 0 24 24">${p}</svg>`;
const ICON = {
  today: SV('<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 8 8"/><path d="M12 8v4l3 2"/>'),
  food: SV('<path d="M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 1-3 4-3 7h3v11"/>'),
  gym: SV('<path d="M6 8v8M18 8v8M3 10v4M21 10v4M6 12h12"/>'),
  body: SV('<circle cx="12" cy="5" r="2.5"/><path d="M5 9h14M12 9v6M12 15l-3 6M12 15l3 6"/>'),
  health: SV('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/><path d="M5 12h3l2-3 2 5 2-2h5"/>'),
  plus: SV('<path d="M12 5v14M5 12h14"/>'),
  minus: SV('<path d="M5 12h14"/>'),
  x: SV('<path d="M6 6l12 12M18 6 6 18"/>'),
  left: SV('<path d="M15 6l-6 6 6 6"/>'),
  right: SV('<path d="M9 6l6 6-6 6"/>'),
  check: SV('<path d="M5 12l5 5 9-10"/>'),
  search: SV('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>'),
  settings: SV('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  water: SV('<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/>'),
  fast: SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4l2 2M9 2h6"/>'),
  copy: SV('<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>'),
  edit: SV('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
  trash: SV('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>'),
  play: SV('<path d="M7 4l13 8-13 8z"/>'),
  timer: SV('<circle cx="12" cy="13" r="8"/><path d="M12 9v4M10 2h4"/>'),
  trophy: SV('<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4a3 3 0 0 0 4 4M16 6h4a3 3 0 0 1-4 4M12 13v4M8 21h8M9 17h6"/>'),
  upload: SV('<path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4"/>'),
  download: SV('<path d="M12 4v12M7 11l5 5 5-5M4 16v4h16v-4"/>'),
  folder: SV('<path d="M3 6h6l2 2h10v11H3z"/>'),
  star: SV('<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>'),
  book: SV('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11M9 8h6"/>'),
  barcode: SV('<path d="M4 5v14M7 5v14M10 5v14M14 5v14M16 5v14M20 5v14"/>')
};

/* ================= Texts ================= */
let I18N = {en: {}, de: {}}, lang = 'en';
function t(key, vars) {
  let s = (I18N[lang] && I18N[lang][key]) ?? I18N.en[key] ?? key;
  if (vars) for (const k in vars) s = s.split('{' + k + '}').join(vars[k]);
  return s;
}
async function loadTexts() {
  if (invoke) { I18N = await invoke('texts'); return; }
  const get = l => fetch(`../src-tauri/i18n/${l}.json`).then(r => r.json()).catch(() => ({}));
  I18N = {en: await get('en'), de: await get('de')};
}
/* Numbers the way the language writes them (1.234,5 / 1,234.5). */
function num(n, d = 0) {
  if (n == null || !isFinite(n)) return '–';
  return Number(n).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US', {minimumFractionDigits: 0, maximumFractionDigits: d});
}
/* A number the user typed: „72,5“ and „72.5“ both work. */
function parseNum(s) {
  if (typeof s === 'number') return s;
  const v = parseFloat(String(s ?? '').trim().replace(/\s/g, '').replace(',', '.'));
  return isFinite(v) ? v : NaN;
}
const round1 = v => Math.round(v * 10) / 10;
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ================= Dates (local, as YYYY-MM-DD) ================= */
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayStr = () => ymd(new Date());
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
const locale = () => lang === 'de' ? 'de-DE' : 'en-GB';
function dayLabel(s, long) {
  const diff = daysBetween(todayStr(), s);
  if (diff === 0) return t('d.today');
  if (diff === -1) return t('d.yesterday');
  if (diff === 1) return t('d.tomorrow');
  return parseDay(s).toLocaleDateString(locale(), long ? {weekday: 'long', day: 'numeric', month: 'long'} : {weekday: 'short', day: 'numeric', month: 'short'});
}
const shortDate = s => parseDay(s).toLocaleDateString(locale(), {day: 'numeric', month: 'short'});
const weekdayShort = s => parseDay(s).toLocaleDateString(locale(), {weekday: 'narrow'});
const timeOf = ms => new Date(ms).toLocaleTimeString(locale(), {hour: '2-digit', minute: '2-digit'});
function duration(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
}

/* ================= The data ================= */
const MEALS = ['breakfast', 'lunch', 'dinner', 'snack'];
function newData() {
  return {v: 1,
    profile: {sex: 'm', born: 1995, height: 178, activity: 1.375, goal: 'keep', pace: 0.5, kcalManual: null, macros: {p: 25, c: 45, f: 30}, water: 2500, weightGoal: null, startWeight: null},
    goals: {}, diary: {}, foods: [], recipes: [], recent: [], weights: [], measures: [],
    fasting: {plan: 16, start: null, log: []},
    workouts: [], routines: [], exercises: [], active: null,
    health: {days: {}, workouts: [], imported: null, file: '', records: 0, sources: [], bridgeDir: '', sent: {days: [], weights: []}, bridgeStamp: 0, kitSynced: ''},
    settings: {rest: 90, addActive: true, healthWeights: true, waterStep: 250}};
}
/* Older or partial files get every key the app needs. */
function normalize(d) {
  const n = newData();
  if (!d || typeof d !== 'object') return n;
  for (const k of Object.keys(n)) if (d[k] === undefined || d[k] === null && k !== 'active') d[k] = n[k];
  d.profile = {...n.profile, ...d.profile, macros: {...n.profile.macros, ...(d.profile && d.profile.macros)}};
  d.health = {...n.health, ...d.health, sent: {...n.health.sent, ...(d.health && d.health.sent)}};
  d.settings = {...n.settings, ...d.settings};
  d.fasting = {...n.fasting, ...d.fasting};
  return d;
}
let D = newData(), stamp = 0, saveTimer = null, dirty = false, saveError = '';

async function loadData() {
  if (!invoke) {
    try { D = normalize(JSON.parse(localStorage.getItem('life-studio.data'))); } catch (e) { D = newData(); }
    return;
  }
  const r = await invoke('data_load');
  D = normalize(r.data);
  stamp = r.stamp;
}
function save() {
  dirty = true;
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveNow, 400);
}
async function saveNow() {
  clearTimeout(saveTimer);
  if (!dirty) return;
  dirty = false;
  D.goals = goals();   // kept in the file for the MCP server
  if (!invoke) { try { localStorage.setItem('life-studio.data', JSON.stringify(D)); } catch (e) {} return; }
  try { stamp = await invoke('data_save', {data: D}); saveError = ''; }
  catch (e) { saveError = String(e); dirty = true; toast(t('toast.saveFailed', {e: saveError})); }
  if (typeof status === 'function') status();
}

function day(date, create) {
  let d = D.diary[date];
  if (!d && create) d = D.diary[date] = {meals: {breakfast: [], lunch: [], dinner: [], snack: []}, water: 0};
  if (d) for (const m of MEALS) if (!d.meals[m]) d.meals[m] = [];
  return d || {meals: {breakfast: [], lunch: [], dinner: [], snack: []}, water: 0};
}

/* ================= Goals ================= */
function age(p, date = todayStr()) { return Math.max(10, Number(date.slice(0, 4)) - (Number(p.born) || 1995)); }
/* The latest weight up to a day: own log first, Apple Health days as well. */
function weightOn(date = todayStr()) {
  const own = D.weights.filter(w => w.date <= date).sort((a, b) => a.date < b.date ? -1 : 1).pop();
  if (own) return own.kg;
  const hd = Object.keys(D.health.days).filter(k => k <= date && D.health.days[k].weightKg).sort().pop();
  return hd ? D.health.days[hd].weightKg : null;
}
/* Daily goals: energy from the basal rate (Mifflin-St Jeor) × activity, ± the planned change per week (7700 kcal per
   kg); macros as shares of the energy (protein and carbohydrates 4 kcal/g, fat 9 kcal/g). */
function goals(date = todayStr()) {
  const p = D.profile, kg = weightOn(date) || p.startWeight || 75;
  const bmr = 10 * kg + 6.25 * (Number(p.height) || 175) - 5 * age(p, date) + (p.sex === 'f' ? -161 : 5);
  const tdee = bmr * (Number(p.activity) || 1.375);
  const delta = p.goal === 'lose' ? -p.pace * 7700 / 7 : p.goal === 'gain' ? p.pace * 7700 / 7 : 0;
  let kcal = Math.round((tdee + delta) / 10) * 10;
  kcal = Math.max(p.sex === 'f' ? 1200 : 1500, kcal);
  if (p.kcalManual > 0) kcal = Math.round(p.kcalManual);
  const m = p.macros;
  return {kcal, bmr: Math.round(bmr), tdee: Math.round(tdee), p: Math.round(kcal * m.p / 100 / 4), c: Math.round(kcal * m.c / 100 / 4),
    f: Math.round(kcal * m.f / 100 / 9), water: Number(p.water) || 2500};
}

/* ================= Day totals ================= */
const NUTR = ['kcal', 'p', 'c', 'f', 'sugar', 'fiber', 'salt'];
function sumEntries(list) {
  const s = {kcal: 0, p: 0, c: 0, f: 0, sugar: 0, fiber: 0, salt: 0};
  for (const e of list) for (const k of NUTR) s[k] += Number(e[k]) || 0;
  return s;
}
function dayTotals(date) {
  const d = day(date), meals = {};
  for (const m of MEALS) meals[m] = sumEntries(d.meals[m]);
  return {...sumEntries(MEALS.flatMap(m => d.meals[m])), meals, water: d.water || 0};
}
/* Energy burned through activity on a day: Apple Health's active energy when there is some, else an estimate of the
   workouts logged here. */
function activeKcal(date) {
  const h = D.health.days[date];
  if (h && h.activeKcal) return {kcal: h.activeKcal, src: 'health'};
  const est = D.workouts.filter(w => w.date === date).reduce((s, w) => s + workoutKcal(w), 0);
  return {kcal: Math.round(est), src: est ? 'est' : ''};
}
function workoutKcal(w) {
  if (w.kcal) return w.kcal;
  const kg = weightOn(w.date) || 75, h = Math.max(0, (w.end - w.start) / 3600000);
  const kinds = w.exercises.map(e => (exById(e.ex) || {kind: 'wr'}).kind);
  const met = kinds.length ? kinds.reduce((s, k) => s + (MET[k] || 5), 0) / kinds.length : 5;
  return Math.round(met * kg * h);
}
/* What may still be eaten today: goal (+ active energy when wanted) − eaten. */
function budget(date) {
  const g = goals(date), tot = dayTotals(date), act = D.settings.addActive ? activeKcal(date).kcal : 0;
  return {goal: g.kcal, eaten: Math.round(tot.kcal), active: act, left: Math.round(g.kcal + act - tot.kcal), g, tot};
}

/* ================= Exercises ================= */
function exById(id) { return EXERCISES.find(e => e.id === id) || D.exercises.find(e => e.id === id) || null; }
function exName(e) { if (typeof e === 'string') e = exById(e); return e ? (e[lang] || e.de || e.en || e.name || '?') : '?'; }
const muscleName = m => t('m.' + m);

/* ================= Little UI helpers ================= */
let toastTimer = null;
function toast(msg) {
  const el = $('#toast'); if (!el) return;
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}
/* One modal at a time: {title, body (html), wide, onClose}. */
let modalState = null;
function openModal(title, html, opts = {}) {
  modalState = opts;
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = html;
  $('#modal .modal').classList.toggle('wide', !!opts.wide);
  $('#modal').classList.add('show');
  const f = $('#modalBody [autofocus]'); if (f) setTimeout(() => f.focus(), 30);
}
function closeModal() {
  const s = modalState; modalState = null;
  $('#modal').classList.remove('show'); $('#modalBody').innerHTML = '';
  if (s && s.onClose) s.onClose();
}
const modalOpen = () => $('#modal').classList.contains('show');
const opt = (v, label, cur) => `<option value="${esc(v)}"${String(v) === String(cur) ? ' selected' : ''}>${esc(label)}</option>`;
/* A ring (SVG) for a share 0…1 (and beyond: the part over 1 in the warning color). */
function ring(share, size = 120, stroke = 11, cls = '') {
  const r = (size - stroke) / 2, c = 2 * Math.PI * r, s = clamp(share, 0, 1), over = share > 1;
  return `<svg class="ring ${cls}" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-bg" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" class="ring-fg${over ? ' over' : ''}" stroke-width="${stroke}" stroke-linecap="round"
      stroke-dasharray="${(c * s).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 ${size / 2} ${size / 2})"/></svg>`;
}
/* A bar with a value against a goal. */
function bar(v, goal, cls = '') {
  const s = goal > 0 ? v / goal : 0;
  return `<div class="bar ${cls}${s > 1.05 ? ' over' : ''}"><i style="width:${(clamp(s, 0, 1) * 100).toFixed(1)}%"></i></div>`;
}
async function openUrl(url) { if (invoke) invoke('open_url', {url}).catch(e => toast(String(e))); else window.open(url); }
async function copyText(text) {
  try { if (window.Native) await Native.clipboardWrite(text); else await navigator.clipboard.writeText(text); toast(t('toast.copied')); } catch (e) {}
}

/* Actions: clicks on [data-act="name"] call ACT.name(el, event); changes of [data-in="name"] call INPUT.name(el, event).
   Each view adds its own. */
const ACT = {}, INPUT = {};
/* The app's state that is not data: which view, which day. */
const UI = {view: 'today', date: todayStr(), gymTab: 'overview', bodyRange: 90, exDetail: null};
function rerender() { if (typeof render === 'function') render(); }
