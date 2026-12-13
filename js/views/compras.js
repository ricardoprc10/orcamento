// Ecrã "Compras" (antes "Luxos"): quantas peças de cada tipo podes comprar por ano, arrumadas por secções
// (ex.: "Roupa, calçado e acessórios" com Calças, T-shirts, Calçado…).
// Cada etiqueta é uma compra: tocas numa vazia quando compras, numa cheia para a ver ou apagar.
// A descrição de cada compra (ex.: "Sapatilhas", "Relógio") aparece por baixo das etiquetas.

import { S, V, entries } from '../store.js';
import { esc, eur, norm } from '../util.js';
import { luxStatus, luxInYear, sortRecent } from '../calc.js';
import { appbar, periodNav, progress, entryList, luxSaved } from '../ui.js';
import { glyph, bubble } from '../icons.js';

const NONE = 'Outras compras';

function card(l, yr) {
  const s = luxStatus(l, yr);
  const bought = sortRecent(s.bought).reverse();
  const tags = Array.from({ length: Math.max(l.q, bought.length) }, (_, i) => i < bought.length
    ? `<button class="tag on" data-a="edit" data-v="${esc(bought[i].id)}" aria-label="Compra de ${esc(l.n)}: ${eur(bought[i].v)}">${glyph('check')}</button>`
    : `<button class="tag" data-a="buy" data-v="${esc(l.id)}" aria-label="Marcar compra de ${esc(l.n)}">${glyph('plus')}</button>`).join('');
  const status = s.left < 0 ? `<span class="neg">${-s.left} acima do plano</span>` : `${s.left} de ${l.q} por comprar`;
  const chips = bought.length ? `<div class="bought">${bought.map(e => `<button class="bchip" data-a="edit" data-v="${esc(e.id)}">
      ${norm(e.t) !== norm(l.n) ? `<b>${esc(e.t)}</b>` : ''}<span>${eur(e.v)}</span></button>`).join('')}</div>` : '';
  return `<div class="box lux">
    <div class="row">${bubble(l.n, luxSaved(l))}<span class="grow"><b>${esc(l.n)}</b><span class="mut blk">${status}</span></span>
      <button class="icon-btn ghost" data-a="lux" data-v="${esc(l.id)}" aria-label="Editar ${esc(l.n)}">${glyph('pencil')}</button></div>
    <div class="tags">${tags}</div>${chips}
    ${l.b ? progress(s.spent, l.b) : ''}${s.perItem ? `<span class="mut blk small">≈ ${eur(s.perItem)} por cada uma que falta</span>` : ''}</div>`;
}

export function render() {
  const cfg = S.cfg, y = V.month.slice(0, 4), yr = entries().filter(e => e.d.startsWith(y));
  const sections = new Map();
  for (const l of cfg.lux.filter(x => luxInYear(x, y))) {
    const g = l.g || NONE;
    if (!sections.has(g)) sections.set(g, []);
    sections.get(g).push(l);
  }
  const named = [...sections.keys()].filter(g => g !== NONE).sort((a, b) => a.localeCompare(b, 'pt'));
  const order = sections.has(NONE) ? [...named, NONE] : named;
  const showHeads = named.length > 0;

  let body = '';
  for (const g of order) {
    const list = sections.get(g);
    const st = list.map(l => luxStatus(l, yr));
    const spent = st.reduce((s, x) => s + x.spent, 0), budget = list.reduce((s, l) => s + (l.b || 0), 0);
    const left = st.reduce((s, x) => s + Math.max(0, x.left), 0);
    if (showHeads) {
      body += `<div class="sec lsec"><h2>${esc(g)}</h2><button class="icon-btn ghost" data-a="luxin" data-v="${g === NONE ? '' : esc(g)}" aria-label="Nova peça em ${esc(g)}">${glyph('plus')}</button></div>
        <p class="mut small lsum">${left} por comprar · ${budget ? `${eur(spent)} de ${eur(budget)}` : eur(spent)}</p>`;
    }
    body += list.map(l => card(l, yr)).join('');
  }

  return appbar('Compras', { back: true, right: `<button class="icon-btn" data-a="lux" data-v="" aria-label="Nova compra planeada">${glyph('plus')}</button>` })
    + periodNav(y, -12, 12)
    + (body || '<p class="empty">Sem compras planeadas</p>')
    + `<button class="wide" data-a="lux" data-v="">${glyph('plus')} Nova compra planeada</button>`
    + `<h2>Compradas em ${y}</h2>` + entryList(cfg, yr.filter(e => e.l), { empty: 'Nenhuma ainda' });
}
