// ui.js — peças de interface reutilizáveis: cabeçalhos, listas, barras, folhas (diálogos) e avisos.

import { $, esc, eur, norm, dayLabel, today } from './util.js';
import { isExpense, sortRecent } from './calc.js';
import { S, rerender, snapshot, restoreSnapshot, save } from './store.js';
import { glyph, bubble } from './icons.js';

/* ---------- Ícones das categorias ---------- */

export const catSaved = c => (c ? { i: c.i, col: c.col } : {});
export const incSaved = name => (S.cfg.incLook && S.cfg.incLook[name]) || {};
export const luxSaved = l => ({ i: (l && l.i) || 'bag', col: l && l.col != null ? l.col : 11 });

/** Círculo do ícone de uma categoria de despesa. */
export const catIcon = (c, size) => bubble(c ? c.n : '', catSaved(c), size);
/** Círculo do ícone de uma categoria de receita. */
export const incIcon = (name, size) => bubble(name || 'Outros', incSaved(name), size);

/* ---------- Cabeçalhos e controlos ---------- */

/** Barra do topo. back: mostra a seta de voltar. right: botões à direita. */
export const appbar = (title, { back = false, right = '' } = {}) => `<header class="appbar">
  ${back ? `<button class="icon-btn" data-a="back" aria-label="Voltar">${glyph('back')}</button>` : ''}
  <h1>${esc(title)}</h1>${right}</header>`;

export const searchBtn = `<button class="icon-btn" data-a="find" aria-label="Pesquisar">${glyph('search')}</button>`;

/** ‹ título › para andar entre meses, anos ou dias. */
export const periodNav = (label, prev, next, action = 'step') => `<div class="period">
  <button class="icon-btn ghost" data-a="${action}" data-v="${prev}" aria-label="Anterior">${glyph('left')}</button>
  <h2>${esc(label)}</h2>
  <button class="icon-btn ghost" data-a="${action}" data-v="${next}" aria-label="Seguinte">${glyph('right')}</button></div>`;

/** Botões de escolha única (ex.: Mês | Ano). */
export const segButtons = (action, options, current, cls = '') => `<div class="seg${cls ? ' ' + cls : ''}" role="group">${options.map(([v, l]) =>
  `<button type="button" data-a="${action}" data-v="${esc(v)}" aria-pressed="${v === current}">${esc(l)}</button>`).join('')}</div>`;

/** Barra de progresso com "X de Y". Laranja aos 80%, vermelha quando passa. */
export function progress(spent, max, { text = true } = {}) {
  const over = max && spent > max + 0.005, warn = max && !over && spent >= max * 0.8;
  const pct = max ? Math.min(100, (spent / max) * 100) : 0;
  const t = !text ? '' : max
    ? `<span class="pinfo"><span>${eur(spent)} de ${eur(max)}</span>${over ? `<b class="neg">+${eur(spent - max)}</b>` : `<span class="mut">sobram ${eur(max - spent)}</span>`}</span>`
    : `<span class="pinfo"><span>${eur(spent)}</span></span>`;
  return `<span class="bar${over ? ' over' : warn ? ' warn' : ''}"><i style="width:${pct}%"></i></span>${t}`;
}

/* ---------- Lista de movimentos ---------- */

function entryLook(e, cats, lux) {
  if (e.k === 'tr') return { name: 'Transferência', html: bubble('t', { i: 'transfer', col: 13 }) };
  if (e.k === 'fat') return { name: 'Pagamento do cartão', html: bubble('c', { i: 'card', col: 12 }) };
  if (e.k === 'aj') return { name: 'Ajuste de saldo', html: bubble('a', { i: 'wallet', col: 13 }) };
  if (e.k === 'dv') return { name: 'Acerto de contas', html: bubble('p', { i: 'users', col: 6 }) };
  if (e.k === 'rec') return { name: e.ic || 'Receita', html: incIcon(e.ic) };
  const l = lux.get(e.l), c = cats.get(e.c);
  if (l) return { name: l.n, html: c ? catIcon(c) : bubble(l.n, luxSaved(l)) };
  return { name: c ? c.n : '', html: c ? catIcon(c) : bubble(e.t) };
}

function entryRow(e, cats, lux) {
  const { name, html } = entryLook(e, cats, lux);
  const meta = [];
  if (e.k === 'tr') meta.push(`${esc(e.acc)} → ${esc(e.to)}`);
  else {
    if (name && norm(name) !== norm(e.t)) meta.push(esc(name));
    meta.push(e.pp ? `<span class="spl">Pago por ${esc(e.pp)}</span>` : e.k === 'card' ? '<span class="cc">Cartão</span>' : esc(e.acc || ''));
  }
  // Dividida: mostra o total que pagaste e quem te deve o resto (o valor à direita é a tua parte).
  if (Array.isArray(e.sp) && e.sp.length) meta.push(`<span class="spl">de ${eur(e.vt != null ? e.vt : e.v)} · ${e.sp.map(s => esc(s.p)).join(', ')}</span>`);
  if (Array.isArray(e.tg) && e.tg.length) meta.push(e.tg.map(t => `<span class="ttag">#${esc(t)}</span>`).join(' '));
  const sign = e.k === 'rec' ? '+' : e.k === 'tr' ? '' : e.k === 'aj' || e.k === 'dv' ? (e.sg === '-' ? '−' : '+') : '−';
  const cls = e.k === 'rec' ? ' pos' : e.k === 'tr' || e.k === 'aj' || e.k === 'dv' ? ' mut' : '';
  return `<button class="item" data-a="edit" data-v="${esc(e.id)}">${html}
    <span class="txt"><span class="t">${esc(e.t)}</span><span class="mut">${meta.filter(Boolean).join(' · ')}</span></span>
    <span class="amt${cls}">${sign}${eur(e.v)}</span></button>`;
}

/** Lista agrupada por dia, com o total gasto em cada dia. */
export function entryList(cfg, list, { limit = Infinity, empty = 'Sem movimentos' } = {}) {
  if (!list.length) return `<p class="empty">${empty}</p>`;
  const cats = new Map(cfg.cats.map(c => [c.id, c])), lux = new Map(cfg.lux.map(l => [l.id, l]));
  const perDay = new Map();
  for (const e of list) if (isExpense(e)) perDay.set(e.d, (perDay.get(e.d) || 0) + e.v);
  const t = today();
  let h = '<div class="box list">', day = '';
  for (const e of sortRecent(list).slice(0, limit)) {
    if (e.d !== day) {
      day = e.d;
      const out = perDay.get(day);
      h += `<div class="day"><span>${dayLabel(day, t)}</span>${out ? `<span>−${eur(out)}</span>` : ''}</div>`;
    }
    h += entryRow(e, cats, lux);
  }
  return h + '</div>';
}

/* ---------- Avisos curtos (toast) ---------- */

let toastTimer = 0;
export function toast(msg, action) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button">${esc(action.label)}</button>` : ''}`;
  const hide = () => t.classList.remove('show');
  if (action) t.querySelector('button').onclick = () => { hide(); action.fn(); };
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hide, action ? 6000 : 2500);
}

/** Faz uma alteração que pode ser anulada durante alguns segundos. */
export function withUndo(msg, change) {
  const before = snapshot();
  change();
  save();
  rerender();
  toast(msg, { label: 'Anular', fn: () => { restoreSnapshot(before); rerender(); toast('Anulado'); } });
}

/* ---------- Tema escuro / claro ---------- */

const THEME_KEY = 'orc-tema';
export const themePref = () => localStorage.getItem(THEME_KEY) || 'dark';

export function applyTheme() {
  const pref = themePref();
  const dark = pref === 'dark' || (pref === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = dark ? '#0b0c11' : '#f4f4f8';
}

export function setTheme(v) {
  localStorage.setItem(THEME_KEY, v);
  applyTheme();
}

/* ---------- Folhas (diálogos que sobem do fundo) ---------- */

/** Devolve KEEP num botão de uma folha para não a fechar (porque abriu outra no lugar). */
export const KEEP = Symbol('keep');

function optionsHTML(opts, value) {
  const one = ([v, l]) => `<option value="${esc(v)}"${String(v) === String(value) ? ' selected' : ''}>${esc(l)}</option>`;
  return opts.map(o => (o.group ? `<optgroup label="${esc(o.group)}">${o.items.map(one).join('')}</optgroup>` : one(o))).join('');
}

function fieldHTML(f) {
  const id = 'f_' + f.k, v = f.v ?? '';
  const ph = f.ph ? ` placeholder="${esc(f.ph)}"` : '';
  const auto = f.autofocus ? ' autofocus' : '';
  let input;
  if (f.type === 'segment') {
    input = `<div class="seg" role="radiogroup" aria-label="${esc(f.l)}">${f.o.map(([val, l]) =>
      `<label><input type="radio" name="${id}" value="${esc(val)}"${String(val) === String(v) ? ' checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div>`;
    return `<div class="f" data-f="${f.k}"><span class="fl">${esc(f.l)}</span>${input}</div>`;
  }
  if (f.type === 'select') input = `<select id="${id}">${optionsHTML(f.o, v)}</select>`;
  else if (f.type === 'money') input = `<input id="${id}" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="${esc(f.ph || '0,00')}" value="${esc(v)}"${auto}>`;
  else if (f.type === 'date') input = `<input id="${id}" type="date" value="${esc(v)}">`;
  else if (f.type === 'pin') input = `<input id="${id}" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="off"${auto}>`;
  else if (f.type === 'int') input = `<input id="${id}" inputmode="numeric" autocomplete="off" value="${esc(v)}"${auto}>`;
  else if (f.type === 'textarea') input = `<textarea id="${id}" rows="${f.rows || 6}"${ph}>${esc(v)}</textarea>`;
  else if (f.list && f.list.length) input = `<input id="${id}" autocomplete="off" list="${id}_l" value="${esc(v)}"${ph}${auto}>
    <datalist id="${id}_l">${f.list.map(x => `<option value="${esc(x)}"></option>`).join('')}</datalist>`;
  else input = `<input id="${id}" autocomplete="off" value="${esc(v)}"${ph}${auto}>`;
  return `<div class="f${f.type === 'money' ? ' money' : ''}" data-f="${f.k}"><label class="fl" for="${id}">${esc(f.l)}</label>${input}</div>`;
}

/**
 * Abre uma folha com campos.
 *  fields: [{ k, l: rótulo, type: text|money|int|date|select|segment|textarea, v, o: opções, show: valores => bool }]
 *  onSubmit(valores): devolve texto (erro a mostrar) ou false para não fechar.
 *  buttons: [{ label, cls, onClick(valores) }] botões extra (ex.: Apagar).
 *  mount(form): para ligar comportamentos especiais depois de abrir.
 *  full: ocupa o ecrã todo (registar movimentos).
 */
export function sheet({ title, icon: ico = '', body = '', fields = [], after = '', submit = 'Guardar', onSubmit, buttons = [], mount, full = false }) {
  const d = $('#dlg');
  d.classList.toggle('full', full);
  d.innerHTML = `<form method="dialog" novalidate>
    <div class="sheet-h">${ico}<h2>${esc(title)}</h2><button type="button" class="icon-btn ghost" data-close aria-label="Fechar">${glyph('close')}</button></div>
    <div class="sheet-b">${body}${fields.map(fieldHTML).join('')}${after}
    <p class="err" role="alert" hidden></p></div>
    ${buttons.length || onSubmit ? `<div class="actions">${buttons.map((b, i) => `<button type="button" class="${b.cls || ''}" data-extra="${i}">${esc(b.label)}</button>`).join('')}${onSubmit ? `<button class="pri" type="submit">${esc(submit)}</button>` : ''}</div>` : ''}
  </form>`;
  const form = d.querySelector('form');
  const read = () => {
    const r = {};
    for (const f of fields) {
      if (f.type === 'segment') { const c = form.querySelector(`input[name="f_${f.k}"]:checked`); r[f.k] = c ? c.value : ''; }
      else r[f.k] = form.querySelector('#f_' + f.k).value;
    }
    return r;
  };
  const refresh = () => { const r = read(); for (const f of fields) if (f.show) form.querySelector(`[data-f="${f.k}"]`).hidden = !f.show(r); };
  const fail = msg => { const p = form.querySelector('.err'); p.textContent = msg; p.hidden = false; };
  const finish = res => {
    if (res === KEEP) return; // a ação abriu outra folha no lugar desta
    if (res === false || typeof res === 'string') return fail(res || 'Verifica os campos.');
    d.close();
    rerender();
  };
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  refresh();
  form.addEventListener('submit', ev => { ev.preventDefault(); if (onSubmit) finish(onSubmit(read())); });
  form.querySelector('[data-close]').onclick = () => d.close();
  buttons.forEach((b, i) => { form.querySelector(`[data-extra="${i}"]`).onclick = () => finish(b.onClick(read())); });
  d.onclick = ev => { if (ev.target === d) d.close(); }; // tocar fora fecha
  if (!d.open) d.showModal();
  if (mount) mount(form, fail);
  const first = form.querySelector('[autofocus]');
  if (first) first.focus();
  return form;
}

/** Pergunta de confirmação. Devolve uma Promise<boolean>. */
export function confirmSheet({ title, text, ok = 'Confirmar', danger = false }) {
  return new Promise(resolve => {
    let answered = false;
    const d = $('#dlg');
    sheet({
      title, body: `<p class="mut">${text}</p>`, buttons: [{ label: 'Cancelar', onClick: () => { answered = true; resolve(false); } }],
      submit: ok, onSubmit: () => { answered = true; resolve(true); },
      mount: form => { if (danger) form.querySelector('[type=submit]').classList.add('danger'); },
    });
    d.addEventListener('close', () => { if (!answered) resolve(false); }, { once: true });
  });
}
