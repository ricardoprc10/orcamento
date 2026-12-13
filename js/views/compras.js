// Ecrã "Compras" (antes "Luxos"): quantas peças de cada tipo podes comprar por ano.
// Cada etiqueta é uma compra: tocas numa vazia quando compras, numa cheia para a ver ou apagar.

import { S, V, entries } from '../store.js';
import { esc, eur } from '../util.js';
import { luxStatus, sortRecent } from '../calc.js';
import { appbar, periodNav, progress, entryList, luxSaved } from '../ui.js';
import { glyph, bubble } from '../icons.js';

export function render() {
  const cfg = S.cfg, y = V.month.slice(0, 4), yr = entries().filter(e => e.d.startsWith(y));
  const cards = cfg.lux.map(l => {
    const s = luxStatus(l, yr);
    const bought = sortRecent(s.bought).reverse();
    const tags = Array.from({ length: Math.max(l.q, bought.length) }, (_, i) => i < bought.length
      ? `<button class="tag on" data-a="edit" data-v="${esc(bought[i].id)}" aria-label="Compra de ${esc(l.n)}: ${eur(bought[i].v)}">${glyph('check')}</button>`
      : `<button class="tag" data-a="buy" data-v="${esc(l.id)}" aria-label="Marcar compra de ${esc(l.n)}">${glyph('plus')}</button>`).join('');
    const status = s.left < 0 ? `<span class="neg">${-s.left} acima do plano</span>` : `${s.left} de ${l.q} por comprar`;
    return `<div class="box lux">
      <div class="row">${bubble(l.n, luxSaved(l))}<span class="grow"><b>${esc(l.n)}</b><span class="mut blk">${status}</span></span>
        <button class="icon-btn ghost" data-a="lux" data-v="${esc(l.id)}" aria-label="Editar ${esc(l.n)}">${glyph('pencil')}</button></div>
      <div class="tags">${tags}</div>
      ${l.b ? progress(s.spent, l.b) : ''}${s.perItem ? `<span class="mut blk small">≈ ${eur(s.perItem)} por cada uma que falta</span>` : ''}</div>`;
  });
  return appbar('Compras', { back: true, right: `<button class="icon-btn" data-a="lux" data-v="" aria-label="Nova compra planeada">${glyph('plus')}</button>` })
    + periodNav(y, -12, 12)
    + (cards.join('') || '<p class="empty">Sem compras planeadas</p>')
    + `<h2>Compradas em ${y}</h2>` + entryList(cfg, yr.filter(e => e.l), { empty: 'Nenhuma ainda' });
}
