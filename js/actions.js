// actions.js — o que acontece quando tocas num botão.
// No HTML, um botão com data-a="quick" data-v="c3" chama ACTIONS.quick('c3').

import { S, V, entries, save, rerender, addEntry, removeEntry, findEntry, replaceAll, backupJSON, parseBackup, fixPlan, writePref } from './store.js';
import { sheet, confirmSheet, toast, withUndo, KEEP, setTheme, entryList, catIcon, incIcon, catSaved, incSaved, luxSaved } from './ui.js';
import { $, esc, eur, uid, today, thisMonth, addDays, addMonths, daysInMonth, parseMoney, moneyInput, fmtDate, monthLong, download, norm, round2, sumV } from './util.js';
import { balances, accountNets, usage, cardDebt, planAverages, toCSV, lastMonths, monthlySums, isExpense } from './calc.js';
import { go, back } from './router.js';
import { entrySheet } from './entry.js';
import { glyph, bubble, COLORS, ICON_KEYS, lookFor, accLook, invType, invProvider } from './icons.js';
import { homeGroupEntries, groupKey } from './views/inicio.js';
import { miniChart } from './charts.js';
import { pinOn, validPin, setPin, checkPin, clearPin, bioOn, bioAvailable, enableBio, disableBio, lockNow } from './lock.js';

/** Mostrado em "Mais". Muda também VERSION em sw.js quando publicares. */
export const APP_VERSION = '3.10 · 13/12/2026';

/* ---------- Opções e validações ---------- */

const YESNO = [['', 'Não'], ['1', 'Sim']];
const APPLY = [['1', 'Só este mês'], ['2', 'Este mês e os seguintes'], ['3', 'Todo o ano']];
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
    }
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

/* ---------- Ações ---------- */

export const ACTIONS = {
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
  tr: () => entrySheet({ kind: 'tr' }),
  edit(id) {
    const e = findEntry(id);
    if (!e) return;
    if (e.k === 'fat') editFat(e); else entrySheet({ e });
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
    sheet({
      title: a ? a.n : 'Nova conta', icon: a ? bubble(a.n, accLook(a)) : '',
      fields: [
        { k: 'n', l: 'Nome', v: a ? a.n : '', autofocus: !a },
        { k: 'v', l: 'Saldo atual (€)', type: 'money', v: a ? moneyInput(balNow(a.n)) : '' },
      ],
      buttons: a && S.cfg.accs.length > 1 ? [{ label: 'Apagar', cls: 'danger', onClick: () => deleteAccount(a) }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome da conta.';
        if (S.cfg.accs.some(x => x !== a && norm(x.n) === norm(name))) return 'Já existe uma conta com esse nome.';
        const v = parseMoney(r.v);
        if (Number.isNaN(v)) return 'Escreve o saldo atual (pode ser 0).';
        const x = a || { n: name, s: 0 };
        if (a && a.n !== name) renameAccount(a.n, name);
        x.n = name;
        if (!a) S.cfg.accs.push(x);
        x.s = round2(v - (accountNets(S.cfg, entries())[x.n] || 0));
        save();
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
    sheet({
      title: l ? l.n : 'Nova compra planeada', icon: l ? bubble(l.n, { i: l.i || 'bag', col: l.col ?? 11 }) : '',
      fields: [
        { k: 'n', l: 'Nome', v: l ? l.n : '', ph: 'Ex.: Sapatilhas', autofocus: !l },
        { k: 'q', l: 'Quantos por ano', type: 'int', v: l ? l.q : 1 },
        { k: 'b', l: 'Orçamento anual (€)', type: 'money', v: l && l.b ? moneyInput(l.b) : '', ph: 'Sem orçamento' },
      ],
      buttons: l ? [{ label: 'Apagar', cls: 'danger', onClick: () => deleteLux(l) }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        const q = Math.round(Number(String(r.q).replace(',', '.')));
        if (!Number.isFinite(q) || q < 0 || q > 50) return '«Quantos por ano» tem de ser de 0 a 50.';
        const b = r.b.trim() ? parseMoney(r.b) : 0;
        if (Number.isNaN(b) || b < 0) return 'Orçamento inválido.';
        if (l) Object.assign(l, { n: name, q, b });
        else S.cfg.lux.push({ id: uid(), n: name, q, b });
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
        { k: 'n', l: 'Nome', v: x ? x.n : '', ph: 'Ex.: Renda', autofocus: !x },
        { k: 'v', l: 'Valor (€)', type: 'money', v: x ? moneyInput(x.v) : '' },
        { k: 'day', l: 'Dia do mês', type: 'int', v: x ? x.day : 1 },
        { k: 'c', l: 'Categoria', type: 'select', o: catOpts(), v: x && x.c },
        { k: 'acc', l: 'Conta', type: 'select', o: accOpts(cashAccs()), v: x && x.acc },
        { k: 'p', l: 'Este mês já está pago?', type: 'segment', o: YESNO, v: x && x.skip === mo ? '1' : '' },
      ],
      buttons: x ? [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Pagamento apagado', () => { S.cfg.reg = S.cfg.reg.filter(y => y !== x); }); } }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        const a = amount(r.v);
        if (a.error) return a.error;
        const day = Math.min(31, Math.max(1, Math.round(Number(r.day) || 1)));
        const n = { id: x ? x.id : uid(), n: name, v: a.v, day, c: r.c, acc: r.acc, skip: r.p ? mo : '' };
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
    let d = on(t.slice(0, 7));
    if (d < t) d = on(addMonths(t.slice(0, 7), 1));
    gcal('Pagar: ' + r.n, d, '0900', 'FREQ=MONTHLY' + (r.day > 28 ? ';BYMONTHDAY=-1' : ''));
  },

  daily() { gcal('Registar despesas', today(), '2100', 'FREQ=DAILY'); },

  /* Metas de poupança */
  goal(id) {
    const x = S.cfg.goals.find(g => g.id === id);
    sheet({
      title: x ? x.n : 'Nova meta',
      fields: [
        { k: 'n', l: 'Nome', v: x ? x.n : '', ph: 'Ex.: Férias', autofocus: !x },
        { k: 't', l: 'Valor a atingir (€)', type: 'money', v: x ? moneyInput(x.t) : '' },
        { k: 's', l: 'Já juntaste (€)', type: 'money', v: x ? moneyInput(x.s) : '0' },
      ],
      buttons: x ? [{ label: 'Apagar', cls: 'danger', onClick() { withUndo('Meta apagada', () => { S.cfg.goals = S.cfg.goals.filter(g => g !== x); }); } }] : [],
      onSubmit(r) {
        const name = r.n.trim();
        if (!name) return 'Escreve o nome.';
        const t = amount(r.t);
        if (t.error) return t.error;
        const s = r.s.trim() ? parseMoney(r.s) : 0;
        if (Number.isNaN(s) || s < 0) return '«Já juntaste» tem de ser um valor válido.';
        const n = { id: x ? x.id : uid(), n: name, t: t.v, s };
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
    const free = S.cfg.cats.filter(c => !p.c[c.n]).sort(byName);
    if (!name && !free.length) { toast('Todas as categorias já estão no plano.'); return; }
    const c = name && S.cfg.cats.find(x => x.n === name);
    sheet({
      title: name || 'Orçamentar categoria', icon: name ? (c ? catIcon(c) : bubble(name)) : '',
      fields: [
        ...(name ? [] : [{ k: 'n', l: 'Categoria', type: 'select', o: free.map(x => [x.n, x.n]) }]),
        { k: 'v', l: `Valor para ${monthLong(V.month)} (€)`, type: 'money', v: name && p.c[name] ? moneyInput(p.c[name][mi]) : '', autofocus: true },
        { k: 'w', l: 'Aplicar a', type: 'select', o: APPLY, v: '1' },
        { k: 'g', l: 'Grupo (opcional)', v: name ? p.g[name] || '' : '', ph: 'Ex.: Carro' },
      ],
      onSubmit(r) {
        const k = name || r.n;
        if (!k) return 'Escolhe a categoria.';
        const v = r.v.trim() ? parseMoney(r.v) : NaN;
        if (Number.isNaN(v) || v < 0) return 'Escreve um valor (pode ser 0).';
        applyMonths(p.c[k] || (p.c[k] = Array(12).fill(0)), mi, r.w, v);
        if (r.g.trim()) p.g[k] = r.g.trim(); else delete p.g[k];
        save();
      },
    });
  },

  planinc() {
    const y = V.month.slice(0, 4), mi = +V.month.slice(5, 7) - 1, p = S.cfg.plan[y];
    if (!p) return;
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
      p.inc = Array(12).fill(Math.round(avg.inc / avg.months));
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
        withUndo('Plano importado', () => {
          for (const [y, p] of Object.entries(parsed.plan)) S.cfg.plan[y] = fixPlan(p);
          Object.values(parsed.plan).forEach(p => Object.keys(p.c).forEach(n => {
            if (!S.cfg.cats.some(c => c.n === n)) S.cfg.cats.push({ id: uid(), n, m: 0, a: 0 });
          }));
        });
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
