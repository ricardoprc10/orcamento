// Ecrã "Metas de poupança": quanto falta para cada objetivo (não mexe nos saldos).

import { S } from '../store.js';
import { esc, eur } from '../util.js';
import { appbar } from '../ui.js';
import { glyph, bubble } from '../icons.js';

export function render() {
  const rows = S.cfg.goals.map(g => `<div class="box goal">
    <div class="row">${bubble(g.n, { i: 'target', col: 6 })}<button class="plain grow t" data-a="goal" data-v="${esc(g.id)}">${esc(g.n)}</button>
      <button class="pill" data-a="juntar" data-v="${esc(g.id)}">${glyph('plus')} Juntar</button></div>
    <span class="bar good"><i style="width:${Math.min(100, (g.s / g.t) * 100)}%"></i></span>
    <span class="pinfo"><span>${eur(g.s)} de ${eur(g.t)}</span>${g.s >= g.t ? '<b class="pos">Atingida</b>' : `<span class="mut">faltam ${eur(g.t - g.s)}</span>`}</span></div>`);
  return appbar('Metas', { back: true, right: `<button class="icon-btn" data-a="goal" data-v="" aria-label="Nova meta">${glyph('plus')}</button>` })
    + (rows.join('') || '<p class="empty">Sem metas</p>')
    + `<button class="wide" data-a="goal" data-v="">${glyph('plus')} Nova meta</button>`;
}
