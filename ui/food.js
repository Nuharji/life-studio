/* Life Studio — nutrition: the food diary (four meals), finding foods (built-in list, own foods, recent ones, Open Food
   Facts by name or barcode, quick calories), amounts in grams or portions, water and intermittent fasting. */
'use strict';

/* ================= Foods ================= */
/* Every food the picker shows has the same shape: {key, name, brand, per100: {kcal, p, c, f, …}, portion: {label, g}}. */
const fold = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
function fromDb(f) {
  return {key: 'db:' + f.id, name: f[lang] || f.de, alt: lang === 'de' ? f.en : f.de, brand: '', per100: f.per100, cat: f.cat,
    portion: f.portion ? {label: f.portion[lang] || f.portion.de, g: f.portion.g} : null};
}
function fromOwn(f) { return {key: 'own:' + f.id, name: f.name, brand: f.brand || '', per100: f.per100, portion: f.portion && f.portion.g ? f.portion : null, own: true}; }
function fromOff(f) {
  return {key: 'off:' + f.code, code: f.code, name: f.name, brand: f.brand, per100: f.per100, quantity: f.quantity, image: f.image,
    portion: f.serving ? {label: f.serving_label ? t('food.serving') + ' (' + f.serving_label + ')' : t('food.serving'), g: f.serving} : null};
}
function foodByKey(key) {
  const [src, id] = [key.slice(0, key.indexOf(':')), key.slice(key.indexOf(':') + 1)];
  if (src === 'db') { const f = FOODS.find(x => x.id === id); return f ? fromDb(f) : null; }
  if (src === 'own') { const f = D.foods.find(x => x.id === id); return f ? fromOwn(f) : null; }
  if (src === 'rec') { const r = D.recipes.find(x => x.id === id); return r ? recipeFood(r) : null; }
  const r = D.recent.find(x => x.key === key);
  return r ? {...r.food} : null;
}
/* A recent food: own foods and recipes as they are now (they may have been edited since), others as kept. */
const recentFood = r => (/^(own|rec):/.test(r.key) && foodByKey(r.key)) || r.food;
/* Built-in, own and recent foods matching what was typed (every word must appear). */
function localMatches(q) {
  const words = fold(q).split(/\s+/).filter(Boolean);
  const hit = f => { const s = fold(f.name + ' ' + (f.alt || '') + ' ' + (f.brand || '')); return words.every(w => s.includes(w)); };
  const seen = new Set(), out = [];
  const add = f => { if (f && !seen.has(f.key) && hit(f)) { seen.add(f.key); out.push(f); } };
  D.recipes.map(recipeFood).forEach(add);
  D.foods.map(fromOwn).forEach(add);
  D.recent.slice().sort((a, b) => b.n - a.n).map(recentFood).forEach(add);
  FOODS.map(fromDb).forEach(add);
  return out;
}
/* Values for an amount in grams. */
function scaled(per100, g) {
  const o = {};
  for (const k of NUTR) if (per100 && per100[k] != null) o[k] = k === 'kcal' ? Math.round(per100[k] * g / 100) : round1(per100[k] * g / 100);
  return o;
}
const macroLine = e => `${t('mac.p1')} ${num(e.p)} · ${t('mac.c1')} ${num(e.c)} · ${t('mac.f1')} ${num(e.f)}`;

/* ================= The diary ================= */
function renderFood() {
  const date = UI.date, d = day(date), tot = dayTotals(date), b = budget(date);
  const meals = MEALS.map(m => {
    const list = d.meals[m], s = tot.meals[m];
    const rows = list.map(e => `<div class="entry" data-act="editEntry" data-meal="${m}" data-id="${e.id}">
        <div class="e-main"><b>${esc(e.name)}</b>${e.brand ? `<small>${esc(e.brand)}</small>` : ''}<span class="e-amt">${esc(e.amount || (e.g ? num(e.g) + ' g' : ''))}</span></div>
        <div class="e-mac">${macroLine(e)}</div><div class="e-kcal">${num(e.kcal)}<small> kcal</small></div>
        <button class="ibtn sm" data-act="delEntry" data-meal="${m}" data-id="${e.id}" title="${esc(t('a.delete'))}">${ICON.x}</button></div>`).join('');
    return `<section class="card meal">
      <header><h2>${esc(t('meal.' + m))}</h2><span class="m-kcal">${num(s.kcal)} kcal</span><span class="flex"></span>
        ${!list.length ? `<button class="btn-sm ghost" data-act="copyMeal" data-meal="${m}" title="${esc(t('food.copyYesterdayHint'))}">${ICON.copy}${esc(t('food.copyYesterday'))}</button>`
          : `<button class="btn-sm ghost" data-act="recFromMeal" data-meal="${m}" title="${esc(t('rec.fromMealHint'))}">${ICON.book}${esc(t('rec.fromMeal'))}</button>`}
        <button class="btn-sm primary" data-act="addFood" data-meal="${m}">${ICON.plus}${esc(t('food.add'))}</button></header>
      ${rows || `<div class="e-empty">${esc(t('food.emptyMeal'))}</div>`}
      ${list.length ? `<footer>${macroLine(s)} g</footer>` : ''}</section>`;
  }).join('');
  return `<div class="page two"><div class="col">${meals}</div><aside class="col side">
    ${energyCard(b)}${nutrientCard(tot)}${waterCard(date)}${fastingCard()}</aside></div>`;
}

function energyCard(b) {
  const share = b.goal + b.active > 0 ? b.eaten / (b.goal + b.active) : 0;
  const g = b.g, tot = b.tot;
  return `<section class="card energy"><div class="ring-wrap">${ring(share, 132, 12)}
      <div class="ring-txt"><b>${num(Math.abs(b.left))}</b><small>${esc(t(b.left >= 0 ? 'food.left' : 'food.over'))}</small></div></div>
    <div class="e-sum"><div><small>${esc(t('food.goal'))}</small><b>${num(b.goal)}</b></div><div><small>${esc(t('food.eaten'))}</small><b>${num(b.eaten)}</b></div>
      <div title="${esc(t(b.active ? 'food.activeHint' : 'food.activeNone'))}"><small>${esc(t('food.active'))}</small><b>${b.active ? '+' + num(b.active) : '–'}</b></div></div>
    <div class="macros">${['c', 'p', 'f'].map(k => `<div class="mac mac-${k}"><span>${esc(t('mac.' + k))}</span><b>${num(tot[k])} / ${num(g[k])} g</b>${bar(tot[k], g[k], 'mac-' + k)}</div>`).join('')}</div></section>`;
}
function nutrientCard(tot) {
  if (!tot.sugar && !tot.fiber && !tot.salt) return '';
  return `<section class="card small"><h3>${esc(t('food.more'))}</h3><div class="kv">
    <span>${esc(t('n.sugar'))}</span><b>${num(tot.sugar, 1)} g</b><span>${esc(t('n.fiber'))}</span><b>${num(tot.fiber, 1)} g</b>
    <span>${esc(t('n.salt'))}</span><b>${num(tot.salt, 1)} g</b></div><p class="hint">${esc(t('food.moreHint'))}</p></section>`;
}
function waterCard(date) {
  const ml = day(date).water || 0, goal = goals(date).water, step = D.settings.waterStep || 250;
  const n = Math.max(8, Math.ceil(goal / step)), full = Math.floor(ml / step);
  const glasses = Array.from({length: Math.min(n, 16)}, (_, i) => `<button class="glass${i < full ? ' on' : ''}" data-act="waterTo" data-n="${i + 1}" title="${num((i + 1) * step)} ml">${ICON.water}</button>`).join('');
  return `<section class="card water"><header><h3>${esc(t('water.title'))}</h3><span class="flex"></span><b>${num(ml / 1000, 2)} / ${num(goal / 1000, 1)} l</b></header>
    <div class="glasses">${glasses}</div>
    <div class="btns"><button class="btn-sm" data-act="water" data-ml="-${step}">${ICON.minus}</button><button class="btn-sm primary" data-act="water" data-ml="${step}">${ICON.plus}${num(step)} ml</button></div></section>`;
}
ACT.water = el => { const d = day(UI.date, true); d.water = Math.max(0, (d.water || 0) + Number(el.dataset.ml)); save(); rerender(); };
ACT.waterTo = el => {
  const d = day(UI.date, true), step = D.settings.waterStep || 250, n = Number(el.dataset.n);
  d.water = Math.floor((d.water || 0) / step) === n ? (n - 1) * step : n * step;
  save(); rerender();
};
ACT.delEntry = (el, e) => {
  e.stopPropagation();
  const d = day(UI.date, true), m = el.dataset.meal, i = d.meals[m].findIndex(x => x.id === el.dataset.id);
  if (i < 0) return;
  const [gone] = d.meals[m].splice(i, 1);
  save(); rerender();
  undoToast(t('toast.removed', {name: gone.name}), () => { day(UI.date, true).meals[m].splice(i, 0, gone); save(); rerender(); });
};
ACT.copyMeal = el => {
  const m = el.dataset.meal, from = day(addDays(UI.date, -1)).meals[m];
  if (!from.length) { toast(t('toast.nothingYesterday')); return; }
  day(UI.date, true).meals[m].push(...from.map(e => ({...e, id: uid()})));
  save(); rerender(); toast(t('toast.copiedMeal', {n: from.length}));
};
/* A toast with an „Undo“ button. */
let undoFn = null;
function undoToast(msg, fn) {
  undoFn = fn;
  const el = $('#toast');
  el.innerHTML = `${esc(msg)} <button class="lnk" data-act="undo">${esc(t('a.undo'))}</button>`;
  el.classList.add('show', 'act');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.classList.remove('show', 'act'); undoFn = null; }, 5000);
}
ACT.undo = () => { const f = undoFn; undoFn = null; $('#toast').classList.remove('show', 'act'); if (f) f(); };

/* ================= Picking a food ================= */
let PK = null;   // {meal, date, q, tab, online: [], busy, err, sel, amount, unit, into: a recipe draft in recipe mode (recipes.js)}
ACT.addFood = el => openPicker(el.dataset.meal || defaultMeal());
function defaultMeal() {
  const h = new Date().getHours();
  return h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snack';
}
function openPicker(meal, tab = 'find', into = null) {
  PK = {meal, date: UI.date, q: '', tab, online: [], busy: false, err: '', sel: null, amount: '', unit: 'g', lastOnline: '', into};
  showPicker();
  setTimeout(() => { const q = $('#pkQ'); if (q) q.focus(); }, 30);
}
const pickerTitle = () => PK.into ? t('rec.pickTitle', {name: PK.into.name.trim() || t('rec.untitled')}) : t('pick.title', {meal: t('meal.' + PK.meal)});
function showPicker() {
  openModal(pickerTitle(), '<div id="picker"></div>', {wide: true, onClose: pickerClosed});
  drawPicker();
}
/* Closing the picker in recipe mode goes back to the recipe. */
function pickerClosed() { const into = PK && PK.into; PK = null; if (into && REC) showRecipe(); }
function drawPicker(keepFocus) {
  const box = $('#picker'); if (!box || !PK) return;
  const active = document.activeElement && document.activeElement.id;
  const tabs = (PK.into ? ['find', 'recipes', 'online', 'own'] : ['find', 'recipes', 'online', 'own', 'quick']).map(k => `<button class="${PK.tab === k ? 'active' : ''}" data-act="pkTab" data-tab="${k}">${esc(t('pick.' + k))}</button>`).join('');
  box.innerHTML = `<div class="pk-top"><label class="sfield">${ICON.search}<input id="pkQ" data-in="pkQ" value="${esc(PK.q)}" placeholder="${esc(t('pick.placeholder'))}" autocomplete="off" spellcheck="false"></label>
      ${PK.into ? `<button class="btn-sm primary" data-act="pkDone">${ICON.check}${esc(t('rec.done', {n: PK.into.items.length}))}</button>`
        : `<select data-in="pkMeal">${MEALS.map(m => opt(m, t('meal.' + m), PK.meal)).join('')}</select>`}</div>
    <nav class="tabs">${tabs}</nav>
    <div class="pk-body"><div class="pk-list" id="pkList">${pickerList()}</div><div class="pk-detail" id="pkDetail">${pickerDetail()}</div></div>`;
  if (keepFocus && active) { const el = document.getElementById(active); if (el) { el.focus(); if (el.setSelectionRange && el.value != null) el.setSelectionRange(el.value.length, el.value.length); } }
}
function pickerItems() {
  // In recipe mode the recipe being edited is no ingredient of itself.
  const self = PK.into && PK.into.id ? 'rec:' + PK.into.id : '';
  return pickerItemsAll().filter(f => f.key !== self);
}
function pickerItemsAll() {
  if (PK.tab === 'online') return PK.online;
  if (PK.tab === 'recipes') return D.recipes.map(recipeFood).filter(f => !PK.q || localMatches(PK.q).some(x => x.key === f.key));
  if (PK.tab === 'own') return D.foods.map(fromOwn).filter(f => !PK.q || localMatches(PK.q).some(x => x.key === f.key));
  if (PK.tab === 'quick') return [];
  if (!PK.q.trim()) return D.recent.slice().sort((a, b) => b.last - a.last).slice(0, 30).map(recentFood);
  return localMatches(PK.q).slice(0, 60);
}
function foodRow(f, i) {
  if (f.recipe) return recipeRow(f, i);
  const v = f.per100;
  return `<button class="pk-row${PK.sel && PK.sel.key === f.key ? ' sel' : ''}" data-act="pkSel" data-i="${i}">
    <span class="pk-name">${esc(f.name)}${f.own ? ` <span class="tag">${esc(t('pick.ownTag'))}</span>` : ''}${f.key.startsWith('off:') ? ' <span class="tag off">OFF</span>' : ''}
      <small>${esc([f.brand, f.quantity].filter(Boolean).join(' · '))}</small></span>
    <span class="pk-kcal">${v ? num(v.kcal) + ' <small>kcal/100 g</small>' : `<small>${esc(t('pick.noValues'))}</small>`}</span></button>`;
}
function pickerList() {
  if (PK.tab === 'quick') return quickForm();
  const items = pickerItems();
  let head = '';
  if (PK.tab === 'find' && !PK.q.trim()) head = `<div class="pk-h">${esc(t(items.length ? 'pick.recent' : 'pick.start'))}</div>`;
  if (PK.tab === 'online') {
    if (PK.busy) return `<div class="empty"><span class="spin"></span>${esc(t('pick.searching'))}</div>`;
    if (PK.err) return `<div class="empty">${esc(PK.err)}<div class="btns c"><button class="btn-sm" data-act="pkOnline">${esc(t('a.retry'))}</button></div></div>`;
    if (!items.length) return `<div class="empty">${esc(t(PK.lastOnline ? 'pick.noneOnline' : 'pick.onlineHint'))}</div>`;
    head = `<div class="pk-h">${esc(t('pick.offSource'))}</div>`;
  }
  if (PK.tab === 'recipes') head = recipesHead();
  if (PK.tab === 'own') head = `<div class="pk-h">${esc(t('pick.ownHint'))}<button class="btn-sm" data-act="ownNew">${ICON.plus}${esc(t('own.new'))}</button></div>`;
  const rows = items.map(foodRow).join('');
  const more = PK.tab === 'find' && PK.q.trim() ? `<button class="pk-more" data-act="pkOnline">${ICON.search}${esc(t('pick.searchOnline', {q: PK.q.trim()}))}</button>` : '';
  if (!rows && PK.tab === 'find' && PK.q.trim()) return head + `<div class="empty">${esc(t('pick.noneLocal'))}</div>` + more;
  return head + rows + more;
}
function pickerDetail() {
  const f = PK.sel;
  if (PK.tab === 'quick') return `<div class="empty">${esc(t('quick.hint'))}</div>`;
  if (!f) return `<div class="empty">${esc(t('pick.choose'))}<p class="hint">${esc(t('pick.barcodeHint'))}</p></div>`;
  if (f.recipe && !f.per100) return recipeEmptyDetail(f);
  if (!f.per100) return `<div class="pk-food"><h3>${esc(f.name)}</h3><p class="hint">${esc(t('pick.noValuesLong'))}</p>
    <div class="btns"><button class="btn-sm" data-act="pkReload">${esc(t('pick.reload'))}</button><button class="btn-sm" data-act="ownFrom">${esc(t('pick.enterValues'))}</button></div></div>`;
  const g = gramsOf(f), v = scaled(f.per100, isFinite(g) ? g : 0);
  const units = [opt('g', t('unit.g'), PK.unit)];
  if (f.portion) units.push(opt('portion', `${f.portion.label} (${num(f.portion.g)} g)`, PK.unit));
  const p = f.per100;
  return `<div class="pk-food">
    ${f.image ? `<img class="pk-img" src="${esc(f.image)}" alt="">` : ''}
    <h3>${esc(f.name)}</h3><p class="hint">${esc([f.brand, f.quantity].filter(Boolean).join(' · '))}</p>
    <div class="amount"><input id="pkAmt" data-in="pkAmt" value="${esc(PK.amount)}" inputmode="decimal"><select data-in="pkUnit">${units.join('')}</select></div>
    <div class="pk-vals"><div class="big"><b>${num(v.kcal || 0)}</b><small>kcal</small></div>
      ${['c', 'p', 'f'].map(k => `<div class="mac-${k}"><b>${num(v[k] || 0, 1)} g</b><small>${esc(t('mac.' + k))}</small></div>`).join('')}</div>
    <div class="btns"><button class="btn-sm primary wide" data-act="pkAdd">${ICON.plus}${esc(PK.into ? t('rec.addTo') : t('pick.addTo', {meal: t('meal.' + PK.meal)}))}</button></div>
    ${f.recipe ? recipeIngredients(f) : ''}
    <table class="per100"><tr><th colspan="2">${esc(t('pick.per100'))}</th></tr>
      <tr><td>${esc(t('n.kcal'))}</td><td>${num(p.kcal)} kcal</td></tr><tr><td>${esc(t('mac.c'))}</td><td>${num(p.c, 1)} g</td></tr>
      ${p.sugar != null ? `<tr><td class="ind">${esc(t('n.sugarOf'))}</td><td>${num(p.sugar, 1)} g</td></tr>` : ''}
      <tr><td>${esc(t('mac.p'))}</td><td>${num(p.p, 1)} g</td></tr><tr><td>${esc(t('mac.f'))}</td><td>${num(p.f, 1)} g</td></tr>
      ${p.fiber != null ? `<tr><td>${esc(t('n.fiber'))}</td><td>${num(p.fiber, 1)} g</td></tr>` : ''}${p.salt != null ? `<tr><td>${esc(t('n.salt'))}</td><td>${num(p.salt, 2)} g</td></tr>` : ''}</table>
    <div class="btns">${f.key.startsWith('off:') ? `<button class="btn-sm" data-act="ownFrom">${ICON.star}${esc(t('pick.keep'))}</button><button class="btn-sm" data-act="offPage">${esc(t('pick.offPage'))}</button>` : ''}
      ${f.own ? `<button class="btn-sm" data-act="ownEdit" data-id="${esc(f.key.slice(4))}">${ICON.edit}${esc(t('a.edit'))}</button>` : ''}
      ${f.recipe && !PK.into ? `<button class="btn-sm" data-act="recEdit" data-id="${esc(f.key.slice(4))}">${ICON.edit}${esc(t('rec.edit'))}</button>` : ''}</div></div>`;
}
function gramsOf(f) {
  const a = parseNum(PK.amount);
  if (!isFinite(a) || a < 0) return NaN;
  return PK.unit === 'portion' && f.portion ? a * f.portion.g : a;
}
function selectFood(f) {
  PK.sel = f;
  const r = D.recent.find(x => x.key === f.key);
  if (r && r.unit === 'portion' && f.portion) { PK.unit = 'portion'; PK.amount = String(r.amount); }
  else if (r && r.unit === 'g') { PK.unit = 'g'; PK.amount = String(r.amount); }
  else if (f.portion) { PK.unit = 'portion'; PK.amount = '1'; }
  else { PK.unit = 'g'; PK.amount = '100'; }
  drawPicker();
  setTimeout(() => { const a = $('#pkAmt'); if (a) { a.focus(); a.select(); } }, 20);
}
ACT.pkSel = el => { const f = pickerItems()[Number(el.dataset.i)]; if (f) selectFood(f); };
ACT.pkTab = el => { PK.tab = el.dataset.tab; PK.sel = null; drawPicker(); if (PK.tab === 'online' && PK.q.trim() && PK.lastOnline !== PK.q.trim()) ACT.pkOnline(); };
INPUT.pkQ = el => {
  PK.q = el.value;
  if (PK.tab === 'quick') PK.tab = 'find';
  // A barcode (8–14 digits) is looked up right away.
  if (/^\d{8,14}$/.test(PK.q.trim())) { PK.tab = 'online'; ACT.pkOnline(); return; }
  $('#pkList').innerHTML = pickerList();
};
INPUT.pkMeal = el => { PK.meal = el.value; $('#modalTitle').textContent = pickerTitle(); $('#pkDetail').innerHTML = pickerDetail(); };
ACT.pkDone = () => closeModal();
INPUT.pkAmt = el => { PK.amount = el.value; const f = PK.sel; if (!f) return; const v = scaled(f.per100, gramsOf(f) || 0);
  const box = $('.pk-vals'); if (box) box.innerHTML = `<div class="big"><b>${num(v.kcal || 0)}</b><small>kcal</small></div>` + ['c', 'p', 'f'].map(k => `<div class="mac-${k}"><b>${num(v[k] || 0, 1)} g</b><small>${esc(t('mac.' + k))}</small></div>`).join(''); };
INPUT.pkUnit = el => {
  const f = PK.sel; if (!f) return;
  const g = gramsOf(f);
  PK.unit = el.value;
  if (isFinite(g)) PK.amount = PK.unit === 'portion' ? String(round1(g / f.portion.g)) : String(Math.round(g));
  $('#pkDetail').innerHTML = pickerDetail();
};
ACT.pkOnline = async () => {
  const q = PK.q.trim();
  if (!q) { PK.tab = 'online'; drawPicker(); $('#pkQ').focus(); return; }
  PK.tab = 'online'; PK.busy = true; PK.err = ''; PK.sel = null; drawPicker(true);
  const mine = PK;
  try {
    const r = invoke ? await invoke('food_search', {query: q, lang}) : [];
    if (PK !== mine) return;
    PK.online = r.map(fromOff); PK.lastOnline = q;
  } catch (e) {
    if (PK !== mine) return;
    const s = String(e);
    PK.err = s === 'offline' ? t('err.offline') : s === 'rate-limit' ? t('err.rateLimit') : s === 'barcode' ? t('err.barcode') : t('err.server', {e: s});
  }
  PK.busy = false; drawPicker(true);
  if (PK.online.length === 1 && /^\d+$/.test(q)) selectFood(PK.online[0]);
};
ACT.pkReload = async () => {
  const f = PK.sel; if (!f || !f.code || !invoke) return;
  try {
    const p = await invoke('food_product', {code: f.code, lang});
    if (p && p.per100) { const nf = fromOff(p); PK.online = PK.online.map(x => x.key === nf.key ? nf : x); selectFood(nf); }
    else toast(t('pick.stillNoValues'));
  } catch (e) { toast(String(e) === 'offline' ? t('err.offline') : String(e)); }
};
ACT.offPage = () => { if (PK && PK.sel && PK.sel.code) openUrl('https://world.openfoodfacts.org/product/' + PK.sel.code); };
ACT.pkAdd = () => {
  const f = PK.sel; if (!f || !f.per100) return;
  const g = gramsOf(f);
  if (!isFinite(g) || g <= 0) { toast(t('toast.amount')); $('#pkAmt').focus(); return; }
  const amount = PK.unit === 'portion' && f.portion ? `${num(parseNum(PK.amount), 1)} × ${f.portion.label}` : `${num(g)} g`;
  if (PK.into) addToRecipe(f, g, amount); else addEntry(PK.date, PK.meal, f, g, amount);
  const old = (D.recent.find(r => r.key === f.key) || {}).n || 0;
  D.recent = D.recent.filter(r => r.key !== f.key);
  D.recent.unshift({key: f.key, food: {...f, image: f.image || ''}, unit: PK.unit, amount: parseNum(PK.amount), n: old + 1, last: Date.now()});
  D.recent = D.recent.slice(0, 80);
  save();
  if (!PK.into) toast(t('toast.added', {name: f.name, meal: t('meal.' + PK.meal)}));
  PK.sel = null; PK.q = ''; PK.tab = 'find';
  drawPicker(); rerender();
  setTimeout(() => { const q = $('#pkQ'); if (q) q.focus(); }, 20);
};
function addEntry(date, meal, f, g, amount) {
  const v = scaled(f.per100, g);
  day(date, true).meals[meal].push({id: uid(), name: f.name, brand: f.brand || '', g: Math.round(g * 10) / 10, amount, ...v, per100: f.per100,
    portion: f.portion || null, ref: f.key});
}

/* Quick calories: just a number (and macros if known). */
function quickForm() {
  return `<form class="form quick" data-form="quick"><label>${esc(t('quick.name'))}<input name="name" placeholder="${esc(t('quick.namePh'))}"></label>
    <div class="grid4"><label>kcal<input name="kcal" inputmode="decimal" required></label><label>${esc(t('mac.c'))} (g)<input name="c" inputmode="decimal"></label>
    <label>${esc(t('mac.p'))} (g)<input name="p" inputmode="decimal"></label><label>${esc(t('mac.f'))} (g)<input name="f" inputmode="decimal"></label></div>
    <div class="btns"><button class="btn-sm primary" type="submit">${ICON.plus}${esc(t('pick.addTo', {meal: t('meal.' + PK.meal)}))}</button></div></form>`;
}
function submitQuick(form) {
  const v = k => { const x = parseNum(form.elements[k].value); return isFinite(x) && x >= 0 ? x : 0; };
  const kcal = parseNum(form.elements.kcal.value);
  if (!isFinite(kcal) || kcal < 0) { toast(t('toast.kcalNeeded')); return; }
  day(PK.date, true).meals[PK.meal].push({id: uid(), name: form.elements.name.value.trim() || t('quick.default'), brand: '', amount: '', kcal: Math.round(kcal), p: v('p'), c: v('c'), f: v('f'), ref: 'quick'});
  save(); toast(t('toast.added', {name: form.elements.name.value.trim() || t('quick.default'), meal: t('meal.' + PK.meal)}));
  form.reset(); rerender();
}

/* ================= Editing an entry ================= */
let EDIT = null;
ACT.editEntry = el => {
  const m = el.dataset.meal, e = day(UI.date).meals[m].find(x => x.id === el.dataset.id);
  if (!e) return;
  EDIT = {meal: m, id: e.id, to: m, unit: e.amount && e.amount.includes('×') && e.portion ? 'portion' : 'g'};
  const amt = EDIT.unit === 'portion' ? round1(e.g / e.portion.g) : e.g;
  const fields = e.per100
    ? `<div class="amount"><input name="amount" value="${esc(amt != null ? String(amt).replace('.', lang === 'de' ? ',' : '.') : '')}" inputmode="decimal" autofocus>
        <select name="unit">${opt('g', t('unit.g'), EDIT.unit)}${e.portion ? opt('portion', `${e.portion.label} (${num(e.portion.g)} g)`, EDIT.unit) : ''}</select></div>`
    : `<div class="grid4"><label>kcal<input name="kcal" value="${e.kcal}" autofocus></label><label>${esc(t('mac.c'))}<input name="c" value="${e.c || 0}"></label>
        <label>${esc(t('mac.p'))}<input name="p" value="${e.p || 0}"></label><label>${esc(t('mac.f'))}<input name="f" value="${e.f || 0}"></label></div>`;
  openModal(e.name, `<form class="form" data-form="entry">${fields}
    <label>${esc(t('edit.meal'))}<select name="meal">${MEALS.map(x => opt(x, t('meal.' + x), m)).join('')}</select></label>
    <div class="btns"><button class="btn-sm primary" type="submit">${esc(t('a.save'))}</button><button class="btn-sm danger" type="button" data-act="entryDelete">${ICON.trash}${esc(t('a.delete'))}</button></div></form>`,
  {onClose: () => { EDIT = null; }});
};
function submitEntry(form) {
  const d = day(UI.date, true), list = d.meals[EDIT.meal], i = list.findIndex(x => x.id === EDIT.id);
  if (i < 0) return closeModal();
  const e = list[i];
  if (e.per100) {
    const a = parseNum(form.elements.amount.value), unit = form.elements.unit.value;
    if (!isFinite(a) || a <= 0) { toast(t('toast.amount')); return; }
    const g = unit === 'portion' && e.portion ? a * e.portion.g : a;
    Object.assign(e, scaled(e.per100, g), {g: round1(g), amount: unit === 'portion' && e.portion ? `${num(a, 1)} × ${e.portion.label}` : `${num(g)} g`});
  } else {
    for (const k of ['kcal', 'p', 'c', 'f']) { const v = parseNum(form.elements[k].value); e[k] = isFinite(v) && v >= 0 ? (k === 'kcal' ? Math.round(v) : v) : 0; }
  }
  const to = form.elements.meal.value;
  if (to !== EDIT.meal) { list.splice(i, 1); d.meals[to].push(e); }
  save(); closeModal(); rerender();
}
ACT.entryDelete = () => { const ed = EDIT; closeModal(); ACT.delEntry({dataset: {meal: ed.meal, id: ed.id}}, {stopPropagation() {}}); };

/* ================= Own foods ================= */
function ownForm(f = {}) {
  const p = f.per100 || {}, por = f.portion || {};
  const n = k => p[k] != null ? esc(String(p[k])) : '';
  return `<form class="form" data-form="own"><input type="hidden" name="id" value="${esc(f.id || '')}">
    <label>${esc(t('own.name'))}<input name="name" value="${esc(f.name || '')}" required autofocus></label>
    <label>${esc(t('own.brand'))}<input name="brand" value="${esc(f.brand || '')}"></label>
    <h4>${esc(t('pick.per100'))}</h4>
    <div class="grid4"><label>kcal<input name="kcal" value="${n('kcal')}" required inputmode="decimal"></label><label>${esc(t('mac.c'))} (g)<input name="c" value="${n('c')}" inputmode="decimal"></label>
      <label>${esc(t('mac.p'))} (g)<input name="p" value="${n('p')}" inputmode="decimal"></label><label>${esc(t('mac.f'))} (g)<input name="f" value="${n('f')}" inputmode="decimal"></label>
      <label>${esc(t('n.sugarOf'))} (g)<input name="sugar" value="${n('sugar')}" inputmode="decimal"></label><label>${esc(t('n.fiber'))} (g)<input name="fiber" value="${n('fiber')}" inputmode="decimal"></label>
      <label>${esc(t('n.salt'))} (g)<input name="salt" value="${n('salt')}" inputmode="decimal"></label></div>
    <h4>${esc(t('own.portion'))}</h4>
    <div class="grid4"><label>${esc(t('own.portionName'))}<input name="plabel" value="${esc(por.label || '')}" placeholder="${esc(t('food.serving'))}"></label>
      <label>${esc(t('own.portionG'))}<input name="pg" value="${por.g || ''}" inputmode="decimal"></label></div>
    <div class="btns"><button class="btn-sm primary" type="submit">${esc(t('a.save'))}</button>${f.id ? `<button class="btn-sm danger" type="button" data-act="ownDelete" data-id="${esc(f.id)}">${ICON.trash}${esc(t('a.delete'))}</button>` : ''}</div></form>`;
}
/* The own-food form opens over the picker; closing it brings the picker back. */
let pickerBack = null;
function openOwn(f) {
  pickerBack = PK ? {...PK} : null;
  openModal(t(f && f.id ? 'own.edit' : 'own.new'), ownForm(f), {onClose: () => { if (pickerBack) { const b = pickerBack; pickerBack = null; reopenPicker(b); } }});
}
function reopenPicker(b) {
  PK = b;
  showPicker();
}
ACT.ownNew = () => openOwn({});
ACT.ownFrom = () => { const f = PK && PK.sel; if (f) openOwn({name: f.name, brand: f.brand, per100: f.per100, portion: f.portion}); };
ACT.ownEdit = el => { const f = D.foods.find(x => x.id === el.dataset.id); if (f) openOwn(f); };
ACT.ownDelete = el => {
  D.foods = D.foods.filter(x => x.id !== el.dataset.id);
  if (pickerBack) pickerBack.sel = null;
  save(); closeModal(); toast(t('toast.deleted'));
};
function submitOwn(form) {
  const v = k => { const x = parseNum(form.elements[k].value); return isFinite(x) && x >= 0 ? x : null; };
  const kcal = v('kcal'), name = form.elements.name.value.trim();
  if (!name || kcal == null) { toast(t('toast.kcalNeeded')); return; }
  const per100 = {kcal, p: v('p') || 0, c: v('c') || 0, f: v('f') || 0};
  for (const k of ['sugar', 'fiber', 'salt']) if (v(k) != null) per100[k] = v(k);
  const pg = v('pg');
  const f = {id: form.elements.id.value || uid(), name, brand: form.elements.brand.value.trim(), per100,
    portion: pg ? {label: form.elements.plabel.value.trim() || t('food.serving'), g: pg} : null};
  const i = D.foods.findIndex(x => x.id === f.id);
  if (i >= 0) D.foods[i] = f; else D.foods.unshift(f);
  save();
  if (pickerBack) { pickerBack.tab = 'own'; pickerBack.sel = fromOwn(f); }
  closeModal(); toast(t('toast.savedFood', {name}));
  if (PK && PK.sel) selectFood(PK.sel);
}

/* ================= Fasting ================= */
const FAST_PLANS = [12, 14, 16, 18, 20, 23];
function fastingCard() {
  const F = D.fasting, now = Date.now();
  if (!F.start) {
    const last = F.log[F.log.length - 1];
    return `<section class="card fasting"><header><h3>${esc(t('fast.title'))}</h3><span class="flex"></span>
      <select data-in="fastPlan">${FAST_PLANS.map(h => opt(h, `${h}:${24 - h}`, F.plan)).join('')}</select></header>
      <p class="hint">${esc(last ? t('fast.last', {h: num((last.end - last.start) / 3600000, 1), date: shortDate(ymd(new Date(last.end)))}) : t('fast.hint'))}</p>
      <div class="btns"><button class="btn-sm primary" data-act="fastStart">${ICON.play}${esc(t('fast.start'))}</button></div></section>`;
  }
  const goal = F.plan * 3600000, el = now - F.start;
  return `<section class="card fasting on"><header><h3>${esc(t('fast.running', {plan: `${F.plan}:${24 - F.plan}`}))}</h3></header>
    <div class="ring-wrap sm">${ring(el / goal, 96, 9, 'fast')}<div class="ring-txt"><b data-tick="fastEl">${duration(el)}</b><small>${esc(t('fast.of', {h: F.plan}))}</small></div></div>
    <p class="hint">${esc(t('fast.since', {time: timeOf(F.start)}))} · ${esc(t(el >= goal ? 'fast.reached' : 'fast.until', {time: timeOf(F.start + goal)}))}</p>
    <div class="btns"><button class="btn-sm primary" data-act="fastStop">${esc(t('fast.stop'))}</button><button class="btn-sm" data-act="fastCancel">${esc(t('a.cancel'))}</button></div></section>`;
}
INPUT.fastPlan = el => { D.fasting.plan = Number(el.value); save(); };
ACT.fastStart = () => { D.fasting.start = Date.now(); save(); rerender(); };
ACT.fastStop = () => {
  const F = D.fasting; if (!F.start) return;
  F.log.push({start: F.start, end: Date.now(), plan: F.plan}); F.log = F.log.slice(-200); F.start = null;
  save(); rerender(); toast(t('toast.fastDone', {h: num((F.log[F.log.length - 1].end - F.log[F.log.length - 1].start) / 3600000, 1)}));
};
ACT.fastCancel = () => { D.fasting.start = null; save(); rerender(); };
