// charts.js — gráficos de barras simples (sem bibliotecas).

import { esc, eur, monthShort } from './util.js';

const label = k => (k.length === 4 ? k : monthShort(k));

/**
 * Barras de um valor por mês. selected: mês destacado; limit: linha tracejada do limite mensal.
 */
export function miniChart(data, selected, color, limit = 0) {
  const max = Math.max(1, limit, ...data.map(d => d.v));
  const line = limit ? `<i class="lim" style="bottom:calc(18px + (100% - 18px) * ${(limit / max).toFixed(4)})"></i>` : '';
  return `<div class="mchart" style="--bar:${color}">${line}${data.map(d => `<div class="mcol${d.k === selected ? ' sel' : ''}${limit && d.v > limit + 0.004 ? ' over' : ''}"
      role="img" aria-label="${esc(label(d.k))}: ${eur(d.v)}">
      <span class="mbar"><i style="height:${(d.v / max) * 100}%"></i></span><span class="lbl">${esc(label(d.k))}</span></div>`).join('')}</div>`;
}

/** Barras empilhadas do património: disponível (em baixo) + investido (em cima). */
export function wealthChart(data, selected) {
  const max = Math.max(1, ...data.map(d => Math.max(0, d.cash) + Math.max(0, d.inv)));
  return `<div class="box"><div class="legend mut"><span><i class="dot cash"></i>Disponível</span><span><i class="dot inv"></i>Investido</span></div>
    <div class="chart wealth">${data.map(d => `<button class="col${d.k === selected ? ' sel' : ''}" data-a="pick" data-v="${esc(d.k)}"${d.future ? ' disabled' : ''}
        aria-label="${esc(label(d.k))}: ${eur(d.total)}">
        <span class="bars stack2"><i class="inv" style="height:${(Math.max(0, d.inv) / max) * 100}%"></i><i class="cash" style="height:${(Math.max(0, d.cash) / max) * 100}%"></i></span>
        <span class="lbl">${esc(label(d.k))}</span></button>`).join('')}</div></div>`;
}
