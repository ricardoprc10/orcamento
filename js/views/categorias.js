// Ecrã "Categorias": criar e editar categorias de despesas e de receitas.

import { S, V, entries } from '../store.js';
import { esc } from '../util.js';
import { usage } from '../calc.js';
import { appbar, segButtons, catIcon, incIcon } from '../ui.js';
import { glyph } from '../icons.js';

export function render() {
  const cfg = S.cfg, rec = V.catTab === 'rec';
  const all = entries();
  let cells;
  if (rec) {
    const names = [...new Set([...cfg.inc, ...all.map(e => e.ic).filter(Boolean)])];
    cells = names.map(n => `<button class="cbtn" data-a="inccat" data-v="${esc(n)}">${incIcon(n, 'lg')}<span>${esc(n)}</span></button>`);
  } else {
    const count = usage(all);
    cells = [...cfg.cats].sort((a, b) => (count[b.id] || 0) - (count[a.id] || 0) || a.n.localeCompare(b.n, 'pt'))
      .map(c => `<button class="cbtn" data-a="cat" data-v="${esc(c.id)}">${catIcon(c, 'lg')}<span>${esc(c.n)}</span></button>`);
  }
  const add = `<button class="cbtn add" data-a="${rec ? 'inccat' : 'cat'}" data-v=""><span class="bub lg">${glyph('plus')}</span><span>Nova</span></button>`;
  return appbar('Categorias', { back: true })
    + segButtons('cattab', [['desp', 'Despesas'], ['rec', 'Receitas']], V.catTab)
    + `<div class="cgrid page">${cells.join('')}${add}</div>`;
}
