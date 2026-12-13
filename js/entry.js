// entry.js — ecrã para registar ou editar um movimento (despesa, receita ou transferência).

import { S, V, entries, addEntry, replaceEntry, removeEntry, snapshot, restoreSnapshot, rerender } from './store.js';
import { esc, eur, uid, today, addDays, fmtDate, parseMoney, moneyInput } from './util.js';
import { usage, balances, lastOfCat, frequentEntries, cardRoom, tagList, cleanTag } from './calc.js';
import { norm } from './util.js';
import { sheet, toast, withUndo, catIcon, incIcon, luxSaved } from './ui.js';
import { glyph, bubble } from './icons.js';

const TOP = 7; // categorias mostradas antes de "Mais"

/** Quanto ainda podes usar no cartão (só se tiver limite). */
function cardFree() {
  const r = cardRoom(S.cfg, entries());
  if (!r) return '';
  return r.free < -0.004 ? `<small class="cfree neg">Limite ultrapassado em ${eur(-r.free)}</small>`
    : `<small class="cfree${r.pct >= 80 ? ' warn' : ''}">Disponível ${eur(r.free)}</small>`;
}

/** Conta usada na despesa mais recente (para vir já escolhida). */
function lastAccount(all, accs) {
  let best = null;
  for (const e of all) if (e.k === 'conta' && e.acc && (!best || e.d >= best.d)) best = e;
  return best && accs.some(a => a.n === best.acc) ? best.acc : accs[0].n;
}

const incNames = all => [...new Set([...S.cfg.inc, ...all.map(e => e.ic).filter(Boolean)])];

/**
 * Abre o ecrã de registo.
 *  e: movimento a editar · kind: 'desp' | 'rec' | 'tr' · cat: categoria já escolhida · lux: compra já escolhida
 */
export function entrySheet({ e = null, kind = 'desp', cat = '', lux = '', acc = '' } = {}) {
  const cfg = S.cfg, all = entries();
  const bals = balances(cfg, all);
  const cash = cfg.accs.filter(a => !a.inv), inv = cfg.accs.filter(a => a.inv);
  const from = lastOf => (lastOf && cfg.accs.some(a => a.n === lastOf.acc) ? lastOf : null);
  const lastCat = cat ? from(lastOfCat(all, cat)) : null;

  const st = {
    tab: e ? (e.k === 'rec' ? 'rec' : e.k === 'tr' ? 'tr' : 'desp') : kind,
    pay: e ? (e.k === 'card' ? 'card' : 'conta') : lastCat && lastCat.k === 'card' ? 'card' : 'conta',
    c: e ? e.c || '' : cat,
    l: e ? e.l || '' : lux,
    ic: e ? e.ic || '' : '',
    acc: e && e.acc ? e.acc : acc && cfg.accs.some(a => a.n === acc) ? acc : lastCat ? lastCat.acc : lastAccount(all, cash.length ? cash : cfg.accs),
    to: e && e.to ? e.to : '',
    d: e ? e.d : today(),
    all: false,
    touched: !!e,
    tg: e && Array.isArray(e.tg) ? [...e.tg] : [],
  };
  // Etiquetas: as 8 usadas mais recentemente aparecem prontas a tocar; as escolhidas ficam sempre à vista.
  const recentTags = tagList(all).slice(0, 8).map(x => x.t);
  const hasSel = t => st.tg.some(x => norm(x) === norm(t));
  const addTag = raw => { const t = cleanTag(raw); if (t && !hasSel(t)) st.tg.push(t); };
  const tagsHTML = () => {
    const shown = [...st.tg, ...recentTags.filter(t => !hasSel(t))];
    return `${shown.map(t => `<button type="button" class="tchip" data-tg="${esc(t)}" aria-pressed="${hasSel(t)}">#${esc(t)}</button>`).join('')}
      <label class="tadd">${glyph('tag')}<input id="e_tg" autocomplete="off" enterkeyhint="done" placeholder="Etiqueta (ex.: férias)" aria-label="Nova etiqueta"></label>`;
  };
  if (!st.to) st.to = (cfg.accs.find(a => a.n !== st.acc) || cfg.accs[0]).n;
  const autoText = () => {
    if (!e) return '';
    if (e.k === 'tr') return e.t === `${e.acc} → ${e.to}` ? '' : e.t;
    const c = cfg.cats.find(x => x.id === e.c), l = cfg.lux.find(x => x.id === e.l);
    const name = e.k === 'rec' ? e.ic : (l || c || {}).n;
    return e.t === name ? '' : e.t;
  };

  const balOf = n => { const b = bals.find(x => x.n === n); return b ? b.bal : 0; };
  const accOptions = (sel, withInv) => {
    const one = a => `<option value="${esc(a.n)}"${a.n === sel ? ' selected' : ''}>${esc(a.n)} · ${eur(balOf(a.n))}</option>`;
    const list = cash.map(one).join('');
    return withInv && inv.length ? `${list}<optgroup label="Investimentos">${inv.map(one).join('')}</optgroup>` : list + inv.map(one).join('');
  };

  const catBtn = (attr, id, html, name, on) =>
    `<button type="button" class="cbtn" ${attr}="${esc(id)}" aria-pressed="${on}">${html}<span>${esc(name)}</span></button>`;

  function grid() {
    if (st.tab === 'rec') {
      return `<div class="cgrid">${incNames(all).map(n => catBtn('data-ic', n, incIcon(n, 'lg'), n, st.ic === n)).join('')}</div>`;
    }
    const count = usage(all);
    const byUse = [...cfg.cats].sort((a, b) => (count[b.id] || 0) - (count[a.id] || 0));
    let shown = byUse.slice(0, TOP);
    const sel = cfg.cats.find(c => c.id === st.c);
    if (sel && !shown.includes(sel)) shown = [...shown.slice(0, TOP - 1), sel];
    const btn = c => catBtn('data-c', c.id, catIcon(c, 'lg'), c.n, st.c === c.id && !st.l);
    if (!st.all) {
      const selLux = cfg.lux.find(l => l.id === st.l);
      return `<div class="cgrid">${shown.map(btn).join('')}${selLux ? catBtn('data-l', selLux.id, bubble(selLux.n, luxSaved(selLux), 'lg'), selLux.n, true) : ''}
        <button type="button" class="cbtn" data-more="1">${bubble('Mais', { i: 'dots', col: 13 }, 'lg')}<span>Mais</span></button></div>`;
    }
    const alpha = [...cfg.cats].sort((a, b) => a.n.localeCompare(b.n, 'pt'));
    return `<div class="cgrid">${alpha.map(btn).join('')}</div>`
      + (cfg.lux.length ? `<p class="fl">Compras</p><div class="cgrid">${cfg.lux.map(l => catBtn('data-l', l.id, bubble(l.n, luxSaved(l), 'lg'), l.n, st.l === l.id)).join('')}</div>` : '');
  }

  function dates() {
    const t = today(), days = [[t, 'Hoje'], [addDays(t, -1), 'Ontem'], [addDays(t, -2), 'Anteontem']];
    const other = !days.some(([d]) => d === st.d);
    return `<div class="dchips">${days.map(([d, l]) => `<button type="button" class="chip" data-d="${d}" aria-pressed="${st.d === d}"><b>${fmtDate(d).slice(0, 5)}</b>${l}</button>`).join('')}
      <label class="chip cal" aria-pressed="${other}">${glyph('calendar')}<b>${other ? fmtDate(st.d).slice(0, 5) : 'Outro'}</b><input type="date" id="e_date" value="${esc(st.d)}" aria-label="Escolher data"></label></div>`;
  }

  function dyn() {
    if (st.tab === 'tr') {
      return `<div class="erow two">
          <label class="sel"><span class="fl">Sai de</span><select id="e_acc">${accOptions(st.acc, true)}</select></label>
          <label class="sel"><span class="fl">Entra em</span><select id="e_to">${accOptions(st.to, true)}</select></label></div>` + dates();
    }
    const pay = st.tab === 'desp'
      ? `<div class="seg mini" role="group" aria-label="Pago com">${[['conta', 'Conta'], ['card', 'Cartão']].map(([v, l]) =>
        `<button type="button" data-pay="${v}" aria-pressed="${st.pay === v}">${l}</button>`).join('')}</div>` : '';
    const accSel = st.tab === 'desp' && st.pay === 'card'
      ? `<div class="sel card-note"><span class="fl">Conta</span><b class="cc">Cartão de crédito</b>${cardFree()}</div>`
      : `<label class="sel"><span class="fl">Conta</span><select id="e_acc">${accOptions(st.acc)}</select></label>`;
    return `<div class="erow">${accSel}${pay}</div><p class="fl">Categoria</p>${grid()}${dates()}`;
  }

  // Registos rápidos: as despesas que repetes, gravadas com um toque.
  const quick = e ? [] : frequentEntries(all, today()).filter(q => cfg.cats.some(c => c.id === q.c) && cfg.accs.some(a => a.n === q.acc));
  const quickRow = () => (st.tab === 'desp' && quick.length
    ? `<div class="qrow" role="group" aria-label="Registos rápidos">${quick.map((q, i) => {
      const c = cfg.cats.find(x => x.id === q.c);
      return `<button type="button" class="qchip" data-q="${i}">${catIcon(c, 'sm')}<span><b>${esc(q.t)}</b>${eur(q.v)}${q.k === 'card' ? ' · cartão' : ''}</span></button>`;
    }).join('')}</div>` : '');

  const tabs = [['desp', 'Despesa'], ['rec', 'Receita'], ['tr', 'Transferência']];
  const body = `<div class="seg kinds" role="group">${tabs.map(([v, l]) => `<button type="button" data-tab="${v}" aria-pressed="${st.tab === v}">${l}</button>`).join('')}</div>
    <div id="e_quick">${quickRow()}</div>
    <label class="amount"><input id="e_v" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0,00" value="${e ? esc(moneyInput(e.v)) : ''}" aria-label="Valor"><span>€</span></label>
    <div id="e_dyn">${dyn()}</div>
    <label class="note">${glyph('pencil')}<input id="e_t" autocomplete="off" placeholder="Nota (opcional)" value="${esc(autoText())}" aria-label="Nota"></label>
    <div class="tagrow" id="e_tags" role="group" aria-label="Etiquetas">${tagsHTML()}</div>`;

  const buttons = e ? [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Movimento apagado', () => removeEntry(e.id)); } }] : [];

  sheet({
    title: e ? 'Editar movimento' : 'Novo movimento',
    full: true, body, buttons,
    submit: e ? 'Guardar' : 'Adicionar',
    mount(form) {
      // Nas Compras, a nota é a descrição da peça (ex.: "Sapatilhas", "Relógio").
      const notePh = () => { form.querySelector('#e_t').placeholder = st.l && st.tab === 'desp' ? 'Descrição (ex.: sapatilhas)' : 'Nota (opcional)'; };
      const redraw = () => { form.querySelector('#e_dyn').innerHTML = dyn(); form.querySelector('#e_quick').innerHTML = quickRow(); notePh(); };
      notePh();
      const redrawTags = (focus = false) => {
        form.querySelector('#e_tags').innerHTML = tagsHTML();
        if (focus) form.querySelector('#e_tg').focus();
      };
      // Enter (ou vírgula) na caixa das etiquetas acrescenta a etiqueta, sem gravar o movimento.
      form.addEventListener('keydown', ev => {
        if (ev.target.id !== 'e_tg' || (ev.key !== 'Enter' && ev.key !== ',')) return;
        ev.preventDefault();
        addTag(ev.target.value);
        redrawTags(true);
      });
      form.addEventListener('click', ev => {
        const b = ev.target.closest('button');
        if (!b) return;
        const ds = b.dataset;
        if (ds.tg !== undefined) {
          if (hasSel(ds.tg)) st.tg = st.tg.filter(x => norm(x) !== norm(ds.tg)); else addTag(ds.tg);
          redrawTags();
          return;
        }
        if (ds.q) {
          const q = quick[+ds.q], before = snapshot();
          const ent = { id: uid(), d: st.d, v: q.v, t: q.t, k: q.k, acc: q.acc, c: q.c };
          V.month = addEntry(ent);
          form.closest('dialog').close();
          rerender();
          toast(`${ent.t} · ${eur(ent.v)}`, { label: 'Anular', fn: () => { restoreSnapshot(before); rerender(); toast('Anulado'); } });
          return;
        }
        if (ds.tab) {
          st.tab = ds.tab;
          form.querySelectorAll('[data-tab]').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        } else if (ds.pay) st.pay = ds.pay;
        else if (ds.c) {
          st.c = ds.c; st.l = '';
          const last = !st.touched && from(lastOfCat(all, ds.c));
          if (last) { st.acc = last.acc; st.pay = last.k === 'card' ? 'card' : 'conta'; }
        } else if (ds.l) { st.l = ds.l; st.c = ''; }
        else if (ds.ic) st.ic = ds.ic;
        else if (ds.more) st.all = true;
        else if (ds.d) st.d = ds.d;
        else return;
        redraw();
      });
      form.addEventListener('change', ev => {
        const t = ev.target;
        if (t.id === 'e_acc') { st.acc = t.value; st.touched = true; }
        else if (t.id === 'e_to') st.to = t.value;
        else if (t.id === 'e_date' && t.value) { st.d = t.value; redraw(); }
      });
      if (!e) form.querySelector('#e_v').focus();
    },
    onSubmit() {
      const v = parseMoney(document.getElementById('e_v').value);
      if (Number.isNaN(v) || v <= 0) return 'Escreve o valor, por exemplo 12,50.';
      const note = document.getElementById('e_t').value.trim();
      addTag(document.getElementById('e_tg').value); // escrita mas sem Enter: conta na mesma
      const ent = { id: e ? e.id : uid(), d: st.d, v };
      if (e && e.r) ent.r = e.r;
      if (st.tg.length) ent.tg = [...st.tg];
      if (st.tab === 'desp') {
        const c = cfg.cats.find(x => x.id === st.c), l = cfg.lux.find(x => x.id === st.l);
        if (!c && !l) return 'Escolhe a categoria.';
        Object.assign(ent, { t: note || (l || c).n, k: st.pay, acc: st.acc });
        if (l) ent.l = l.id; else ent.c = c.id;
      } else if (st.tab === 'rec') {
        if (!st.ic) return 'Escolhe a categoria da receita.';
        Object.assign(ent, { t: note || st.ic, k: 'rec', acc: st.acc, ic: st.ic });
      } else {
        if (st.acc === st.to) return 'Escolhe contas diferentes.';
        Object.assign(ent, { t: note || `${st.acc} → ${st.to}`, k: 'tr', acc: st.acc, to: st.to });
      }
      const before = snapshot();
      V.month = e ? replaceEntry(e.id, ent) : addEntry(ent);
      toast(e ? 'Alterações guardadas' : `${ent.t} · ${eur(ent.v)}`, { label: 'Anular', fn: () => { restoreSnapshot(before); rerender(); toast('Anulado'); } });
    },
  });
}
