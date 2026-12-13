// entry.js — ecrã para registar ou editar um movimento (despesa, receita ou transferência).

import { S, V, entries, addEntry, replaceEntry, removeEntry, snapshot, restoreSnapshot, rerender } from './store.js';
import { esc, eur, uid, today, addDays, fmtDate, parseMoney, moneyInput } from './util.js';
import { usage, balances, lastOfCat, frequentEntries, cardRoom, tagList, cleanTag, peopleBalances, paidV, luxInYear } from './calc.js';
import { norm, round2 } from './util.js';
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
    // Dividir: '' não dividida · 'sp' pagaste e outros devem-te parte · 'pp' pagou outra pessoa por ti
    mode: e && e.pp ? 'pp' : e && Array.isArray(e.sp) && e.sp.length ? 'sp' : '',
    sp: e && Array.isArray(e.sp) ? e.sp.map(s => ({ p: s.p, v: moneyInput(s.v) })) : [],
    pp: e && e.pp ? e.pp : '',
  };
  // Pessoas com quem já dividiste (para sugerir os nomes).
  const people = peopleBalances(all).map(x => x.n);
  const totalNow = form => parseMoney(form.querySelector('#e_v').value) || 0;
  const othersSum = () => st.sp.reduce((s, x) => s + (parseMoney(x.v) || 0), 0);
  const mineText = form => `A tua parte: <b>${eur(Math.max(0, totalNow(form) - othersSum()))}</b>`;
  const splitHTML = form => {
    if (st.tab !== 'desp') return '';
    if (!st.mode) return `<button type="button" class="splitbtn" data-split="sp">${glyph('users')}Dividir com outras pessoas</button>`;
    const seg = `<div class="seg mini" role="group" aria-label="Quem pagou">${[['sp', 'Paguei eu'], ['pp', 'Pagou outra pessoa']].map(([v, l]) =>
      `<button type="button" data-split="${v}" aria-pressed="${st.mode === v}">${l}</button>`).join('')}</div>`;
    const list = `<datalist id="e_people">${people.map(n => `<option value="${esc(n)}">`).join('')}</datalist>`;
    if (st.mode === 'pp') {
      return `<div class="splitbox">${seg}${list}
        <input id="e_pp" class="spin" list="e_people" autocomplete="off" placeholder="Quem pagou (nome)" value="${esc(st.pp)}" aria-label="Quem pagou">
        <p class="mut small">Escreve no valor só a tua parte: conta como despesa tua e ficas a dever isso a essa pessoa. Não sai de nenhuma conta.</p>
        <button type="button" class="ghost small" data-split="">Não dividir</button></div>`;
    }
    if (!st.sp.length) st.sp.push({ p: '', v: '' });
    return `<div class="splitbox">${seg}${list}
      <p class="mut small">No valor, escreve o total que pagaste. Quem te deve quanto?</p>
      ${st.sp.map((s, i) => `<div class="sprow">
        <input class="spin sp_p" data-i="${i}" list="e_people" autocomplete="off" placeholder="Nome" value="${esc(s.p)}" aria-label="Nome">
        <input class="spin sp_v" data-i="${i}" inputmode="decimal" autocomplete="off" placeholder="0,00" value="${esc(s.v)}" aria-label="Parte de ${esc(s.p || 'outra pessoa')}">
        <button type="button" class="icon-btn ghost" data-sprm="${i}" aria-label="Tirar">${glyph('close')}</button></div>`).join('')}
      <div class="sprow btns"><button type="button" class="ghost small" data-spadd="1">${glyph('plus')}Pessoa</button>
        <button type="button" class="ghost small" data-speq="1">Partes iguais</button>
        <button type="button" class="ghost small" data-split="">Não dividir</button></div>
      <p class="mine" id="e_mine">${form ? mineText(form) : ''}</p></div>`;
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
    const selLux = cfg.lux.find(l => l.id === st.l);
    if (!st.all && selLux) {
      // Compra de uma peça: só a peça escolhida, para não trocar de categoria sem querer.
      const lc = cfg.cats.find(x => x.id === selLux.c);
      return `<div class="cgrid">${catBtn('data-l', selLux.id, bubble(selLux.n, luxSaved(selLux), 'lg'), selLux.n, true)}
        <button type="button" class="cbtn" data-more="1">${bubble('Mudar', { i: 'dots', col: 13 }, 'lg')}<span>Mudar</span></button></div>
        <p class="mut small">Compra planeada${lc ? ` · conta também em ${esc(lc.n)}` : ''}</p>`;
    }
    if (!st.all) {
      return `<div class="cgrid">${shown.map(btn).join('')}
        <button type="button" class="cbtn" data-more="1">${bubble('Mais', { i: 'dots', col: 13 }, 'lg')}<span>Mais</span></button></div>`;
    }
    const alpha = [...cfg.cats].sort((a, b) => a.n.localeCompare(b.n, 'pt'));
    const y = st.d.slice(0, 4), luxes = cfg.lux.filter(l => luxInYear(l, y) || l.id === st.l);
    return `<div class="cgrid">${alpha.map(btn).join('')}</div>`
      + (luxes.length ? `<p class="fl">Compras</p><div class="cgrid">${luxes.map(l => catBtn('data-l', l.id, bubble(l.n, luxSaved(l), 'lg'), l.n, st.l === l.id)).join('')}</div>` : '');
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
    if (st.tab === 'desp' && st.mode === 'pp') {
      return `<div class="erow"><div class="sel card-note"><span class="fl">Conta</span><b>Pago por outra pessoa</b></div></div><p class="fl">Categoria</p>${grid()}${dates()}`;
    }
    const accSel = st.tab === 'desp' && st.pay === 'card'
      ? `<div class="sel card-note"><span class="fl">Conta</span><b class="cc">Cartão de crédito</b>${cardFree()}</div>`
      : `<label class="sel"><span class="fl">Conta</span><select id="e_acc">${accOptions(st.acc)}</select></label>`;
    return `<div class="erow">${accSel}${pay}</div><p class="fl">Categoria</p>${grid()}${dates()}`;
  }

  // Registos rápidos: as despesas que repetes, gravadas com um toque.
  const quick = e ? [] : frequentEntries(all, today()).filter(q => cfg.cats.some(c => c.id === q.c) && cfg.accs.some(a => a.n === q.acc));
  const quickRow = () => (st.tab === 'desp' && !st.l && quick.length
    ? `<div class="qrow" role="group" aria-label="Registos rápidos">${quick.map((q, i) => {
      const c = cfg.cats.find(x => x.id === q.c);
      return `<button type="button" class="qchip" data-q="${i}">${catIcon(c, 'sm')}<span><b>${esc(q.t)}</b>${eur(q.v)}${q.k === 'card' ? ' · cartão' : ''}</span></button>`;
    }).join('')}</div>` : '');

  const tabs = [['desp', 'Despesa'], ['rec', 'Receita'], ['tr', 'Transferência']];
  const body = `<div class="seg kinds" role="group">${tabs.map(([v, l]) => `<button type="button" data-tab="${v}" aria-pressed="${st.tab === v}">${l}</button>`).join('')}</div>
    <div id="e_quick">${quickRow()}</div>
    <label class="amount"><input id="e_v" inputmode="decimal" autocomplete="off" enterkeyhint="done" placeholder="0,00" value="${e ? esc(moneyInput(paidV(e))) : ''}" aria-label="Valor"><span>€</span></label>
    <div id="e_dyn">${dyn()}</div>
    <label class="note">${glyph('pencil')}<input id="e_t" autocomplete="off" placeholder="Nota (opcional)" value="${esc(autoText())}" aria-label="Nota"></label>
    <div class="tagrow" id="e_tags" role="group" aria-label="Etiquetas">${tagsHTML()}</div>
    <div id="e_split">${splitHTML(null)}</div>`;

  const buttons = e ? [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Movimento apagado', () => removeEntry(e.id)); } }] : [];

  sheet({
    title: e ? 'Editar movimento' : 'Novo movimento',
    full: true, body, buttons,
    submit: e ? 'Guardar' : 'Adicionar',
    mount(form) {
      // Nas Compras, a nota é a descrição da peça (ex.: "Sapatilhas", "Relógio").
      const notePh = () => { form.querySelector('#e_t').placeholder = st.l && st.tab === 'desp' ? 'Descrição (ex.: sapatilhas)' : 'Nota (opcional)'; };
      const redrawSplit = (focusSel = '') => {
        form.querySelector('#e_split').innerHTML = splitHTML(form);
        if (focusSel) form.querySelector(focusSel)?.focus();
      };
      const redraw = () => { form.querySelector('#e_dyn').innerHTML = dyn(); form.querySelector('#e_quick').innerHTML = quickRow(); notePh(); redrawSplit(); };
      notePh();
      redrawSplit();
      // Ao escrever, guarda nomes e partes e atualiza "a tua parte" (sem redesenhar, para não perder o cursor).
      form.addEventListener('input', ev => {
        const t = ev.target, i = +t.dataset.i;
        if (t.classList.contains('sp_p')) st.sp[i].p = t.value;
        else if (t.classList.contains('sp_v')) st.sp[i].v = t.value;
        else if (t.id === 'e_pp') st.pp = t.value;
        else if (t.id !== 'e_v') return;
        const mine = form.querySelector('#e_mine');
        if (mine) mine.innerHTML = mineText(form);
      });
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
        if (ds.split !== undefined) {
          const was = st.mode;
          st.mode = ds.split;
          if (was === 'pp' || st.mode === 'pp') redraw(); else redrawSplit(st.mode && !was ? '.sp_p' : '');
          if (st.mode === 'pp' && !st.pp) form.querySelector('#e_pp')?.focus();
          return;
        }
        if (ds.spadd) { st.sp.push({ p: '', v: '' }); redrawSplit(`.sp_p[data-i="${st.sp.length - 1}"]`); return; }
        if (ds.sprm !== undefined) {
          st.sp.splice(+ds.sprm, 1);
          if (!st.sp.length) st.mode = '';
          redrawSplit();
          return;
        }
        if (ds.speq) {
          // Total a dividir por ti e pelas pessoas da lista, em partes iguais (os cêntimos que sobram ficam contigo).
          const tot = totalNow(form);
          if (tot > 0) {
            const each = Math.floor((tot / (st.sp.length + 1)) * 100) / 100;
            st.sp.forEach(s => { s.v = moneyInput(each); });
          }
          redrawSplit();
          return;
        }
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
        if (l) {
          ent.l = l.id;
          // A peça pode estar ligada a uma categoria: a compra conta também nela.
          if (l.c && cfg.cats.some(x => x.id === l.c)) ent.c = l.c;
        } else ent.c = c.id;
        if (st.mode === 'pp') {
          const who = st.pp.trim();
          if (!who) return 'Escreve quem pagou.';
          ent.k = 'conta'; delete ent.acc; ent.pp = who;
        } else if (st.mode === 'sp') {
          const parts = [];
          for (const s of st.sp) {
            const p = s.p.trim(), pv = parseMoney(s.v);
            if (!p && !String(s.v).trim()) continue; // linha vazia
            if (!p) return 'Escreve o nome de quem te deve.';
            if (Number.isNaN(pv) || pv <= 0) return `Escreve quanto ${p} te deve.`;
            parts.push({ p, v: round2(pv) });
          }
          const others = round2(parts.reduce((s, x) => s + x.v, 0));
          if (others > v + 0.004) return 'As partes dos outros passam o total.';
          if (parts.length) { ent.vt = v; ent.v = round2(v - others); ent.sp = parts; }
        }
      } else if (st.tab === 'rec') {
        if (!st.ic) return 'Escolhe a categoria da receita.';
        Object.assign(ent, { t: note || st.ic, k: 'rec', acc: st.acc, ic: st.ic });
      } else {
        if (st.acc === st.to) return 'Escolhe contas diferentes.';
        Object.assign(ent, { t: note || `${st.acc} → ${st.to}`, k: 'tr', acc: st.acc, to: st.to });
      }
      const before = snapshot();
      V.month = e ? replaceEntry(e.id, ent) : addEntry(ent);
      toast(e ? 'Alterações guardadas' : `${ent.t} · ${eur(ent.v)}${ent.sp ? ' (a tua parte)' : ''}`, { label: 'Anular', fn: () => { restoreSnapshot(before); rerender(); toast('Anulado'); } });
    },
  });
}
