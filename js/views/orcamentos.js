// Ecrã "Orçamentos": limites por categoria (mês/ano) e, se existir, o plano anual
// (previsto vs real, por grupos).

import { S, V, entries } from '../store.js';
import { esc, eur, monthLabel, monthLong, thisMonth } from '../util.js';
import { spentByCat, limitOf, budgetTotals, planNumbers } from '../calc.js';
import { appbar, periodNav, segButtons, progress, catIcon } from '../ui.js';
import { bubble } from '../icons.js';

export function render() {
  const y = V.month.slice(0, 4), hasPlan = !!S.cfg.plan[y];
  const mode = hasPlan ? (V.budgetMode || 'plano') : 'limites';
  return appbar('Orçamentos', { back: true })
    + (hasPlan ? segButtons('bmode', [['limites', 'Limites'], ['plano', `Plano ${y}`]], mode) : '')
    + (mode === 'plano' ? planView(y) : limitsView(y));
}

/* ---------- Limites por categoria ---------- */

function limitsView(y) {
  const cfg = S.cfg, yearly = V.budgetView === 'ano';
  const src = yearly ? entries().filter(e => e.d.startsWith(y)) : (S.months[V.month] || []);
  const spent = spentByCat(src), tot = budgetTotals(cfg.cats, spent, yearly);
  const lim = c => limitOf(c, yearly), sp = c => spent[c.id] || 0;
  const withLimit = cfg.cats.filter(lim).sort((a, b) => sp(b) / lim(b) - sp(a) / lim(a));
  const noLimit = cfg.cats.filter(c => !lim(c) && sp(c)).sort((a, b) => sp(b) - sp(a));
  const idle = cfg.cats.filter(c => !lim(c) && !sp(c));

  const limitRow = c => `<button class="item col" data-a="cat" data-v="${esc(c.id)}">
      <span class="row1">${catIcon(c)}<span class="t">${esc(c.n)}</span><span class="mut">${Math.round((sp(c) / lim(c)) * 100)}%</span></span>
      ${progress(sp(c), lim(c))}</button>`;
  const plainRow = c => `<button class="item" data-a="cat" data-v="${esc(c.id)}">${catIcon(c)}
      <span class="txt"><span class="t">${esc(c.n)}</span></span><span class="amt">${sp(c) ? eur(sp(c)) : '<span class="mut">—</span>'}</span></button>`;

  let h = (yearly ? periodNav(y, -12, 12) : periodNav(monthLabel(V.month), -1, 1))
    + segButtons('view', [['mês', 'Por mês'], ['ano', 'Por ano']], yearly ? 'ano' : 'mês');
  if (tot.limit) h += `<div class="box"><b>Total com limite</b>${progress(tot.spent, tot.limit)}</div>`;
  h += withLimit.length
    ? `<h2>Com limite</h2><div class="box list">${withLimit.map(limitRow).join('')}</div>`
    : `<p class="empty">Sem limites ${yearly ? 'anuais' : 'mensais'}</p>`;
  if (noLimit.length) h += `<h2>Sem limite</h2><div class="box list">${noLimit.map(plainRow).join('')}</div>`;
  if (idle.length) {
    h += V.allCats
      ? `<h2>Sem gastos</h2><div class="box list">${idle.map(plainRow).join('')}</div><button class="wide" data-a="allcats">Esconder sem gastos</button>`
      : `<button class="wide" data-a="allcats">Mostrar ${idle.length} sem gastos</button>`;
  }
  return h + planLinks(y);
}

/** Atalhos para planos anuais existentes ou para criar um. */
function planLinks(y) {
  const years = Object.keys(S.cfg.plan).sort();
  const next = String(+thisMonth().slice(0, 4) + 1);
  const links = years.filter(k => k !== y).map(k => `<button data-a="goyear" data-v="${esc(k)}">Ver plano ${esc(k)}</button>`);
  if (!S.cfg.plan[y]) links.push(`<button data-a="newplan" data-v="${esc(y)}">Criar plano de ${esc(y)}</button>`);
  if (y !== next && !S.cfg.plan[next]) links.push(`<button data-a="newplan" data-v="${next}">Criar plano de ${next}</button>`);
  return `<h2>Plano anual</h2><div class="btns wrap">${links.join('')}</div>`;
}

/* ---------- Plano anual ---------- */

function planView(y) {
  const cfg = S.cfg, mi = +V.month.slice(5, 7) - 1;
  const view = ['mês', 'acum', 'ano'].includes(V.budgetView) ? V.budgetView : 'mês';
  const N = planNumbers(cfg, entries(), y, mi, view);
  const line = (label, plan, real) => `<tr><td>${label}</td><td>${eur(plan)}</td><td><b>${eur(real)}</b></td></tr>`;
  let h = (view === 'ano' ? periodNav(y, -12, 12) : periodNav(monthLabel(V.month), -1, 1))
    + segButtons('view', [['mês', 'Mês'], ['acum', 'Acumulado'], ['ano', 'Ano']], view)
    + `<div class="box"><table class="plan"><thead><tr><th></th><th>Previsto</th><th>Real</th></tr></thead><tbody>
        ${line('Receitas', N.incPlan, N.incReal)}${line('Despesas', N.expPlan, N.expReal)}${line('Poupança', N.incPlan - N.expPlan, N.incReal - N.expReal)}
      </tbody></table><button class="ghost" data-a="planinc">Receita prevista de ${monthLong(V.month)}</button></div>`;
  for (const g of N.groups) {
    h += `<div class="sec"><h2>${esc(g.name)}</h2><span class="mut${g.real > g.plan + 0.005 ? ' neg' : ''}">${eur(g.real)} / ${eur(g.plan)}</span></div>
      <div class="box list">${g.names.map(n => {
        const c = cfg.cats.find(x => x.n === n);
        return `<button class="item col" data-a="plan" data-v="${esc(n)}"><span class="row1">${c ? catIcon(c) : bubble(n)}<span class="t">${esc(n)}</span></span>
          ${progress(N.real[n] || 0, N.plan(n))}</button>`;
      }).join('')}</div>`;
  }
  return h + `<div class="btns wrap"><button data-a="plan" data-v="">Orçamentar categoria</button>
    <button data-a="avg">Média de ${y - 1}</button><button class="danger" data-a="delplan">Apagar plano</button></div>`;
}
