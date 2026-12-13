// Testes automáticos das contas da app. Usam só dados inventados.
// Abre tests/index.html no browser (com um servidor local) para os correr.

import * as U from '../js/util.js';
import * as C from '../js/calc.js';
import { normalize, parseBackup } from '../js/store.js';
import { lookFor, invType, invProvider } from '../js/icons.js';

const results = [];
const near = (a, b) => Math.abs(a - b) < 0.005;
function test(name, fn) {
  try { fn(); results.push([true, name]); }
  catch (err) { results.push([false, name + ' — ' + err.message]); }
}
function eq(got, want, what = '') {
  const ok = typeof want === 'number' ? near(got, want) : JSON.stringify(got) === JSON.stringify(want);
  if (!ok) throw new Error(`${what} esperado ${JSON.stringify(want)}, veio ${JSON.stringify(got)}`);
}

/* ---------- Dados inventados ---------- */
const cfg = {
  accs: [
    { n: 'Banco', s: 100 },
    { n: 'Poupança', s: 0 },
    { n: 'Fundo', inv: true, s: 500, base: 500, val: 550 },
  ],
  cats: [{ id: 'c1', n: 'Comida', m: 50 }, { id: 'c2', n: 'Carro', m: 0, a: 600 }],
  lux: [{ id: 'l1', n: 'Casacos', q: 4, b: 200 }],
  reg: [{ id: 'r1', n: 'Ginásio', v: 30, day: 5 }],
};
const E = [
  { d: '2026-12-01', v: 20, t: 'Almoço', k: 'conta', acc: 'Banco', c: 'c1' },
  { d: '2026-12-02', v: 30, t: 'Pneus', k: 'card', acc: 'Banco', c: 'c2' },
  { d: '2026-12-03', v: 50, t: 'Salário', k: 'rec', acc: 'Banco', ic: 'Salário' },
  { d: '2026-12-04', v: 40, t: 'Reforço', k: 'tr', acc: 'Banco', to: 'Fundo' },
  { d: '2026-12-05', v: 10, t: 'Fatura', k: 'fat', acc: 'Banco' },
  { d: '2026-11-20', v: 60, t: 'Casaco azul', k: 'conta', acc: 'Banco', l: 'l1' },
  { d: '2026-11-21', v: 40, t: 'Casaco preto', k: 'card', acc: 'Banco', l: 'l1' },
];

/* ---------- util.js ---------- */
test('parseMoney lê os formatos habituais', () => {
  eq(U.parseMoney('12,50'), 12.5, '12,50');
  eq(U.parseMoney('12.50'), 12.5, '12.50');
  eq(U.parseMoney('1.234,56'), 1234.56, '1.234,56');
  eq(U.parseMoney('1,234.56'), 1234.56, '1,234.56');
  eq(U.parseMoney('1 234,56 €'), 1234.56, '1 234,56 €');
  eq(U.parseMoney('1.234'), 1234, '1.234');
  eq(U.parseMoney('-20'), -20, '-20');
  eq(Number.isNaN(U.parseMoney('abc')), true, 'abc');
  eq(Number.isNaN(U.parseMoney('')), true, 'vazio');
});
test('datas: addDays, addMonths, daysInMonth, weekday', () => {
  eq(U.addDays('2026-12-31', 1), '2027-01-01');
  eq(U.addMonths('2026-12', 1), '2027-01');
  eq(U.addMonths('2026-01', -1), '2025-12');
  eq(U.daysInMonth('2028-02'), 29);
  eq(U.weekday('2026-12-14'), 0, 'segunda');
  eq(U.weekday('2026-12-13'), 6, 'domingo');
});
test('esc protege texto em HTML', () => eq(U.esc('<b>"x"</b>'), '&#60;b&#62;&#34;x&#34;&#60;/b&#62;'));

/* ---------- calc.js ---------- */
test('saldos: cartão não mexe no saldo, fatura sim, transferência move', () => {
  const b = Object.fromEntries(C.balances(cfg, E).map(x => [x.n, x]));
  // Banco: 100 − 20 + 50 − 40 − 10 − 60 (casaco) = 20
  eq(b.Banco.bal, 20, 'Banco');
  eq(b['Poupança'].bal, 0, 'Poupança');
  eq(b.Fundo.bal, 540, 'Fundo investido');
  eq(b.Fundo.value, 590, 'Fundo valor atual');
});
test('dívida do cartão = compras − faturas', () => eq(C.cardDebt(E), 60));
test('ajuste de saldo mexe no saldo mas não é despesa nem receita', () => {
  const adj = [...E, { d: '2026-12-06', v: 5, t: 'Ajuste de saldo', k: 'aj', sg: '-', acc: 'Banco' }, { d: '2026-12-07', v: 2, t: 'Ajuste de saldo', k: 'aj', sg: '+', acc: 'Banco' }];
  eq(C.balanceOf(cfg, adj, 'Banco'), 17, 'Banco 20 − 5 + 2');
  eq(C.isExpense(adj[adj.length - 1]), false, 'não é despesa');
  eq(C.series(adj, ['2026-12'])[0], C.series(E, ['2026-12'])[0], 'gráficos iguais');
});
test('rendimentos previstos: linhas → receita de cada mês', () => {
  const rend = [{ n: 'Salário', v: 1350, m: [] }, { n: 'Subsídio de férias', v: 1000, m: [7] }, { n: 'Subsídio de Natal', v: 1000, m: [11] }, { n: 'IRS', v: 1000, m: [6] }, { n: 'Bónus', v: 0, m: [3] }];
  const inc = C.rendInc(rend);
  eq(inc[0], 1350, 'janeiro');
  eq(inc[5], 2350, 'junho com IRS');
  eq(inc[6], 2350, 'julho com férias');
  eq(inc[10], 2350, 'novembro com Natal');
  eq(inc.reduce((s, v) => s + v, 0), 1350 * 12 + 3000, 'ano');
  eq(C.rendMonths({ m: [] }).length, 12, 'vazio = todos');
});
test('metas: prazo, ligadas a contas e poupança do ano', () => {
  eq(C.monthsUntil('2026-12-13', '2027-12-31'), 13, 'dez 2026 a dez 2027');
  eq(C.monthsUntil('2026-12-13', '2026-12-20'), 1, 'mínimo 1');
  const g = C.goalStatus({ t: 12000, src: 'all', d: '2027-12-31' }, cfg, E, '2026-12-13');
  eq([g.s, g.left, g.months, g.perMonth], [610, 11390, 13, 876.15], 'tudo: 20 + 0 + 590');
  eq(C.goalStatus({ t: 100, src: 'cash' }, cfg, E, '2026-12-13').s, 20, 'disponível');
  eq(C.goalStatus({ t: 100, src: 'acc:Fundo' }, cfg, E, '2026-12-13').s, 590, 'conta (valor atual)');
  eq(C.goalStatus({ t: 100, src: 'year:2026' }, cfg, E, '2026-12-13').s, -100, 'poupança 2026: 50 − 150');
  eq(C.goalStatus({ t: 100, s: 40 }, cfg, E, '2026-12-13').left, 60, 'à mão');
  eq(C.goalStatus({ t: 100, s: 40, d: '2026-01-01' }, cfg, E, '2026-12-13').late, true, 'prazo passou');
});
test('plano: ritmo do ano e poupança mês a mês', () => {
  const pace = C.yearPace({ Diesel: 640 }, () => 1500, ['Diesel'], '2027', '2027-03-31');
  eq(Math.round(pace.Diesel.projected), 2596, 'Diesel a este ritmo');
  eq(C.yearPace({ Diesel: 100 }, () => 1500, ['Diesel'], '2027', '2027-03-31'), {}, 'dentro do orçado');
  const c2 = { ...cfg, plan: { 2026: { c: { Comida: Array(12).fill(30) }, g: {}, inc: Array(12).fill(100) } } };
  const rows = C.planMonths(c2, E, '2026', '2026-12-13');
  eq([rows[11].savePlan, rows[11].current, rows[0].started], [70, true, true], 'dezembro');
});
test('limite do cartão: disponível = limite − por pagar', () => {
  eq(C.cardRoom({}, E), null, 'sem limite');
  eq(C.cardRoom({ cardLim: 200 }, E), { lim: 200, used: 60, free: 140, pct: 30 });
  eq(C.cardRoom({ cardLim: 50 }, E).free, -10, 'ultrapassado');
});
test('gasto por categoria ignora receitas, transferências e faturas', () => {
  const s = C.spentByCat(E);
  eq(s.c1, 20, 'Comida'); eq(s.c2, 30, 'Carro'); eq(Object.keys(s).length, 2, 'n.º');
});
test('limites mensal e anual', () => {
  eq(C.limitOf(cfg.cats[0], false), 50); eq(C.limitOf(cfg.cats[0], true), 600);
  eq(C.limitOf(cfg.cats[1], true), 600); eq(C.limitOf(cfg.cats[1], false), 0);
});
test('quanto posso gastar por dia', () => {
  const r = C.dailyAllowance(cfg, {}, 150, '2026-12-20');
  eq(r.due, 30); eq(r.days, 12); eq(r.perDay, 10);
  const pago = C.dailyAllowance(cfg, { '2026-12': [{ r: 'r1' }] }, 150, '2026-12-20');
  eq(pago.due, 0, 'já pago');
});
test('pagamentos regulares: frequências, reservas e plano', () => {
  const iuc = { id: 'i', n: 'IUC', v: 120, day: 10, c: 'c2', f: 'a', mo: 5 };
  const seg = { id: 's', n: 'Seguro', v: 300, day: 1, c: 'c2', f: 's', mo: 3 };
  eq(C.regDueIn(iuc, '2027-05'), true, 'IUC em maio');
  eq(C.regDueIn(iuc, '2027-06'), false, 'IUC não em junho');
  eq([C.regDueIn(seg, '2027-03'), C.regDueIn(seg, '2027-09'), C.regDueIn(seg, '2027-06')], [true, true, false], 'semestral');
  eq(C.regNext(iuc, '2026-12'), '2027-05', 'próximo IUC');
  const c2 = { ...cfg, reg: [iuc] };
  eq(C.regReserved(c2, '2026-12-13'), 70, 'IUC: 7 de 12 meses');
  eq(C.regReserved({ ...cfg, reg: [{ ...iuc, from: '2026-12' }] }, '2027-02-01'), 48, 'criado em dezembro: 2 de 5 meses');
  eq(C.regReserved(c2, '2027-05-02'), 0, 'no mês do pagamento conta como por pagar');
  const a = C.dailyAllowance(c2, {}, 1000, '2026-12-20');
  eq([a.due, a.reserved, a.free], [0, 70, 930], 'por dia desconta o reservado');
  eq(C.regState(c2, {}, '2026-12-20')[0].due, false, 'IUC não cai em dezembro');
  const plan = C.regPlan({ ...cfg, reg: [iuc, seg, { id: 'r9', n: 'Crédito', v: 200, c: 'c1' }] }, '2027');
  eq([plan.Carro[4], plan.Carro[2], plan.Carro[8], plan.Carro[0], plan.Comida[0]], [120, 300, 300, 0, 200], 'entram nas categorias');
  const c3 = { ...cfg, reg: [iuc], plan: { 2027: { c: { Carro: Array(12).fill(50) }, g: {}, inc: Array(12).fill(0) } } };
  eq(C.planNumbers(c3, [], '2027', 4, 'mês').plan('Carro'), 170, 'maio: 50 escritos + 120 do IUC');
});
test('etiquetas: totais, acentos e pesquisa', () => {
  const list = [
    { id: 'a', d: '2027-07-02', v: 80, k: 'conta', c: 'c1', t: 'Jantar', tg: ['Férias Algarve'] },
    { id: 'b', d: '2027-07-05', v: 40, k: 'card', c: 'c2', t: 'Gasóleo', tg: ['ferias algarve', 'Carro'] },
    { id: 'c', d: '2027-07-06', v: 30, k: 'rec', ic: 'Outros', t: 'Devolução', tg: ['Férias Algarve'] },
    { id: 'd', d: '2027-07-07', v: 99, k: 'conta', c: 'c1', t: 'Sem etiqueta' },
  ];
  const tags = C.tagList(list);
  eq(tags.map(x => x.t), ['Férias Algarve', 'Carro'], 'junta escritas diferentes');
  eq([tags[0].n, tags[0].out, tags[0].inc, tags[0].from, tags[0].to], [3, 120, 30, '2027-07-02', '2027-07-06'], 'totais');
  eq(C.hasTag(list[1], 'FÉRIAS algarve'), true, 'sem ligar a acentos');
  eq(C.cleanTag('  #Férias   Algarve '), 'Férias Algarve', 'limpa');
  eq(C.searchEntries(cfg, list, '#algarve').map(e => e.id), ['c', 'b', 'a'], 'pesquisa por etiqueta');
});
test('dividir despesas: saldo pelo total, despesa pela tua parte, contas a acertar', () => {
  const list = [
    { id: 'a', d: '2027-03-01', v: 30, vt: 60, sp: [{ p: 'Ana', v: 30 }], k: 'conta', acc: 'Banco', c: 'c1', t: 'Jantar' },
    { id: 'b', d: '2027-03-02', v: 10, vt: 40, sp: [{ p: 'ana', v: 15 }, { p: 'Rui', v: 15 }], k: 'card', c: 'c1', t: 'Cinema' },
    { id: 'c', d: '2027-03-03', v: 25, pp: 'Rui', k: 'conta', c: 'c2', t: 'Gasóleo' },
    { id: 'd', d: '2027-03-04', v: 20, k: 'dv', sg: '+', p: 'Ana', acc: 'Banco', t: 'Recebido de Ana' },
    { id: 'e', d: '2027-03-05', v: 5, k: 'dv', sg: '-', p: 'Rui', acc: 'Banco', t: 'Pago a Rui' },
  ];
  eq(C.balanceOf(cfg, list, 'Banco'), 100 - 60 + 20 - 5, 'conta: sai o total, entra o recebido, sai o pago');
  eq(C.cardDebt(list), 40, 'cartão: o total');
  eq(C.spentByCat(list), { c1: 40, c2: 25 }, 'despesa: só a tua parte (e o que pagaram por ti)');
  const p = C.peopleBalances(list);
  eq(p.map(x => [x.n, x.v]), [['Ana', 25], ['Rui', -5]], 'Ana deve 30+15−20; Rui: 15 − 25 + 5');
  eq(C.withPerson(list[1], 'RUI'), true, 'envolve a pessoa');
  eq(C.searchEntries(cfg, list, 'rui').map(x => x.id), ['e', 'c', 'b'], 'pesquisa por pessoa');
});
test('pagamento regular em atraso', () => {
  eq(C.regState(cfg, {}, '2026-12-06')[0].late, true);
  eq(C.regState(cfg, {}, '2026-12-04')[0].late, false);
});
test('vistas: semana começa à segunda, mês e período', () => {
  eq(C.rangeFor('semana', { ref: '2026-12-13' }), ['2026-12-07', '2026-12-13']);
  eq(C.rangeFor('mês', { month: '2026-02' }), ['2026-02-01', '2026-02-31']);
  eq(C.rangeFor('período', { p1: '2026-05-10', p2: '2026-05-01' }), ['2026-05-01', '2026-05-10']);
  eq(C.inRange(E, ['2026-12-01', '2026-12-02']).length, 2);
});
test('gráficos: receitas e despesas por mês', () => {
  const s = C.series(E, ['2026-11', '2026-12']);
  eq(s[0], { k: '2026-11', inc: 0, out: 100 }); eq(s[1], { k: '2026-12', inc: 50, out: 50 });
});
test('onde gastaste e de onde veio', () => {
  eq(C.expenseBreakdown(cfg, E).map(g => [g.name, g.v]), [['Casacos', 100], ['Carro', 30], ['Comida', 20]]);
  eq(C.incomeBreakdown(E), [{ name: 'Salário', v: 50 }]);
});
test('compras: o que falta comprar e quanto sobra por peça', () => {
  const r = C.luxStatus(cfg.lux[0], E);
  eq(r.left, 2); eq(r.spent, 100); eq(r.perItem, 50);
});
test('pesquisa ignora acentos e maiúsculas', () => {
  eq(C.searchEntries(cfg, E, 'SALARIO').length, 1);
  eq(C.searchEntries(cfg, E, 'casaco').map(e => e.t), ['Casaco preto', 'Casaco azul']);
  eq(C.searchEntries(cfg, E, '   ').length, 0);
});
test('ordem: mais recente primeiro', () => eq(C.sortRecent(E)[0].t, 'Fatura'));

/* ---------- Funcionalidades da versão 3.3 ---------- */
test('registos rápidos: só o que se repete 3 vezes ou mais', () => {
  const list = [
    ...[1, 2, 3].map(i => ({ d: `2026-12-0${i}`, v: 0.8, t: 'Café', k: 'conta', acc: 'Banco', c: 'c1' })),
    ...[1, 2].map(i => ({ d: `2026-12-0${i}`, v: 5.5, t: 'Tabaco', k: 'conta', acc: 'Banco', c: 'c2' })),
    { d: '2026-01-01', v: 0.8, t: 'Café', k: 'conta', acc: 'Banco', c: 'c1' }, // fora dos 90 dias
  ];
  const q = C.frequentEntries(list, '2026-12-13');
  eq(q.length, 1); eq(q[0].t, 'Café'); eq(q[0].v, 0.8); eq(q[0].n, 3);
});
test('comparar: mesmos dias do mês anterior', () => {
  eq(C.compareRanges('mês', ['2026-12-01', '2026-12-31'], '2026-12-13'), { cur: ['2026-12-01', '2026-12-13'], prev: ['2026-11-01', '2026-11-13'] });
  eq(C.compareRanges('mês', ['2026-03-01', '2026-03-31'], '2026-03-31').prev, ['2026-02-01', '2026-02-28'], 'fevereiro');
  eq(C.compareRanges('mês', ['2026-05-01', '2026-05-31'], '2026-12-13').prev[0], '2026-04-01', 'mês passado inteiro');
  eq(C.compareRanges('ano', ['2026-01-01', '2026-12-31'], '2026-12-13').prev, ['2025-01-01', '2025-12-13']);
  eq(C.compareRanges('semana', ['2026-12-07', '2026-12-13'], '2026-12-20').prev, ['2026-11-30', '2026-12-06']);
  eq(C.pctChange(120, 100), 20); eq(C.pctChange(5, 0), null);
});
test('previsão: despesas grandes contam uma vez, as pequenas seguem o ritmo', () => {
  const c = { cats: [{ id: 'c1', n: 'Comida', m: 100 }], reg: [] };
  const months = { '2026-12': [
    ...[1, 2, 3, 4, 5].map(i => ({ d: `2026-12-0${i}`, v: 10, k: 'conta', c: 'c1' })),
    { d: '2026-12-02', v: 200, k: 'conta', c: 'c2' },
  ] };
  const f = C.monthForecast(c, months, '2026-12-10');
  eq(f.spent, 250); eq(f.projected, 250 + (50 / 10) * 21);
  eq(f.risks.map(x => x.c.id), ['c1'], 'Comida vai passar os 100 €');
});
test('património no fim de cada mês, com o valor dos investimentos', () => {
  const c = { accs: [{ n: 'Banco', s: 100 }, { n: 'Fundo', inv: true, s: 0, vd: '2026-02-15', val: 35, base: 30 }] };
  const es = [
    { d: '2026-01-15', v: 50, k: 'rec', acc: 'Banco' },
    { d: '2026-02-10', v: 30, k: 'tr', acc: 'Banco', to: 'Fundo' },
  ];
  const s = C.netWorthSeries(c, es, ['2026-01', '2026-02', '2026-03'], '2026-02-20');
  eq([s[0].cash, s[0].inv], [150, 0], 'janeiro'); eq([s[1].cash, s[1].inv, s[1].total], [120, 35, 155], 'fevereiro');
  eq(s[2].future, true, 'março ainda não chegou');
});
test('resumo do ano', () => {
  const es = [
    { d: '2026-02-01', v: 1000, k: 'rec' }, { d: '2026-02-03', v: 300, k: 'conta', c: 'c1' }, { d: '2026-03-03', v: 100, k: 'conta', c: 'c2' },
    { d: '2025-02-03', v: 100, k: 'conta', c: 'c1' },
  ];
  const s = C.yearSummary(cfg, es, 2026, '2026-12-13');
  eq([s.inc, s.out, s.saved, s.rate], [1000, 400, 600, 60]);
  eq(s.rises.map(r => [r.name, r.diff]), [['Carro', 100], ['Comida', 200]].sort((a, b) => b[1] - a[1]));
  eq(s.maxMonth.k, '2026-02'); eq(s.top[0].v, 300);
});

/* ---------- store.js ---------- */
test('normalize aceita dados vazios ou estranhos', () => {
  const d = normalize(null);
  eq(Array.isArray(d.cfg.cats), true, 'cats'); eq(typeof d.months, 'object', 'months');
  const d2 = normalize({ cfg: { cats: 'x', accs: [{ n: 'A', hist: 'mau' }] }, months: { '2026-01': [] } });
  eq(Array.isArray(d2.cfg.cats), true, 'cats corrigido');
});
test('parseBackup recusa ficheiros que não são cópias', () => {
  let threw = false;
  try { parseBackup('{"ola":1}'); } catch { threw = true; }
  eq(threw, true);
  eq(parseBackup(JSON.stringify({ cfg: { cats: [] }, months: {} })).kind !== 'plan', true, 'cópia válida');
});
test('parseBackup lê um ficheiro de plano com pagamentos, compras e metas', () => {
  const p = parseBackup(JSON.stringify({
    plan: { 2030: { c: { Gasóleo: Array(12).fill(10) } }, xx: {} },
    reg: [{ n: 'Seguro', v: 100, f: 'a', mo: 3, cn: 'Carro' }, { v: 5 }],
    lux: [{ n: 'Calças', q: 2, b: 80, g: 'Roupa', cn: 'Vestuário' }],
    goals: [{ n: 'Meta', t: 5000, src: 'all', d: '2030-12-31' }],
  }));
  eq(p.kind, 'plan');
  eq(Object.keys(p.plan), ['2030'], 'só anos válidos');
  eq(p.reg.length, 1, 'pagamento sem nome ignorado');
  eq([p.lux.length, p.goals.length], [1, 1]);
});
test('compras: peça de um só ano não aparece nos outros', () => {
  eq(C.luxInYear({ n: 'A' }, '2026'), true, 'sem ano: todos');
  eq(C.luxInYear({ n: 'A', y: '2027' }, '2026'), false);
  eq(C.luxInYear({ n: 'A', y: '2027' }, 2027), true);
});
test('compra ligada a uma categoria conta nela e no plano', () => {
  const cfg = { cats: [{ id: 'r', n: 'Vestuário' }, { id: 's', n: 'Super' }], lux: [{ id: 'L', n: 'Calças', c: 'r' }], reg: [],
    plan: { 2030: { c: { Vestuário: Array(12).fill(50), Roupa: Array(12).fill(0) }, g: {}, inc: Array(12).fill(0) } } };
  const es = [
    { d: '2030-01-05', v: 40, k: 'conta', acc: 'A', l: 'L', c: 'r' },
    { d: '2030-01-06', v: 30, k: 'conta', acc: 'A', l: 'L' },          // compra antiga, sem categoria
    { d: '2030-01-07', v: 20, k: 'conta', acc: 'A', c: 's' },
  ];
  eq(C.spentByCat(es), { r: 40, s: 20 }, 'só a compra ligada entra na categoria');
  eq(C.planName(cfg, es[0], cfg.plan[2030]), 'Vestuário');
  eq(C.planName(cfg, es[1], cfg.plan[2030]), 'Roupa', 'a antiga continua na roupa');
  eq(C.luxStatus({ id: 'L', q: 3, b: 150 }, es).bought.length, 2, 'as duas descontam na peça');
});

/* ---------- icons.js ---------- */
test('ícones automáticos pelo nome', () => {
  eq(lookFor('Diesel').i, 'fuel'); eq(lookFor('Supermercado').i, 'cart');
  eq(lookFor('Diesel', { i: 'car', col: 3 }), { i: 'car', col: 3 }, 'escolha guardada');
});
test('investimentos: tipo e onde está', () => {
  eq(invType({ n: 'Robo Advisor' }), 'robo'); eq(invType({ n: 'Ações' }), 'acoes'); eq(invType({ n: 'AB Fundos' }), 'fundos');
  eq(invProvider({ n: 'Revolut - Invest' }), 'Revolut'); eq(invProvider({ n: 'AB Fundos' }), 'ActivoBank');
  eq(invProvider({ n: 'X', g: 'Revolut' }), 'Revolut');
});

/* ---------- Resultado ---------- */
const fail = results.filter(r => !r[0]);
const out = document.getElementById('out');
out.innerHTML = `<h1>${fail.length ? '✗ ' + fail.length + ' falharam' : '✓ Tudo certo'} <small>(${results.length} testes)</small></h1>` +
  results.map(([ok, n]) => `<p class="${ok ? 'ok' : 'ko'}">${ok ? '✓' : '✗'} ${U.esc(n)}</p>`).join('');
document.title = fail.length ? 'FALHOU' : 'OK';
window.__results = { total: results.length, fail: fail.map(r => r[1]) };
