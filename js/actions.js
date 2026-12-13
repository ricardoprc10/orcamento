// actions.js — o que acontece quando tocas num botão.
// No HTML, um botão com data-a="quick" data-v="c3" chama ACTIONS.quick('c3').

import { S, V, entries, save, rerender, addEntry, removeEntry, findEntry, replaceAll, backupJSON, parseBackup, fixPlan, writePref, snapshot, restoreSnapshot } from './store.js';
import { sheet, confirmSheet, toast, withUndo, KEEP, setTheme, entryList, catIcon, incIcon, catSaved, incSaved, luxSaved } from './ui.js';
import { $, esc, eur, uid, today, thisMonth, addDays, addMonths, daysInMonth, parseMoney, moneyInput, fmtDate, monthLong, download, norm, round2, sumV } from './util.js';
import { balances, accountNets, usage, cardDebt, planAverages, toCSV, lastMonths, monthlySums, isExpense, rendInc, regDueIn, regNext, regPeriod, regPlan, REG_PERIOD, hasTag, cleanTag, tagList, peopleBalances } from './calc.js';
import { go, back } from './router.js';
import { entrySheet } from './entry.js';
import { glyph, bubble, COLORS, ICON_KEYS, lookFor, accLook, invType, invProvider } from './icons.js';
import { homeGroupEntries, groupKey } from './views/inicio.js';
import { miniChart } from './charts.js';
import { pinOn, validPin, setPin, checkPin, clearPin, bioOn, bioAvailable, enableBio, disableBio, lockNow } from './lock.js';

/** Mostrado em "Mais". Muda também VERSION em sw.js quando publicares. */
export const APP_VERSION = '3.19 · 13/12/2026';

/* ---------- Opções e validações ---------- */

const YESNO = [['', 'Não'], ['1', 'Sim']];
const APPLY = [['1', 'Só este mês'], ['2', 'Este mês e os seguintes'], ['3', 'Todo o ano']];
const FREQS = [['m', 'Todos os meses'], ['t', 'De 3 em 3 meses'], ['s', 'De 6 em 6 meses'], ['a', 'Uma vez por ano']];
const MONTH_OPTS = Array.from({ length: 12 }, (_, i) => [i + 1, new Date(2026, i, 15).toLocaleDateString('pt-PT', { month: 'long' })]);
const INV_TYPES = [['robo', 'Robo Advisor'], ['acoes', 'Ações'], ['fundos', 'Fundos'], ['outro', 'Outro']];

const cashAccs = () => S.cfg.accs.filter(a => !a.inv);
const accOpts = (list = S.cfg.accs) => list.map(a => [a.n, a.n]);
const byName = (a, b) => a.n.localeCompare(b.n, 'pt');
const balNow = n => round2((S.cfg.accs.find(a => a.n === n) || { s: 0 }).s + (accountNets(S.cfg, entries())[n] || 0));

/** Categorias: as 8 mais usadas primeiro, depois todas por ordem alfabética. */
function catOpts(list = S.cfg.cats) {
  const count = usage(entries());
  const items = l => l.map(c => [c.id, c.n]);
  const alpha = items([...list].sort(byName));
  const top = [...list].filter(c => count[c.id]).sort((a, b) => count[b.id] - count[a.id]).slice(0, 8);
  return top.length > 3 ? [{ group: 'Mais usadas', items: items(top) }, { group: 'Todas', items: alpha }] : alpha;
}

/**
 * Junta um ficheiro de plano ao que já está na app, sem tocar em movimentos nem saldos.
 * Pagamentos, compras e metas com o mesmo nome são atualizados; os outros são acrescentados.
 */
export function importPlan(x) {
  const catId = name => {
    if (!name) return '';
    let c = S.cfg.cats.find(k => norm(k.n) === norm(name));
    if (!c) { c = { id: uid(), n: name, m: 0, a: 0 }; S.cfg.cats.push(c); }
    return c.id;
  };
  for (const [y, p] of Object.entries(x.plan)) {
    const old = S.cfg.plan[y], np = fixPlan({ ...p });
    if (!np.rend && old && old.rend) np.rend = old.rend; // rendimentos que já tinhas ficam
    if (np.rend) {
      np.rend = np.rend.map(r => ({ ...r, id: r.id || uid() }));
      for (const r of np.rend) if (r.ic && !S.cfg.inc.includes(r.ic)) S.cfg.inc.push(r.ic);
      np.inc = rendInc(np.rend);
    }
    S.cfg.plan[y] = np;
    Object.keys(np.c).forEach(catId);
  }
  const cash = S.cfg.accs.filter(a => !a.inv);
  const accOf = n => (S.cfg.accs.some(a => a.n === n) ? n : (cash[0] || S.cfg.accs[0]).n);
  for (const r of x.reg) {
    const f = REG_PERIOD[r.f] ? r.f : 'm';
    const n = { n: r.n.trim(), v: Number(r.v) || 0, day: Math.min(31, Math.max(1, Math.round(Number(r.day) || 1))),
      c: catId(r.cn), acc: accOf(r.acc), f, mo: f === 'm' ? 1 : Math.min(12, Math.max(1, Number(r.mo) || 1)) };
    const old = S.cfg.reg.find(o => norm(o.n) === norm(n.n));
    if (old) Object.assign(old, n);
    else S.cfg.reg.push({ id: uid(), ...n, from: /^\d{4}-\d{2}$/.test(r.from || '') ? r.from : thisMonth(), skip: '' });
  }
  for (const l of x.lux) {
    const n = { n: l.n.trim(), q: Math.max(0, Math.round(Number(l.q) || 0)), b: Number(l.b) || 0, g: String(l.g || '').trim() };
    const c = catId(l.cn), y = /^\d{4}$/.test(String(l.y || '')) ? String(l.y) : '';
    const old = S.cfg.lux.find(o => norm(o.n) === norm(n.n) && (!o.g || norm(o.g) === norm(n.g)) && (!o.y || !y || o.y === y));
    const it = old || { id: uid() };
    Object.assign(it, n);
    if (c) it.c = c;
    if (y) it.y = y;
    if (!old) S.cfg.lux.push(it);
    if (c) for (const e of entries()) if (e.l === it.id) e.c = c;
  }
  for (const g of x.goals) {
    const n = { n: g.n.trim(), t: Number(g.t) || 0, src: String(g.src || ''), d: String(g.d || '') };
    const old = S.cfg.goals.find(o => norm(o.n) === norm(n.n) || (n.src && o.src === n.src && o.d === n.d));
    if (old) Object.assign(old, n); else S.cfg.goals.push({ id: uid(), s: 0, ...n });
  }
}

/** Anos que se podem escolher para uma peça das Compras: o ano em vista, os vizinhos e o da peça. */
function luxYears(l) {
  const y = +V.month.slice(0, 4), ys = new Set([y - 1, y, y + 1, +thisMonth().slice(0, 4)]);
  if (l && l.y) ys.add(+l.y);
  return [['', 'Todos os anos'], ...[...ys].sort().map(v => [String(v), 'Só em ' + v])];
}

/** Categoria sugerida para uma peça nova: a das outras peças da mesma secção. */
function luxCatGuess(sec) {
  const same = sec && S.cfg.lux.find(x => x.g === sec && x.c && S.cfg.cats.some(c => c.id === x.c));
  return same ? same.c : '';
}

const incList = () => [...new Set([...S.cfg.inc, ...entries().map(e => e.ic).filter(Boolean)])];

/** Valida um valor em euros escrito à mão. */
function amount(text, allowZero = false) {
  const v = parseMoney(text);
  if (Number.isNaN(v)) return { error: 'Escreve um valor válido, por exemplo 12,50.' };
  if (v < 0 || (!allowZero && v === 0)) return { error: allowZero ? 'O valor não pode ser negativo.' : 'O valor tem de ser maior que zero.' };
  return { v };
}

const dangerSubmit = form => form.querySelector('[type=submit]').classList.add('danger');

/** Regista um movimento simples (pagamentos regulares, faturas) com "Anular". */
function add(e) {
  V.month = addEntry(e);
  toast(`${e.t} · ${eur(e.v)}`, { label: 'Anular', fn: () => { removeEntry(e.id); rerender(); toast('Anulado'); } });
}

/** Aplica um valor ao mês mi, aos seguintes ou ao ano todo (planos). */
function applyMonths(arr, mi, how, v) {
  arr.forEach((_, i) => { if (how === '3' || i === mi || (how === '2' && i > mi)) arr[i] = v; });
}

/** Cria um evento repetido no Google Calendar (a app não consegue notificar sozinha). */
function gcal(text, date, time, rule) {
  const t = date.replace(/-/g, '') + 'T' + time;
  window.open('https://calendar.google.com/calendar/render?action=TEMPLATE&ctz=Europe/Lisbon&text=' + encodeURIComponent(text)
    + '&dates=' + t + '00/' + t + '30&recur=' + encodeURIComponent('RRULE:' + rule), '_blank');
}

/* ---------- Escolher ícone e cor ---------- */

/** Grelha de ícones e de cores para as folhas de categorias. */
function lookPicker(look) {
  return `<p class="fl">Cor</p><div class="colors">${COLORS.map((c, i) =>
      `<button type="button" class="dot-btn" data-col="${i}" style="--c:${c}" aria-label="Cor ${i + 1}" aria-pressed="${i === look.col}"></button>`).join('')}</div>
    <p class="fl">Ícone</p><div class="icons">${ICON_KEYS.map(k =>
      `<button type="button" class="ico-btn" data-ico="${k}" aria-label="${k}" aria-pressed="${k === look.i}">${glyph(k)}</button>`).join('')}</div>`;
}

function bindPicker(form, look, name) {
  const paint = () => {
    const h = form.querySelector('.sheet-h .bub');
    if (h) h.outerHTML = bubble(name(), look);
    form.querySelectorAll('[data-col]').forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.col === look.col)));
    form.querySelectorAll('[data-ico]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.ico === look.i)));
    form.style.setProperty('--pick', COLORS[look.col]);
  };
  form.addEventListener('click', ev => {
    const b = ev.target.closest('[data-col],[data-ico]');
    if (!b) return;
    if (b.dataset.col) look.col = +b.dataset.col; else look.i = b.dataset.ico;
    paint();
  });
  paint();
}

/* ---------- Mudar nomes e apagar sem perder registos ---------- */

function renameAccount(from, to) {
  for (const e of entries()) {
    const auto = e.k === 'tr' && e.t === `${e.acc} → ${e.to}`;
    if (e.acc === from) e.acc = to;
    if (e.to === from) e.to = to;
    if (auto) e.t = `${e.acc} → ${e.to}`;
  }
  S.cfg.reg.forEach(r => { if (r.acc === from) r.acc = to; });
  if (V.acc === from) V.acc = to;
}

function deleteAccount(a) {
  const others = S.cfg.accs.filter(x => x !== a);
  sheet({
    title: 'Apagar ' + a.n,
    body: '<p class="mut">O saldo e os movimentos passam para a conta que escolheres.</p>',
    fields: [{ k: 'to', l: 'Passar para', type: 'select', o: accOpts(others) }],
    submit: 'Apagar',
    mount: dangerSubmit,
    onSubmit(r) {
      const tgt = S.cfg.accs.find(x => x.n === r.to);
      if (!tgt) return 'Escolhe a conta.';
      withUndo(`${a.n} apagada`, () => {
        const first = S.cfg.accs[0].n;
        tgt.s = round2(tgt.s + a.s);
        for (const k of Object.keys(S.months)) {
          for (const e of S.months[k]) {
            if ((e.acc || first) === a.n) e.acc = tgt.n;
            if (e.to === a.n) e.to = tgt.n;
          }
          S.months[k] = S.months[k].filter(e => !(e.k === 'tr' && e.acc === e.to));
          if (!S.months[k].length) delete S.months[k];
        }
        S.cfg.reg.forEach(p => { if (p.acc === a.n) p.acc = tgt.n; });
        S.cfg.accs = S.cfg.accs.filter(x => x !== a);
        if (V.acc === a.n) V.acc = '';
      });
    },
  });
  return KEEP;
}

/** Os planos anuais usam o nome da categoria: acompanham as mudanças de nome. */
function renameInPlans(from, to) {
  for (const p of Object.values(S.cfg.plan)) {
    if (p.c[from] && !p.c[to]) { p.c[to] = p.c[from]; delete p.c[from]; }
    if (p.g[from] && !p.g[to]) { p.g[to] = p.g[from]; delete p.g[from]; }
  }
}

function mergeInPlans(from, to) {
  for (const p of Object.values(S.cfg.plan)) {
    if (p.c[from]) {
      if (to) { const t = p.c[to] || (p.c[to] = Array(12).fill(0)); p.c[from].forEach((v, i) => { t[i] += v; }); }
      delete p.c[from];
    }
    if (p.g[from]) { if (to && !p.g[to]) p.g[to] = p.g[from]; delete p.g[from]; }
  }
}

function deleteCategory(c) {
  const used = entries().filter(e => e.c === c.id).length + S.cfg.reg.filter(r => r.c === c.id).length;
  const others = S.cfg.cats.filter(x => x !== c);
  const remove = toId => {
    const tgt = S.cfg.cats.find(x => x.id === toId);
    if (tgt) {
      for (const e of entries()) if (e.c === c.id) e.c = tgt.id;
      S.cfg.reg.forEach(r => { if (r.c === c.id) r.c = tgt.id; });
    } else for (const e of entries()) if (e.c === c.id && e.l) delete e.c; // compra: continua na peça
    S.cfg.lux.forEach(l => { if (l.c === c.id) { if (tgt) l.c = tgt.id; else delete l.c; } });
    mergeInPlans(c.n, tgt ? tgt.n : '');
    S.cfg.cats = S.cfg.cats.filter(x => x !== c);
  };
  if (!used) {
    sheet({ title: `Apagar «${c.n}»?`, submit: 'Apagar', mount: dangerSubmit, onSubmit() { withUndo('Categoria apagada', () => remove('')); } });
    return KEEP;
  }
  if (!others.length) return 'Cria primeiro outra categoria.';
  sheet({
    title: `Apagar «${c.n}»`,
    body: `<p class="mut">Tem ${used} registos, que passam para:</p>`,
    fields: [{ k: 'to', l: 'Categoria', type: 'select', o: catOpts(others) }],
    submit: 'Apagar', mount: dangerSubmit,
    onSubmit(r) { withUndo('Categoria apagada', () => remove(r.to)); },
  });
  return KEEP;
}

function deleteIncome(name) {
  const used = entries().filter(e => e.ic === name).length;
  const others = incList().filter(n => n !== name);
  const remove = to => {
    for (const e of entries()) if (e.ic === name) { if (e.t === name && to) e.t = to; e.ic = to; }
    S.cfg.inc = S.cfg.inc.filter(n => n !== name);
    if (to && !S.cfg.inc.includes(to)) S.cfg.inc.push(to);
    delete S.cfg.incLook[name];
  };
  if (!used) {
    sheet({ title: `Apagar «${name}»?`, submit: 'Apagar', mount: dangerSubmit, onSubmit() { withUndo('Categoria apagada', () => remove('')); } });
    return KEEP;
  }
  if (!others.length) return 'Cria primeiro outra categoria de receitas.';
  sheet({
    title: `Apagar «${name}»`,
    body: `<p class="mut">Tem ${used} receitas, que passam para:</p>`,
    fields: [{ k: 'to', l: 'Categoria', type: 'select', o: others.map(n => [n, n]) }],
    submit: 'Apagar', mount: dangerSubmit,
    onSubmit(r) { withUndo('Categoria apagada', () => remove(r.to)); },
  });
  return KEEP;
}

function deleteLux(l) {
  const bought = entries().filter(e => e.l === l.id);
  const remove = toId => {
    for (const e of entries()) if (e.l === l.id) { delete e.l; e.c = toId || ''; }
    S.cfg.lux = S.cfg.lux.filter(x => x !== l);
  };
  if (!bought.length) {
    sheet({ title: `Apagar «${l.n}»?`, submit: 'Apagar', mount: dangerSubmit, onSubmit() { withUndo('Apagado', () => remove('')); } });
    return KEEP;
  }
  sheet({
    title: `Apagar «${l.n}»`,
    body: `<p class="mut">Tem ${bought.length} compras, que passam para:</p>`,
    fields: [{ k: 'to', l: 'Categoria', type: 'select', o: catOpts() }],
    submit: 'Apagar', mount: dangerSubmit,
    onSubmit(r) { withUndo('Apagado', () => remove(r.to)); },
  });
  return KEEP;
}

/** Edição simples do pagamento de uma fatura do cartão. */
function editFat(e) {
  sheet({
    title: 'Pagamento do cartão', icon: bubble('c', { i: 'card', col: 12 }),
    fields: [
      { k: 'v', l: 'Valor (€)', type: 'money', v: moneyInput(e.v) },
      { k: 'acc', l: 'Conta', type: 'select', o: accOpts(cashAccs()), v: e.acc },
      { k: 'd', l: 'Data', type: 'date', v: e.d },
    ],
    buttons: [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Movimento apagado', () => removeEntry(e.id)); } }],
    onSubmit(r) {
      const a = amount(r.v);
      if (a.error) return a.error;
      if (!r.d) return 'Escolhe a data.';
      withUndo('Alterações guardadas', () => { removeEntry(e.id); V.month = addEntry({ ...e, v: a.v, acc: r.acc, d: r.d }); });
    },
  });
}

/** Edição de um ajuste de saldo (sobe ou desce o saldo de uma conta, sem ser despesa nem receita). */
function editAdj(e) {
  sheet({
    title: 'Ajuste de saldo', icon: bubble('a', { i: 'wallet', col: 13 }),
    fields: [
      { k: 'sg', l: 'O saldo', type: 'segment', o: [['+', 'Subiu'], ['-', 'Desceu']], v: e.sg === '-' ? '-' : '+' },
      { k: 'v', l: 'Valor (€)', type: 'money', v: moneyInput(e.v) },
      { k: 'acc', l: 'Conta', type: 'select', o: accOpts(), v: e.acc },
      { k: 'd', l: 'Data', type: 'date', v: e.d },
      { k: 't', l: 'Descrição', v: e.t },
    ],
    buttons: [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Ajuste apagado', () => removeEntry(e.id)); } }],
    onSubmit(r) {
      const a = amount(r.v);
      if (a.error) return a.error;
      if (!r.d) return 'Escolhe a data.';
      withUndo('Alterações guardadas', () => { removeEntry(e.id); V.month = addEntry({ ...e, v: a.v, sg: r.sg, acc: r.acc, d: r.d, t: r.t.trim() || 'Ajuste de saldo' }); });
    },
  });
}

/**
 * Acerto de contas com uma pessoa: recebeste o que te devia (sg '+') ou pagaste o que devias (sg '-').
 * Mexe no saldo da conta, mas não é receita nem despesa (a despesa já contou só pela tua parte).
 */
function settleSheet(name, e = null) {
  const owed = peopleBalances(entries()).find(x => norm(x.n) === norm(name));
  const bal = owed ? owed.v : 0;
  const sg = e ? e.sg : bal < 0 ? '-' : '+';
  sheet({
    title: e ? 'Acerto de contas' : sg === '+' ? `Recebi de ${name}` : `Paguei a ${name}`,
    icon: bubble('p', { i: 'users', col: 6 }),
    fields: [
      { k: 'sg', l: 'O dinheiro', type: 'segment', o: [['+', 'Recebi'], ['-', 'Paguei']], v: sg },
      { k: 'v', l: 'Valor (€)', type: 'money', v: moneyInput(e ? e.v : Math.abs(bal)) },
      { k: 'acc', l: 'Conta', type: 'select', o: accOpts(cashAccs()), v: e ? e.acc : S.cfg.accs.find(a => !a.inv)?.n },
      { k: 'd', l: 'Data', type: 'date', v: e ? e.d : today() },
    ],
    after: e ? '' : `<p class="mut small">${bal > 0.004 ? `${esc(name)} deve-te ${eur(bal)}.` : bal < -0.004 ? `Deves ${eur(-bal)} a ${esc(name)}.` : ''} Se for só uma parte, muda o valor.</p>`,
    buttons: e ? [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Acerto apagado', () => removeEntry(e.id)); } }] : [],
    onSubmit(r) {
      const a = amount(r.v);
      if (a.error) return a.error;
      if (!r.d) return 'Escolhe a data.';
      const p = e ? e.p : name;
      const ent = { id: e ? e.id : uid(), d: r.d, v: a.v, k: 'dv', sg: r.sg === '-' ? '-' : '+', p, acc: r.acc,
        t: r.sg === '-' ? `Pago a ${p}` : `Recebido de ${p}` };
      withUndo(e ? 'Alterações guardadas' : `${ent.t} · ${eur(ent.v)}`, () => { if (e) removeEntry(e.id); V.month = addEntry(ent); });
    },
  });
}

/* ---------- Ações ---------- */

export const ACTIONS = {
  /* Contas a acertar */
  personopen(n) { V.person = n; go('pessoa'); },
  settle(n) { settleSheet(n); },

  /* Navegação */
  tab: t => go(t),
  back: () => back(),
  find() { go('movimentos'); setTimeout(() => { const q = $('#q'); if (q) q.focus(); }, 50); },
  step(n) { V.month = addMonths(V.month, +n); V.more = 0; V.allCats = false; rerender(); },

  /* Início */
  hv(v) {
    V.view = v;
    if ((v === 'dia' || v === 'semana') && V.ref.slice(0, 7) !== V.month) V.ref = V.month === thisMonth() ? today() : `${V.month}-01`;
    rerender();
  },
  hstep(n) {
    n = +n;
    if (V.view === 'dia' || V.view === 'semana') {
      V.ref = addDays(V.ref, n * (V.view === 'dia' ? 1 : 7));
      V.month = V.ref.slice(0, 7);
    } else V.month = addMonths(V.month, V.view === 'ano' ? n * 12 : n);
    rerender();
  },
  kind(k) { V.kind = k; rerender(); },
  pickacc() {
    const bals = balances(S.cfg, entries()).filter(b => !b.inv);
    const total = bals.reduce((s, b) => s + b.bal, 0);
    const row = (n, label, v, look) => `<button type="button" class="item" data-pick="${esc(n)}" aria-pressed="${V.acc === n}">${bubble(label, look)}
      <span class="txt"><span class="t">${esc(label)}</span></span><span class="amt">${eur(v)}</span>${V.acc === n ? glyph('check', 'tick') : ''}</button>`;
    sheet({
      title: 'Conta',
      body: `<div class="list picklist">${row('', 'Disponível', total, { i: 'coins', col: 5 })}${bals.map(b => row(b.n, b.n, b.bal, accLook(S.cfg.accs.find(a => a.n === b.n)))).join('')}</div>`,
      mount(form) {
        form.querySelectorAll('[data-pick]').forEach(b => { b.onclick = () => { V.acc = b.dataset.pick; $('#dlg').close(); rerender(); }; });
      },
    });
  },
  /** Movimentos de uma categoria no período do Início. */
  group(key) {
    const list = homeGroupEntries(key);
    const [kind, id] = [key.slice(0, 1), key.slice(2)];
    const c = kind === 'c' && S.cfg.cats.find(x => x.id === id), l = kind === 'l' && S.cfg.lux.find(x => x.id === id);
    const name = c ? c.n : l ? l.n : kind === 'i' ? id || 'Sem categoria' : 'Sem categoria';
    const ico = c ? catIcon(c) : kind === 'i' ? incIcon(id) : bubble(name, l ? { i: l.i || 'bag', col: l.col ?? 11 } : {});
    // Últimos 12 meses desta categoria (todas as contas).
    const keys = lastMonths(V.month, 12);
    const evo = monthlySums(entries(), keys, e => (kind === 'i' ? e.k === 'rec' : isExpense(e)) && groupKey(e) === key);
    const used = evo.filter(x => x.v > 0.004), avg = used.length ? sumV(used) / used.length : 0;
    sheet({
      title: name, icon: ico,
      body: `<p class="gtotal"><b>${eur(sumV(list))}</b> <span class="mut">· ${list.length} movimentos</span></p>`
        + miniChart(evo, V.month, COLORS[lookFor(name, c ? catSaved(c) : l ? luxSaved(l) : kind === 'i' ? incSaved(id) : {}).col], c && c.m ? c.m : 0)
        + `<p class="mut small evo-avg">Média dos meses com movimentos: <b>${eur(avg)}</b>${c && c.m ? ` · limite ${eur(c.m)}` : ''}</p>`
        + entryList(S.cfg, list)
        + (c ? `<div class="btns"><button type="button" data-catedit="1">${glyph('pencil')} Editar categoria</button></div>` : ''),
      mount(form) {
        form.querySelectorAll('[data-a=edit]').forEach(b => { b.onclick = () => ACTIONS.edit(b.dataset.v); });
        const ed = form.querySelector('[data-catedit]');
        if (ed) ed.onclick = () => ACTIONS.cat(c.id);
      },
    });
  },

  /* Movimentos */
  filter(f) { V.filter = f; V.more = 0; rerender(); },
  more() { V.more++; rerender(); },

  /* Orçamentos e evolução */
  view(v) { V.budgetView = v; rerender(); },
  bmode(m) { V.budgetMode = m; rerender(); },
  allcats() { V.allCats = !V.allCats; rerender(); },
  gv(v) { V.chartView = v; rerender(); },
  pick(k) { V.month = k.length === 7 ? k : `${k}-${V.month.slice(5, 7)}`; rerender(); },

  /* Registar e editar */
  new: () => entrySheet(),
  quick: id => entrySheet({ cat: id }),
  buy: id => entrySheet({ lux: id }),
  /** Nova peça já dentro de uma secção das Compras. */
  luxin(sec) { V.luxSec = sec; ACTIONS.lux(''); V.luxSec = ''; },
  tr: () => entrySheet({ kind: 'tr' }),
  edit(id) {
    const e = findEntry(id);
    if (!e) return;
    if (e.k === 'fat') editFat(e); else if (e.k === 'aj') editAdj(e); else if (e.k === 'dv') settleSheet(e.p, e); else entrySheet({ e });
  },

  /** Pagar a fatura do cartão: tira do saldo, mas não é despesa (as compras já contaram). */
  payCard() {
    const debt = Math.max(0, cardDebt(entries()));
    sheet({
      title: 'Pagar cartão', icon: bubble('c', { i: 'card', col: 12 }),
      fields: [
        { k: 'v', l: 'Valor (€)', type: 'money', v: debt ? moneyInput(debt) : '', autofocus: !debt },
        { k: 'acc', l: 'Pago a partir de', type: 'select', o: accOpts(cashAccs()) },
        { k: 'd', l: 'Data', type: 'date', v: today() },
      ],
      submit: 'Pagar',
      onSubmit(r) {
        const a = amount(r.v);
        if (a.error) return a.error;
        if (!r.d) return 'Escolhe a data.';
        add({ id: uid(), d: r.d, t: 'Pagamento do cartão', v: a.v, k: 'fat', acc: r.acc });
      },
    });
  },

  /** Limite do cartão (vazio = sem limite). */
  cardLimit() {
    sheet({
      title: 'Limite do cartão', icon: bubble('c', { i: 'card', col: 12 }),
      fields: [{ k: 'v', l: 'Limite (€)', type: 'money', v: S.cfg.cardLim ? moneyInput(S.cfg.cardLim) : '', ph: 'Sem limite', autofocus: true }],
      onSubmit(r) {
        if (!String(r.v || '').trim()) { withUndo('Limite removido', () => { delete S.cfg.cardLim; }); return; }
        const a = amount(r.v);
        if (a.error) return a.error;
        withUndo('Limite guardado', () => { S.cfg.cardLim = a.v; });
      },
    });
  },

  /* Contas (dinheiro disponível) */
  acc(n) {
    const a = S.cfg.accs.find(x => x.n === n);
    if (a && a.inv) return ACTIONS.inv(n);
    const now = a ? balNow(a.n) : 0;
    sheet({
      title: a ? a.n : 'Nova conta', icon: a ? bubble(a.n, accLook(a)) : '',
      fields: [
        { k: 'n', l: 'Nome', v: a ? a.n : '', autofocus: !a },
        { k: 'v', l: 'Saldo atual (€)', type: 'money', v: a ? moneyInput(now) : '' },
        ...(a ? [{ k: 'how', l: 'Se mudares o saldo', type: 'segment', o: [['aj', 'Registar ajuste'], ['base', 'Corrigir sem registo']], v: 'aj',
          show: r => { const v = parseMoney(r.v); return !Number.isNaN(v) && Math.abs(v - now) > 0.004; } }] : []),
      ],
      after: a ? `<p class="mut small">Com «Registar ajuste», a diferença fica nos movimentos como «Ajuste de saldo» (não conta como despesa nem receita).</p>` : '',
      buttons: a ? [
        ...(S.cfg.accs.length > 1 ? [{ label: 'Apagar', cls: 'danger', onClick: () => deleteAccount(a) }] : []),
        ...(S.cfg.accs.length > 1 ? [{ label: 'Transferir', onClick: () => { entrySheet({ kind: 'tr', acc: a.n }); return KEEP; } }] : []),
      ] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome da conta.';
        if (S.cfg.accs.some(x => x !== a && norm(x.n) === norm(name))) return 'Já existe uma conta com esse nome.';
        const v = parseMoney(r.v);
        if (Number.isNaN(v)) return 'Escreve o saldo atual (pode ser 0).';
        const before = snapshot();
        const x = a || { n: name, s: 0 };
        if (a && a.n !== name) renameAccount(a.n, name);
        x.n = name;
        if (!a) S.cfg.accs.push(x);
        const diff = round2(v - (a ? now : 0));
        if (a && r.how === 'aj' && Math.abs(diff) > 0.004) {
          addEntry({ id: uid(), d: today(), t: 'Ajuste de saldo', v: Math.abs(diff), k: 'aj', sg: diff < 0 ? '-' : '+', acc: name });
        } else {
          x.s = round2(v - (accountNets(S.cfg, entries())[x.n] || 0));
        }
        save();
        toast(a ? 'Conta atualizada' : 'Conta criada', { label: 'Anular', fn: () => { restoreSnapshot(before); rerender(); toast('Anulado'); } });
      },
    });
  },

  /* Investimentos */
  invopen(n) {
    const a = S.cfg.accs.find(x => x.n === n);
    if (!a) return;
    const b = balances(S.cfg, entries()).find(x => x.n === n);
    const gain = b.value - b.bal, pct = b.bal > 0 ? (gain / b.bal) * 100 : 0;
    const hist = (a.hist || []).slice(-24);
    sheet({
      title: a.n, icon: bubble(a.n, accLook(a)),
      body: `<div class="invsum">
          <span class="mut">${esc(invProvider(a))} · ${esc(INV_TYPES.find(t => t[0] === invType(a))[1])}</span>
          <b class="big">${eur(b.value)}</b>
          <span class="${gain < 0 ? 'neg' : 'pos'}">${gain < 0 ? '−' : '+'}${eur(Math.abs(gain))} (${pct.toFixed(1).replace('.', ',')}%)</span>
          <span class="mut">Investido ${eur(b.bal)}${a.vd ? ' · valor de ' + fmtDate(a.vd) : ''}</span>
        </div>${hist.length > 1 ? spark(hist) : ''}
        <div class="acts">
          <button type="button" data-do="val">${glyph('chart')}<span>Atualizar valor</span></button>
          <button type="button" data-do="in">${glyph('download')}<span>Reforçar</span></button>
          <button type="button" data-do="out">${glyph('upload')}<span>Retirar</span></button>
          <button type="button" data-do="inv">${glyph('pencil')}<span>Editar</span></button>
        </div>`,
      mount(form) {
        form.querySelectorAll('[data-do]').forEach(x => {
          x.onclick = () => {
            const d = x.dataset.do;
            if (d === 'val') ACTIONS.val(n); else if (d === 'inv') ACTIONS.inv(n); else ACTIONS.invmove(n + '|' + d);
          };
        });
      },
    });
  },

  /** Criar ou editar um investimento. */
  inv(n) {
    const a = n ? S.cfg.accs.find(x => x.n === n) : null;
    const sources = [['', 'Já lá estava'], ...accOpts(S.cfg.accs.filter(x => x !== a))];
    sheet({
      title: a ? a.n : 'Novo investimento', icon: a ? bubble(a.n, accLook(a)) : '',
      fields: [
        { k: 'n', l: 'Nome', v: a ? a.n : '', ph: 'Ex.: Robo Advisor', autofocus: !a },
        { k: 'g', l: 'Onde está', v: a ? invProvider(a) : '', ph: 'Ex.: Revolut' },
        { k: 't', l: 'Tipo', type: 'segment', o: INV_TYPES, v: a ? invType(a) : 'robo' },
        { k: 'b', l: 'Total investido (€)', type: 'money', v: a ? moneyInput(balNow(a.n)) : '' },
        ...(a ? [] : [
          { k: 'src', l: 'O dinheiro saiu de', type: 'select', o: sources },
          { k: 'val', l: 'Quanto vale hoje (€)', type: 'money', ph: 'Igual ao investido' },
        ]),
      ],
      buttons: a ? [{ label: 'Apagar', cls: 'danger', onClick: () => deleteAccount(a) }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        if (S.cfg.accs.some(x => x !== a && norm(x.n) === norm(name))) return 'Já existe uma conta com esse nome.';
        const inv = r.b.trim() ? parseMoney(r.b) : 0;
        if (Number.isNaN(inv) || inv < 0) return 'Escreve o total investido.';
        const val = r.val && r.val.trim() ? parseMoney(r.val) : NaN;
        if (r.val && r.val.trim() && (Number.isNaN(val) || val < 0)) return 'Valor atual inválido.';
        const before = a ? balNow(a.n) : 0;
        const x = a || { n: name, s: 0, inv: true };
        if (a && a.n !== name) renameAccount(a.n, name);
        Object.assign(x, { n: name, g: r.g.trim() || 'Outros', t: r.t || 'outro', inv: true });
        if (!a) {
          S.cfg.accs.push(x);
          if (r.src && inv) addEntry({ id: uid(), d: today(), t: `${r.src} → ${name}`, v: inv, k: 'tr', acc: r.src, to: name });
          else x.s = inv;
          if (!Number.isNaN(val)) Object.assign(x, { val, base: inv, vd: today(), hist: [{ d: today(), v: val }] });
        } else if (Math.abs(inv - before) > 0.004) {
          x.s = round2(x.s + inv - before);
          if (x.val != null) x.base = round2(x.base + inv - before); // corrigir o investido não muda o valor atual
        }
        save();
      },
    });
    return KEEP;
  },

  /** Valor atual de um investimento (não cria despesas nem receitas). */
  val(n) {
    const a = S.cfg.accs.find(x => x.n === n);
    if (!a) return;
    sheet({
      title: 'Quanto vale hoje', icon: bubble(a.n, accLook(a)),
      fields: [{ k: 'v', l: a.n + ' (€)', type: 'money', autofocus: true }],
      onSubmit(r) {
        const v = parseMoney(r.v);
        if (Number.isNaN(v) || v < 0) return 'Escreve o valor atual.';
        const t = today();
        Object.assign(a, { val: v, base: balNow(a.n), vd: t, hist: [...(a.hist || []).filter(h => h.d !== t), { d: t, v }].slice(-60) });
        save();
      },
    });
    return KEEP;
  },

  /** Reforçar (in) ou retirar (out) dinheiro de um investimento: é uma transferência. */
  invmove(arg) {
    const [n, dir] = arg.split('|');
    const cash = cashAccs();
    if (!cash.length) return;
    sheet({
      title: dir === 'in' ? 'Reforçar ' + n : 'Retirar de ' + n,
      fields: [
        { k: 'v', l: 'Valor (€)', type: 'money', autofocus: true },
        { k: 'acc', l: dir === 'in' ? 'Sai de' : 'Entra em', type: 'select', o: accOpts(cash) },
        { k: 'd', l: 'Data', type: 'date', v: today() },
      ],
      onSubmit(r) {
        const a = amount(r.v);
        if (a.error) return a.error;
        const [from, to] = dir === 'in' ? [r.acc, n] : [n, r.acc];
        add({ id: uid(), d: r.d || today(), t: `${from} → ${to}`, v: a.v, k: 'tr', acc: from, to });
      },
    });
    return KEEP;
  },

  /* Categorias */
  cattab(t) { V.catTab = t; rerender(); },

  cat(id) {
    const c = S.cfg.cats.find(x => x.id === id);
    const look = lookFor(c ? c.n : '', c ? { i: c.i, col: c.col } : {});
    let typed = c ? c.n : '';
    sheet({
      title: c ? 'Editar categoria' : 'Nova categoria', icon: bubble(typed, look),
      fields: [
        { k: 'n', l: 'Nome', v: typed, autofocus: !c },
        { k: 'm', l: 'Limite mensal (€)', type: 'money', v: c && c.m ? moneyInput(c.m) : '', ph: 'Sem limite' },
        { k: 'a', l: 'Limite anual (€)', type: 'money', v: c && c.a ? moneyInput(c.a) : '', ph: 'Automático (12 × mensal)' },
      ],
      after: lookPicker(look),
      buttons: c ? [{ label: 'Apagar', cls: 'danger', onClick: () => deleteCategory(c) }] : [],
      mount(form) {
        const nameInput = form.querySelector('#f_n');
        nameInput.addEventListener('input', () => {
          typed = nameInput.value;
          if (!c) { const sug = lookFor(typed); look.i = sug.i; look.col = sug.col; } // nova: sugere pelo nome
          form.querySelector('.sheet-h .bub').outerHTML = bubble(typed, look);
        });
        bindPicker(form, look, () => typed);
      },
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        if (S.cfg.cats.some(x => x !== c && norm(x.n) === norm(name))) return 'Já existe uma categoria com esse nome.';
        const m = r.m.trim() ? parseMoney(r.m) : 0, a = r.a.trim() ? parseMoney(r.a) : 0;
        if (Number.isNaN(m) || Number.isNaN(a) || m < 0 || a < 0) return 'Os limites têm de ser valores válidos (ou vazios).';
        const x = c || { id: uid() };
        if (c && c.n !== name) renameInPlans(c.n, name);
        Object.assign(x, { n: name, m, a, i: look.i, col: look.col });
        delete x.e;
        if (!c) S.cfg.cats.push(x);
        save();
      },
    });
    return KEEP;
  },

  inccat(name) {
    const look = lookFor(name || '', name ? S.cfg.incLook[name] : {});
    let typed = name || '';
    sheet({
      title: name ? 'Editar categoria' : 'Nova categoria de receita', icon: bubble(typed || 'Outros', look),
      fields: [{ k: 'n', l: 'Nome', v: typed, autofocus: !name }],
      after: lookPicker(look),
      buttons: name ? [{ label: 'Apagar', cls: 'danger', onClick: () => deleteIncome(name) }] : [],
      mount(form) {
        const nameInput = form.querySelector('#f_n');
        nameInput.addEventListener('input', () => {
          typed = nameInput.value;
          if (!name) { const sug = lookFor(typed); look.i = sug.i; look.col = sug.col; }
          form.querySelector('.sheet-h .bub').outerHTML = bubble(typed, look);
        });
        bindPicker(form, look, () => typed);
      },
      onSubmit(r) {
        const n = r.n.trim();
        if (!n) return 'Escreve o nome.';
        if (incList().some(x => x !== name && norm(x) === norm(n))) return 'Já existe uma categoria com esse nome.';
        if (name && name !== n) {
          for (const e of entries()) if (e.ic === name) { e.ic = n; if (e.t === name) e.t = n; }
          delete S.cfg.incLook[name];
        }
        const list = S.cfg.inc.filter(x => x !== name);
        const at = name ? S.cfg.inc.indexOf(name) : -1;
        if (at >= 0) list.splice(at, 0, n); else list.push(n);
        S.cfg.inc = [...new Set(list)];
        S.cfg.incLook[n] = { i: look.i, col: look.col };
        save();
      },
    });
    return KEEP;
  },

  /* Compras planeadas (antigos "luxos") */
  lux(id) {
    const l = S.cfg.lux.find(x => x.id === id);
    const sections = [...new Set(S.cfg.lux.map(x => x.g).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt'));
    sheet({
      title: l ? l.n : 'Nova compra planeada', icon: l ? bubble(l.n, { i: l.i || 'bag', col: l.col ?? 11 }) : '',
      fields: [
        { k: 'n', l: 'Nome', v: l ? l.n : '', ph: 'Ex.: Calçado', autofocus: !l },
        { k: 'g', l: 'Secção', v: l ? l.g || '' : V.luxSec || '', ph: 'Ex.: Roupa, calçado e acessórios', list: sections },
        { k: 'y', l: 'Ano', type: 'select', o: luxYears(l), v: l ? l.y || '' : V.month.slice(0, 4) },
        { k: 'c', l: 'Conta também na categoria', type: 'select', o: [['', 'Nenhuma'], ...catOpts()], v: l ? l.c || '' : luxCatGuess(l ? l.g : V.luxSec) },
        { k: 'q', l: 'Quantos por ano', type: 'int', v: l ? l.q : 1 },
        { k: 'b', l: 'Orçamento anual (€)', type: 'money', v: l && l.b ? moneyInput(l.b) : '', ph: 'Sem orçamento' },
      ],
      after: '<p class="mut small">Ao comprares, o registo desconta nesta peça e entra também na categoria: no Início, nos orçamentos e no plano.</p>',
      buttons: l ? [{ label: 'Apagar', cls: 'danger', onClick: () => deleteLux(l) }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        const q = Math.round(Number(String(r.q).replace(',', '.')));
        if (!Number.isFinite(q) || q < 0 || q > 50) return '«Quantos por ano» tem de ser de 0 a 50.';
        const b = r.b.trim() ? parseMoney(r.b) : 0;
        if (Number.isNaN(b) || b < 0) return 'Orçamento inválido.';
        const g = r.g.trim(), c = S.cfg.cats.some(x => x.id === r.c) ? r.c : '';
        const it = l || { id: uid() };
        Object.assign(it, { n: name, q, b, g });
        if (c) it.c = c; else delete it.c;
        if (/^\d{4}$/.test(r.y)) it.y = r.y; else delete it.y;
        if (!l) S.cfg.lux.push(it);
        // As compras já feitas desta peça passam a contar na categoria escolhida.
        for (const e of entries()) if (e.l === it.id) { if (c) e.c = c; else delete e.c; }
        save();
      },
    });
  },

  /* Pagamentos regulares */
  reg(id) {
    const x = S.cfg.reg.find(r => r.id === id), mo = thisMonth();
    sheet({
      title: x ? x.n : 'Novo pagamento regular',
      fields: [
        { k: 'n', l: 'Nome', v: x ? x.n : '', ph: 'Ex.: IUC', autofocus: !x },
        { k: 'v', l: 'Valor (€)', type: 'money', v: x ? moneyInput(x.v) : '' },
        { k: 'f', l: 'De quanto em quanto tempo', type: 'select', o: FREQS, v: x ? x.f || 'm' : 'm' },
        { k: 'mo', l: 'Em que mês', type: 'select', o: MONTH_OPTS, v: x ? x.mo || 1 : +mo.slice(5, 7), show: r => r.f !== 'm' },
        { k: 'day', l: 'Dia do mês', type: 'int', v: x ? x.day : 1 },
        { k: 'c', l: 'Categoria (entra no orçamento dela)', type: 'select', o: catOpts(), v: x && x.c },
        { k: 'acc', l: 'Conta', type: 'select', o: accOpts(cashAccs()), v: x && x.acc },
        { k: 'p', l: 'Este mês já está pago?', type: 'segment', o: YESNO, v: x && x.skip === mo ? '1' : '',
          show: r => regDueIn({ f: r.f, mo: +r.mo }, mo) },
      ],
      after: '<p class="mut small">Nos trimestrais e semestrais, escolhe um dos meses do pagamento: a app calcula os outros.</p>',
      buttons: x ? [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Pagamento apagado', () => { S.cfg.reg = S.cfg.reg.filter(y => y !== x); }); } }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        const a = amount(r.v);
        if (a.error) return a.error;
        const day = Math.min(31, Math.max(1, Math.round(Number(r.day) || 1)));
        const f = REG_PERIOD[r.f] ? r.f : 'm';
        const n = { id: x ? x.id : uid(), n: name, v: a.v, day, c: r.c, acc: r.acc, f, mo: f === 'm' ? 1 : +r.mo,
          from: x ? x.from || '' : mo };
        n.skip = r.p && regDueIn(n, mo) ? mo : '';
        if (x) Object.assign(x, n); else S.cfg.reg.push(n);
        save();
      },
    });
  },

  pay(id) {
    const x = S.cfg.reg.find(r => r.id === id);
    if (!x) return;
    sheet({
      title: x.n,
      fields: [
        { k: 'v', l: 'Valor (€)', type: 'money', v: moneyInput(x.v) },
        { k: 'acc', l: 'Conta', type: 'select', o: accOpts(cashAccs()), v: x.acc },
        { k: 'd', l: 'Data', type: 'date', v: today() },
      ],
      submit: 'Registar',
      onSubmit(r) {
        const a = amount(r.v);
        if (a.error) return a.error;
        if (!r.d) return 'Escolhe a data.';
        add({ id: uid(), d: r.d, t: x.n, v: a.v, k: 'conta', acc: r.acc, c: x.c, r: id });
      },
    });
  },

  remind(id) {
    const r = S.cfg.reg.find(x => x.id === id);
    if (!r) return;
    const t = today(), on = ym => `${ym}-${String(Math.min(r.day, daysInMonth(ym))).padStart(2, '0')}`;
    let d = on(regNext(r, t.slice(0, 7)));
    if (d < t) d = on(regNext(r, addMonths(t.slice(0, 7), 1)));
    const p = regPeriod(r);
    const rule = p === 12 ? 'FREQ=YEARLY' : 'FREQ=MONTHLY' + (p > 1 ? ';INTERVAL=' + p : '') + (r.day > 28 ? ';BYMONTHDAY=-1' : '');
    gcal('Pagar: ' + r.n, d, '0900', rule);
  },

  daily() { gcal('Registar despesas', today(), '2100', 'FREQ=DAILY'); },

  /* Metas de poupança */
  goal(id) {
    const x = S.cfg.goals.find(g => g.id === id);
    const y = thisMonth().slice(0, 4), ny = String(+y + 1);
    const SRC = [
      ['', 'Vou juntando à mão'],
      ['all', 'Todo o dinheiro (disponível + investimentos)'],
      ['cash', 'Dinheiro disponível (sem investimentos)'],
      { group: 'Saldo de uma conta', items: S.cfg.accs.map(a => ['acc:' + a.n, a.n]) },
      { group: 'Poupança do ano (receitas − despesas)', items: [[`year:${y}`, `Poupança de ${y}`], [`year:${ny}`, `Poupança de ${ny}`]] },
    ];
    sheet({
      title: x ? x.n : 'Nova meta',
      fields: [
        { k: 'n', l: 'Nome', v: x ? x.n : '', ph: 'Ex.: Férias', autofocus: !x },
        { k: 't', l: 'Valor a atingir (€)', type: 'money', v: x ? moneyInput(x.t) : '' },
        { k: 'src', l: 'Como conta o que já tens', type: 'select', o: SRC, v: x ? x.src || '' : '' },
        { k: 's', l: 'Já juntaste (€)', type: 'money', v: x ? moneyInput(x.s || 0) : '0', show: r => !r.src },
        { k: 'd', l: 'Prazo (opcional)', type: 'date', v: x ? x.d || '' : '' },
      ],
      buttons: x ? [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Meta apagada', () => { S.cfg.goals = S.cfg.goals.filter(g => g !== x); }); } }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        const t = amount(r.t);
        if (t.error) return t.error;
        const s = !r.src && r.s.trim() ? parseMoney(r.s) : (x && x.s) || 0;
        if (Number.isNaN(s) || s < 0) return '«Já juntaste» tem de ser um valor válido.';
        const n = { id: x ? x.id : uid(), n: name, t: t.v, s, src: r.src, d: r.d || '' };
        if (x) Object.assign(x, n); else S.cfg.goals.push(n);
        save();
      },
    });
  },

  juntar(id) {
    const g = S.cfg.goals.find(x => x.id === id);
    if (!g) return;
    sheet({
      title: 'Juntar a ' + g.n,
      fields: [{ k: 'v', l: 'Valor (€)', type: 'money', autofocus: true }],
      onSubmit(r) {
        const a = amount(r.v);
        if (a.error) return a.error;
        g.s = round2(g.s + a.v);
        save();
      },
    });
  },

  /* Plano anual (previsto vs real) */
  goyear(y) { V.month = `${y}-01`; V.budgetMode = 'plano'; V.budgetView = 'mês'; rerender(); },

  newplan(y) {
    if (!S.cfg.plan[y]) {
      const p = fixPlan({});
      S.cfg.cats.forEach(c => { if (c.m) p.c[c.n] = Array(12).fill(c.m); });
      S.cfg.plan[y] = p;
      save();
      toast(`Plano de ${y} criado`);
    }
    ACTIONS.goyear(y);
  },

  plan(name) {
    const y = V.month.slice(0, 4), mi = +V.month.slice(5, 7) - 1, p = S.cfg.plan[y];
    if (!p) return;
    const free = S.cfg.cats.filter(c => !p.c[c.n] && !regPlan(S.cfg, y)[c.n]).sort(byName);
    if (!name && !free.length) { toast('Todas as categorias já estão no plano.'); return; }
    const c = name && S.cfg.cats.find(x => x.n === name);
    const vals = name && p.c[name] ? p.c[name] : Array(12).fill(0);
    const groups = [...new Set(Object.values(p.g))].sort();
    // Pagamentos regulares desta categoria: entram sozinhos no plano, por cima do que escreveres.
    const regOf = name ? regPlan(S.cfg, y)[name] : null;
    const regSum = regOf ? regOf.reduce((s, v) => s + v, 0) : 0;
    const regList = name ? S.cfg.reg.filter(r => (S.cfg.cats.find(c2 => c2.id === r.c) || {}).n === name) : [];
    const regInfo = regList.length ? `<div class="box reginfo"><b>Pagamentos regulares (já incluídos)</b>
      ${regList.map(r => `<span class="prow"><span class="mut">${esc(r.n)} · ${esc(FREQS.find(f => f[0] === (r.f || 'm'))[1].toLowerCase())}</span><b>${eur(r.v)}</b></span>`).join('')}
      <span class="prow tot"><span>No ano</span><b>${eur(regSum)}</b></span></div>` : '';
    // Os 12 meses à vista, todos alteráveis; "Igual em todos" copia um valor para o ano inteiro.
    const grid = regInfo + `<p class="fl">${regList.length ? 'Mais, além dos pagamentos regulares (€)' : 'Valor previsto em cada mês (€)'}</p>
      <div class="mgrid">${vals.map((v, i) => `<label class="${i === mi ? 'cur' : ''}"><span>${esc(monthLong(`${y}-${String(i + 1).padStart(2, '0')}`).slice(0, 3))}</span>
        <input id="pm_${i}" inputmode="decimal" autocomplete="off" value="${v ? esc(moneyInput(v)) : ''}" placeholder="0"></label>`).join('')}</div>
      <div class="mgrid-tot"><span class="mut">Total do ano</span><b id="pm_tot"></b></div>
      <div class="fillrow"><input id="pm_all" inputmode="decimal" autocomplete="off" placeholder="Valor"><button type="button" id="pm_fill">Igual em todos os meses</button></div>`;
    sheet({
      title: name || 'Orçamentar categoria', icon: name ? (c ? catIcon(c) : bubble(name)) : '',
      fields: [
        ...(name ? [] : [{ k: 'n', l: 'Categoria', type: 'select', o: free.map(x => [x.n, x.n]) }]),
        { k: 'g', l: 'Grupo (opcional)', v: name ? p.g[name] || '' : '', ph: 'Ex.: Carro', list: groups },
      ],
      after: grid,
      buttons: name ? [{ label: 'Tirar do plano', cls: 'danger', onClick() { withUndo(`${name} saiu do plano`, () => { delete p.c[name]; delete p.g[name]; }); } }] : [],
      mount(form) {
        const ins = Array.from({ length: 12 }, (_, i) => form.querySelector('#pm_' + i));
        const tot = () => { form.querySelector('#pm_tot').textContent = eur(regSum + ins.reduce((s, x) => s + (parseMoney(x.value) || 0), 0)); };
        form.addEventListener('input', tot);
        form.querySelector('#pm_fill').onclick = () => {
          const v = parseMoney(form.querySelector('#pm_all').value);
          if (Number.isNaN(v) || v < 0) return;
          ins.forEach(x => { x.value = v ? moneyInput(v) : ''; });
          tot();
        };
        tot();
      },
      onSubmit(r) {
        const k = name || r.n;
        if (!k) return 'Escolhe a categoria.';
        const out = [];
        for (let i = 0; i < 12; i++) {
          const s = document.getElementById('pm_' + i).value.trim();
          const v = s ? parseMoney(s) : 0;
          if (Number.isNaN(v) || v < 0) return `O valor de ${monthLong(`${y}-${String(i + 1).padStart(2, '0')}`)} não é válido.`;
          out.push(round2(v));
        }
        p.c[k] = out;
        if (r.g.trim()) p.g[k] = r.g.trim(); else delete p.g[k];
        save();
      },
    });
  },

  planinc() {
    const y = V.month.slice(0, 4), mi = +V.month.slice(5, 7) - 1, p = S.cfg.plan[y];
    if (!p) return;
    if (p.rend && p.rend.length) { go('rendimentos'); return; }
    sheet({
      title: `Receita prevista · ${monthLong(V.month)}`,
      fields: [
        { k: 'v', l: 'Valor (€)', type: 'money', v: moneyInput(p.inc[mi]), autofocus: true },
        { k: 'w', l: 'Aplicar a', type: 'select', o: APPLY, v: '1' },
      ],
      onSubmit(r) {
        const v = r.v.trim() ? parseMoney(r.v) : 0;
        if (Number.isNaN(v) || v < 0) return 'Escreve um valor válido.';
        applyMonths(p.inc, mi, r.w, v);
        save();
      },
    });
  },

  /* Etiquetas */
  tagopen(t) { V.tag = t; go('etiqueta'); },

  tagedit(t) {
    const withTag = () => entries().filter(e => hasTag(e, t));
    const n = withTag().length;
    sheet({
      title: '#' + t,
      fields: [{ k: 'n', l: 'Nome da etiqueta', v: t }],
      after: `<p class="mut small">Está em ${n} ${n === 1 ? 'movimento' : 'movimentos'}. Se escolheres o nome de outra etiqueta, as duas juntam-se.</p>`,
      buttons: [{
        label: 'Apagar etiqueta', cls: 'danger', onClick() {
          // Só tira a etiqueta: os movimentos ficam todos.
          withUndo(`#${t} apagada (os movimentos ficam)`, () => {
            for (const e of withTag()) { e.tg = e.tg.filter(x => norm(x) !== norm(t)); if (!e.tg.length) delete e.tg; }
          });
          go('etiquetas');
        },
      }],
      onSubmit(r) {
        let nt = cleanTag(r.n);
        if (!nt) return 'Escreve o nome.';
        if (nt === t) return;
        // Se já houver outra etiqueta com este nome, fica a escrita dela (ex.: "ferias" → "Férias").
        const other = tagList(entries()).find(x => norm(x.t) === norm(nt) && norm(x.t) !== norm(t));
        if (other) nt = other.t;
        withUndo(`Agora é #${nt}`, () => {
          for (const e of withTag()) {
            e.tg = e.tg.filter(x => norm(x) !== norm(t) && norm(x) !== norm(nt));
            e.tg.push(nt);
          }
        });
        V.tag = nt;
      },
    });
  },

  /* Rendimentos previstos (linhas que fazem a receita prevista do plano) */
  rendimentos() { go('rendimentos'); },
  inccats() { V.catTab = 'rec'; go('categorias'); },

  rendtpl() {
    const y = V.month.slice(0, 4);
    const cats = incList(), ic = n => (cats.includes(n) ? n : '');
    withUndo('Rendimentos criados: escreve os valores', () => {
      const p = S.cfg.plan[y] || (S.cfg.plan[y] = fixPlan({}));
      p.rend = [
        { id: uid(), n: 'Salário', v: 0, m: [], ic: ic('Salário') },
        { id: uid(), n: 'Subsídio de férias', v: 0, m: [7], ic: ic('Salário') },
        { id: uid(), n: 'Subsídio de Natal', v: 0, m: [11], ic: ic('Salário') },
        { id: uid(), n: 'Reembolso de IRS', v: 0, m: [6], ic: ic('Reembolso IRS') || ic('Reembolsos') },
        { id: uid(), n: 'Bónus', v: 0, m: [3], ic: ic('Bónus') },
      ];
      p.inc = rendInc(p.rend);
    });
  },

  rend(id) {
    const y = V.month.slice(0, 4), p = S.cfg.plan[y];
    const r = p && p.rend ? p.rend.find(x => x.id === id) : null;
    const chosen = new Set(r ? r.m : []);
    const cats = incList();
    const NEW = '\u0001nova';
    const chips = `<div class="mchips" id="mchips">${Array.from({ length: 12 }, (_, i) =>
      `<button type="button" class="chip" data-mm="${i + 1}" aria-pressed="${chosen.has(i + 1)}"><b>${esc(monthLong(`${y}-${String(i + 1).padStart(2, '0')}`).slice(0, 3))}</b></button>`).join('')}</div>`;
    sheet({
      title: r ? r.n : 'Novo rendimento', icon: r ? incIcon(r.ic || r.n) : '',
      fields: [
        { k: 'n', l: 'Nome', v: r ? r.n : '', ph: 'Ex.: Salário', autofocus: !r },
        { k: 'v', l: 'Valor (€)', type: 'money', v: r && r.v ? moneyInput(r.v) : '', ph: 'Por saber' },
        { k: 'w', l: 'Quando', type: 'segment', o: [['all', 'Todos os meses'], ['some', 'Só nalguns meses']], v: r && r.m.length ? 'some' : 'all' },
        { k: 'ic', l: 'Categoria de receita', type: 'select', o: [['', 'Nenhuma'], ...cats.map(n => [n, n]), [NEW, '+ Criar categoria com este nome']], v: r ? r.ic || '' : '' },
      ],
      after: chips,
      buttons: r ? [{ label: 'Apagar', cls: 'danger', onClick() {
        withUndo('Rendimento apagado', () => { p.rend = p.rend.filter(x => x !== r); p.inc = rendInc(p.rend); });
      } }] : [],
      mount(form) {
        const box = form.querySelector('#mchips'), seg = () => form.querySelector('input[name="f_w"]:checked').value;
        form.querySelector('[data-f="w"]').after(box);
        const sync = () => { box.hidden = seg() !== 'some'; };
        form.addEventListener('change', sync);
        box.addEventListener('click', ev => {
          const b = ev.target.closest('[data-mm]');
          if (!b) return;
          const m = +b.dataset.mm;
          if (chosen.has(m)) chosen.delete(m); else chosen.add(m);
          b.setAttribute('aria-pressed', String(chosen.has(m)));
        });
        sync();
      },
      onSubmit(f) {
        const name = f.n.trim();
        if (!name) return 'Escreve o nome.';
        const v = f.v.trim() ? parseMoney(f.v) : 0;
        if (Number.isNaN(v) || v < 0) return 'Escreve um valor válido (ou deixa vazio se ainda não souberes).';
        const m = f.w === 'some' ? [...chosen].sort((a, b) => a - b) : [];
        if (f.w === 'some' && !m.length) return 'Escolhe pelo menos um mês.';
        let ic = f.ic;
        if (ic === NEW) { ic = name; if (!S.cfg.inc.includes(name)) S.cfg.inc.push(name); }
        const plan = S.cfg.plan[y] || (S.cfg.plan[y] = fixPlan({}));
        if (!plan.rend) plan.rend = [];
        const line = { id: r ? r.id : uid(), n: name, v, m, ic };
        const i = plan.rend.findIndex(x => x.id === line.id);
        if (i >= 0) plan.rend[i] = line; else plan.rend.push(line);
        plan.inc = rendInc(plan.rend);
        save();
      },
    });
  },

  async avg() {
    const y = V.month.slice(0, 4);
    const ok = await confirmSheet({
      title: `Preencher com a média de ${y - 1}?`,
      text: `Os valores previstos de ${y} passam a ser a média mensal de ${y - 1}.`,
      ok: 'Preencher',
    });
    if (!ok) return;
    withUndo('Plano preenchido com as médias', () => {
      const p = S.cfg.plan[y], avg = planAverages(S.cfg, entries(), +y);
      new Set([...Object.keys(p.c), ...Object.keys(avg.cats)]).forEach(n => { p.c[n] = Array(12).fill(Math.round((avg.cats[n] || 0) / avg.months)); });
      if (!(p.rend && p.rend.length)) p.inc = Array(12).fill(Math.round(avg.inc / avg.months));
    });
  },

  async delplan() {
    const y = V.month.slice(0, 4);
    const ok = await confirmSheet({ title: `Apagar o plano de ${y}?`, text: 'Os movimentos ficam; só os valores previstos são apagados.', ok: 'Apagar plano', danger: true });
    if (!ok) return;
    withUndo(`Plano de ${y} apagado`, () => { delete S.cfg.plan[y]; V.budgetMode = ''; });
  },

  /* Dados */
  theme(v) { setTheme(v); rerender(); },
  /* Segurança: PIN e impressão digital */
  pin() {
    const on = pinOn();
    let failFn = () => {};
    sheet({
      title: on ? 'Bloqueio com PIN' : 'Ativar bloqueio com PIN', icon: bubble('PIN', { i: 'lock', col: 9 }),
      body: on ? '' : '<p class="mut">A app pede o PIN ao abrir e quando voltas a ela depois de 1 minuto. Se o esqueceres, só entras repondo uma cópia de segurança.</p>',
      fields: [
        ...(on ? [{ k: 'cur', l: 'PIN atual', type: 'pin', autofocus: true }] : []),
        { k: 'p1', l: on ? 'Novo PIN (4 a 6 algarismos)' : 'PIN (4 a 6 algarismos)', type: 'pin', autofocus: !on },
        { k: 'p2', l: 'Repete o PIN', type: 'pin' },
      ],
      submit: on ? 'Mudar PIN' : 'Ativar',
      buttons: on ? [{ label: 'Desativar', cls: 'danger', onClick(r) {
        checkPin(r.cur).then(ok => {
          if (!ok) return failFn('O PIN atual está errado.');
          clearPin(); $('#dlg').close(); rerender(); toast('Bloqueio desativado');
        });
        return KEEP;
      } }] : [],
      mount(form, fail) { failFn = fail; },
      onSubmit(r) {
        if (!validPin(r.p1)) return 'O PIN tem de ter 4 a 6 algarismos.';
        if (r.p1 !== r.p2) return 'Os dois PIN não são iguais.';
        (on ? checkPin(r.cur) : Promise.resolve(true)).then(async ok => {
          if (!ok) return failFn('O PIN atual está errado.');
          await setPin(r.p1);
          $('#dlg').close(); rerender(); toast(on ? 'PIN alterado' : 'Bloqueio ativado');
        });
        return KEEP;
      },
    });
    return KEEP;
  },
  async bio() {
    if (!pinOn()) return toast('Ativa primeiro o PIN');
    if (bioOn()) { disableBio(); rerender(); return toast('Impressão digital desativada'); }
    if (!(await bioAvailable())) return toast('Este aparelho não tem impressão digital disponível');
    if (await enableBio()) { rerender(); toast('Impressão digital ativada'); }
    else toast('Não foi possível ativar');
  },
  lockNow() { lockNow(); },

  /** Início: somar (ou não) os investimentos ao disponível. */
  suminv() {
    V.sumInv = !V.sumInv;
    writePref('orc-somar', V.sumInv ? '1' : '0');
    rerender();
  },

  /** Cópia de segurança: no telemóvel abre o menu Partilhar (Guardar no Drive…); no computador descarrega. */
  async backup() {
    const name = `orcamento-copia-${today()}`, text = backupJSON();
    const done = msg => { S.cfg.bk = today(); save(); rerender(); toast(msg); };
    // O Chrome só deixa partilhar alguns tipos de ficheiro: tenta .json e, se não der, .txt (o conteúdo é o mesmo).
    const file = [new File([text], name + '.json', { type: 'application/json' }), new File([text], name + '.txt', { type: 'text/plain' })]
      .find(f => navigator.canShare && navigator.canShare({ files: [f] }));
    if (file) {
      try {
        await navigator.share({ files: [file], title: 'Cópia de segurança do orçamento' });
        return done('Cópia enviada');
      } catch (e) {
        if (e && e.name === 'AbortError') return toast('Cópia cancelada');
      }
    }
    download(name + '.json', text);
    done('Cópia guardada nas Transferências');
  },

  restore() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,.txt,application/json,text/plain';
    input.onchange = async () => {
      const file = input.files && input.files[0];
      if (!file) return;
      let parsed;
      try { parsed = parseBackup(await file.text()); } catch { toast('Esse ficheiro não é uma cópia desta app.'); return; }
      if (parsed.kind === 'plan') {
        const years = Object.keys(parsed.plan), bits = [];
        if (years.length) bits.push(`o plano de <b>${years.join(', ')}</b> (substitui o que lá estiver)`);
        if (parsed.reg.length) bits.push(`<b>${parsed.reg.length}</b> pagamentos regulares`);
        if (parsed.lux.length) bits.push(`<b>${parsed.lux.length}</b> compras planeadas`);
        if (parsed.goals.length) bits.push(`<b>${parsed.goals.length}</b> ${parsed.goals.length === 1 ? 'meta' : 'metas'}`);
        if (!bits.length) { toast('Esse ficheiro não tem nada para importar.'); return; }
        const ok = await confirmSheet({
          title: 'Importar este plano?',
          text: `Traz ${bits.join(', ')}. Os que já existirem com o mesmo nome são atualizados.
            Os teus movimentos e saldos não mudam.`,
          ok: 'Importar',
        });
        if (!ok) return;
        withUndo('Plano importado', () => importPlan(parsed));
        return;
      }
      const d = parsed.data, dates = Object.values(d.months).flat().map(e => e.d).sort();
      const ok = await confirmSheet({
        title: 'Repor esta cópia?',
        text: `O ficheiro tem <b>${dates.length} movimentos</b>${dates.length ? ` (de ${fmtDate(dates[0])} a ${fmtDate(dates[dates.length - 1])})` : ''}.
          Substitui <b>tudo</b> o que está agora na app (${entries().length} movimentos).`,
        ok: 'Repor cópia', danger: true,
      });
      if (!ok) return;
      withUndo('Cópia reposta', () => { replaceAll(d); V.acc = ''; });
    };
    input.click();
  },

  export() {
    download(`orcamento-${today()}.csv`, toCSV(S.cfg, entries()), 'text/csv;charset=utf-8');
    toast('CSV guardado nas Transferências');
  },
};

/** Pequeno gráfico de linha com a evolução do valor de um investimento. */
function spark(hist) {
  const W = 300, H = 70, vs = hist.map(h => h.v), min = Math.min(...vs), max = Math.max(...vs), span = max - min || 1;
  const pts = hist.map((h, i) => `${(i / (hist.length - 1)) * W},${H - 6 - ((h.v - min) / span) * (H - 12)}`).join(' ');
  const up = vs[vs.length - 1] >= vs[0];
  return `<svg class="spark ${up ? 'up' : 'down'}" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-label="Evolução do valor">
    <polyline points="${pts}" fill="none" vector-effect="non-scaling-stroke"/></svg>
    <div class="row mut small"><span>${fmtDate(hist[0].d)}</span><span>${fmtDate(hist[hist.length - 1].d)}</span></div>`;
}
