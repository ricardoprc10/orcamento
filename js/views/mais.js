// Ecrã "Mais": atalhos para as outras secções, cópias de segurança e aparência.

import { S, entries, storedSize } from '../store.js';
import { eur, fmtDate, thisMonth, today } from '../util.js';
import { cardDebt, cardRoom, luxStatus, luxInYear, regState, tagList, peopleBalances } from '../calc.js';
import { appbar } from '../ui.js';
import { glyph, bubble } from '../icons.js';
import { themePref } from '../ui.js';
import { APP_VERSION } from '../actions.js';
import { pinOn, bioOn } from '../lock.js';

export function render() {
  const cfg = S.cfg, all = entries(), y = thisMonth().slice(0, 4);
  const yr = all.filter(e => e.d.startsWith(y));
  const left = cfg.lux.filter(l => luxInYear(l, y)).reduce((s, l) => s + Math.max(0, luxStatus(l, yr).left), 0);
  const debt = cardDebt(all), room = cardRoom(cfg, all);
  const due = regState(cfg, S.months, today()).filter(x => x.due && !x.paid).length;
  const limits = cfg.cats.filter(c => c.m || c.a).length;

  const tile = (route, i, col, title, sub) => `<button class="tile" data-a="tab" data-v="${route}">${bubble(title, { i, col })}
    <b>${title}</b><span class="mut">${sub}</span></button>`;
  const row = (a, i, col, title, sub) => `<button class="item" data-a="${a}">${bubble(title, { i, col })}
    <span class="txt"><span class="t">${title}</span>${sub ? `<span class="mut">${sub}</span>` : ''}</span>${glyph('right', 'chev')}</button>`;
  const pref = themePref();

  return appbar('Mais')
    + `<div class="tiles">
      ${tile('compras', 'bag', 11, 'Compras', `${left} por comprar em ${y}`)}
      ${tile('cartao', 'card', 12, 'Cartão', room ? (room.free < -0.004 ? 'Limite ultrapassado' : `${eur(room.free)} disponível`) : debt > 0.004 ? `${eur(debt)} por pagar` : debt < -0.004 ? `${eur(-debt)} a teu favor` : 'Nada por pagar')}
      ${tile('orcamentos', 'pie', 2, 'Orçamentos', `${limits} limites`)}
      ${tile('graficos', 'bars', 8, 'Evolução', 'Mês a mês e património')}
      ${tile('ano', 'star', 3, 'Resumo do ano', `O teu ${y}`)}
      ${tile('contas', 'wallet', 5, 'Contas', `${cfg.accs.filter(a => !a.inv).length} contas`)}
      ${tile('categorias', 'grid', 10, 'Categorias', `${cfg.cats.length} despesas · ${cfg.inc.length} receitas`)}
      ${tile('regulares', 'repeat', 0, 'Pagamentos', due ? `${due} por pagar` : `${cfg.reg.length} regulares`)}
      ${tile('metas', 'target', 6, 'Metas', `${cfg.goals.length} metas`)}
      ${tile('rendimentos', 'wallet', 4, 'Rendimentos', `Previstos em ${y}`)}
      ${tile('pessoas', 'users', 6, 'Contas a acertar', (() => {
        const p = peopleBalances(all), owed = p.filter(x => x.v > 0).reduce((s, x) => s + x.v, 0), owe = p.filter(x => x.v < 0).reduce((s, x) => s - x.v, 0);
        return owed > 0.004 ? `Devem-te ${eur(owed)}` : owe > 0.004 ? `Deves ${eur(owe)}` : 'Despesas divididas';
      })())}
      ${tile('etiquetas', 'tag', 7, 'Etiquetas', (n => n ? `${n} ${n === 1 ? 'etiqueta' : 'etiquetas'}` : 'Viagens, projetos…')(tagList(all).length))}
    </div>
    <h2>Dados</h2>
    <div class="box list">
      ${row('backup', 'download', 5, 'Fazer cópia de segurança', cfg.bk ? 'Última: ' + fmtDate(cfg.bk) : 'Ainda sem cópia')}
      ${row('restore', 'upload', 8, 'Repor uma cópia', '')}
      ${row('export', 'table', 4, 'Exportar para Excel', '')}
      ${row('daily', 'bell', 2, 'Lembrete diário às 21h', 'Google Calendar')}
    </div>
    <h2>Segurança</h2>
    <div class="box list">
      ${row('pin', 'lock', 9, 'Bloqueio com PIN', pinOn() ? 'Ativado' : 'Desativado')}
      ${pinOn() ? row('bio', 'fingerprint', 6, 'Impressão digital', bioOn() ? 'Ativada · toca para desativar' : 'Desativada') : ''}
      ${pinOn() ? row('lockNow', 'lock', 13, 'Bloquear agora', '') : ''}
    </div>
    <h2>Aparência</h2>
    <div class="seg" role="group">${[['dark', 'Escura'], ['light', 'Clara'], ['auto', 'Automática']].map(([v, l]) =>
      `<button type="button" data-a="theme" data-v="${v}" aria-pressed="${v === pref}">${l}</button>`).join('')}</div>
    <p class="ver mut">Versão ${APP_VERSION} · ${all.length} movimentos · ${Math.max(1, Math.round(storedSize() / 1024))} KB</p>`;
}
