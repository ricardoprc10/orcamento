// Ecrã "Cartão": compras com cartão de crédito, que só mexem no saldo quando pagas a fatura.

import { S, V, entries } from '../store.js';
import { eur, monthLabel, monthLong, sumV } from '../util.js';
import { cardDebt } from '../calc.js';
import { appbar, periodNav, entryList } from '../ui.js';

export function render() {
  const all = entries(), m = S.months[V.month] || [], y = V.month.slice(0, 4);
  const card = m.filter(e => e.k === 'card'), paid = m.filter(e => e.k === 'fat');
  const debt = cardDebt(all), credit = debt < -0.004;
  return appbar('Cartão de crédito', { back: true })
    + `<section class="hero card">
        <span class="lbl">${credit ? 'Saldo a teu favor' : 'Por pagar'}</span>
        <div class="big">${eur(Math.abs(debt))}</div>
        <div class="hrow"><span>Em ${y}: <b>${eur(sumV(all.filter(e => e.k === 'card' && e.d.startsWith(y))))}</b></span>
          <button class="pri small" data-a="payCard">Pagar cartão</button></div>
      </section>`
    + periodNav(monthLabel(V.month), -1, 1)
    + `<div class="sec"><h2>Gasto em ${monthLong(V.month)}</h2><b>${eur(sumV(card))}</b></div>`
    + entryList(S.cfg, [...card, ...paid], { empty: 'Sem compras com cartão' });
}
