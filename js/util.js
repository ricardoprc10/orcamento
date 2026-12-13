// util.js — funções pequenas e genéricas (formatação, números, datas).
// Não sabem nada da app: só recebem valores e devolvem valores.

export const $ = (sel, root = document) => root.querySelector(sel);

/** Escapa texto para HTML, para que nomes com < > & " ' não partam a página. */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

const EUR = new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' });
/** 1234.5 → "1234,50 €" */
export const eur = n => EUR.format(n || 0);

/** Arredonda a cêntimos. */
export const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Lê um valor escrito à mão e devolve um número (ou NaN se não for válido).
 * Aceita "12,50", "12.50", "1.234,56", "1,234.56", "1 234,56", "€ 5", "-20".
 */
export function parseMoney(input) {
  let s = String(input ?? '').trim().replace(/[\s €]/g, '');
  if (!s) return NaN;
  let sign = 1;
  if (/^[-−]/.test(s)) { sign = -1; s = s.slice(1); }
  if (!/^[\d.,]+$/.test(s)) return NaN;
  const lastComma = s.lastIndexOf(','), lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    // O último separador é o das casas decimais: 1.234,56 ou 1,234.56
    s = lastComma > lastDot ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  } else if (lastComma > -1) {
    s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot > -1 && (s.split('.').length > 2 || /^[1-9]\d{0,2}\.\d{3}$/.test(s))) {
    s = s.replace(/\./g, ''); // 1.234 ou 1.234.567 = milhares
  }
  const n = Number(s);
  return Number.isFinite(n) ? round2(sign * n) : NaN;
}

/** Número → texto para pôr num campo de valor: 12.5 → "12,5" */
export const moneyInput = v => (v === '' || v == null || Number.isNaN(+v)) ? '' : String(round2(+v)).replace('.', ',');

/** Identificador curto e aleatório para movimentos, categorias, etc. */
export const uid = () => (globalThis.crypto && crypto.randomUUID
  ? crypto.randomUUID().replace(/-/g, '')
  : Math.random().toString(36).slice(2) + Date.now().toString(36)).slice(0, 10);

/* ---------- Datas (sempre texto ISO: "2026-12-13" e "2026-12") ---------- */

/** Data de hoje no fuso do telemóvel. */
export function today() {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
}
export const thisMonth = () => today().slice(0, 7);

export function addDays(iso, n) {
  const d = new Date(iso + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + Number(n));
  return d.toISOString().slice(0, 10);
}

export function addMonths(ym, n) {
  const [y, m] = ym.split('-').map(Number);
  const t = y * 12 + (m - 1) + Number(n);
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export const daysInMonth = ym => new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5, 7), 0)).getUTCDate();

/** Dia da semana com segunda = 0 … domingo = 6. */
export const weekday = iso => (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7;

/** "2026-12-13" → "13/12/2026" */
export const fmtDate = iso => String(iso).split('-').reverse().join('/');

const fmt = (iso, opts) => new Date(iso + 'T12:00:00Z').toLocaleDateString('pt-PT', { timeZone: 'UTC', ...opts });
export const cap = s => (s ? s[0].toUpperCase() + s.slice(1) : s);
/** "2026-12" → "dezembro de 2026" */
export const monthLabel = ym => fmt(ym + '-15', { month: 'long', year: 'numeric' });
/** "2026-12" → "dezembro" */
export const monthLong = ym => fmt(ym + '-15', { month: 'long' });
/** "2026-12" → "dez" */
export const monthShort = ym => fmt(ym + '-15', { month: 'short' }).replace('.', '');

/** "Hoje", "Ontem" ou "Sexta-feira, 11 de dezembro". */
export function dayLabel(iso, ref = today()) {
  if (iso === ref) return 'Hoje';
  if (iso === addDays(ref, -1)) return 'Ontem';
  const opts = { weekday: 'long', day: 'numeric', month: 'long' };
  if (iso.slice(0, 4) !== ref.slice(0, 4)) opts.year = 'numeric';
  return cap(fmt(iso, opts));
}

/* ---------- Texto e somas ---------- */

/** Minúsculas e sem acentos, para pesquisar ("Café" → "cafe"). */
export const norm = t => String(t ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Soma o campo v (valor) de uma lista de movimentos. */
export const sumV = list => list.reduce((t, e) => t + e.v, 0);
/** Soma uma lista de números. */
export const total = list => list.reduce((t, v) => t + v, 0);

/** Descarrega um ficheiro gerado na app. */
export function download(name, text, type = 'application/json') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
