// Ecrã "Contas": saldos do dinheiro disponível (os investimentos têm o seu ecrã).

import { S, entries } from '../store.js';
import { esc, eur } from '../util.js';
import { balances } from '../calc.js';
import { appbar } from '../ui.js';
import { glyph, bubble, accLook } from '../icons.js';

export function render() {
  const cfg = S.cfg, cash = balances(cfg, entries()).filter(b => !b.inv);
  const total = cash.reduce((s, b) => s + b.bal, 0);
  return appbar('Contas', { back: true, right: `<button class="icon-btn" data-a="acc" data-v="" aria-label="Nova conta">${glyph('plus')}</button>` })
    + `<section class="hero"><span class="lbl">Disponível</span><div class="big">${eur(total)}</div></section>`
    + `<div class="box list">${cash.map(b => `<button class="item" data-a="acc" data-v="${esc(b.n)}">${bubble(b.n, accLook(cfg.accs.find(a => a.n === b.n)))}
        <span class="txt"><span class="t">${esc(b.n)}</span></span><span class="amt${b.bal < -0.004 ? ' neg' : ''}">${eur(b.bal)}</span></button>`).join('')}</div>`
    + `<div class="btns two"><button data-a="tr">${glyph('transfer')} Transferir</button><button data-a="acc" data-v="">${glyph('plus')} Nova conta</button></div>`;
}
