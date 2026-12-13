// app.js — arranque: carrega os dados, desenha o ecrã atual e liga os botões.

import { V, load, flush, setRenderer, onExternalChange, storageError } from './store.js';
import { $, esc } from './util.js';
import { applyTheme } from './ui.js';
import { glyph } from './icons.js';
import { ACTIONS } from './actions.js';
import { initRouter, tabOf } from './router.js';
import * as inicio from './views/inicio.js';
import * as movimentos from './views/movimentos.js';
import * as investimentos from './views/investimentos.js';
import * as mais from './views/mais.js';
import * as compras from './views/compras.js';
import * as cartao from './views/cartao.js';
import * as orcamentos from './views/orcamentos.js';
import * as graficos from './views/graficos.js';
import * as contas from './views/contas.js';
import * as categorias from './views/categorias.js';
import * as regulares from './views/regulares.js';
import * as metas from './views/metas.js';
import * as resumo from './views/resumo.js';
import * as rendimentos from './views/rendimentos.js';
import * as etiquetas from './views/etiquetas.js';
import * as pessoas from './views/pessoas.js';
import { initLock, whenUnlocked } from './lock.js';

const VIEWS = { inicio, movimentos, investimentos, mais, compras, cartao, orcamentos, graficos, contas, categorias, regulares, metas, ano: resumo, rendimentos, etiquetas, etiqueta: etiquetas.detail, pessoas, pessoa: pessoas.detail };
const NAV = [['inicio', 'Início', 'home'], ['movimentos', 'Movimentos', 'list'], null, ['investimentos', 'Investir', 'chart'], ['mais', 'Mais', 'grid']];

function render() {
  const view = VIEWS[V.tab] || inicio;
  const err = storageError();
  $('#app').innerHTML = (err ? `<p class="box notice neg">${esc(err)}</p>` : '') + view.render();
  if (view.mount) view.mount();
  const on = tabOf(V.tab);
  $('#nav').innerHTML = NAV.map(n => (n
    ? `<button data-a="tab" data-v="${n[0]}"${n[0] === on ? ' aria-current="page"' : ''}>${glyph(n[2])}<span>${n[1]}</span></button>`
    : `<button class="add" data-a="new" aria-label="Registar movimento">${glyph('plus')}</button>`)).join('');
}

// Todos os botões com data-a="ação" (fora das folhas, que tratam dos seus).
document.addEventListener('click', ev => {
  const b = ev.target.closest('[data-a]');
  if (!b || b.closest('dialog')) return;
  const fn = ACTIONS[b.dataset.a];
  if (fn) fn(b.dataset.v ?? '', b);
});

// Grava antes de a app ir para segundo plano.
addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
addEventListener('pagehide', flush);

// Arranque (o bloqueio aparece antes de a app mostrar os dados)
initLock();
applyTheme();
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', applyTheme);
setRenderer(render);
load();
initRouter();
onExternalChange(render);
render();

// Atalhos do ícone (tocar e manter): "Nova despesa" abre o registo; "Ver saldo" abre o Início, no topo.
{
  const q = new URLSearchParams(location.search);
  if (q.has('novo') || q.has('saldo')) {
    history.replaceState(history.state, '', location.pathname + location.hash);
    // (sem # no endereço, a app já abre no Início)
    if (q.has('novo')) whenUnlocked(() => ACTIONS.new());
  }
}

// Pede ao navegador para não apagar os dados quando faltar espaço.
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
// Funcionar sem internet.
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
