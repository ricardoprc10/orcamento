// Ecrã "Cartão": compras com cartão de crédito, que só mexem no saldo quando pagas a fatura.

import { S, V, entries } from '../store.js';
import { eur, monthLabel, monthLong } from '../util.js';
import { cardDebt, cardRoom, balances, paidV } from '../calc.js';
import { appbar, periodNav, entryList } from '../ui.js';

// O que foi ao cartão (com as despesas divididas pelo total, não só a tua parte).
const charged = list => list.reduce((s, e) => s + paidV(e), 0);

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
  // Quanto ficavas a ter se pagasses hoje tudo o que está por pagar: só o disponível e com os investimentos (valor atual).
  const bals = balances(S.cfg, all);
  const cash = bals.filter(b => !b.inv).reduce((s, b) => s + b.bal, 0);
  const invested = bals.filter(b => b.inv).reduce((s, b) => s + b.value, 0);
  const hasInv = bals.some(b => b.inv);
  const after = cash - Math.max(0, debt), afterAll = after + invested;
  const money = v => `<b class="${v < -0.004 ? 'neg' : ''}">${eur(v)}</b>`;
  const payoff = debt > 0.004 ? `<div class="box payoff">
      <div class="prow"><span class="mut">Disponível agora</span><b>${eur(cash)}</b></div>
      <div class="prow"><span class="mut">Por pagar no cartão</span><b>− ${eur(debt)}</b></div>
      <div class="prow tot"><span>Disponível depois de pagar</span>${money(after)}</div>
      ${hasInv ? `<div class="prow"><span class="mut">+ Investimentos (valor de hoje)</span><b>${eur(invested)}</b></div>
      <div class="prow tot"><span>Total depois de pagar</span>${money(afterAll)}</div>` : ''}
    </div>` : '';
  return appbar('Cartão de crédito', { back: true })
    + `<section class="hero card">
        <span class="lbl">${credit ? 'Saldo a teu favor' : 'Por pagar'}</span>
        <div class="big">${eur(Math.abs(debt))}</div>
        ${limit}
        <div class="hrow"><span>Em ${y}: <b>${eur(charged(all.filter(e => e.k === 'card' && e.d.startsWith(y))))}</b></span>
          <button class="pri small" data-a="payCard">Pagar cartão</button></div>
      </section>`
    + payoff
    + periodNav(monthLabel(V.month), -1, 1)
    + `<div class="sec"><h2>Gasto em ${monthLong(V.month)}</h2><b>${eur(charged(card))}</b></div>`
    + entryList(S.cfg, [...card, ...paid], { empty: 'Sem compras com cartão' });
}
