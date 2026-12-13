// Ecrã "Pagamentos regulares": renda, ginásio, telemóvel… registas com um toque.

import { S } from '../store.js';
import { esc, eur, today } from '../util.js';
import { regState } from '../calc.js';
import { appbar, catIcon } from '../ui.js';
import { glyph, bubble } from '../icons.js';

export function render() {
  const cfg = S.cfg, cats = new Map(cfg.cats.map(c => [c.id, c]));
  const rows = regState(cfg, S.months, today()).sort((a, b) => a.r.day - b.r.day).map(({ r, paid, late }) => {
    const c = cats.get(r.c);
    return `<div class="item">${c ? catIcon(c) : bubble(r.n)}
      <button class="txt plain" data-a="reg" data-v="${esc(r.id)}"><span class="t">${esc(r.n)}</span>
        <span class="mut${late ? ' neg' : ''}">Dia ${r.day} · ${eur(r.v)}${late ? ' · em atraso' : ''}</span></button>
      <button class="icon-btn ghost" data-a="remind" data-v="${esc(r.id)}" aria-label="Lembrete mensal no Google Calendar">${glyph('bell')}</button>
      ${paid ? `<span class="ok">${glyph('check')}Pago</span>` : `<button class="pill pri" data-a="pay" data-v="${esc(r.id)}">Registar</button>`}</div>`;
  });
  return appbar('Pagamentos', { back: true, right: `<button class="icon-btn" data-a="reg" data-v="" aria-label="Novo pagamento">${glyph('plus')}</button>` })
    + (rows.length ? `<div class="box list">${rows.join('')}</div>` : '<p class="empty">Sem pagamentos regulares</p>')
    + `<button class="wide" data-a="reg" data-v="">${glyph('plus')} Novo pagamento</button>`;
}
