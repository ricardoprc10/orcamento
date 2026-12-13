// Ecrã "Resumo do ano": quanto ganhaste, gastaste e poupaste, e onde foi o dinheiro.

import { S, V, entries } from '../store.js';
import { esc, eur, monthLong, fmtDate, today, cap } from '../util.js';
import { yearSummary, pctChange, catName } from '../calc.js';
import { appbar, periodNav, catIcon, catSaved, luxSaved } from '../ui.js';
import { bubble, lookFor, COLORS } from '../icons.js';

export function render() {
  const y = +V.month.slice(0, 4), t = today(), cfg = S.cfg;
  const s = yearSummary(cfg, entries(), y, t);
  const current = String(y) === t.slice(0, 4);
  const vs = (now, before, goodUp) => {
    const p = s.hasPrev ? pctChange(now, before) : null;
    if (p == null || Math.abs(p) < 0.5) return '';
    const good = goodUp ? p > 0 : p < 0;
    return `<small class="${good ? 'pos' : 'neg'}">${p > 0 ? '▲' : '▼'} ${Math.round(Math.abs(p))}%</small>`;
  };

  if (!s.inc && !s.out) {
    return appbar('Resumo do ano', { back: true }) + periodNav(String(y), -12, 12) + `<p class="empty">Sem movimentos em ${y}</p>`;
  }

  const maxCat = s.cats.length ? s.cats[0].v : 1;
  const lookOf = g => lookFor(g.name, !g.src ? {} : cfg.cats.includes(g.src) ? catSaved(g.src) : luxSaved(g.src));
  const catRow = g => {
    const look = lookOf(g);
    return `<div class="yrow">${bubble(g.name, look)}<div class="grow"><div class="row"><b class="ell">${esc(g.name)}</b><b>${eur(g.v)}</b></div>
      <span class="ybar"><i style="width:${(g.v / maxCat) * 100}%;background:${COLORS[look.col]}"></i></span></div></div>`;
  };

  return appbar('Resumo do ano', { back: true })
    + periodNav(String(y), -12, 12)
    + `<section class="hero year">
        <span class="lbl">Poupaste${current ? ' até agora' : ''}</span>
        <div class="big">${eur(s.saved)}</div>
        <div class="hrow"><span>${s.rate == null ? '' : `${Math.round(s.rate)}% do que recebeste`}</span></div>
      </section>`
    + `<div class="box stats two">
        <div><span class="mut">Recebeste</span><b class="pos">${eur(s.inc)}</b>${vs(s.inc, s.prevInc, true)}</div>
        <div><span class="mut">Gastaste</span><b>${eur(s.out)}</b>${vs(s.out, s.prevOut, false)}</div></div>`
    + (s.hasPrev ? `<p class="mut small cmp-line">Comparado com ${y - 1}${current ? ' até ' + fmtDate(t).slice(0, 5) : ''}</p>` : '')
    + `<div class="box stats">
        <div><span class="mut">Média por mês</span><b>${eur(s.avgOut)}</b></div>
        ${s.maxMonth ? `<div><span class="mut">Mês mais caro</span><b>${esc(cap(monthLong(s.maxMonth.k)))}</b><small class="mut">${eur(s.maxMonth.out)}</small></div>` : ''}
        ${s.minMonth ? `<div><span class="mut">Mês mais barato</span><b>${esc(cap(monthLong(s.minMonth.k)))}</b><small class="mut">${eur(s.minMonth.out)}</small></div>` : ''}
      </div>`
    + `<h2>Onde foi o dinheiro</h2><div class="box">${s.cats.slice(0, 8).map(catRow).join('')}</div>`
    + (s.rises.length ? `<h2>O que mais subiu</h2><div class="box list">${s.rises.map(g => `<div class="item">${bubble(g.name, lookOf(g))}
        <span class="txt"><span class="t">${esc(g.name)}</span><span class="mut">${eur(g.before)} → ${eur(g.v)}</span></span>
        <span class="amt neg">+${eur(g.diff)}</span></div>`).join('')}</div>` : '')
    + `<h2>Maiores despesas</h2><div class="box list">${s.top.map(e => {
      const c = cfg.cats.find(x => x.id === e.c);
      return `<button class="item" data-a="edit" data-v="${esc(e.id)}">${c ? catIcon(c) : bubble(catName(cfg, e) || e.t, {})}
        <span class="txt"><span class="t">${esc(e.t)}</span><span class="mut">${fmtDate(e.d)}${catName(cfg, e) && catName(cfg, e) !== e.t ? ' · ' + esc(catName(cfg, e)) : ''}</span></span>
        <span class="amt">${eur(e.v)}</span></button>`;
    }).join('')}</div>`;
}
