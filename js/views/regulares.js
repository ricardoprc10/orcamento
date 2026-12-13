// Ecrã "Pagamentos regulares": renda, crédito, seguros, IUC… mensais, trimestrais, semestrais ou anuais.
// Cada pagamento tem categoria e entra sozinho no plano dessa categoria (Orçamentos → Plano).
// Os que não são mensais vão sendo "reservados" aos poucos, para não te apanharem de surpresa.

import { S } from '../store.js';
import { esc, eur, today, monthLong } from '../util.js';
import { regState, regReserved, regPeriod } from '../calc.js';
import { appbar, catIcon } from '../ui.js';
import { glyph, bubble } from '../icons.js';

const FREQ_TXT = { 1: 'Mensal', 3: 'Trimestral', 6: 'Semestral', 12: 'Anual' };

export function render() {
  const cfg = S.cfg, t = today(), cats = new Map(cfg.cats.map(c => [c.id, c]));
  const st = regState(cfg, S.months, t);
  const row = ({ r, due, paid, late, next }) => {
    const c = cats.get(r.c), p = regPeriod(r);
    const when = p === 1 ? `Dia ${r.day}` : `${FREQ_TXT[p]} · ${due ? 'este mês' : monthLong(next)}`;
    const per = p > 1 ? ` · ${eur(r.v / p)}/mês` : '';
    return `<div class="item">${c ? catIcon(c) : bubble(r.n)}
      <button class="txt plain" data-a="reg" data-v="${esc(r.id)}"><span class="t">${esc(r.n)}</span>
        <span class="mut${late ? ' neg' : ''}">${when} · ${eur(r.v)}${per}${late ? ' · em atraso' : ''}</span></button>
      <button class="icon-btn ghost" data-a="remind" data-v="${esc(r.id)}" aria-label="Lembrete no Google Calendar">${glyph('bell')}</button>
      ${!due ? '' : paid ? `<span class="ok">${glyph('check')}Pago</span>` : `<button class="pill pri" data-a="pay" data-v="${esc(r.id)}">Registar</button>`}</div>`;
  };
  const now = st.filter(x => x.due).sort((a, b) => a.r.day - b.r.day);
  const later = st.filter(x => !x.due).sort((a, b) => a.next.localeCompare(b.next) || a.r.day - b.r.day);
  const toPay = now.filter(x => !x.paid).reduce((s, x) => s + x.r.v, 0);
  const reserved = regReserved(cfg, t);

  let h = appbar('Pagamentos', { back: true, right: `<button class="icon-btn" data-a="reg" data-v="" aria-label="Novo pagamento">${glyph('plus')}</button>` });
  if (st.length) {
    h += `<div class="box stats two"><div><span class="mut small">Por pagar este mês</span><b>${eur(toPay)}</b></div>
      <div><span class="mut small">Reservado para os anuais</span><b>${eur(reserved)}</b></div></div>`;
  }
  if (now.length) h += `<h2>Este mês</h2><div class="box list">${now.map(row).join('')}</div>`;
  if (later.length) h += `<h2>Próximos</h2><div class="box list">${later.map(row).join('')}</div>`;
  if (!st.length) h += '<p class="empty">Sem pagamentos regulares</p>';
  return h + `<button class="wide" data-a="reg" data-v="">${glyph('plus')} Novo pagamento</button>
    ${st.length ? '<p class="mut small center">Cada pagamento entra sozinho no plano da sua categoria. O reservado já sai do «por dia» do Início.</p>' : ''}`;
}
