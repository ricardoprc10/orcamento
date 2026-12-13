// Ecrã "Cartão": compras com cartão de crédito, que só mexem no saldo quando pagas a fatura.

import { S, V, entries } from '../store.js';
import { eur, monthLabel, monthLong, sumV } from '../util.js';
import { cardDebt, cardRoom, balances } from '../calc.js';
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
  // Quanto ficavas a ter (dinheiro disponível, sem investimentos) se pagasses hoje tudo o que está por pagar.
  const cash = balances(S.cfg, all).filter(b => !b.inv).reduce((s, b) => s + b.bal, 0);
  const after = cash - Math.max(0, debt);
  const payoff = debt > 0.004 ? `<div class="box payoff">
      <div class="prow"><span class="mut">Disponível agora</span><b>${eur(cash)}</b></div>
      <div class="prow"><span class="mut">Por pagar no cartão</span><b>− ${eur(debt)}</b></div>
      <div class="prow tot"><span>Se pagasses o cartão todo</span><b class="${after < -0.004 ? 'neg' : ''}">${eur(after)}</b></div>
    </div>` : '';
  return appbar('Cartão de crédito', { back: true })
    + `<section class="hero card">
        <span class="lbl">${credit ? 'Saldo a teu favor' : 'Por pagar'}</span>
        <div class="big">${eur(Math.abs(debt))}</div>
        ${limit}
        <div class="hrow"><span>Em ${y}: <b>${eur(sumV(all.filter(e => e.k === 'card' && e.d.startsWith(y))))}</b></span>
          <button class="pri small" data-a="payCard">Pagar cartão</button></div>
      </section>`
    + payoff
    + periodNav(monthLabel(V.month), -1, 1)
    + `<div class="sec"><h2>Gasto em ${monthLong(V.month)}</h2><b>${eur(sumV(card))}</b></div>`
    + entryList(S.cfg, [...card, ...paid], { empty: 'Sem compras com cartão' });
}
