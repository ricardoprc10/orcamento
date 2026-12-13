// icons.js — ícones de traço (desenhados para esta app) e cores das categorias.
// Cada ícone é um desenho 24×24 com linhas; a cor vem do círculo onde está.

import { norm } from './util.js';

export const ICONS = {
  coffee: '<path d="M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16"/><path d="M8 3.5c-.8.9.8 1.6 0 2.5M12 3.5c-.8.9.8 1.6 0 2.5"/>',
  burger: '<path d="M4 11c0-3.9 3.6-6 8-6s8 2.1 8 6z"/><path d="M3 14.5h18"/><path d="M5 18h14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/>',
  cutlery: '<path d="M7 3v6a2 2 0 0 0 4 0V3M9 3v18"/><path d="M17 21V3c-2 1.5-3 4-3 8v2h3"/>',
  cart: '<path d="M3 4h2.5l2.2 10.5h10.6L20.5 7H6.6"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>',
  smoke: '<rect x="2.5" y="14" width="19" height="4" rx="1"/><path d="M17 14v4"/><path d="M15.5 11c0-2 2-2 2-4s-2-2-2-4M19.5 11c0-1.5 1.5-1.5 1.5-3"/>',
  fuel: '<path d="M5 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3.5 21h13"/><path d="M7.5 7h5v4h-5z"/><path d="M15 10h1.5a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
  road: '<path d="M8 3 4 21M16 3l4 18M12 4v2.5M12 10v3M12 17v3"/>',
  car: '<path d="M4 13l2-5.2A2 2 0 0 1 7.9 6.5h8.2A2 2 0 0 1 18 7.8L20 13v4a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-9v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 13h16M7.5 15.5h1M15.5 15.5h1"/>',
  taxi: '<path d="M4 14l2-5.2A2 2 0 0 1 7.9 7.5h8.2A2 2 0 0 1 18 8.8L20 14v3.5a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-9v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z"/><path d="M4 14h16M10 3.5h4v4h-4"/>',
  wrench: '<path d="M15 3.5a5 5 0 0 0-4.6 7L3.9 17a2 2 0 0 0 2.9 2.9l6.6-6.5A5 5 0 0 0 20.4 9l-3.2 1.6-2.6-2.6L16.2 4.8z"/>',
  parking: '<rect x="4" y="4" width="16" height="16" rx="3.5"/><path d="M10 16.5v-9h3a2.6 2.6 0 0 1 0 5.2h-3"/>',
  drop: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  wash: '<path d="M11 5s5 5.4 5 9.2a5 5 0 0 1-10 0C6 10.4 11 5 11 5z"/><path d="M19 3v3.5M17.25 4.75h3.5M19.5 14v3M18 15.5h3"/>',
  laundry: '<rect x="4" y="3" width="16" height="18" rx="2.5"/><circle cx="12" cy="13" r="4.5"/><path d="M7.5 6.5h1M11 6.5h1"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
  wifi: '<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.5a9.5 9.5 0 0 1 13 0M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19.2" r=".9"/>',
  shield: '<path d="M12 3l7.5 3v5.5c0 4.5-3.2 8-7.5 9.5-4.3-1.5-7.5-5-7.5-9.5V6z"/><path d="m9 12 2 2 4-4"/>',
  pill: '<rect x="2.6" y="8.5" width="18.8" height="7" rx="3.5" transform="rotate(-45 12 12)"/><path d="m9.5 9.5 5 5"/>',
  tooth: '<path d="M7 3.5c-2.5 0-4 2-4 4.5 0 3 1.5 4.5 2 7 .5 3 1 5.5 2.5 5.5S9.5 17 12 17s3 3.5 4.5 3.5S18.5 18 19 15c.5-2.5 2-4 2-7 0-2.5-1.5-4.5-4-4.5-2 0-3 1-5 1s-3-1-5-1z"/>',
  leaf: '<path d="M5 19c0-8 5-14 15-15-1 10-7 15-15 15z"/><path d="M5 19l9-9"/>',
  gift: '<rect x="3.5" y="8" width="17" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12"/><path d="M12 8C10 4 7 4 7 6s3 2 5 2c2 0 5 0 5-2s-3-2-5 2z"/>',
  bank: '<path d="M3 9.5 12 4l9 5.5z"/><path d="M5.5 10v7M9.8 10v7M14.2 10v7M18.5 10v7M3 20h18"/>',
  card: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><path d="M2.5 10h19M6 15h4"/>',
  loan: '<circle cx="15.5" cy="7" r="3.5"/><path d="M3 12.5v8M3 13.5h3l3.6 1.3h2.9a1.6 1.6 0 0 1 0 3.2H9M3 19.5h10.5l6.4-4.4a1.6 1.6 0 0 0-1.9-2.6L14 15.3"/>',
  beach: '<circle cx="12" cy="9.5" r="3.8"/><path d="M12 2.5v1.5M4.5 9.5H3M21 9.5h-1.5M6.7 4.2l1 1M17.3 4.2l-1 1"/><path d="M3 16.5c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0M3 20.5c1.5-1 3-1 4.5 0s3 1 4.5 0 3-1 4.5 0 3 1 4.5 0"/>',
  home: '<path d="M3.5 11 12 4l8.5 7"/><path d="M6 9.5V20h12V9.5M10 20v-5h4v5"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.3 1 2.1h5c0-.8.4-1.6 1-2.1A6 6 0 0 0 12 3z"/>',
  headphones: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3" y="14" width="4" height="6" rx="1.5"/><rect x="17" y="14" width="4" height="6" rx="1.5"/>',
  gamepad: '<path d="M7 7h10a5 5 0 0 1 4.8 6.3l-1 3.7a2.3 2.3 0 0 1-4 .8L15 16H9l-1.8 1.8a2.3 2.3 0 0 1-4-.8l-1-3.7A5 5 0 0 1 7 7z"/><path d="M7.5 10v3M6 11.5h3"/><circle cx="15.5" cy="10.5" r=".8"/><circle cx="17.5" cy="12.5" r=".8"/>',
  receipt: '<path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  tv: '<rect x="3" y="5" width="18" height="12" rx="2"/><path d="M8 21h8M12 17v4"/><path d="m10.5 9 3.5 2-3.5 2z"/>',
  film: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4"/>',
  ball: '<circle cx="12" cy="12" r="9"/><path d="m12 7.5 4 3-1.5 4.5h-5L8 10.5z"/><path d="M12 3v4.5M16 10.5l4.5-1.5M14.5 15l2.5 4M9.5 15 7 19M8 10.5 3.5 9"/>',
  racket: '<circle cx="14" cy="9" r="6"/><path d="M9.8 13.2 3.5 19.5M5 18l1 1"/><circle cx="19" cy="19" r="1.6"/>',
  dumbbell: '<path d="M6.5 6.5v11M17.5 6.5v11M3.5 9v6M20.5 9v6M6.5 12h11"/>',
  cap: '<path d="M2.5 9.5 12 5l9.5 4.5L12 14z"/><path d="M6.5 11.5V16c3 2.5 8 2.5 11 0v-4.5M21.5 9.5V15"/>',
  laptop: '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2.5 19h19"/>',
  tag: '<path d="M3.5 12V4.5a1 1 0 0 1 1-1H12l8.5 8.5-8.5 8.5z"/><circle cx="8" cy="8" r="1.4"/>',
  idcard: '<rect x="2.5" y="5" width="19" height="14" rx="2.5"/><circle cx="8.5" cy="11" r="2"/><path d="M5.5 16c.6-1.5 1.7-2.2 3-2.2s2.4.7 3 2.2M14 10h4M14 13.5h3"/>',
  ticket: '<path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5V10a2 2 0 0 0 0 4v3.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5V14a2 2 0 0 0 0-4z"/><path d="M14.5 5v2M14.5 11v2M14.5 17v2"/>',
  shirt: '<path d="M8.5 3.5 4 5.5 2.5 10l3 1.2v9.3h13v-9.3l3-1.2L20 5.5l-4.5-2c-.5 1.5-1.8 2.5-3.5 2.5s-3-1-3.5-2.5z"/>',
  shoe: '<path d="M3 17.5v-9h4l1.5 2.5 3 .5 5 2.5 3.5 1v2.5z"/><path d="M3 15h18M10 11.5l-1 2M13 12.5l-1 2"/>',
  briefcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8.5 7V5a1.5 1.5 0 0 1 1.5-1.5h4A1.5 1.5 0 0 1 15.5 5v2M3 12.5h18"/>',
  coins: '<ellipse cx="9" cy="7" rx="5.5" ry="2.5"/><path d="M3.5 7v8c0 1.4 2.5 2.5 5.5 2.5M14.5 7v2.5"/><path d="M3.5 11c0 1.4 2.5 2.5 5.5 2.5"/><ellipse cx="15" cy="13" rx="5.5" ry="2.5"/><path d="M9.5 13v4c0 1.4 2.5 2.5 5.5 2.5s5.5-1.1 5.5-2.5v-4"/>',
  piggy: '<path d="M19 10.5c1 .5 1.5 1.5 1.5 2.5h1v3h-1.5c-.6 1-1.5 1.8-2.5 2.3V21h-3v-1.5h-4V21h-3v-2.5A6.5 6.5 0 0 1 4 13c0-3.6 3.4-6.5 7.5-6.5 1.3 0 2.5.3 3.5.7L18 5.5v4z"/><circle cx="15.5" cy="11.5" r=".8"/>',
  chart: '<path d="M3.5 20.5h17"/><path d="m4.5 15.5 5-5 3.5 3.5 6.5-7"/><path d="M15 7h4.5v4.5"/>',
  robot: '<rect x="4.5" y="8" width="15" height="11" rx="3"/><path d="M12 8V4.5M10.5 4.5h3"/><circle cx="9" cy="13" r="1.2"/><circle cx="15" cy="13" r="1.2"/><path d="M2.5 12.5v3M21.5 12.5v3M10 16.5h4"/>',
  candles: '<path d="M7 3v3M7 15v5M17 5v3M17 17v3"/><rect x="5" y="6" width="4" height="9" rx="1"/><rect x="15" y="8" width="4" height="9" rx="1"/>',
  pie: '<path d="M11 4a8.5 8.5 0 1 0 9 9h-9z"/><path d="M14 2.8A8.5 8.5 0 0 1 21.2 10H14z"/>',
  bag: '<path d="M5 8h14l-1 12.5H6z"/><path d="M9 10V6.5a3 3 0 0 1 6 0V10"/>',
  star: '<path d="M12 3l2.7 5.6 6.1.8-4.5 4.2 1.2 6L12 16.7l-5.5 2.9 1.2-6-4.5-4.2 6.1-.8z"/>',
  bike: '<circle cx="6" cy="16" r="3.5"/><circle cx="18" cy="16" r="3.5"/><path d="M6 16l3.5-7h6L18 16M9.5 9 12 16H6M13.5 6H16"/>',
  tent: '<path d="M2.5 20 12 4.5 21.5 20z"/><path d="M12 13l-3 7M12 13l3 7"/>',
  percent: '<circle cx="7.5" cy="7.5" r="2.5"/><circle cx="16.5" cy="16.5" r="2.5"/><path d="M19 5 5 19"/>',
  refund: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  sparkles: '<path d="M11 3c.5 4 2 6.5 6 7.5-4 1-5.5 3.5-6 7.5-.5-4-2-6.5-6-7.5 4-1 5.5-3.5 6-7.5z"/><path d="M19 14.5c.2 1.5.8 2.3 2 2.7-1.2.4-1.8 1.2-2 2.8-.2-1.6-.8-2.4-2-2.8 1.2-.4 1.8-1.2 2-2.7z"/>',
  question: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5"/><circle cx="12" cy="17" r=".8"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v2.5"/><rect x="4" y="7.5" width="16.5" height="12" rx="2.5"/><path d="M16 13.5h1.5"/>',
  transfer: '<path d="M4 8h15l-3.5-3.5M20 16H5l3.5 3.5"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19.5c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M15.5 4.9a3.2 3.2 0 0 1 0 6.2M17.5 14.3c2 .7 3.5 2.6 3.5 5.2"/>',
  calendar: '<rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8"/>',
  repeat: '<path d="M17 3l3 3-3 3"/><path d="M4 11V9.5A3.5 3.5 0 0 1 7.5 6H20M7 21l-3-3 3-3"/><path d="M20 13v1.5a3.5 3.5 0 0 1-3.5 3.5H4"/>',
  bars: '<path d="M5 20v-8M12 20V4M19 20v-5"/>',
  grid: '<rect x="4" y="4" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="2"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="2"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2"/>',
  list: '<path d="M8.5 6.5h12M8.5 12h12M8.5 17.5h12"/><circle cx="4.5" cy="6.5" r="1"/><circle cx="4.5" cy="12" r="1"/><circle cx="4.5" cy="17.5" r="1"/>',
  search: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M20 20l-4.8-4.8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  left: '<path d="M14.5 6 8.5 12l6 6"/>',
  right: '<path d="M9.5 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  dots: '<circle cx="6" cy="12" r="1.4"/><circle cx="12" cy="12" r="1.4"/><circle cx="18" cy="12" r="1.4"/>',
  download: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5M5 19.5h14"/>',
  upload: '<path d="M12 15V4M7.5 8.5 12 4l4.5 4.5M5 19.5h14"/>',
  table: '<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 9.5v10"/>',
  bell: '<path d="M6 16v-5a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5"/><path d="M12 14.5v2"/>',
  fingerprint: '<path d="M6.5 6.5A8 8 0 0 1 20 12v1.5"/><path d="M4 12a8 8 0 0 1 .8-3.5"/><path d="M8 12a4 4 0 0 1 8 0v1.5a10 10 0 0 1-1.2 4.8"/><path d="M12 12v1.5a13 13 0 0 1-2.5 7.5"/><path d="M4.5 16a14 14 0 0 0 .5-2.5V12"/><path d="M8 15.5a11 11 0 0 1-1.5 4"/><path d="M18.5 17.5c-.3 1.2-.8 2.3-1.3 3.3"/>',
};

/** Traço de um ícone (para botões e barras). */
export const glyph = (k, cls = '') => `<svg class="gl${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k] || ICONS.tag}</svg>`;

/** Cores dos círculos (vivas, para ícone branco por cima). */
export const COLORS = ['#F25F5C', '#FF7A3D', '#F2A516', '#D4B106', '#7CB518', '#2BB673', '#14B8A6', '#0EA5E9', '#3B82F6', '#6366F1', '#8B5CF6', '#C855E0', '#EC4899', '#64748B'];

// Ícone e cor sugeridos pelo nome (a primeira regra que bater ganha). Podes mudar em Categorias.
const RULES = [
  [/cafe/, 'coffee', 0], [/iqos/, 'smoke', 10], [/tabaco|cigar/, 'smoke', 2], [/mortalha|isqueiro/, 'smoke', 13],
  [/almoco|jantar|pequeno.almoco|refeic/, 'cutlery', 4], [/restaura|take.?away|comida|pizza|hamburg/, 'burger', 0],
  [/super|mercado|mercearia/, 'cart', 2], [/portage|via.verde/, 'road', 13], [/diesel|gasolina|gasoleo|combust/, 'fuel', 1],
  [/adblue/, 'drop', 7], [/lavagem/, 'wash', 7], [/lavandaria/, 'laundry', 6], [/manuten|oficina|pneu|revisao/, 'wrench', 6],
  [/estaciona|parque/, 'parking', 8], [/multa/, 'receipt', 10], [/seguro/, 'shield', 9], [/desporto|sapatilha|tenis de/, 'shoe', 8],
  [/electronica|eletronica|informatica|gadget/, 'headphones', 10], [/roupa|calcado|casaco|calca|camisa/, 'shirt', 6], [/telemovel|tlm/, 'phone', 0], [/vodafone|meo|nos |internet|woo|fibra/, 'wifi', 5],
  [/farmacia|higiene|beleza|saude|medic/, 'pill', 6], [/dentista/, 'tooth', 7], [/cbd/, 'leaf', 5], [/ganza|drug/, 'leaf', 13],
  [/prenda|aniversario|presente/, 'gift', 12], [/credito auto/, 'car', 0], [/comiss|juros|banco/, 'bank', 0],
  [/emprestimo|prestacao|credito/, 'loan', 0], [/ferias|viage|hotel/, 'beach', 4], [/casa|renda|condominio/, 'home', 8],
  [/agua|indaqua/, 'drop', 6], [/luz|eletricidade|edp|gas natural/, 'bulb', 2], [/electronica|eletronica|informatica|gadget/, 'headphones', 10],
  [/ps5|steam|jogo|playstation|xbox|nintendo|warzone/, 'gamepad', 1], [/irs|iuc|imposto|financas/, 'receipt', 8],
  [/uber|bolt|taxi/, 'taxi', 5], [/carro|auto|veiculo|cactus|citroen/, 'car', 8], [/streaming|netflix|hbo|disney|spotify/, 'tv', 0],
  [/cinema|teatro|concerto/, 'film', 0], [/futsal|futebol/, 'ball', 1], [/padel|tenis/, 'racket', 8], [/ginasio|gym/, 'dumbbell', 13],
  [/mestrado|curso|escola|livro|formacao|propina/, 'cap', 9], [/adobe|patreon|subscri|software|icloud/, 'laptop', 10],
  [/venda|usados/, 'tag', 6], [/cartao cidadao|documento|passaporte/, 'idcard', 6], [/lazer|evento|bilhete/, 'ticket', 11],
  [/campismo|camping/, 'tent', 4], [/bike|bicicleta/, 'bike', 6], [/revolut/, 'card', 9], [/salario|ordenado/, 'briefcase', 8],
  [/reembolso|reposicao|devolu/, 'refund', 10], [/extra|bonus|premio/, 'sparkles', 2], [/juro/, 'percent', 5],
  [/outro/, 'dots', 13], [/compra/, 'bag', 11],
];

const hash = s => [...norm(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);

/** Ícone e cor de um nome: os escolhidos pelo utilizador ou os sugeridos. */
export function lookFor(name, saved = {}) {
  const n = norm(name);
  const rule = RULES.find(([re]) => re.test(n));
  return {
    i: ICONS[saved.i] ? saved.i : rule ? rule[1] : 'tag',
    col: saved.col != null && COLORS[saved.col] ? +saved.col : rule ? rule[2] : hash(name) % COLORS.length,
  };
}

/** Círculo colorido com o ícone (nome serve para escolher o ícone se não houver um guardado). */
export function bubble(name, saved, size = '') {
  const l = lookFor(name, saved || {});
  return `<span class="bub${size ? ' ' + size : ''}" style="--c:${COLORS[l.col]}" aria-hidden="true">${glyph(l.i)}</span>`;
}

/** Ícone de uma conta. */
export function accLook(a) {
  const n = norm(a.n);
  if (a.i) return { i: a.i, col: a.col ?? 9 };
  if (a.inv) {
    const t = invType(a);
    return { i: t === 'robo' ? 'robot' : t === 'acoes' ? 'candles' : t === 'fundos' ? 'pie' : 'chart', col: t === 'fundos' ? 6 : t === 'acoes' ? 11 : 9 };
  }
  if (/edenred|refeic|ticket/.test(n)) return { i: 'cutlery', col: 0 };
  if (/deposito|poupanca/.test(n)) return { i: 'piggy', col: 12 };
  if (/revolut|wise/.test(n)) return { i: 'card', col: 10 };
  return { i: 'wallet', col: 5 };
}

/** Tipo de investimento: robo, acoes, fundos ou outro. */
export function invType(a) {
  if (a.t) return a.t;
  const n = norm(a.n);
  if (/robo|advisor/.test(n)) return 'robo';
  if (/acoe|acao|stock|etf/.test(n)) return 'acoes';
  if (/fundo|ppr/.test(n)) return 'fundos';
  return 'outro';
}

/** Onde está o investimento (Revolut, ActivoBank…). */
export function invProvider(a) {
  if (a.g) return a.g;
  const n = norm(a.n);
  if (/revolut/.test(n)) return 'Revolut';
  if (/activo|ativo|^ab\b/.test(n)) return 'ActivoBank';
  return 'Outros';
}

export const ICON_KEYS = Object.keys(ICONS).filter(k => !['plus', 'back', 'down', 'left', 'right', 'close', 'check', 'search', 'download', 'upload', 'pencil', 'list', 'grid', 'bars', 'moon', 'bell', 'table', 'lock', 'fingerprint'].includes(k));
