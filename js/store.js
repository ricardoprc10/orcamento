// store.js — os dados da app e onde ficam guardados.
//
// Tudo fica no localStorage do telemóvel, na chave "orc", com este formato
// (igual ao das versões anteriores, por isso as cópias antigas continuam a servir):
//
// {
//   cfg: {
//     accs:  [{ n: nome, s: saldo base, inv: é investimento?, val, base, vd,
//               g: onde está (ex.: "Revolut"), t: robo|acoes|fundos|outro, hist: [{d, v}] }],
//     cats:  [{ id, n: nome, m: limite mensal, a: limite anual, i: ícone, col: cor }],
//     lux:   [{ id, n: nome, q: quantos por ano, b: orçamento anual, g: secção }]   (secção "Compras")
//     inc:   ["Salário", ...]                       categorias de receitas
//     incLook: { "Salário": { i, col } }            ícone e cor das receitas
//     reg:   [{ id, n, v, day, c, acc, skip }]       pagamentos regulares
//     goals: [{ id, n, t: alvo, s: já juntaste, d: prazo, src: '' | 'cash' | 'all' | 'acc:Nome' | 'year:2027' }]
//     plan:  { "2027": { c: {categoria: [12 valores]}, g: {categoria: grupo}, inc: [12],
//                        rend: [{ id, n, v, m: [meses 1–12] (vazio = todos), ic: categoria de receita }] } }
//            Com linhas em "rend", a receita prevista (inc) é calculada a partir delas.
//     bk:    "2026-12-13"                            data da última cópia de segurança
//     cardLim: 3000                                  limite do cartão de crédito (sem campo = sem limite)
//   },
//   months: { "2026-12": [movimento, ...] }
// }
//
// movimento = { id, d: data, t: descrição, v: valor > 0, k: tipo, acc: conta,
//               c: categoria, ic: categoria de receita, l: luxo, to: conta destino,
//               r: pagamento regular }
// tipos (k): "conta" despesa · "card" cartão · "rec" receita · "tr" transferência
//            "fat" pagamento da fatura do cartão (tira do saldo, não é despesa)

import { uid, thisMonth, today } from './util.js';

const KEY = 'orc';

/** Dados guardados (persistentes). */
export const S = { cfg: null, months: {} };

/** Estado do ecrã (não é guardado). */
/** Preferências do ecrã (não fazem parte dos dados nem das cópias). */
export function readPref(k) { try { return localStorage.getItem(k); } catch { return null; } }
export function writePref(k, v) { try { localStorage.setItem(k, v); } catch { /* sem espaço: ignora */ } }

export const V = {
  tab: 'inicio',
  month: thisMonth(),      // mês em vista, "AAAA-MM"
  view: 'mês',             // Início: 'dia' | 'semana' | 'mês' | 'ano' | 'período'
  kind: 'desp',            // Início: 'desp' | 'rec'
  acc: '',                 // Início: conta escolhida ('' = todas as disponíveis)
  sumInv: readPref('orc-somar') === '1', // Início: somar os investimentos ao disponível
  ref: today(),            // dia de referência nas vistas dia/semana
  p1: thisMonth() + '-01', // período escolhido
  p2: today(),
  budgetView: 'mês',       // Orçamentos: 'mês' | 'ano' | 'acum' (só no plano)
  budgetMode: '',          // '' = automático · 'limites' · 'plano'
  chartView: 'mês',        // Evolução: 'mês' | 'ano'
  query: '',               // Movimentos: pesquisa
  filter: '',              // Movimentos: '' | 'desp' | 'rec' | 'tr' | 'card'
  more: 0,                 // Movimentos: quantas "páginas" extra mostrar
  catTab: 'desp',          // Categorias: 'desp' | 'rec'
  allCats: false,          // Orçamentos: mostrar categorias sem gastos
};

/* ---------- Redesenhar o ecrã (a app regista a função ao arrancar) ---------- */
let renderFn = () => {};
export const setRenderer = fn => { renderFn = fn; };
export const rerender = () => renderFn();

/* ---------- Valores por omissão e reparação de dados ---------- */

export function defaults() {
  return {
    si: 0,
    cats: ['Supermercado', 'Diesel', 'Tabaco', 'Roupa', 'Casa', 'Restaurantes', 'Saúde', 'Lazer', 'Outros']
      .map(n => ({ id: uid(), n, m: 0, a: 0 })),
    lux: [{ id: uid(), n: 'Casacos', q: 2, b: 200 }, { id: uid(), n: 'Calças', q: 4, b: 200 }],
  };
}

const isObj = x => x && typeof x === 'object' && !Array.isArray(x);

/** Um plano anual tem sempre: c (categoria → 12 valores), g (categoria → grupo) e inc (12 receitas). */
export function fixPlan(p) {
  if (!isObj(p.c)) p.c = {};
  if (!isObj(p.g)) p.g = {};
  if (!Array.isArray(p.inc) || p.inc.length !== 12) p.inc = Array.from({ length: 12 }, (_, i) => Number((p.inc || [])[i]) || 0);
  for (const n of Object.keys(p.c)) if (!Array.isArray(p.c[n]) || p.c[n].length !== 12) p.c[n] = Array.from({ length: 12 }, (_, i) => Number((p.c[n] || [])[i]) || 0);
  if (p.rend !== undefined && !Array.isArray(p.rend)) delete p.rend;
  if (p.rend) p.rend = p.rend.filter(r => isObj(r) && typeof r.n === 'string').map(r => ({ ...r, v: Number(r.v) || 0, m: Array.isArray(r.m) ? r.m.map(Number) : [] }));
  return p;
}

/** Garante que todos os campos existem, para a app nunca falhar com dados antigos ou incompletos. */
export function normalize(data) {
  const cfg = isObj(data && data.cfg) ? data.cfg : defaults();
  const months = isObj(data && data.months) ? data.months : {};
  if (!Array.isArray(cfg.cats)) cfg.cats = [];
  if (!Array.isArray(cfg.lux)) cfg.lux = [];
  if (!Array.isArray(cfg.accs) || !cfg.accs.length) cfg.accs = [{ n: 'Principal', s: cfg.si || 0 }];
  if (!Array.isArray(cfg.inc)) cfg.inc = ['Salário', 'Reembolsos', 'Outros'];
  if (!Array.isArray(cfg.reg)) cfg.reg = [];
  if (!Array.isArray(cfg.goals)) cfg.goals = [];
  cfg.goals = cfg.goals.filter(isObj);
  if (!isObj(cfg.plan)) cfg.plan = {};
  if (!isObj(cfg.incLook)) cfg.incLook = {};
  for (const a of cfg.accs) {
    if (typeof a.s !== 'number') a.s = Number(a.s) || 0;
    if (a.hist && !Array.isArray(a.hist)) delete a.hist;
  }
  for (const y of Object.keys(cfg.plan)) if (isObj(cfg.plan[y])) fixPlan(cfg.plan[y]); else delete cfg.plan[y];
  // Cada movimento tem de estar no mês da sua data.
  for (const k of Object.keys(months)) {
    if (!Array.isArray(months[k])) { delete months[k]; continue; }
    const wrong = months[k].filter(e => e && typeof e.d === 'string' && e.d.slice(0, 7) !== k);
    if (!wrong.length) continue;
    months[k] = months[k].filter(e => !wrong.includes(e));
    for (const e of wrong) (months[e.d.slice(0, 7)] ||= []).push(e);
  }
  return { cfg, months };
}

/* ---------- Ler e guardar ---------- */

let version = 0, cacheVersion = -1, cache = [];
let pending = false, error = '';

/** Lista de todos os movimentos (guardada em cache até à próxima alteração). */
export function entries() {
  if (cacheVersion !== version) { cache = Object.values(S.months).flat(); cacheVersion = version; }
  return cache;
}

export function load() {
  let data = null;
  try { data = JSON.parse(localStorage.getItem(KEY)); } catch { /* dados ilegíveis: começa do zero */ }
  replaceAll(data || { cfg: defaults(), months: {} });
}

/** Substitui todos os dados (ao repor uma cópia, por exemplo). */
export function replaceAll(data) {
  const n = normalize(data);
  S.cfg = n.cfg;
  S.months = n.months;
  version++;
}

/** Marca os dados como alterados e grava (uma só vez, mesmo que seja chamada várias vezes seguidas). */
export function save() {
  version++;
  if (pending) return;
  pending = true;
  queueMicrotask(flush);
}

export function flush() {
  if (!pending) return;
  pending = false;
  try {
    localStorage.setItem(KEY, JSON.stringify({ cfg: S.cfg, months: S.months }));
    error = '';
  } catch {
    error = 'Não foi possível guardar neste telemóvel (espaço cheio?). Faz já uma cópia de segurança.';
    rerender();
  }
}

export const storageError = () => error;
export const storedSize = () => (localStorage.getItem(KEY) || '').length;

/** Outra janela da app alterou os dados: carrega-os aqui também. */
export function onExternalChange(cb) {
  addEventListener('storage', e => {
    if (e.key !== KEY || !e.newValue) return;
    try { replaceAll(JSON.parse(e.newValue)); cb(); } catch { /* ignora */ }
  });
}

/* ---------- Movimentos ---------- */

export function addEntry(e) {
  const k = e.d.slice(0, 7);
  (S.months[k] ||= []).push(e);
  save();
  return k;
}

export function findEntry(id) {
  return entries().find(e => e.id === id);
}

/** Troca um movimento por outro (editar). Fica no mesmo lugar se o mês não mudar. */
export function replaceEntry(id, upd) {
  for (const k of Object.keys(S.months)) {
    const i = S.months[k].findIndex(e => e.id === id);
    if (i < 0) continue;
    if (upd.d.slice(0, 7) === k) { S.months[k][i] = upd; save(); return k; }
    removeEntry(id);
    return addEntry(upd);
  }
  return addEntry(upd);
}

export function removeEntry(id) {
  for (const k of Object.keys(S.months)) {
    const i = S.months[k].findIndex(e => e.id === id);
    if (i < 0) continue;
    S.months[k].splice(i, 1);
    if (!S.months[k].length) delete S.months[k];
    save();
    return true;
  }
  return false;
}

/* ---------- Cópias ---------- */

/** Fotografia dos dados, para poder anular uma ação. */
export const snapshot = () => JSON.stringify({ cfg: S.cfg, months: S.months });
export function restoreSnapshot(json) { replaceAll(JSON.parse(json)); save(); }

export const backupJSON = () => JSON.stringify({ app: 'orcamento', versao: 2, criado: new Date().toISOString(), cfg: S.cfg, months: S.months });

/**
 * Lê um ficheiro de cópia. Devolve { kind: 'full', data } ou { kind: 'plan', plan, reg, lux, goals }.
 * Um ficheiro de plano (sem movimentos) junta-se ao que já está na app: plano do ano, pagamentos
 * regulares, compras e metas. As categorias vêm pelo nome (campo "cn").
 */
export function parseBackup(text) {
  const d = JSON.parse(text);
  if (isObj(d) && isObj(d.plan) && !d.months) {
    const list = k => (Array.isArray(d[k]) ? d[k].filter(x => isObj(x) && typeof x.n === 'string' && x.n.trim()) : []);
    const plan = {};
    for (const [y, p] of Object.entries(d.plan)) if (/^\d{4}$/.test(y) && isObj(p)) plan[y] = p;
    return { kind: 'plan', plan, reg: list('reg'), lux: list('lux'), goals: list('goals') };
  }
  if (!isObj(d) || !isObj(d.cfg) || !Array.isArray(d.cfg.cats) || !isObj(d.months)) throw new Error('formato');
  return { kind: 'full', data: normalize(d) };
}
