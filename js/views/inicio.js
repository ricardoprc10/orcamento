// Ecrã "Início": saldo, despesas ou receitas do período por categoria, com os limites.

import { S, V, entries, rerender } from '../store.js';
import { $, esc, eur, monthLabel, monthLong, addMonths, dayLabel, fmtDate, today } from '../util.js';
import { balances, dailyAllowance, rangeFor, inRange, isExpense, limitOf, compareRanges, pctChange, monthForecast } from '../calc.js';
import { periodNav, segButtons, catSaved, incSaved, luxSaved } from '../ui.js';
import { glyph, bubble, lookFor, COLORS } from '../icons.js';

const VIEWS = [['dia', 'Dia'], ['semana', 'Semana'], ['mês', 'Mês'], ['ano', 'Ano'], ['período', 'Período']];

const range = () => rangeFor(V.view, { ref: V.ref, month: V.month, year: V.month.slice(0, 4), p1: V.p1, p2: V.p2 });

/** Conta escolhida no topo (se ainda existir). */
const pickedAcc = () => (V.acc && S.cfg.accs.some(a => a.n === V.acc && !a.inv) ? V.acc : '');

/** Movimentos do tipo em vista (e da conta escolhida), num intervalo de datas. */
function kindEntries(r) {
  const acc = pickedAcc();
  return inRange(entries(), r).filter(e =>
    (V.kind === 'rec' ? e.k === 'rec' : isExpense(e)) && (!acc || (e.acc === acc && e.k !== 'card')));
}

/** Movimentos do período (e da conta escolhida) do tipo em vista. */
export const homeEntries = () => kindEntries(range());

// Uma compra ligada a uma categoria aparece nessa categoria; as outras compras têm linha própria.
export const groupKey = e => (e.k === 'rec' ? 'i:' + (e.ic || '') : e.c ? 'c:' + e.c : e.l ? 'l:' + e.l : 'c:');

const PREV = { 'mês': m => 'que em ' + monthLong(addMonths(m, -1)), ano: m => 'que em ' + (+m.slice(0, 4) - 1), semana: () => 'que na semana anterior', dia: () => 'que no dia anterior', 'período': () => 'que no período anterior' };

/** "▲ 12%" com a cor certa: gastar mais é mau, receber mais é bom. */
function delta(p, cls = '') {
  if (p == null || Math.abs(p) < 0.5) return '';
  const up = p > 0, good = V.kind === 'rec' ? up : !up;
  const txt = p >= 200 ? `${Math.round(1 + p / 100)}×` : `${Math.round(Math.abs(p))}%`; // +4800% lê-se melhor como 49×
  return `<span class="dl ${good ? 'pos' : 'neg'} ${cls}">${up ? '▲' : '▼'} ${txt}</span>`;
}

/** Movimentos de uma linha da lista (key = "c:id", "l:id" ou "i:nome"). */
export const homeGroupEntries = key => homeEntries().filter(e => groupKey(e) === key);

function title(from, to) {
  if (V.view === 'mês') return monthLabel(V.month);
  if (V.view === 'ano') return V.month.slice(0, 4);
  if (V.view === 'dia') return dayLabel(from);
  return `${fmtDate(from).slice(0, 5)} – ${fmtDate(to).slice(0, 5)}`;
}

export function render() {
  const cfg = S.cfg, all = entries(), t = today();
  const bals = balances(cfg, all);
  const cash = bals.filter(b => !b.inv), inv = bals.filter(b => b.inv);
  const available = cash.reduce((s, b) => s + b.bal, 0);
  const acc = pickedAcc();
  const al = dailyAllowance(cfg, S.months, available, t);
  const invValue = inv.reduce((s, b) => s + b.value, 0);
  const sumInv = !acc && V.sumInv && inv.length > 0;
  const shown = acc ? cash.find(b => b.n === acc).bal : sumInv ? available + invValue : available;

  const [from, to] = range();
  const list = homeEntries();
  const groups = new Map();
  for (const e of list) {
    const k = groupKey(e);
    const g = groups.get(k) || { k, v: 0, n: 0 };
    g.v += e.v; g.n++;
    groups.set(k, g);
  }
  // Comparação com o mesmo pedaço do período anterior.
  const { cur, prev } = compareRanges(V.view, [from, to], t);
  const sumBy = list => { const m = new Map(); for (const e of list) m.set(groupKey(e), (m.get(groupKey(e)) || 0) + e.v); return m; };
  const nowBy = sumBy(kindEntries(cur)), prevBy = sumBy(kindEntries(prev));
  const nowSum = [...nowBy.values()].reduce((s, v) => s + v, 0), prevSum = [...prevBy.values()].reduce((s, v) => s + v, 0);

  const rows = [...groups.values()].map(g => ({ ...describe(g), p: pctChange(nowBy.get(g.k) || 0, prevBy.get(g.k) || 0) })).sort((a, b) => b.v - a.v);
  const sum = rows.reduce((s, r) => s + r.v, 0);
  const totalDelta = pctChange(nowSum, prevSum);
  const cmp = totalDelta == null || Math.abs(totalDelta) < 0.5 ? ''
    : `<p class="cmp">${delta(totalDelta)} <span class="mut">${PREV[V.view](V.month)}${cur[1] < to && V.view !== 'dia' ? ' (mesmos dias)' : ''}</span></p>`;

  // Previsão: só no mês atual, nas despesas de todas as contas.
  let fc = '';
  if (V.view === 'mês' && V.month === t.slice(0, 7) && V.kind === 'desp' && !acc) {
    const f = monthForecast(cfg, S.months, t);
    if (f.elapsed >= 3 && f.elapsed < f.days) {
      const names = f.risks.map(x => x.c.n);
      fc = `<div class="fc"><span class="mut">A este ritmo, no fim do mês:</span> <b>${eur(f.projected)}</b></div>`
        + (names.length ? `<button class="notice warn-sm" data-a="tab" data-v="orcamentos">${glyph('target')}<span>${esc(names.length > 2 ? names.slice(0, 2).join(', ') + ` e mais ${names.length - 2}` : names.join(' e '))} ${names.length > 1 ? 'podem' : 'pode'} passar o limite</span>${glyph('right')}</button>` : '');
    }
  }

  const notice = cfg.bk && (Date.parse(t) - Date.parse(cfg.bk)) / 864e5 <= 7 ? '' : `<button class="notice" data-a="backup">${glyph('download')}
      <span>${cfg.bk ? `Última cópia a ${fmtDate(cfg.bk)}` : 'Ainda sem cópia de segurança'}</span><b>Fazer cópia</b></button>`;

  return `<section class="hero bal">
      <header class="home-h">
        <button class="accpick" data-a="pickacc">${esc(acc || (sumInv ? 'Total' : 'Disponível'))} ${glyph('down')}</button>
        <button class="icon-btn" data-a="find" aria-label="Pesquisar">${glyph('search')}</button>
      </header>
      <div class="total">${money(shown)}</div>
      ${sumInv ? `<p class="split">${eur(available)} disponível + ${eur(invValue)} investido</p>` : ''}
      <div class="chips">
        ${acc ? '' : `<span class="pill2">${glyph('wallet')}<span><b>${eur(al.perDay)}</b> por dia</span></span>`}
        ${inv.length && !acc ? `<button class="pill2 tog" data-a="suminv" role="checkbox" aria-checked="${sumInv}">
            <span class="cbox">${sumInv ? glyph('check') : ''}</span><span>Investimentos</span></button>` : ''}
      </div>
    </section>
    ${notice}
    <div class="ktabs" role="group">${[['desp', 'Despesas'], ['rec', 'Receitas']].map(([k, l]) =>
      `<button data-a="kind" data-v="${k}" aria-pressed="${V.kind === k}">${l}</button>`).join('')}</div>
    <section class="box pcard">
      ${segButtons('hv', VIEWS, V.view, 'tabs')}
      ${V.view === 'período'
        ? `<div class="dates"><label>De<input type="date" id="p1" value="${esc(V.p1)}"></label><label>Até<input type="date" id="p2" value="${esc(V.p2)}"></label></div>`
        : periodNav(title(from, to), -1, 1, 'hstep')}
      <div class="stack" aria-hidden="true">${rows.length ? rows.map(r => `<i style="flex:${r.v};background:${r.color}"></i>`).join('') : '<i class="none"></i>'}</div>
      <div class="ptotal ${V.kind === 'rec' ? 'pos' : ''}">${eur(sum)}</div>
      ${cmp}${fc}
    </section>
    ${rows.length ? `<div class="crows">${rows.map(r => row(r, sum)).join('')}</div>` : `<p class="empty">Sem ${V.kind === 'rec' ? 'receitas' : 'despesas'} neste período</p>`}`;
}

/** Euros com os cêntimos mais pequenos. */
function money(v) {
  const s = eur(v), m = s.match(/^(.*?)(,\d\d)(\s?€)$/);
  return m ? `${esc(m[1])}<small>${m[2]}${m[3]}</small>` : esc(s);
}

/** Nome, ícone, cor e limite de uma linha. */
function describe(g) {
  const [type, id] = [g.k[0], g.k.slice(2)];
  let name = 'Sem categoria', saved = {}, limit = 0;
  if (type === 'i') { name = id || 'Sem categoria'; saved = incSaved(id); }
  else if (type === 'l') { const l = S.cfg.lux.find(x => x.id === id); if (l) { name = l.n; saved = luxSaved(l); } }
  else {
    const c = S.cfg.cats.find(x => x.id === id);
    if (c) {
      name = c.n; saved = catSaved(c);
      if (V.view === 'mês') limit = c.m || 0;
      else if (V.view === 'ano') limit = limitOf(c, true);
    }
  }
  const look = lookFor(name, saved);
  return { ...g, name, look, limit, color: COLORS[look.col] };
}

function row(r, sum) {
  const over = r.limit && r.v > r.limit + 0.005;
  return `<button class="crow" data-a="group" data-v="${esc(r.k)}">${bubble(r.name, r.look)}
    <span class="cname"><b>${esc(r.name)}</b><small>${Math.round((r.v / sum) * 100)}% · ${r.n} ${r.n === 1 ? 'registo' : 'registos'}${V.view === 'período' ? '' : delta(r.p, 'sm')}</small></span>
    <span class="camt"><b>${eur(r.v)}</b>${r.limit ? `<small class="${over ? 'neg' : 'mut'}">de ${eur(r.limit)}</small>` : ''}</span></button>`;
}

/** Liga as datas do período escolhido. */
export function mount() {
  for (const k of ['p1', 'p2']) {
    const el = $('#' + k);
    if (el) el.onchange = () => { if (el.value) { V[k] = el.value; rerender(); } };
  }
}
