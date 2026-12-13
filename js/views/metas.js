// Ecrã "Metas": objetivos com valor, prazo opcional e de onde vem o que já tens
// (à mão, uma conta, todo o dinheiro ou a poupança do ano). Não mexe nos saldos.

import { S, entries } from '../store.js';
import { esc, eur, fmtDate, today } from '../util.js';
import { goalStatus } from '../calc.js';
import { appbar } from '../ui.js';
import { glyph, bubble } from '../icons.js';

/** Texto curto sobre de onde vem o valor. */
function srcText(src) {
  if (!src) return '';
  if (src === 'all') return 'Disponível + investimentos';
  if (src === 'cash') return 'Dinheiro disponível';
  if (src.startsWith('acc:')) return 'Saldo de ' + src.slice(4);
  if (src.startsWith('year:')) return 'Poupança de ' + src.slice(5);
  return '';
}

export function render() {
  const cfg = S.cfg, all = entries(), t = today();
  const rows = cfg.goals.map(g => {
    const st = goalStatus(g, cfg, all, t);
    const sub = [srcText(g.src), g.d ? 'até ' + fmtDate(g.d) : ''].filter(Boolean).join(' · ');
    let hint = '';
    if (st.done) hint = '<b class="hint pos">Meta atingida</b>';
    else if (st.late) hint = `<span class="hint neg">O prazo passou e faltam ${eur(st.left)}</span>`;
    else if (st.expected != null && st.expected > 0) {
      const d = st.s - st.expected;
      hint = `<span class="hint ${d < -0.004 ? 'warn' : 'pos'}">${d < -0.004 ? `${eur(-d)} atrás do ritmo` : `${eur(d)} à frente do ritmo`} (devias ter ${eur(st.expected)})</span>`;
    } else if (st.perMonth) hint = `<span class="hint">Junta ${eur(st.perMonth)}/mês durante ${st.months} ${st.months === 1 ? 'mês' : 'meses'}</span>`;
    return `<div class="box goal">
      <div class="row">${bubble(g.n, { i: 'target', col: 6 })}<button class="plain grow t" data-a="goal" data-v="${esc(g.id)}">${esc(g.n)}${sub ? `<span class="mut blk small">${esc(sub)}</span>` : ''}</button>
        ${g.src ? '' : `<button class="pill" data-a="juntar" data-v="${esc(g.id)}">${glyph('plus')} Juntar</button>`}</div>
      <span class="bar good"><i style="width:${st.pct}%"></i></span>
      <span class="pinfo"><span>${eur(st.s)} de ${eur(st.t)}</span>${st.done ? `<span class="pos">${Math.round((st.s / st.t) * 100)}%</span>` : `<span class="mut">faltam ${eur(st.left)}</span>`}</span>
      ${hint}</div>`;
  });
  return appbar('Metas', { back: true, right: `<button class="icon-btn" data-a="goal" data-v="" aria-label="Nova meta">${glyph('plus')}</button>` })
    + (rows.join('') || '<p class="empty">Sem metas</p>')
    + `<button class="wide" data-a="goal" data-v="">${glyph('plus')} Nova meta</button>`;
}
