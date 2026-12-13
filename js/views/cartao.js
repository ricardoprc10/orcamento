// Ecrã "Cartão": compras com cartão de crédito, que só mexem no saldo quando pagas a fatura.

import { S, V, entries } from '../store.js';
import { eur, monthLabel, monthLong, sumV } from '../util.js';
import { cardDebt, cardRoom } from '../calc.js';
import { appbar, periodNav, entryList } from '../ui.js';

export function render() {
  const all = entries(), m = S.months[V.month] || [], y = V.month.slice(0, 4);
  const card = m.filter(e => e.k === 'card'), paid = m.filter(e => e.k === 'fat');
  const debt = cardDebt(all), credit = debt < -0.004;
  const room = cardRoom(S.cfg, all);
  const limit = room
    ? `<div class="climit"><span class="bar${room.free < -0.004 ? ' over' : room.pct >= 80 ? ' warn' : ''}"><i style="width:${room.pct}%"></i></span>
        <div class="hrow"><span>${room.free < -0.004 ? `Passaste o limite em <b>${eur(-room.free)}</b>` : `Disponível <b>${eur(room.free)}</b>`}</span>
          <button class="ghost lim" data-a="cardLimit">Limite ${eur(room.lim)}</button></div></div>`
    : `<button class="ghost lim solo" data-a="cardLimit">Definir limite do cartão</button>`;
  return appbar('Cartão de crédito', { back: true })
    + `<section class="hero card">
        <span class="lbl">${credit ? 'Saldo a teu favor' : 'Por pagar'}</span>
        <div class="big">${eur(Math.abs(debt))}</div>
        ${limit}
        <div class="hrow"><span>Em ${y}: <b>${eur(sumV(all.filter(e => e.k === 'card' && e.d.startsWith(y))))}</b></span>
          <button class="pri small" data-a="payCard">Pagar cartão</button></div>
      </section>`
    + periodNav(monthLabel(V.month), -1, 1)
    + `<div class="sec"><h2>Gasto em ${monthLong(V.month)}</h2><b>${eur(sumV(card))}</b></div>`
    + entryList(S.cfg, [...card, ...paid], { empty: 'Sem compras com cartão' });
}
