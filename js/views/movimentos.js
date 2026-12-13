// Ecrã "Movimentos": todos os registos do mês, com pesquisa e filtros.

import { S, V, entries } from '../store.js';
import { $, esc, eur, monthLabel, sumV } from '../util.js';
import { isExpense, searchEntries } from '../calc.js';
import { appbar, periodNav, entryList } from '../ui.js';
import { glyph } from '../icons.js';

const PAGE = 80;
const FILTERS = [['', 'Tudo'], ['desp', 'Despesas'], ['rec', 'Receitas'], ['tr', 'Transferências'], ['card', 'Cartão'], ['dv', 'Acertos']];

const pass = e => {
  switch (V.filter) {
    case 'desp': return isExpense(e);
    case 'rec': return e.k === 'rec';
    case 'tr': return e.k === 'tr' || e.k === 'aj';
    case 'dv': return e.k === 'dv'; // acertos de contas com outras pessoas (Recebi / Paguei)
    case 'card': return e.k === 'card' || e.k === 'fat';
    default: return true;
  }
};

export function render() {
  return appbar('Movimentos')
    + `<label class="search">${glyph('search')}<input id="q" type="search" value="${esc(V.query)}" placeholder="Pesquisar" autocomplete="off" enterkeyhint="search" aria-label="Pesquisar"></label>
    <div class="fchips" role="group">${FILTERS.map(([v, l]) => `<button data-a="filter" data-v="${v}" aria-pressed="${V.filter === v}">${l}</button>`).join('')}</div>
    <div id="res">${results()}</div>`;
}

function results() {
  const q = V.query.trim();
  const base = q ? searchEntries(S.cfg, entries(), q) : (S.months[V.month] || []);
  const list = base.filter(pass);
  // Nos acertos, o que recebeste e pagaste a outras pessoas (não é receita nem despesa).
  const dv = V.filter === 'dv';
  const inc = dv ? sumV(list.filter(e => e.sg === '+')) : sumV(list.filter(e => e.k === 'rec'));
  const out = dv ? sumV(list.filter(e => e.sg === '-')) : sumV(list.filter(isExpense));
  const [lIn, lOut, lBal] = dv ? ['Recebeste', 'Pagaste', 'Diferença'] : ['Entrou', 'Saiu', 'Saldo'];
  const limit = PAGE * (V.more + 1);
  const head = q
    ? `<p class="mut rescount">${list.length} resultados</p>`
    : periodNav(monthLabel(V.month), -1, 1);
  return head
    + `<div class="box stats"><div><span class="mut">${lIn}</span><b class="pos">${eur(inc)}</b></div>
        <div><span class="mut">${lOut}</span><b>${eur(out)}</b></div>
        <div><span class="mut">${lBal}</span><b class="${inc - out < 0 ? 'neg' : 'pos'}">${eur(inc - out)}</b></div></div>`
    + entryList(S.cfg, list, { limit, empty: q ? 'Nada encontrado' : dv ? 'Sem acertos neste mês' : 'Sem movimentos' })
    + (dv ? '<button class="wide" data-a="tab" data-v="pessoas">Ver contas a acertar</button>' : '')
    + (list.length > limit ? `<button class="wide" data-a="more">Ver mais</button>` : '');
}

export function mount() {
  const q = $('#q');
  q.oninput = () => { V.query = q.value; V.more = 0; $('#res').innerHTML = results(); };
  // O filtro escolhido fica à vista, mesmo que seja dos últimos da barra (ex.: Acertos).
  const on = document.querySelector('.fchips [aria-pressed="true"]');
  if (on) on.parentElement.scrollLeft = Math.max(0, on.offsetLeft - on.parentElement.offsetLeft - 16);
}
