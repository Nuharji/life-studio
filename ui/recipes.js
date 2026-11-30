/* Life Studio — recipes: own meals made of several ingredients (any food the picker finds, each in grams), split into
   servings. A recipe becomes a food like any other ({key: 'rec:<id>', per100, portion}), so the picker, the diary and
   editing an entry need nothing special: the values per 100 g come from the ingredients' sum over the recipe's weight
   (raw total, or the weight of the finished dish when it was weighed), a portion is that weight / servings.
   A recipe in the data: {id, name, servings, cooked (g or null), items: [{id, key, name, brand, g, amount, per100, portion}]}. */
'use strict';

const r2 = v => Math.round(v * 100) / 100;
/* The sums of a recipe's ingredients (all nutrients, unrounded) and its raw weight. */
function recipeTotals(r) {
  const tot = {kcal: 0, p: 0, c: 0, f: 0}, has = new Set(['kcal', 'p', 'c', 'f']);
  let raw = 0;
  for (const it of r.items || []) {
    const g = Number(it.g) || 0;
    raw += g;
    for (const k of NUTR) if (it.per100 && it.per100[k] != null) { tot[k] = (tot[k] || 0) + it.per100[k] * g / 100; has.add(k); }
  }
  return {tot, has, raw};
}
const recipeWeight = (r, raw) => Number(r.cooked) > 0 ? Number(r.cooked) : raw;
const recipeServings = r => Number(r.servings) > 0 ? Number(r.servings) : 1;
/* A recipe as a food for the picker. */
function recipeFood(r) {
  const {tot, has, raw} = recipeTotals(r), w = recipeWeight(r, raw), s = recipeServings(r);
  let per100 = null;
  if (w > 0 && r.items.length) { per100 = {}; for (const k of has) per100[k] = k === 'kcal' ? round1(tot[k] / w * 100) : r2(tot[k] / w * 100); }
  return {key: 'rec:' + r.id, name: r.name, brand: '', per100, portion: w > 0 ? {label: t('food.serving'), g: round1(w / s)} : null,
    recipe: true, items: r.items.length, servings: s};
}
const portionKcal = f => f.per100 && f.portion ? f.per100.kcal * f.portion.g / 100 : null;

/* ================= In the picker ================= */
function recipeRow(f, i) {
  const k = portionKcal(f);
  return `<button class="pk-row${PK.sel && PK.sel.key === f.key ? ' sel' : ''}" data-act="pkSel" data-i="${i}">
    <span class="pk-name">${esc(f.name)} <span class="tag">${esc(t('rec.tag'))}</span>
      <small>${esc(t('rec.meta', {n: f.items, s: num(f.servings, 1)}))}</small></span>
    <span class="pk-kcal">${k != null ? num(k) + ` <small>${esc(t('rec.kcalPortion'))}</small>` : `<small>${esc(t('pick.noValues'))}</small>`}</span></button>`;
}
function recipesHead() {
  // In recipe mode (adding ingredients) no second recipe can be started.
  return `<div class="pk-h">${esc(t('rec.hint'))}${PK.into ? '' : `<button class="btn-sm" data-act="recNew">${ICON.plus}${esc(t('rec.new'))}</button>`}</div>`
    + (D.recipes.length ? '' : `<div class="empty">${esc(t('rec.none'))}</div>`);
}
/* The ingredients under the amount in the picker's detail. */
function recipeIngredients(f) {
  const r = D.recipes.find(x => 'rec:' + x.id === f.key);
  if (!r) return '';
  return `<table class="per100"><tr><th colspan="2">${esc(t('rec.items'))} (${esc(t('rec.forAll', {s: num(recipeServings(r), 1)}))})</th></tr>
    ${r.items.map(it => `<tr><td>${esc(it.name)}</td><td>${esc(it.amount || num(it.g) + ' g')}</td></tr>`).join('')}</table>`;
}
function recipeEmptyDetail(f) {
  return `<div class="pk-food"><h3>${esc(f.name)}</h3><p class="hint">${esc(t('rec.empty'))}</p>
    <div class="btns"><button class="btn-sm" data-act="recEdit" data-id="${esc(f.key.slice(4))}">${ICON.edit}${esc(t('a.edit'))}</button></div></div>`;
}
ACT.recNew = () => { const back = {...PK}; PK = null; editRecipe({id: '', name: back.q.trim(), servings: 1, cooked: null, items: []}, back); };
ACT.recEdit = el => {
  const r = D.recipes.find(x => x.id === el.dataset.id); if (!r) return;
  const back = PK ? {...PK} : null; PK = null; editRecipe(r, back);
};
/* Saving a meal of the diary as a recipe (entries with values per 100 g; quick entries have none). */
ACT.recFromMeal = (el, e) => {
  if (e) e.stopPropagation();
  const list = day(UI.date).meals[el.dataset.meal], ok = list.filter(x => x.per100 && x.g > 0);
  if (!ok.length) { toast(t('rec.noneUsable')); return; }
  editRecipe({id: '', name: '', servings: 1, cooked: null, items: ok.map(x => ({id: uid(), key: x.ref || '', name: x.name, brand: x.brand || '',
    g: x.g, amount: x.amount || num(x.g) + ' g', per100: x.per100, portion: x.portion || null}))}, null);
  if (ok.length < list.length) toast(t('rec.skipped', {n: list.length - ok.length}));
};

/* ================= The recipe editor ================= */
let REC = null;   // {draft, back: the picker to return to (or null)}
function editRecipe(r, back) {
  REC = {draft: JSON.parse(JSON.stringify(r)), back};
  showRecipe();
}
function showRecipe() {
  const d = REC.draft;
  openModal(t(d.id ? 'rec.edit' : 'rec.new'), `<div class="form rec-ed">
    <label>${esc(t('rec.name'))}<input data-in="recName" value="${esc(d.name)}" placeholder="${esc(t('rec.namePh'))}" autofocus></label>
    <div class="grid4"><label>${esc(t('rec.servings'))}<input data-in="recServ" value="${esc(d.servings != null ? String(d.servings) : '')}" inputmode="decimal"></label>
      <label>${esc(t('rec.cooked'))}<input data-in="recCooked" value="${esc(d.cooked ? String(d.cooked) : '')}" placeholder="${esc(recipeTotals(d).raw ? num(recipeTotals(d).raw) + ' g' : '')}" inputmode="decimal" id="recCooked"></label></div>
    <p class="hint">${esc(t('rec.cookedHint'))}</p>
    <h4>${esc(t('rec.items'))}</h4>
    <div id="recItems">${recipeItems()}</div>
    <button class="pk-more" data-act="recAddItem">${ICON.plus}${esc(t('rec.addItem'))}</button>
    <div id="recSum">${recipeSum()}</div>
    <div class="btns"><button class="btn-sm primary" data-act="recSave">${esc(t('a.save'))}</button>
      ${d.id && D.recipes.some(x => x.id === d.id) ? `<button class="btn-sm danger" data-act="recDelete">${ICON.trash}${esc(t('a.delete'))}</button>` : ''}</div></div>`,
  {wide: true, onClose: recipeClosed});
}
function recipeClosed() { const b = REC && REC.back; REC = null; if (b) reopenPicker(b); }
function recipeItems() {
  const d = REC.draft;
  if (!d.items.length) return `<div class="e-empty">${esc(t('rec.noItems'))}</div>`;
  return d.items.map(it => `<div class="rec-item"><div class="e-main"><b>${esc(it.name)}</b>${it.brand ? `<small>${esc(it.brand)}</small>` : ''}</div>
    <label class="rec-g"><input data-in="recItemG" data-id="${esc(it.id)}" value="${esc(String(it.g).replace('.', lang === 'de' ? ',' : '.'))}" inputmode="decimal"> g</label>
    <span class="e-kcal" id="rk-${esc(it.id)}">${num(scaled(it.per100, Number(it.g) || 0).kcal || 0)}<small> kcal</small></span>
    <button class="ibtn sm" data-act="recItemDel" data-id="${esc(it.id)}" title="${esc(t('a.delete'))}">${ICON.x}</button></div>`).join('');
}
function recipeSum() {
  const d = REC.draft, f = recipeFood(d), {tot, raw} = recipeTotals(d);
  const cooked = $('#recCooked'); if (cooked) cooked.placeholder = raw ? num(raw) + ' g' : '';
  if (!f.per100) return '';
  const v = scaled(f.per100, f.portion.g);
  return `<div class="rec-sum"><div class="hint">${esc(t('rec.total'))}: <b>${num(tot.kcal)} kcal</b> · ${num(recipeWeight(d, raw))} g</div>
    <h4>${esc(t('rec.perPortion', {g: num(f.portion.g)}))}</h4>
    <div class="pk-vals"><div class="big"><b>${num(v.kcal || 0)}</b><small>kcal</small></div>
      ${['c', 'p', 'f'].map(k => `<div class="mac-${k}"><b>${num(v[k] || 0, 1)} g</b><small>${esc(t('mac.' + k))}</small></div>`).join('')}</div></div>`;
}
const recRedraw = () => { $('#recItems').innerHTML = recipeItems(); $('#recSum').innerHTML = recipeSum(); };
INPUT.recName = el => { REC.draft.name = el.value; };
INPUT.recServ = el => { REC.draft.servings = parseNum(el.value); $('#recSum').innerHTML = recipeSum(); };
INPUT.recCooked = el => { const v = parseNum(el.value); REC.draft.cooked = isFinite(v) && v > 0 ? v : null; $('#recSum').innerHTML = recipeSum(); };
INPUT.recItemG = el => {
  const it = REC.draft.items.find(x => x.id === el.dataset.id); if (!it) return;
  const g = parseNum(el.value);
  it.g = isFinite(g) && g >= 0 ? g : 0; it.amount = num(it.g) + ' g';
  const k = document.getElementById('rk-' + it.id); if (k) k.innerHTML = `${num(scaled(it.per100, it.g).kcal || 0)}<small> kcal</small>`;
  $('#recSum').innerHTML = recipeSum();
};
ACT.recItemDel = el => { REC.draft.items = REC.draft.items.filter(x => x.id !== el.dataset.id); recRedraw(); };
/* Adding ingredients: the food picker in „recipe mode“ — every pick goes into the draft; closing it comes back here. */
ACT.recAddItem = () => openPicker(REC.back ? REC.back.meal : defaultMeal(), 'find', REC.draft);
function addToRecipe(f, g, amount) {
  PK.into.items.push({id: uid(), key: f.key, name: f.name, brand: f.brand || '', g: round1(g), amount, per100: f.per100, portion: f.portion || null});
  toast(t('rec.itemAdded', {name: f.name}));
}
ACT.recSave = () => {
  const d = REC.draft;
  d.name = d.name.trim();
  if (!d.name) { toast(t('toast.nameNeeded')); $('[data-in="recName"]').focus(); return; }
  if (!(d.servings > 0)) { toast(t('rec.servingsNeeded')); $('[data-in="recServ"]').focus(); return; }
  d.items = d.items.filter(x => x.g > 0);
  if (!d.items.length) { toast(t('rec.itemsNeeded')); return; }
  if (!d.id) d.id = uid();
  const i = D.recipes.findIndex(x => x.id === d.id);
  if (i >= 0) D.recipes[i] = d; else D.recipes.unshift(d);
  save();
  if (REC.back) { REC.back.tab = 'recipes'; REC.back.q = ''; REC.back.sel = recipeFood(d); }
  closeModal(); toast(t('rec.saved', {name: d.name}));
  if (PK && PK.sel) selectFood(PK.sel);
};
ACT.recDelete = () => {
  const id = REC.draft.id, i = D.recipes.findIndex(x => x.id === id);
  if (i < 0) return;
  const [gone] = D.recipes.splice(i, 1);
  if (REC.back) REC.back.sel = null;
  save(); closeModal();
  undoToast(t('toast.removed', {name: gone.name}), () => { D.recipes.splice(i, 0, gone); save(); if (PK) drawPicker(); });
  if (PK) drawPicker();
};
