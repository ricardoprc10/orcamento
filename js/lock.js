// lock.js — bloqueio da app com PIN e, opcionalmente, impressão digital.
//
// O PIN não fica guardado: só uma "impressão" dele (SHA-256 com sal). A impressão digital
// usa o sensor do telemóvel (WebAuthn) e nunca sai do aparelho.
// Nota: isto impede que alguém abra a app no teu telemóvel; não encripta os dados nem as cópias.

import { readPref, writePref } from './store.js';
import { glyph } from './icons.js';

const PIN = 'orc-pin', BIO = 'orc-bio';
const AWAY = 60 * 1000;          // volta a pedir o PIN depois de 1 minuto fora da app
const MAX_TRIES = 5, WAIT = 30;  // depois de 5 erros, espera 30 segundos

let locked = false, hiddenAt = 0, waiting = [];

/* ---------- Guardar e verificar ---------- */

const enc = new TextEncoder();
const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));
const removePref = k => { try { localStorage.removeItem(k); } catch { /* ignora */ } };

function stored() {
  try { const p = JSON.parse(readPref(PIN) || 'null'); return p && p.salt && p.hash ? p : null; } catch { return null; }
}
const digest = async (pin, salt) => b64(await crypto.subtle.digest('SHA-256', enc.encode(salt + ':' + pin)));

export const pinOn = () => !!stored();
export const validPin = p => /^\d{4,6}$/.test(p);

export async function setPin(pin) {
  const salt = b64(rand(16));
  writePref(PIN, JSON.stringify({ salt, hash: await digest(pin, salt), len: pin.length }));
}
export async function checkPin(pin) {
  const p = stored();
  return !!p && (await digest(pin, p.salt)) === p.hash;
}
export function clearPin() { removePref(PIN); removePref(BIO); }

/* ---------- Impressão digital ---------- */

export const bioOn = () => !!readPref(BIO);

export async function bioAvailable() {
  try {
    return !!(window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable());
  } catch { return false; }
}

/** Regista a impressão digital (o telemóvel pede-a). Devolve true se correu bem. */
export async function enableBio() {
  try {
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge: rand(32),
        rp: { name: 'O meu orçamento', id: location.hostname },
        user: { id: rand(16), name: 'orcamento', displayName: 'O meu orçamento' },
        pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
        authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
        timeout: 60000, attestation: 'none',
      },
    });
    if (!cred) return false;
    writePref(BIO, b64(cred.rawId));
    return true;
  } catch { return false; }
}
export const disableBio = () => removePref(BIO);

async function bioCheck() {
  const id = readPref(BIO);
  if (!id) return false;
  try {
    const ok = await navigator.credentials.get({
      publicKey: { challenge: rand(32), allowCredentials: [{ type: 'public-key', id: unb64(id), transports: ['internal'] }], userVerification: 'required', timeout: 60000 },
    });
    return !!ok;
  } catch { return false; }
}

/* ---------- Ecrã de bloqueio ---------- */

/** Corre fn já, ou quando a app for desbloqueada. */
export function whenUnlocked(fn) { if (locked) waiting.push(fn); else fn(); }

function unlock() {
  locked = false;
  document.body.classList.remove('locked');
  const el = document.getElementById('lock');
  if (el) el.remove();
  const fns = waiting; waiting = [];
  fns.forEach(fn => fn());
}

function showLock() {
  if (locked || !pinOn()) return;
  locked = true;
  const dlg = document.getElementById('dlg');
  if (dlg && dlg.open) dlg.close();
  document.body.classList.add('locked');
  const len = stored().len || 4, bio = bioOn();
  let typed = '', tries = 0, busy = false, until = 0;

  const el = document.createElement('div');
  el.id = 'lock';
  el.className = 'lock';
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-modal', 'true');
  el.setAttribute('aria-label', 'App bloqueada');
  const key = (v, html = v) => `<button type="button" class="key" data-k="${v}" aria-label="${v === 'del' ? 'Apagar' : v === 'bio' ? 'Impressão digital' : v}">${html}</button>`;
  el.innerHTML = `<div class="lock-in">
      <img class="lock-logo" src="icon-192.png" alt="">
      <p class="lock-t">Introduz o PIN</p>
      <div class="pdots" aria-hidden="true">${'<i></i>'.repeat(len)}</div>
      <p class="lock-msg" role="alert"></p>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => key(String(n))).join('')}
        ${bio ? key('bio', glyph('fingerprint')) : '<span></span>'}${key('0')}${key('del', glyph('back'))}</div>
      <button type="button" class="ghost forgot">Esqueci o PIN</button>
    </div>`;
  document.body.appendChild(el);
  const dots = el.querySelectorAll('.pdots i'), msg = el.querySelector('.lock-msg');

  const paint = () => dots.forEach((d, i) => d.classList.toggle('on', i < typed.length));
  const say = t => { msg.textContent = t; };

  async function tryPin() {
    busy = true;
    const ok = await checkPin(typed);
    busy = false;
    if (ok) return unlock();
    tries++;
    typed = ''; paint();
    el.querySelector('.pdots').classList.remove('shake'); void el.offsetWidth; el.querySelector('.pdots').classList.add('shake');
    if (tries >= MAX_TRIES) {
      tries = 0; until = Date.now() + WAIT * 1000;
      const tick = () => {
        const s = Math.ceil((until - Date.now()) / 1000);
        if (s > 0) { say(`Muitas tentativas. Espera ${s} s.`); setTimeout(tick, 500); } else say('');
      };
      tick();
    } else say('PIN errado');
  }

  function press(k, auto = false) {
    if (busy || Date.now() < until) return;
    if (k === 'bio') { bioCheck().then(ok => { if (ok) unlock(); else if (!auto) say('Não foi possível confirmar. Usa o PIN.'); }); return; }
    if (k === 'del') { typed = typed.slice(0, -1); paint(); return; }
    if (typed.length >= len) return;
    typed += k; say(''); paint();
    if (typed.length === len) tryPin();
  }

  el.addEventListener('click', ev => {
    const b = ev.target.closest('button');
    if (!b) return;
    if (b.classList.contains('forgot')) {
      say('Sem o PIN não dá para entrar. Podes apagar os dados deste site no Chrome e repor a última cópia de segurança.');
      return;
    }
    if (b.dataset.k) press(b.dataset.k);
  });
  addEventListener('keydown', function onKey(ev) {
    if (!locked) { removeEventListener('keydown', onKey); return; }
    if (/^\d$/.test(ev.key)) press(ev.key);
    else if (ev.key === 'Backspace') press('del');
  });
  if (bio) setTimeout(() => press('bio', true), 300); // pede logo a impressão digital
}

/** Liga o bloqueio. Chamar antes de desenhar a app. */
export function initLock() {
  showLock();
  addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') hiddenAt = Date.now();
    else if (hiddenAt && Date.now() - hiddenAt > AWAY) showLock();
  });
}

/** Bloqueia já (botão em "Mais"). */
export const lockNow = () => showLock();
