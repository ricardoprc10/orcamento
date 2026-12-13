// Ecrã "Rendimentos": a receita prevista do ano, feita de linhas (salário, subsídios, IRS, bónus…).
// Cada linha tem um valor e os meses em que entra; a receita prevista de cada mês do plano é a soma.

import { S, V, entries } from '../store.js';
import { esc, eur, monthLong, thisMonth } from '../util.js';
import { rendMonths, rendInc } from '../calc.js';
import { appbar, periodNav, incIcon } from '../ui.js';
import { glyph } from '../icons.js';

const ym = (y, m) => `${y}-${String(m).padStart(2, '0')}`;

/** "Todos os meses" ou "julho e novembro". */
export function whenText(y, r) {
  const m = rendMonths(r);
  if (m.length === 12) return 'Todos os meses';
  const names = m.map(x => monthLong(ym(y, x)));
  return names.length > 1 ? names.slice(0, -1).join(', ') + ' e ' + names[names.length - 1] : names[0];
}

export function render() {
  const y = V.month.slice(0, 4), p = S.cfg.plan[y], rend = (p && p.rend) || [];
  let h = appbar('Rendimentos', { back: true, right: `<button class="icon-btn" data-a="rend" data-v="" aria-label="Novo rendimento">${glyph('plus')}</button>` })
    + periodNav(y, -12, 12);

  const inc = rend.length ? rendInc(rend) : p ? p.inc : Array(12).fill(0);
  const yearPlan = inc.reduce((s, v) => s + v, 0);
  const cur = thisMonth(), lastMi = y < cur.slice(0, 4) ? 11 : y > cur.slice(0, 4) ? -1 : +cur.slice(5, 7) - 1;
  const real = Array(12).fill(0);
  for (const e of entries()) if (e.k === 'rec' && e.d.startsWith(y)) real[+e.d.slice(5, 7) - 1] += e.v;
  const gotTo = real.slice(0, lastMi + 1).reduce((s, v) => s + v, 0);
  const planTo = inc.slice(0, lastMi + 1).reduce((s, v) => s + v, 0);
  const diff = gotTo - planTo;

  h += `<section class="hero inv">
      <span class="lbl">Receita prevista em ${y}</span>
      <div class="big">${eur(yearPlan)}</div>
      ${lastMi >= 0 ? `<div class="hrow"><span>Recebido até ${monthLong(ym(y, lastMi + 1))} <b>${eur(gotTo)}</b></span>
        ${planTo > 0 ? `<span class="gain ${diff < -0.004 ? 'down' : 'up'}">${diff < -0.004 ? '−' : '+'}${eur(Math.abs(diff))}</span>` : ''}</div>` : ''}
    </section>`;

  if (!rend.length) {
    return h + `<p class="empty">Ainda sem rendimentos previstos para ${y}</p>
      <button class="wide pri" data-a="rendtpl">Começar com salário, subsídios, IRS e bónus</button>
      <button class="wide" data-a="rend" data-v="">${glyph('plus')} Acrescentar rendimento</button>
      <button class="wide" data-a="inccats">Categorias de receitas</button>`;
  }

  h += `<h2>Previsto</h2><div class="box list">${rend.map(r => {
    const n = rendMonths(r).length, sub = [whenText(y, r), r.ic && r.ic !== r.n ? r.ic : ''].filter(Boolean).join(' · ');
    return `<button class="item" data-a="rend" data-v="${esc(r.id)}">${incIcon(r.ic || r.n)}
      <span class="txt"><span class="t">${esc(r.n)}</span><span class="mut">${esc(sub)}</span></span>
      <span class="amt2"><b>${r.v ? eur(r.v) : '<span class="mut">por saber</span>'}</b>${n > 1 && r.v ? `<small class="mut">${eur(r.v * n)} no ano</small>` : ''}</span></button>`;
  }).join('')}</div>
    <button class="wide" data-a="rend" data-v="">${glyph('plus')} Acrescentar rendimento</button>`;

  h += `<div class="sec"><h2>Mês a mês</h2><span class="mut">previsto · recebido</span></div>
    <div class="box"><table class="months"><tbody>${inc.map((v, i) => `<tr class="${ym(y, i + 1) === cur ? 'cur' : ''}">
      <td>${monthLong(ym(y, i + 1))}</td><td>${eur(v)}</td>
      <td>${i <= lastMi ? `<b class="${real[i] + 0.004 < v ? '' : 'pos'}">${eur(real[i])}</b>` : '<span class="mut">—</span>'}</td></tr>`).join('')}
      <tr class="tot"><td>Ano</td><td>${eur(yearPlan)}</td><td>${lastMi >= 0 ? eur(gotTo) : ''}</td></tr></tbody></table></div>
    <button class="wide" data-a="inccats">Categorias de receitas</button>`;
  return h;
}
