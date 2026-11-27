'use strict';
const $ = (id) => document.getElementById(id);

/* ---------- Navigation (sidebar + cards) ---------- */
function show(tab) {
  document.querySelectorAll('.view').forEach((v) => v.classList.toggle('active', v.id === tab));
  document.querySelectorAll('.side nav button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  window.scrollTo({ top: 0, behavior: 'smooth' });
  type('nexora@toolkit:~$ open ' + tab);
}
document.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => show(b.dataset.tab)));

/* ---------- Terminal typing + mouse spotlight ---------- */
let typeTimer;
function type(text) {
  clearTimeout(typeTimer);
  const el = $('typed');
  let i = 0;
  el.textContent = '';
  (function step() {
    el.textContent = text.slice(0, ++i);
    if (i < text.length) typeTimer = setTimeout(step, 28);
  })();
}
type('nexora@toolkit:~$ ./start --mode=local');
window.addEventListener('pointermove', (e) => {
  document.body.style.setProperty('--mx', e.clientX + 'px');
  document.body.style.setProperty('--my', e.clientY + 'px');
});

/* ---------- Password checker ---------- */
const COMMON = ['password','123456','qwerty','admin','letmein','welcome','iloveyou','abc123','111111'];
$('pwIn').addEventListener('input', () => {
  const p = $('pwIn').value;
  const tips = [];
  let pool = 0;
  if (/[a-z]/.test(p)) pool += 26; else tips.push('Add lowercase letters');
  if (/[A-Z]/.test(p)) pool += 26; else tips.push('Add uppercase letters');
  if (/\d/.test(p)) pool += 10; else tips.push('Add numbers');
  if (/[^A-Za-z0-9]/.test(p)) pool += 32; else tips.push('Add symbols');
  if (p.length < 12) tips.push('Use 12+ characters');
  let bits = p ? p.length * Math.log2(pool || 1) : 0;
  if (COMMON.some((c) => p.toLowerCase().includes(c))) { bits = Math.min(bits, 20); tips.push('Avoid common words like "password"'); }
  if (/(.)\1{2,}/.test(p)) { bits -= 10; tips.push('Avoid repeated characters'); }
  bits = Math.max(bits, 0);
  const levels = [[28,'Very weak','#ff2e4d'],[40,'Weak','#ff7a2d'],[60,'Fair','#f5b942'],[80,'Strong','#7bd88f'],[1e9,'Very strong','#22d3a0']];
  const lv = levels.find((l) => bits < l[0]);
  $('pwBar').style.width = p ? Math.min(100, bits * 1.1) + '%' : '0%';
  $('pwBar').style.background = lv[2];
  $('pwBar').style.color = lv[2];
  $('pwLabel').textContent = p ? lv[1] : '';
  $('pwLabel').style.color = lv[2];
  $('pwTime').textContent = p ? 'Estimated crack time (10 billion guesses/sec): ' + crackTime(bits) : '';
  const ul = $('pwTips'); ul.replaceChildren();
  tips.forEach((t) => { const li = document.createElement('li'); li.textContent = t; ul.appendChild(li); });
});
function crackTime(bits) {
  const s = Math.pow(2, bits) / 2 / 1e10;
  if (s < 1) return 'instantly';
  if (s > 31536000 * 1e9) return 'billions of years or more';
  const u = [[31536000*1e3,'thousand years'],[31536000,'years'],[86400,'days'],[3600,'hours'],[60,'minutes'],[1,'seconds']];
  for (const [sec, name] of u) if (s >= sec) return Math.round(s / sec).toLocaleString() + ' ' + name;
  return 'instantly';
}

/* ---------- Password generator ---------- */
$('genBtn').addEventListener('click', () => {
  const len = Math.min(64, Math.max(8, parseInt($('genLen').value) || 16));
  let chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  if ($('genSym').checked) chars += '!@#$%^&*()-_=+[]{}?';
  const lim = Math.floor(4294967296 / chars.length) * chars.length;
  let out = '';
  while (out.length < len) {
    const n = crypto.getRandomValues(new Uint32Array(1))[0];
    if (n < lim) out += chars[n % chars.length];
  }
  $('genOut').textContent = out;
});
$('genCopy').addEventListener('click', async () => {
  const t = $('genOut').textContent;
  if (!t) return;
  try { await navigator.clipboard.writeText(t); $('genCopy').textContent = 'Copied!'; }
  catch (e) { $('genCopy').textContent = 'Copy failed'; }
  setTimeout(() => { $('genCopy').textContent = 'Copy'; }, 1500);
});

/* ---------- Hash ---------- */
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hashAll(bytes) {
  const out = [];
  for (const a of ['SHA-1', 'SHA-256', 'SHA-512']) out.push(a + ':\n' + hex(await crypto.subtle.digest(a, bytes)) + '\n');
  return out.join('\n');
}
$('hashBtn').addEventListener('click', async () => {
  $('hashOut').textContent = await hashAll(new TextEncoder().encode($('hashIn').value));
});
$('hashFile').addEventListener('change', async (e) => {
  const f = e.target.files[0];
  if (!f) return;
  $('hashOut').textContent = 'File: ' + f.name + '\n\n' + await hashAll(await f.arrayBuffer());
});

/* ---------- Encoder / Decoder ---------- */
const rot = (s, n) => s.replace(/[a-z]/gi, (c) => {
  const base = c <= 'Z' ? 65 : 97;
  return String.fromCharCode((c.charCodeAt(0) - base + n + 26) % 26 + base);
});
function transform(decode) {
  const t = $('encType').value, s = $('encIn').value;
  const shift = (parseInt($('shift').value) || 3) % 26;
  try {
    if (t === 'base64') {
      if (!decode) return btoa(String.fromCharCode(...new TextEncoder().encode(s)));
      return new TextDecoder().decode(Uint8Array.from(atob(s.trim()), (c) => c.charCodeAt(0)));
    }
    if (t === 'hex') {
      if (!decode) return [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
      const clean = s.replace(/\s+/g, '');
      if (!/^([0-9a-f]{2})+$/i.test(clean)) throw new Error('bad hex');
      return new TextDecoder().decode(Uint8Array.from(clean.match(/../g), (h) => parseInt(h, 16)));
    }
    if (t === 'url') return decode ? decodeURIComponent(s) : encodeURIComponent(s);
    if (t === 'rot13') return rot(s, 13);
    return rot(s, decode ? -shift : shift);
  } catch (e) { return 'Error: input is not valid for this format.'; }
}
$('encBtn').addEventListener('click', () => { $('encOut').textContent = transform(false); });
$('decBtn').addEventListener('click', () => { $('encOut').textContent = transform(true); });

/* ---------- JWT ---------- */
function b64url(s) {
  s = s.replace(/-/g, '+').replace(/_/g, '/');
  while (s.length % 4) s += '=';
  return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
}
$('jwtBtn').addEventListener('click', () => {
  const parts = $('jwtIn').value.trim().split('.');
  const out = $('jwtOut');
  if (parts.length !== 3) { out.textContent = 'Invalid JWT: it must have 3 parts separated by dots.'; return; }
  try {
    const h = JSON.parse(b64url(parts[0])), p = JSON.parse(b64url(parts[1]));
    let text = 'HEADER:\n' + JSON.stringify(h, null, 2) + '\n\nPAYLOAD:\n' + JSON.stringify(p, null, 2);
    if (p.exp) text += '\n\nExpires: ' + new Date(p.exp * 1000).toLocaleString() + (p.exp * 1000 < Date.now() ? '  (EXPIRED)' : '  (still valid by time)');
    if (String(h.alg).toLowerCase() === 'none') text += '\n\nWARNING: alg "none" means unsigned token. Dangerous.';
    text += '\n\nSignature NOT verified.';
    out.textContent = text;
  } catch (e) { out.textContent = 'Could not decode: token is malformed.'; }
});

/* ---------- Log analyzer ---------- */
const SAMPLE = [
  'Nov 27 10:01:02 sshd: Failed password for root from 203.0.113.9 port 51022',
  'Nov 27 10:01:04 sshd: Failed password for admin from 203.0.113.9 port 51023',
  'Nov 27 10:01:06 sshd: Failed password for ubuntu from 203.0.113.9 port 51024',
  'Nov 27 10:01:08 sshd: Failed password for root from 203.0.113.9 port 51025',
  'Nov 27 10:01:10 sshd: Failed password for test from 203.0.113.9 port 51026',
  'Nov 27 10:02:00 sshd: Accepted password for divyansh from 198.51.100.4 port 40000',
  'Nov 27 10:03:00 sshd: Failed password for divyansh from 198.51.100.4 port 40001'
].join('\n');
$('logSample').addEventListener('click', () => { $('logIn').value = SAMPLE; });
$('logBtn').addEventListener('click', () => {
  const lines = $('logIn').value.split('\n').filter((l) => l.trim());
  const fails = {}, users = {};
  let ok = 0, bad = 0;
  lines.forEach((l) => {
    const ip = (l.match(/\b\d{1,3}(?:\.\d{1,3}){3}\b/) || [])[0];
    if (/failed|invalid|denied/i.test(l)) {
      bad++;
      if (ip) {
        fails[ip] = (fails[ip] || 0) + 1;
        (users[ip] = users[ip] || new Set()).add((l.match(/for (?:invalid user )?(\S+)/i) || [])[1]);
      }
    } else if (/accepted|success/i.test(l)) ok++;
  });
  if (!lines.length) { $('logOut').textContent = 'Paste some logs first.'; return; }
  let t = 'Lines: ' + lines.length + '\nFailed: ' + bad + '\nSuccessful: ' + ok + '\n\n';
  const ips = Object.entries(fails).sort((a, b) => b[1] - a[1]);
  if (!ips.length) t += 'No failed attempts with IP addresses found.';
  ips.forEach(([ip, n]) => {
    const flag = n >= 5 ? 'LIKELY BRUTE FORCE' : n >= 3 ? 'Suspicious' : 'Normal';
    t += ip + ': ' + n + ' failures, ' + users[ip].size + ' usernames tried  [' + flag + ']\n';
  });
  t += '\nHeuristic only. 5+ failures from one IP is a common brute-force signal.';
  $('logOut').textContent = t;
});