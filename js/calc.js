// calc.js — contas da app: saldos, totais, orçamentos, gráficos e pesquisa.
// São funções "puras": recebem dados e devolvem resultados, sem mexer no ecrã.
// Por isso podem ser testadas sozinhas (ver tests/).

import { sumV, total, addDays, addMonths, daysInMonth, weekday, norm, fmtDate, round2 } from './util.js';

/** Despesa a sério (conta ou cartão). Receitas, transferências e faturas não contam. */
export const isExpense = e => e.k === 'conta' || e.k === 'card';

/**
 * Despesas divididas: v = a tua parte (é o que conta como despesa, nos orçamentos e gráficos);
 * vt = o que saiu da conta ou foi ao cartão (o total); sp = [{p, v}] partes de outras pessoas, que te devem.
 * Pago por outra pessoa: pp = nome; não mexe em nenhuma conta e ficas a dever v.
 * Acerto de contas: k 'dv' (p = pessoa, sg '+' recebeste · '-' pagaste) mexe no saldo, mas não é receita nem despesa.
 */
export const paidV = e => (e.vt != null ? e.vt : e.v);

/** Ordena do mais recente para o mais antigo; no mesmo dia, o último registado primeiro. */
export function sortRecent(list) {
  return list.map((e, i) => [e, i])
    .sort((a, b) => b[0].d.localeCompare(a[0].d) || b[1] - a[1])
    .map(x => x[0]);
}

/* ---------- Contas ---------- */

/** Quanto cada conta subiu ou desceu com os movimentos (sem o saldo base). */
export function accountNets(cfg, entries) {
  const first = cfg.accs[0] ? cfg.accs[0].n : '';
  const net = Object.create(null);
  const add = (n, v) => { net[n] = (net[n] || 0) + v; };
  for (const e of entries) {
    const a = e.acc || first;
    if (e.k === 'tr') { add(e.to, e.v); add(a, -e.v); }
    else if (e.k === 'rec') add(a, e.v);
    else if (e.k === 'aj' || e.k === 'dv') add(a, e.sg === '-' ? -e.v : e.v); // ajuste ou acerto: não é receita nem despesa
    else if (e.pp) continue; // pago por outra pessoa: não saiu de nenhuma conta tua
    else if (e.k !== 'card') add(a, -paidV(e)); // despesa da conta (o total, mesmo dividida) ou fatura do cartão
  }
  return net;
}

/**
 * Saldos de todas as contas.
 * bal = saldo (nos investimentos: o que lá puseste) · value = valor atual estimado.
 */
export function balances(cfg, entries) {
  const net = accountNets(cfg, entries);
  return cfg.accs.map(a => {
    const bal = (a.s || 0) + (net[a.n] || 0);
    const value = a.inv && a.val != null ? a.val + bal - a.base : bal;
    return { n: a.n, inv: !!a.inv, bal, value, vd: a.vd || '' };
  });
}

/** Saldo atual de uma conta. */
export const balanceOf = (cfg, entries, name) => {
  const b = balances(cfg, entries).find(x => x.n === name);
  return b ? b.bal : 0;
};

/* ---------- Pagamentos regulares e "quanto posso gastar" ---------- */

/** Frequências: f = 'm' mensal · 't' trimestral · 's' semestral · 'a' anual (meses entre pagamentos). */
export const REG_PERIOD = { m: 1, t: 3, s: 6, a: 12 };
export const regPeriod = r => REG_PERIOD[r.f] || 1;

/** Meses desde o último mês de pagamento (0 = paga-se neste mês). mo = mês (1–12) de um dos pagamentos. */
const sinceDue = (r, ym) => { const p = regPeriod(r); return ((+ym.slice(5, 7) - (r.mo || 1)) % p + p) % p; };

/** O pagamento cai no mês "AAAA-MM"? (não conta antes do mês em que foi criado, se souber qual é) */
export const regDueIn = (r, ym) => !(r.from && ym < r.from) && sinceDue(r, ym) === 0;

/** Próximo mês ("AAAA-MM") em que o pagamento cai, a partir de ym (inclusive). */
export function regNext(r, ym) {
  let k = ym;
  for (let i = 0; i < 24 && !regDueIn(r, k); i++) k = addMonths(k, 1);
  return k;
}

/**
 * Estado dos pagamentos regulares no mês de hoje.
 * due: cai neste mês · paid: já registado (ou marcado como pago) · late: devia estar pago · next: próximo mês.
 */
export function regState(cfg, months, todayIso) {
  const ym = todayIso.slice(0, 7), day = +todayIso.slice(8);
  const done = new Set((months[ym] || []).map(e => e.r).filter(Boolean));
  return cfg.reg.map(r => {
    const due = regDueIn(r, ym);
    const paid = due && (done.has(r.id) || r.skip === ym);
    return { r, due, paid, late: due && !paid && day >= r.day, next: due ? ym : regNext(r, addMonths(ym, 1)) };
  });
}

/**
 * Quanto já devias ter posto de parte para os pagamentos que não são mensais
 * (ex.: IUC de 120 € em maio: em dezembro, 7 meses depois do último, são 70 €; no mês do
 * pagamento conta como "por pagar" e a seguir a reserva volta a zero).
 */
export function regReserved(cfg, todayIso) {
  const ym = todayIso.slice(0, 7);
  return round2(total(cfg.reg.filter(r => regPeriod(r) > 1).map(r => {
    const d = sinceDue(r, ym);
    if (!d || (r.from && ym < r.from)) return 0;
    // Começa a juntar no último pagamento (ou quando criaste o pagamento, se for depois)
    // e reparte o valor pelos meses que faltam até ao próximo.
    let start = addMonths(ym, -d);
    if (r.from && r.from > start) start = r.from;
    const span = monthsBetween(start, regNext(r, ym));
    return span > 0 ? (r.v * monthsBetween(start, ym)) / span : 0;
  })));
}

const monthsBetween = (a, b) => (+b.slice(0, 4) - +a.slice(0, 4)) * 12 + (+b.slice(5, 7) - +a.slice(5, 7));

/** Previsto por categoria (nome → 12 valores) vindo dos pagamentos regulares, num ano. */
export function regPlan(cfg, year) {
  const out = Object.create(null);
  for (const r of cfg.reg) {
    const c = cfg.cats.find(x => x.id === r.c);
    if (!c) continue;
    for (let i = 0; i < 12; i++) {
      if (regDueIn(r, `${year}-${String(i + 1).padStart(2, '0')}`)) (out[c.n] ||= Array(12).fill(0))[i] += r.v;
    }
  }
  return out;
}

/**
 * Disponível menos pagamentos regulares por fazer este mês e menos o que está reservado
 * para os pagamentos não mensais, a dividir pelos dias que faltam (incluindo hoje).
 */
export function dailyAllowance(cfg, months, available, todayIso) {
  const due = total(regState(cfg, months, todayIso).filter(x => x.due && !x.paid).map(x => x.r.v));
  const reserved = regReserved(cfg, todayIso);
  const days = daysInMonth(todayIso.slice(0, 7)) - +todayIso.slice(8) + 1;
  const free = available - due - reserved;
  return { due, reserved, free, days, perDay: Math.max(0, free) / days };
}

/* ---------- Cartão de crédito ---------- */

/** Compras com cartão ainda não pagas (compras − faturas pagas). */
/** Limite do cartão: quanto está gasto e quanto ainda podes usar (null se não houver limite). */
export function cardRoom(cfg, entries) {
  const lim = Number(cfg.cardLim) || 0;
  if (lim <= 0) return null;
  const used = Math.max(0, cardDebt(entries));
  return { lim, used, free: lim - used, pct: Math.min(100, (used / lim) * 100) };
}

export const cardDebt = entries =>
  round2(total(entries.filter(e => e.k === 'card').map(paidV)) - sumV(entries.filter(e => e.k === 'fat')));

/* ---------- Contas a acertar com outras pessoas ---------- */

/**
 * Quanto cada pessoa te deve (positivo) ou tu lhe deves (negativo), do mais alto para o mais baixo.
 * n = nome (a escrita mais recente) · v = saldo · last = último movimento.
 */
export function peopleBalances(entries) {
  const m = new Map();
  const add = (name, v, d) => {
    const k = norm(String(name || '').trim());
    if (!k) return;
    const x = m.get(k) || { n: String(name).trim(), v: 0, last: d };
    x.v += v;
    if (d >= x.last) { x.last = d; x.n = String(name).trim(); }
    m.set(k, x);
  };
  for (const e of entries) {
    if (Array.isArray(e.sp)) for (const s of e.sp) add(s.p, s.v, e.d);
    if (e.pp) add(e.pp, -e.v, e.d);
    if (e.k === 'dv') add(e.p, e.sg === '+' ? -e.v : e.v, e.d);
  }
  return [...m.values()].map(x => ({ ...x, v: round2(x.v) }))
    .sort((a, b) => Math.abs(b.v) - Math.abs(a.v) || b.last.localeCompare(a.last));
}

/** O movimento envolve esta pessoa? */
export const withPerson = (e, name) => {
  const k = norm(name);
  return (Array.isArray(e.sp) && e.sp.some(s => norm(s.p) === k)) || norm(e.pp || '') === k || (e.k === 'dv' && norm(e.p) === k);
};

/* ---------- Orçamentos por categoria ---------- */

/** Gasto por categoria (id → €). As compras só contam se a peça estiver ligada a uma categoria. */
export function spentByCat(entries) {
  const o = Object.create(null);
  for (const e of entries) if (e.c && e.k !== 'rec' && e.k !== 'tr' && e.k !== 'fat') o[e.c] = (o[e.c] || 0) + e.v;
  return o;
}

/** Limite de uma categoria: mensal, ou anual (se não houver anual, 12 × mensal). */
export const limitOf = (c, yearly) => (yearly ? (c.a || c.m * 12) : c.m) || 0;

/** Total gasto nas categorias com limite e soma dos limites. */
export function budgetTotals(cats, spent, yearly) {
  const withLimit = cats.filter(c => limitOf(c, yearly));
  return { spent: total(withLimit.map(c => spent[c.id] || 0)), limit: total(cats.map(c => limitOf(c, yearly))) };
}

/** Quantas vezes cada categoria foi usada (para pôr as mais usadas primeiro). */
export function usage(entries) {
  const n = Object.create(null);
  for (const e of entries) if (e.c) n[e.c] = (n[e.c] || 0) + 1;
  return n;
}

/** Último movimento de uma categoria (para sugerir a mesma conta e forma de pagamento). */
export function lastOfCat(entries, catId) {
  let best = null;
  for (const e of entries) if (e.c === catId && e.acc && (!best || e.d >= best.d)) best = e;
  return best;
}

/* ---------- Nomes ---------- */

/** Nome da categoria de um movimento ('' se não tiver). */
export function catName(cfg, e) {
  if (e.k === 'rec') return e.ic || '';
  const c = cfg.cats.find(x => x.id === e.c) || cfg.lux.find(x => x.id === e.l);
  return c ? c.n : '';
}

/* ---------- Gráficos ---------- */

/** Intervalo de datas [de, até] de cada vista dos gráficos. */
export function rangeFor(view, { ref, month, year, p1, p2 }) {
  if (view === 'dia') return [ref, ref];
  if (view === 'semana') { const a = addDays(ref, -weekday(ref)); return [a, addDays(a, 6)]; }
  if (view === 'ano') return [`${year}-01-01`, `${year}-12-31`];
  if (view === 'período') return p1 <= p2 ? [p1, p2] : [p2, p1];
  return [`${month}-01`, `${month}-31`];
}

export const inRange = (entries, [from, to]) => entries.filter(e => e.d >= from && e.d <= to);

/** Os n meses até "month" (inclusive), do mais antigo para o mais recente. */
export const lastMonths = (month, n) => Array.from({ length: n }, (_, i) => addMonths(month, i - n + 1));

/** Os últimos n anos com movimentos. */
export const dataYears = (entries, n = 5) => [...new Set(entries.map(e => e.d.slice(0, 4)))].sort().slice(-n);

/** Receitas e despesas por mês ("AAAA-MM") ou por ano ("AAAA"). */
export function series(entries, keys) {
  const map = new Map(keys.map(k => [k, { k, inc: 0, out: 0 }]));
  const len = keys.length ? keys[0].length : 7;
  for (const e of entries) {
    const s = map.get(e.d.slice(0, len));
    if (!s) continue;
    if (e.k === 'rec') s.inc += e.v;
    else if (isExpense(e)) s.out += e.v;
  }
  return [...map.values()];
}

/** Onde gastaste: total por categoria (ou luxo), do maior para o menor. */
export function expenseBreakdown(cfg, entries) {
  const cats = new Map(cfg.cats.map(c => [c.id, c])), lux = new Map(cfg.lux.map(l => [l.id, l]));
  const groups = new Map();
  for (const e of entries) {
    if (!isExpense(e)) continue;
    const src = cats.get(e.c) || lux.get(e.l);
    const name = src ? src.n : 'Sem categoria';
    const g = groups.get(name) || { name, v: 0, src };
    g.v += e.v;
    groups.set(name, g);
  }
  return [...groups.values()].sort((a, b) => b.v - a.v);
}

/** De onde veio: receitas por categoria. */
export function incomeBreakdown(entries) {
  const g = new Map();
  for (const e of entries) if (e.k === 'rec') { const n = e.ic || 'Sem categoria'; g.set(n, (g.get(n) || 0) + e.v); }
  return [...g.entries()].map(([name, v]) => ({ name, v })).sort((a, b) => b.v - a.v);
}

/* ---------- Etiquetas ---------- */

/** Limpa o texto de uma etiqueta: sem "#", sem espaços a mais (ex.: " #Férias  Algarve" → "Férias Algarve"). */
export const cleanTag = s => String(s || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim().slice(0, 40);

/** O movimento tem esta etiqueta? (sem ligar a acentos nem maiúsculas) */
export const hasTag = (e, tag) => Array.isArray(e.tg) && e.tg.some(t => norm(t) === norm(tag));

/**
 * Todas as etiquetas usadas, das mais recentes para as mais antigas, com totais:
 * out = despesas, inc = receitas, n = movimentos, from/to = primeiro e último dia.
 */
export function tagList(entries) {
  const m = new Map();
  for (const e of entries) {
    if (!Array.isArray(e.tg)) continue;
    for (const raw of e.tg) {
      const k = norm(raw);
      if (!k) continue;
      const x = m.get(k) || { t: raw, n: 0, out: 0, inc: 0, from: e.d, to: e.d };
      x.n++;
      if (isExpense(e)) x.out += e.v; else if (e.k === 'rec') x.inc += e.v;
      if (e.d < x.from) x.from = e.d;
      if (e.d >= x.to) { x.to = e.d; x.t = raw; } // fica com a escrita mais recente
      m.set(k, x);
    }
  }
  return [...m.values()].sort((a, b) => b.to.localeCompare(a.to) || b.n - a.n);
}

/* ---------- Pesquisa ---------- */

export function searchEntries(cfg, entries, query) {
  const q = norm(query.trim());
  if (!q) return [];
  // As etiquetas também contam: "algarve" ou "#algarve" encontram os movimentos com #Férias Algarve.
  const word = q.replace(/^#/, '');
  const tags = e => (Array.isArray(e.tg) ? e.tg.join(' ') : '');
  const people = e => [...(Array.isArray(e.sp) ? e.sp.map(s => s.p) : []), e.pp || '', e.k === 'dv' ? e.p : ''].join(' ');
  return sortRecent(entries.filter(e => norm([e.t, catName(cfg, e), e.acc || '', fmtDate(e.d), tags(e), people(e)].join(' ')).includes(word)));
}

/* ---------- Luxos ---------- */

/** A peça faz parte das compras deste ano? Sem ano (l.y), conta em todos. */
export const luxInYear = (l, y) => !l.y || String(l.y) === String(y);

export function luxStatus(l, yearEntries) {
  const bought = yearEntries.filter(e => e.l === l.id);
  const spent = sumV(bought), left = l.q - bought.length;
  return { bought, spent, left, perItem: left > 0 && l.b > spent ? (l.b - spent) / left : 0 };
}

/* ---------- Plano anual (previsto vs real) ---------- */

/**
 * Nome com que um movimento entra no plano. Uma compra ligada a uma categoria conta nela;
 * as antigas, sem categoria, contam na de roupa, se existir.
 */
export function planName(cfg, e, plan) {
  if (e.l && !cfg.cats.some(c => c.id === e.c)) {
    const roupa = plan.c['Roupa / Calçado/ Acessórios'] ? 'Roupa / Calçado/ Acessórios'
      : Object.keys(plan.c).find(n => norm(n).includes('roupa'));
    if (roupa) return roupa;
  }
  return catName(cfg, e) || 'Sem categoria';
}

/**
 * Números do plano de um ano.
 * view: 'mês' (só o mês mi), 'acum' (de janeiro até mi) ou 'ano' (o ano todo). mi = 0…11.
 */
export function planNumbers(cfg, entries, year, mi, view) {
  const p = cfg.plan[year], regs = regPlan(cfg, year);
  const from = view === 'mês' ? mi : 0, to = view === 'ano' ? 11 : mi;
  const cut = arr => total((arr || []).slice(from, to + 1));
  const es = entries.filter(e => e.d.startsWith(year) && +e.d.slice(5, 7) - 1 >= from && +e.d.slice(5, 7) - 1 <= to);
  const real = Object.create(null);
  for (const e of es) if (isExpense(e)) { const n = planName(cfg, e, p); real[n] = (real[n] || 0) + e.v; }
  // Previsto de cada categoria = o que escreveste no plano + os pagamentos regulares dessa categoria.
  const names = [...new Set([...Object.keys(p.c), ...Object.keys(regs), ...Object.keys(real)])];
  const plan = n => cut(p.c[n]) + cut(regs[n]);
  const byGroup = new Map();
  for (const n of names) {
    if (!(p.c[n] || regs[n] || real[n])) continue;
    const g = (p.g && p.g[n]) || 'Outros';
    if (!byGroup.has(g)) byGroup.set(g, []);
    byGroup.get(g).push(n);
  }
  const groups = [...byGroup.entries()]
    .map(([name, list]) => ({ name, names: list.sort((a, b) => plan(b) - plan(a)), plan: total(list.map(plan)), real: total(list.map(n => real[n] || 0)) }))
    .sort((a, b) => b.plan - a.plan);
  return {
    plan, real, groups, regs,
    incPlan: cut(p.inc), incReal: sumV(es.filter(e => e.k === 'rec')),
    expPlan: total(names.map(plan)), expReal: total(Object.values(real)),
  };
}

/** Médias mensais do ano anterior, para preencher um plano. */
export function planAverages(cfg, entries, year) {
  const prev = entries.filter(e => e.d.startsWith(String(year - 1)));
  const months = new Set(prev.map(e => e.d.slice(0, 7))).size || 1;
  const cats = Object.create(null);
  for (const e of prev) if (isExpense(e)) { const n = planName(cfg, e, cfg.plan[year]); cats[n] = (cats[n] || 0) + e.v; }
  return { cats, months, inc: sumV(prev.filter(e => e.k === 'rec')) };
}

/** Poupança mês a mês de um plano: prevista (receita prevista − despesa orçada) e real. */
export function planMonths(cfg, entries, year, todayIso) {
  const cur = todayIso.slice(0, 7);
  return Array.from({ length: 12 }, (_, mi) => {
    const N = planNumbers(cfg, entries, year, mi, 'mês');
    const ym = `${year}-${String(mi + 1).padStart(2, '0')}`;
    return {
      mi, incPlan: N.incPlan, expPlan: N.expPlan, savePlan: N.incPlan - N.expPlan,
      incReal: N.incReal, expReal: N.expReal, saveReal: N.incReal - N.expReal,
      started: ym <= cur, current: ym === cur,
    };
  });
}

/** Fração do ano já passada (0…1) numa data; 1 nos anos passados, 0 nos futuros. */
export function yearElapsed(year, todayIso) {
  const y = String(year), ty = todayIso.slice(0, 4);
  if (ty > y) return 1;
  if (ty < y) return 0;
  const start = Date.parse(`${y}-01-01`), end = Date.parse(`${+y + 1}-01-01`);
  return (Date.parse(todayIso) - start + 864e5) / (end - start);
}

/**
 * Categorias que, ao ritmo do ano até hoje, vão passar o orçado no ano.
 * Só a partir de fevereiro (antes disso o ritmo ainda não diz nada).
 */
export function yearPace(real, planOf, names, year, todayIso) {
  const f = yearElapsed(year, todayIso);
  if (f < 31 / 365 || f >= 1) return {};
  const out = {};
  for (const n of names) {
    const r = real[n] || 0, p = planOf(n);
    if (!p || r > p + 0.004) continue;
    const proj = r / f;
    if (proj > p * 1.05) out[n] = { projected: proj, over: proj - p };
  }
  return out;
}

/* ---------- Rendimentos previstos ---------- */

const ALL_MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

/** Meses (1–12) em que uma linha de rendimento entra. Sem meses escolhidos = todos os meses. */
export const rendMonths = r => (Array.isArray(r.m) && r.m.length ? r.m.filter(m => m >= 1 && m <= 12) : ALL_MONTHS);

/** Receita prevista de cada mês a partir das linhas de rendimento. */
export function rendInc(rend) {
  const a = Array(12).fill(0);
  for (const r of rend || []) for (const m of rendMonths(r)) a[m - 1] += Number(r.v) || 0;
  return a.map(round2);
}

/** Recebido num ano, por categoria de receita, até ao mês mi (0…11). */
export function incomeByCat(entries, year, mi = 11) {
  const o = Object.create(null);
  for (const e of entries) {
    if (e.k !== 'rec' || !e.d.startsWith(year) || +e.d.slice(5, 7) - 1 > mi) continue;
    const n = e.ic || 'Sem categoria';
    o[n] = (o[n] || 0) + e.v;
  }
  return o;
}

/* ---------- Metas ---------- */

/** Meses que faltam até ao prazo, contando com o mês atual (mínimo 1). */
export function monthsUntil(todayIso, deadline) {
  const n = (+deadline.slice(0, 4) - +todayIso.slice(0, 4)) * 12 + (+deadline.slice(5, 7) - +todayIso.slice(5, 7)) + 1;
  return Math.max(1, n);
}

/**
 * Estado de uma meta.
 * src: '' (vais juntando à mão) · 'cash' (dinheiro disponível) · 'all' (disponível + investimentos)
 *      'acc:Nome' (saldo de uma conta) · 'year:2027' (poupança do ano: receitas − despesas).
 */
export function goalStatus(g, cfg, entries, todayIso) {
  const src = g.src || '';
  let s = Number(g.s) || 0;
  if (src) {
    const bals = balances(cfg, entries);
    if (src === 'cash') s = total(bals.filter(b => !b.inv).map(b => b.bal));
    else if (src === 'all') s = total(bals.map(b => b.value));
    else if (src.startsWith('acc:')) { const b = bals.find(x => x.n === src.slice(4)); s = b ? b.value : 0; }
    else if (src.startsWith('year:')) {
      const y = src.slice(5), yr = entries.filter(e => e.d.startsWith(y));
      s = sumV(yr.filter(e => e.k === 'rec')) - sumV(yr.filter(isExpense));
    }
  }
  s = round2(s);
  const t = Number(g.t) || 0, left = round2(t - s), done = left <= 0.004;
  const pct = t > 0 ? Math.max(0, Math.min(100, (s / t) * 100)) : 0;
  const res = { s, t, left, done, pct, months: null, perMonth: null, late: false, expected: null };
  // Poupança do ano: quanto já devias ter, ao ritmo certo para chegar ao fim do ano.
  if (src.startsWith('year:')) res.expected = round2(t * yearElapsed(src.slice(5), todayIso));
  if (g.d) {
    if (g.d < todayIso) res.late = !done;
    else { res.months = monthsUntil(todayIso, g.d); res.perMonth = done ? 0 : round2(left / res.months); }
  }
  return res;
}

/* ---------- Registos rápidos ---------- */

/**
 * Despesas que repetes muitas vezes (mesma categoria, valor, conta e forma de pagamento)
 * nos últimos `days` dias: pelo menos `min` vezes, das mais frequentes para as menos.
 */
export function frequentEntries(entries, todayIso, { n = 6, days = 90, min = 3 } = {}) {
  const from = addDays(todayIso, -days);
  const g = new Map();
  for (const e of entries) {
    if (!isExpense(e) || !e.c || e.d < from || e.d > todayIso) continue;
    const key = [e.c, round2(e.v), e.k, e.acc || '', e.t].join('|');
    const x = g.get(key) || { e, n: 0, last: '' };
    x.n++;
    if (e.d >= x.last) { x.last = e.d; x.e = e; }
    g.set(key, x);
  }
  return [...g.values()].filter(x => x.n >= min)
    .sort((a, b) => b.n - a.n || b.last.localeCompare(a.last)).slice(0, n)
    .map(x => ({ t: x.e.t, v: round2(x.e.v), k: x.e.k, acc: x.e.acc, c: x.e.c, n: x.n }));
}

/* ---------- Comparar com o período anterior ---------- */

const dayDiff = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

/**
 * O período em vista até hoje (cur) e o mesmo pedaço do período anterior (prev),
 * para comparar "1 a 13 de dezembro" com "1 a 13 de novembro".
 */
export function compareRanges(view, [from, to], todayIso) {
  const end = to > todayIso && from <= todayIso ? todayIso : to;
  if (view === 'mês') {
    const pm = addMonths(from.slice(0, 7), -1);
    const day = end === to ? daysInMonth(pm) : Math.min(+end.slice(8), daysInMonth(pm));
    return { cur: [from, end], prev: [`${pm}-01`, `${pm}-${String(day).padStart(2, '0')}`] };
  }
  if (view === 'ano') {
    const py = String(+from.slice(0, 4) - 1);
    return { cur: [from, end], prev: [`${py}-01-01`, `${py}${end.slice(4)}`] };
  }
  const len = dayDiff(from, to) + 1;
  return { cur: [from, end], prev: [addDays(from, -len), addDays(end, -len)] };
}

/** Variação em % (null se antes não houve nada). */
export const pctChange = (now, before) => (before > 0.004 ? ((now - before) / before) * 100 : null);

/* ---------- Previsão do fim do mês ---------- */

/** Despesas a partir deste valor contam como pontuais na previsão (não se repetem todos os dias). */
export const ONE_OFF = 50;

/**
 * A este ritmo, quanto vais gastar no mês. Só as despesas do dia a dia (abaixo de ONE_OFF €,
 * sem pagamentos regulares) seguem o ritmo diário; as grandes contam uma vez e os
 * pagamentos regulares que faltam somam-se inteiros.
 * Devolve também as categorias com limite que, a este ritmo, o vão passar.
 */
export function monthForecast(cfg, months, todayIso) {
  const ym = todayIso.slice(0, 7), list = (months[ym] || []).filter(e => isExpense(e) && e.d <= todayIso);
  const elapsed = +todayIso.slice(8), dim = daysInMonth(ym), left = dim - elapsed;
  const daily = list.filter(e => !e.r && e.v < ONE_OFF);
  const spent = sumV(list);
  const due = total(regState(cfg, months, todayIso).filter(x => x.due && !x.paid).map(x => x.r.v));
  const pace = v => (v / elapsed) * left;
  const projected = spent + pace(sumV(daily)) + due;
  const byCat = spentByCat(list), dailyCat = spentByCat(daily);
  const risks = cfg.cats.filter(c => c.m > 0).map(c => {
    const s = byCat[c.id] || 0, p = s + pace(dailyCat[c.id] || 0);
    return { c, spent: s, projected: p };
  }).filter(x => x.spent <= x.c.m + 0.004 && x.projected > x.c.m + 0.004);
  return { spent, projected, due, elapsed, days: dim, risks };
}

/* ---------- Evolução, resumo do ano e património ---------- */

/** Soma por mês ("AAAA-MM") dos movimentos que passam no filtro. */
export function monthlySums(entries, keys, pred) {
  const m = new Map(keys.map(k => [k, 0]));
  for (const e of entries) {
    const k = e.d.slice(0, 7);
    if (m.has(k) && pred(e)) m.set(k, m.get(k) + e.v);
  }
  return keys.map(k => ({ k, v: m.get(k) }));
}

/** Números de um ano: receitas, despesas, poupança, maiores despesas e categorias que mais subiram. */
export function yearSummary(cfg, entries, year, todayIso) {
  const y = String(year), py = String(year - 1);
  const cut = y === todayIso.slice(0, 4) ? todayIso.slice(4) : '-12-31'; // ano atual: compara até à mesma data
  const cur = entries.filter(e => e.d.startsWith(y));
  const prev = entries.filter(e => e.d.startsWith(py) && e.d <= py + cut);
  const inc = sumV(cur.filter(e => e.k === 'rec')), out = sumV(cur.filter(isExpense));
  const cats = expenseBreakdown(cfg, cur);
  const before = new Map(expenseBreakdown(cfg, prev).map(g => [g.name, g.v]));
  const rises = prev.length ? cats.map(g => ({ ...g, before: before.get(g.name) || 0, diff: g.v - (before.get(g.name) || 0) }))
    .filter(g => g.diff > 0.004).sort((a, b) => b.diff - a.diff).slice(0, 5) : [];
  const monthsOut = series(cur, Array.from({ length: 12 }, (_, i) => `${y}-${String(i + 1).padStart(2, '0')}`)).filter(m => m.inc || m.out);
  const byOut = [...monthsOut].sort((a, b) => b.out - a.out);
  return {
    inc, out, saved: inc - out, rate: inc > 0 ? ((inc - out) / inc) * 100 : null,
    cats, rises, top: [...cur.filter(isExpense)].sort((a, b) => b.v - a.v).slice(0, 5),
    months: monthsOut.length, avgOut: monthsOut.length ? out / monthsOut.length : 0,
    maxMonth: byOut[0] || null, minMonth: byOut.length > 1 ? byOut[byOut.length - 1] : null,
    prevOut: sumV(prev.filter(isExpense)), prevInc: sumV(prev.filter(e => e.k === 'rec')), hasPrev: prev.length > 0,
  };
}

/**
 * Património no fim de cada mês ou ano: dinheiro disponível + investimentos
 * (o investido mais o último ganho ou perda conhecido nessa data).
 */
export function netWorthSeries(cfg, entries, keys, todayIso) {
  const sorted = [...entries].sort((a, b) => a.d.localeCompare(b.d));
  const balAt = end => {
    const net = accountNets(cfg, sorted.filter(e => e.d <= end));
    return n => (cfg.accs.find(a => a.n === n).s || 0) + (net[n] || 0);
  };
  const points = cfg.accs.filter(a => a.inv).map(a => {
    const p = (a.hist || []).map(h => ({ d: h.d, gain: null, v: h.v }));
    if (a.vd && a.val != null && !p.some(h => h.d === a.vd)) p.push({ d: a.vd, gain: a.val - a.base });
    return { a, p: p.sort((x, y) => x.d.localeCompare(y.d)) };
  });
  return keys.map(k => {
    let end = k.length === 4 ? `${k}-12-31` : `${k}-${String(daysInMonth(k)).padStart(2, '0')}`;
    if (end > todayIso) end = todayIso;
    const bal = balAt(end);
    let cash = 0, inv = 0;
    for (const a of cfg.accs) if (!a.inv) cash += bal(a.n);
    for (const { a, p } of points) {
      const last = p.filter(h => h.d <= end).pop();
      let gain = 0;
      if (last) gain = last.gain != null ? last.gain : last.v - balAt(last.d)(a.n);
      inv += bal(a.n) + gain;
    }
    return { k, cash, inv, total: cash + inv, future: k > todayIso.slice(0, k.length) };
  });
}

/* ---------- Exportar ---------- */

const KINDS = { conta: 'Despesa', card: 'Cartão', rec: 'Receita', tr: 'Transferência', fat: 'Pagamento do cartão', aj: 'Ajuste de saldo', dv: 'Acerto de contas' };
const splitText = e => (Array.isArray(e.sp) && e.sp.length ? `pagaste ${String(round2(paidV(e))).replace('.', ',')}; ` + e.sp.map(s => `${s.p} deve ${String(round2(s.v)).replace('.', ',')}`).join(', ')
  : e.pp ? `pago por ${e.pp}` : e.k === 'dv' ? (e.sg === '+' ? 'recebido de ' : 'pago a ') + e.p : '');

/** CSV para abrir no Excel (separado por ";" e com vírgula decimal). */
export function toCSV(cfg, entries) {
  // O apóstrofo à frente de = + - @ impede que o Excel execute fórmulas escondidas nos textos.
  const q = s => '"' + String(s ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""') + '"';
  const rows = sortRecent(entries).reverse().map(e => [
    e.d, q(e.t), String(round2((e.k === 'aj' || e.k === 'dv') && e.sg === '-' ? -e.v : e.v)).replace('.', ','), q(KINDS[e.k] || e.k), q(catName(cfg, e)),
    q(e.pp ? '' : e.k === 'card' ? 'Cartão' : e.acc || ''), q(e.to || ''), q(splitText(e)),
  ].join(';'));
  return '﻿data;descrição;valor;tipo;categoria;conta;para;dividido\n' + rows.join('\n');
}
