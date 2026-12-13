// Ecrã "Contas a acertar": quem te deve (despesas que dividiste) e a quem deves (pagaram por ti).
// Lista (rota "pessoas") e detalhe de uma pessoa (rota "pessoa", com V.person).
// Receber ou pagar cria um "acerto de contas": mexe no saldo, mas não é receita nem despesa.

import { V, S, entries } from '../store.js';
import { esc, eur, fmtDate, norm } from '../util.js';
import { peopleBalances, withPerson } from '../calc.js';
import { appbar, entryList } from '../ui.js';
import { bubble } from '../icons.js';

export function render() {
  const list = peopleBalances(entries());
  const open = list.filter(x => Math.abs(x.v) > 0.004), done = list.filter(x => Math.abs(x.v) <= 0.004);
  const owed = open.filter(x => x.v > 0).reduce((s, x) => s + x.v, 0);
  const owe = open.filter(x => x.v < 0).reduce((s, x) => s - x.v, 0);
  const row = x => `<div class="item">${bubble(x.n, { i: 'users', col: x.v < -0.004 ? 0 : 6 })}
      <button class="txt plain" data-a="personopen" data-v="${esc(x.n)}"><span class="t">${esc(x.n)}</span>
        <span class="mut">${fmtDate(x.last)}</span></button>
      <span class="amt${x.v > 0.004 ? ' pos' : x.v < -0.004 ? ' neg' : ' mut'}">${x.v > 0.004 ? '+' : x.v < -0.004 ? '−' : ''}${eur(Math.abs(x.v))}</span>
      ${Math.abs(x.v) > 0.004 ? `<button class="pill pri" data-a="settle" data-v="${esc(x.n)}">${x.v > 0 ? 'Recebi' : 'Paguei'}</button>` : ''}</div>`;

  let h = appbar('Contas a acertar', { back: true });
  if (!list.length) {
    return h + `<p class="empty">Sem despesas divididas</p>
      <p class="mut small center">Ao registar uma despesa, toca em «Dividir com outras pessoas». A tua parte conta como despesa
      e o resto fica aqui, a receber. Se alguém pagou por ti, escolhe «Pagou outra pessoa».</p>`;
  }
  h += `<div class="box stats two"><div><span class="mut small">Devem-te</span><b class="pos">${eur(owed)}</b></div>
    <div><span class="mut small">Deves</span><b class="${owe > 0.004 ? 'neg' : ''}">${eur(owe)}</b></div></div>`;
  if (open.length) h += `<h2>Por acertar</h2><div class="box list">${open.map(row).join('')}</div>`;
  if (done.length) h += `<h2>Contas certas</h2><div class="box list">${done.map(row).join('')}</div>`;
  return h + '<p class="mut small center">O que recebes ou pagas mexe no saldo, mas não conta como receita nem como despesa.</p>';
}

function renderDetail() {
  const all = entries();
  const x = peopleBalances(all).find(p => norm(p.n) === norm(V.person || ''));
  if (!x) return appbar('Pessoa', { back: true }) + '<p class="empty">Sem movimentos com esta pessoa</p>';
  const list = all.filter(e => withPerson(e, x.n));
  return appbar(x.n, { back: true })
    + `<section class="hero ${x.v < -0.004 ? 'card' : 'inv'}">
        <span class="lbl">${x.v > 0.004 ? `${esc(x.n)} deve-te` : x.v < -0.004 ? `Deves a ${esc(x.n)}` : 'Contas certas'}</span>
        <div class="big">${eur(Math.abs(x.v))}</div>
        <div class="hrow"><span>${list.length} ${list.length === 1 ? 'movimento' : 'movimentos'}</span>
          ${Math.abs(x.v) > 0.004 ? `<button class="pri small" data-a="settle" data-v="${esc(x.n)}">${x.v > 0 ? 'Recebi' : 'Paguei'}</button>` : ''}</div>
      </section>`
    + '<h2>Movimentos</h2>' + entryList(S.cfg, list);
}

export const detail = { render: renderDetail };
