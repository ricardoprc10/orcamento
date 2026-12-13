// Ecrã "Investimentos": quanto investiste, quanto vale hoje e o ganho, por banco ou corretora.
// Não conta para o dinheiro disponível.

import { S, entries } from '../store.js';
import { esc, eur, fmtDate } from '../util.js';
import { balances } from '../calc.js';
import { appbar } from '../ui.js';
import { glyph, bubble, accLook, invProvider } from '../icons.js';

const pct = (gain, base) => (base > 0 ? ` (${((gain / base) * 100).toFixed(1).replace('.', ',')}%)` : '');
const signed = v => `${v < -0.004 ? '−' : '+'}${eur(Math.abs(v))}`;

export function render() {
  const cfg = S.cfg;
  const pos = balances(cfg, entries()).filter(b => b.inv).map(b => ({ ...b, a: cfg.accs.find(a => a.n === b.n) }));
  const value = pos.reduce((s, p) => s + p.value, 0), put = pos.reduce((s, p) => s + p.bal, 0), gain = value - put;

  const byProv = new Map();
  for (const p of pos) {
    const g = invProvider(p.a);
    if (!byProv.has(g)) byProv.set(g, []);
    byProv.get(g).push(p);
  }

  let h = appbar('Investimentos', { right: `<button class="icon-btn" data-a="inv" data-v="" aria-label="Novo investimento">${glyph('plus')}</button>` })
    + `<section class="hero inv">
        <span class="lbl">Valor atual</span>
        <div class="big">${eur(value)}</div>
        <div class="hrow"><span>Investido <b>${eur(put)}</b></span><span class="gain ${gain < -0.004 ? 'down' : 'up'}">${signed(gain)}${pct(gain, put)}</span></div>
      </section>`;

  if (!pos.length) return h + `<p class="empty">Sem investimentos</p><button class="wide pri" data-a="inv" data-v="">Adicionar investimento</button>`;

  for (const [prov, list] of byProv) {
    const v = list.reduce((s, p) => s + p.value, 0);
    h += `<div class="sec"><h2>${esc(prov)}</h2><b>${eur(v)}</b></div><div class="box list">${list.map(p => {
      const g = p.value - p.bal;
      return `<button class="item" data-a="invopen" data-v="${esc(p.n)}">${bubble(p.n, accLook(p.a))}
        <span class="txt"><span class="t">${esc(p.n)}</span><span class="mut">Investido ${eur(p.bal)}${p.vd ? ' · ' + fmtDate(p.vd).slice(0, 5) : ''}</span></span>
        <span class="amt2"><b>${eur(p.value)}</b><small class="${g < -0.004 ? 'neg' : 'pos'}">${signed(g)}${pct(g, p.bal)}</small></span></button>`;
    }).join('')}</div>`;
  }
  return h + `<button class="wide" data-a="inv" data-v="">${glyph('plus')} Novo investimento</button>`;
}
