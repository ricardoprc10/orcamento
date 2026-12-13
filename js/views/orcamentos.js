// Ecrã "Orçamentos": limites por categoria (mês/ano) e, se existir, o plano anual
// (previsto vs real, por grupos).

import { S, V, entries } from '../store.js';
import { esc, eur, monthLabel, monthLong, thisMonth, today } from '../util.js';
import { spentByCat, limitOf, budgetTotals, planNumbers, planMonths, yearPace } from '../calc.js';
import { appbar, periodNav, segButtons, progress, catIcon } from '../ui.js';
import { bubble, glyph } from '../icons.js';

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

const pctTxt = v => (v == null ? '—' : `${v.toFixed(1).replace('.', ',')}%`);
const rate = (save, inc) => (inc > 0.004 ? (save / inc) * 100 : null);
const signed = v => `${v < -0.004 ? '−' : '+'}${eur(Math.abs(v))}`;

function planView(y) {
  const cfg = S.cfg, mi = +V.month.slice(5, 7) - 1, all = entries(), t = today();
  const view = ['mês', 'acum', 'ano'].includes(V.budgetView) ? V.budgetView : 'mês';
  const N = planNumbers(cfg, all, y, mi, view);
  const savePlan = N.incPlan - N.expPlan, saveReal = N.incReal - N.expReal, diff = saveReal - savePlan;
  const label = view === 'mês' ? `Poupança em ${monthLong(V.month)}` : view === 'acum' ? `Poupança até ${monthLong(V.month)}` : `Poupança em ${y}`;
  const line = (lbl, plan, real) => `<tr><td>${lbl}</td><td>${eur(plan)}</td><td><b>${eur(real)}</b></td></tr>`;

  let h = (view === 'ano' ? periodNav(y, -12, 12) : periodNav(monthLabel(V.month), -1, 1))
    + segButtons('view', [['mês', 'Mês'], ['acum', 'Acumulado'], ['ano', 'Ano']], view)
    + `<section class="hero bal plansave">
        <span class="lbl">${label}</span>
        <div class="big${saveReal < -0.004 ? ' negw' : ''}">${eur(saveReal)}</div>
        <div class="hrow"><span>Prevista <b>${eur(savePlan)}</b></span><span class="gain ${diff < -0.004 ? 'down' : 'up'}">${signed(diff)}</span></div>
        <div class="hrow"><span>Taxa de poupança <b>${pctTxt(rate(saveReal, N.incReal))}</b></span><span>prevista ${pctTxt(rate(savePlan, N.incPlan))}</span></div>
      </section>
      <div class="box"><table class="plan"><thead><tr><th></th><th>Previsto</th><th>Real</th></tr></thead><tbody>
        ${line('Receitas', N.incPlan, N.incReal)}${line('Despesas', N.expPlan, N.expReal)}${line('Poupança', savePlan, saveReal)}
      </tbody></table>
      <div class="btns wrap"><button class="ghost" data-a="rendimentos">Rendimentos previstos</button><button class="ghost" data-a="planinc">Receita de ${monthLong(V.month)}</button></div></div>`;

  // Quanto ainda podes gastar no ano: orçado no ano − gasto no ano até hoje.
  const Y = planNumbers(cfg, all, y, 11, 'ano');
  const free = Y.expPlan - Y.expReal;
  h += `<div class="box yfree"><span class="lbl2">Disponível no orçamento até dezembro</span>
      <b class="bigv${free < -0.004 ? ' neg' : ''}">${eur(free)}</b>
      ${progress(Y.expReal, Y.expPlan, { text: false })}
      <span class="mut small">Orçado no ano ${eur(Y.expPlan)} · gasto ${eur(Y.expReal)}</span></div>`;

  // Categorias por grupo; na vista "Ano" avisa as que, a este ritmo, passam o orçado.
  const pace = view === 'ano' ? yearPace(N.real, N.plan, Object.keys(N.real), y, t) : {};
  for (const g of N.groups) {
    h += `<div class="sec"><h2>${esc(g.name)}</h2><span class="mut${g.real > g.plan + 0.005 ? ' neg' : ''}">${eur(g.real)} / ${eur(g.plan)}</span></div>
      <div class="box list">${g.names.map(n => {
        const c = cfg.cats.find(x => x.n === n), p = pace[n];
        return `<button class="item col" data-a="plan" data-v="${esc(n)}"><span class="row1">${c ? catIcon(c) : bubble(n)}<span class="t">${esc(n)}</span>${glyph('pencil', 'chev')}</span>
          ${progress(N.real[n] || 0, N.plan(n))}${p ? `<span class="hint warn">A este ritmo chegas a ${eur(p.projected)} em dezembro (+${eur(p.over)})</span>` : ''}</button>`;
      }).join('')}</div>`;
  }
  h += `<div class="btns wrap"><button data-a="plan" data-v="">Orçamentar categoria</button>
    <button data-a="avg">Média de ${y - 1}</button><button class="danger" data-a="delplan">Apagar plano</button></div>`;

  // Mês a mês: poupança prevista e real (como o painel do Excel).
  const rows = planMonths(cfg, all, y, t);
  const sum = k => rows.reduce((s, r) => s + r[k], 0), done = rows.filter(r => r.started);
  h += `<div class="sec"><h2>Poupança mês a mês</h2><span class="mut">prevista · real</span></div>
    <div class="box"><table class="months"><tbody>${rows.map(r => `<tr class="${r.current ? 'cur' : ''}">
      <td>${monthLong(`${y}-${String(r.mi + 1).padStart(2, '0')}`)}</td>
      <td class="${r.savePlan < -0.004 ? 'neg' : ''}">${eur(r.savePlan)}</td>
      <td>${r.started ? `<b class="${r.saveReal < -0.004 ? 'neg' : 'pos'}">${eur(r.saveReal)}</b>` : '<span class="mut">—</span>'}</td></tr>`).join('')}
      <tr class="tot"><td>Ano</td><td>${eur(sum('savePlan'))}</td><td>${done.length ? eur(done.reduce((s, r) => s + r.saveReal, 0)) : ''}</td></tr>
    </tbody></table></div>`;
  return h;
}
