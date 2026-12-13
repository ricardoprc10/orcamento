// Ecrã "Etiquetas": cada etiqueta (ex.: #Férias Algarve) junta movimentos de várias categorias,
// para saberes quanto custou uma viagem, um projeto ou uma festa.
// Lista (rota "etiquetas") e detalhe de uma etiqueta (rota "etiqueta", com V.tag).

import { S, V, entries } from '../store.js';
import { esc, eur, fmtDate } from '../util.js';
import { tagList, hasTag, expenseBreakdown, isExpense } from '../calc.js';
import { appbar, entryList, catSaved, luxSaved } from '../ui.js';
import { glyph, bubble, lookFor, COLORS } from '../icons.js';

// "05/12 a 06/12/2026" (o ano só uma vez, se for o mesmo)
const span = x => (x.from === x.to ? fmtDate(x.from)
  : `${x.from.slice(0, 4) === x.to.slice(0, 4) ? fmtDate(x.from).slice(0, 5) : fmtDate(x.from)} a ${fmtDate(x.to)}`);

export function render() {
  const list = tagList(entries());
  const rows = list.map(x => `<button class="item" data-a="tagopen" data-v="${esc(x.t)}">${bubble(x.t, { i: 'tag', col: 7 })}
      <span class="txt"><span class="t">#${esc(x.t)}</span><span class="mut">${x.n} ${x.n === 1 ? 'movimento' : 'movimentos'} · ${span(x)}</span></span>
      <span class="amt">${eur(x.out)}</span></button>`);
  return appbar('Etiquetas', { back: true })
    + (rows.length ? `<div class="box list">${rows.join('')}</div>`
      : `<p class="empty">Ainda sem etiquetas</p>
         <p class="mut small center">Ao registar um movimento, escreve uma etiqueta por baixo da nota (ex.: «férias algarve»).
         Depois vês aqui quanto gastaste nela, em todas as categorias.</p>`);
}

function renderDetail() {
  const cfg = S.cfg, all = entries();
  const info = tagList(all).find(x => hasTag({ tg: [x.t] }, V.tag));
  if (!info) return appbar('Etiqueta', { back: true }) + '<p class="empty">Esta etiqueta já não tem movimentos</p>';
  const list = all.filter(e => hasTag(e, info.t));
  const cats = expenseBreakdown(cfg, list.filter(isExpense));
  const max = cats.length ? cats[0].v : 1;
  const lookOf = g => lookFor(g.name, !g.src ? {} : cfg.cats.includes(g.src) ? catSaved(g.src) : luxSaved(g.src));
  const catRow = g => {
    const look = lookOf(g);
    return `<div class="yrow">${bubble(g.name, look)}<div class="grow"><div class="row"><b class="ell">${esc(g.name)}</b><b>${eur(g.v)}</b></div>
      <span class="ybar"><i style="width:${(g.v / max) * 100}%;background:${COLORS[look.col]}"></i></span></div></div>`;
  };
  return appbar('#' + info.t, { back: true, right: `<button class="icon-btn" data-a="tagedit" data-v="${esc(info.t)}" aria-label="Mudar nome ou apagar">${glyph('pencil')}</button>` })
    + `<section class="hero card">
        <span class="lbl">Gastaste</span>
        <div class="big">${eur(info.out)}</div>
        <div class="hrow"><span>${span(info)}</span><span>${info.n} ${info.n === 1 ? 'movimento' : 'movimentos'}</span></div>
        ${info.inc > 0.004 ? `<div class="hrow" style="margin-top:8px"><span>Recebeste <b>${eur(info.inc)}</b></span><span>Saldo <b>${eur(info.inc - info.out)}</b></span></div>` : ''}
      </section>`
    + (cats.length ? `<h2>Por categoria</h2><div class="box">${cats.map(catRow).join('')}</div>` : '')
    + '<h2>Movimentos</h2>' + entryList(cfg, list);
}

export const detail = { render: renderDetail };
