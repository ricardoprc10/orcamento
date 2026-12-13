// router.js — separadores, subpáginas e botão "voltar" do Android.
// O Início é a base: os outros ecrãs ficam "por cima" no histórico, por isso o "voltar"
// regressa sempre ao ecrã anterior e só fecha a app quando já estás no Início.

import { V, rerender } from './store.js';

/** Separadores da barra de baixo. */
export const TOP = ['inicio', 'movimentos', 'investimentos', 'mais'];
/** Subpáginas (abertas a partir do "Mais"). */
export const SUB = ['compras', 'cartao', 'orcamentos', 'graficos', 'contas', 'categorias', 'regulares', 'metas', 'ano', 'rendimentos', 'etiquetas', 'etiqueta', 'pessoas', 'pessoa'];
const OLD = { resumo: 'inicio', pesquisa: 'movimentos', luxos: 'compras' }; // endereços antigos

/** Separador da barra que fica aceso em cada ecrã. */
export const tabOf = r => (SUB.includes(r) ? 'mais' : r);

const valid = r => TOP.includes(r) || SUB.includes(r);
const fromHash = () => {
  const h = decodeURIComponent(location.hash.slice(1));
  const r = OLD[h] || h;
  return valid(r) ? r : 'inicio';
};
const depth = () => (history.state && history.state.d) || 0;
const show = r => { V.tab = r; rerender(); scrollTo(0, 0); };

let pending = null; // ecrã a abrir depois de recuar no histórico

export function initRouter() {
  const r = fromHash();
  history.replaceState({ d: 0 }, '', '#inicio');
  if (r !== 'inicio') {
    if (SUB.includes(r)) history.pushState({ d: 1 }, '', '#mais');
    history.pushState({ d: depth() + 1 }, '', '#' + r);
  }
  V.tab = r;
  addEventListener('popstate', () => {
    if (pending) {
      const t = pending;
      pending = null;
      history.replaceState({ d: depth() }, '', '#' + t);
      show(t);
      return;
    }
    show(fromHash());
  });
}

export function go(r) {
  r = OLD[r] || r;
  if (!valid(r)) r = 'inicio';
  if (r === V.tab) { scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const d = depth();
  if (r === 'inicio') {
    if (d > 0) history.go(-d); else show(r); // o popstate redesenha
    return;
  }
  if (SUB.includes(r)) { history.pushState({ d: d + 1 }, '', '#' + r); show(r); return; }
  // Outro separador da barra: fica logo acima do Início.
  if (d === 0) history.pushState({ d: 1 }, '', '#' + r);
  else if (d === 1) history.replaceState({ d: 1 }, '', '#' + r);
  else { pending = r; history.go(-(d - 1)); return; }
  show(r);
}

/** Seta de voltar das subpáginas. */
export function back() {
  if (depth() > 0) history.back(); else go('inicio');
}
