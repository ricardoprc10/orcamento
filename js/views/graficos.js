// Ecrã "Evolução": receitas vs despesas mês a mês (últimos 12) ou ano a ano.

import { S, V, entries } from '../store.js';
import { esc, eur, monthLabel, monthShort, monthLong, sumV, today } from '../util.js';
import { lastMonths, dataYears, series, netWorthSeries } from '../calc.js';
import { appbar, segButtons, periodNav } from '../ui.js';
import { wealthChart } from '../charts.js';

export function render() {
  const all = entries(), yearly = V.chartView === 'ano', y = V.month.slice(0, 4);
  const data = yearly ? series(all, dataYears(all)) : series(all, lastMonths(V.month, 12));
  const key = yearly ? y : V.month;
  const sel = data.find(d => d.k === key) || { inc: 0, out: 0 };
  const months = data.filter(d => d.inc || d.out);
  const avgOut = months.length ? sumV(months.map(d => ({ v: d.out }))) / months.length : 0;
  const avgIn = months.length ? sumV(months.map(d => ({ v: d.inc }))) / months.length : 0;
  return appbar('Evolução', { back: true })
    + segButtons('gv', [['mês', 'Por mês'], ['ano', 'Por ano']], yearly ? 'ano' : 'mês')
    + periodNav(yearly ? y : monthLabel(V.month), yearly ? -12 : -1, yearly ? 12 : 1)
    + chart(data, key, yearly ? k => k : monthShort)
    + `<div class="box stats">
        <div><span class="mut">Receitas</span><b class="pos">${eur(sel.inc)}</b></div>
        <div><span class="mut">Despesas</span><b>${eur(sel.out)}</b></div>
        <div><span class="mut">Poupança</span><b class="${sel.inc - sel.out < 0 ? 'neg' : 'pos'}">${eur(sel.inc - sel.out)}</b></div></div>`
    + `<div class="box stats two">
        <div><span class="mut">Média de receitas</span><b>${eur(avgIn)}</b></div>
        <div><span class="mut">Média de despesas</span><b>${eur(avgOut)}</b></div></div>`
    + wealth(all, yearly ? dataYears(all) : lastMonths(V.month, 12), key);
}

/** Património: disponível + investimentos no fim de cada mês (ou ano). */
function wealth(all, keys, key) {
  const data = netWorthSeries(S.cfg, all, keys, today());
  const sel = data.find(d => d.k === key && !d.future) || data.filter(d => !d.future).pop();
  if (!sel) return '';
  const i = data.indexOf(sel), before = i > 0 ? data[i - 1] : null;
  const diff = before ? sel.total - before.total : null;
  return `<div class="sec"><h2>Património</h2><span class="mut small">no fim de cada ${keys[0].length === 4 ? 'ano' : 'mês'}</span></div>`
    + wealthChart(data, sel.k)
    + `<div class="box stats">
        <div><span class="mut">Disponível</span><b>${eur(sel.cash)}</b></div>
        <div><span class="mut">Investido</span><b>${eur(sel.inv)}</b></div>
        <div><span class="mut">Total</span><b>${eur(sel.total)}</b></div></div>`
    + (diff == null ? '' : `<p class="mut small cmp-line">${diff >= 0 ? '▲' : '▼'} <b class="${diff >= 0 ? 'pos' : 'neg'}">${eur(Math.abs(diff))}</b> face a ${esc(before.k.length === 4 ? before.k : monthLong(before.k))}</p>`);
}

/** Barras de receitas e despesas. Toca numa coluna para a ver. */
function chart(data, selected, label) {
  const max = Math.max(1, ...data.map(d => Math.max(d.inc, d.out)));
  return `<div class="box"><div class="legend mut"><span><i class="dot in"></i>Receitas</span><span><i class="dot out"></i>Despesas</span></div>
    <div class="chart">${data.map(d => `<button class="col${d.k === selected ? ' sel' : ''}" data-a="pick" data-v="${esc(d.k)}"
        aria-label="${esc(label(d.k))}: receitas ${eur(d.inc)}, despesas ${eur(d.out)}">
        <span class="bars"><i class="in" style="height:${(d.inc / max) * 100}%"></i><i class="out" style="height:${(d.out / max) * 100}%"></i></span>
        <span class="lbl">${esc(label(d.k))}</span></button>`).join('')}</div></div>`;
}
