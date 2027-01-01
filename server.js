// Rides Mumbai: static files + WebSocket game server. Run: npm install && npm start
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room, MemoryStore, isRude } from './public/shared/room.js';

const PORT = +process.env.PORT || 3000, HOST = process.env.HOST || undefined; // HOST=127.0.0.1 when a web server sits in front
const ROOM_SIZE = +process.env.ROOM_SIZE || 50;
const MAX_ROOMS = +process.env.MAX_ROOMS || 20;
const DATA_DIR = process.env.DATA_DIR || './data';
const ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean); // e.g. https://cosq.in,https://www.cosq.in
const MAX_PER_IP = +process.env.MAX_PER_IP || 40; // players at once from one internet address (a hostel or a mobile network can share one)
const FRAMES = process.env.FRAME_SITES || 'https://cosq.in https://www.cosq.in'; // sites that may show the game inside their own page
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const now = () => performance.now() / 1000;
const ipOf = req => process.env.TRUST_PROXY ? String(req.headers['x-forwarded-for'] || '').split(',').pop().trim() : req.socket.remoteAddress;
const sameSite = req => { const o = req.headers.origin; if (!o || ORIGINS.includes(o)) return true; try { return new URL(o).host === req.headers.host; } catch { return false; } }; // only our own pages may use this server

class FileStore extends MemoryStore {
  constructor(file) {
    super(); this.file = file; this.dirty = false; this.sessions = new Map(); this.accounts = new Map(); // sessions: hash of a browser's key -> [rider id, last day used]
    try { const d = JSON.parse(fs.readFileSync(file, 'utf8')); this.riders = new Map(d.riders); this.teams = d.teams; this.runs = d.runs || {}; this.sessions = new Map(d.sessions || []); this.accounts = new Map(d.accounts || []); }
    catch (e) { if (e.code !== 'ENOENT') { fs.copyFileSync(file, file + '.broken-' + Date.now()); console.error('Leaderboard file was unreadable; kept a copy and started fresh.', e.message); } }
  }
  changed() { this.dirty = true; }
  rider(token) { const s = this.sessions.get(sha(token)); if (s) { s[1] = this.today(); return s[0]; } return null; }
  open(token, id = crypto.randomUUID()) { this.sessions.set(sha(token), [id, this.today()]); this.dirty = true; return id; }
  newKey(id) { const t = crypto.randomBytes(24).toString('base64url'); this.open(t, id); return t; }
  signOut(id) { for (const [k, s] of this.sessions) if (s[0] === id) this.sessions.delete(k); this.dirty = true; }
  accountOf(id) { for (const a of this.accounts.values()) if (a.rider === id) return a; return null; }
  save() {
    if (!this.dirty) return; this.dirty = false;
    const kept = new Set([...this.accounts.values()].map(a => a.rider)), old = new Date(Date.now() - 90 * 864e5).toISOString().slice(0, 10);
    for (const [k, s] of this.sessions) if (s[1] < old && !kept.has(s[0])) { this.sessions.delete(k); this.riders.delete(s[0]); } // guests unused for 90 days
    const riders = [...this.riders];
    try { fs.mkdirSync(path.dirname(this.file), { recursive: true }); fs.writeFileSync(this.file + '.tmp', JSON.stringify({ teams: this.teams, riders, runs: this.runs, sessions: [...this.sessions], accounts: [...this.accounts] }), { mode: 0o600 }); fs.renameSync(this.file + '.tmp', this.file); }
    catch (e) { this.dirty = true; console.error('Could not save leaderboard:', e.message); }
  }
}
const sha = s => crypto.createHash('sha256').update(String(s)).digest('base64url');
const store = new FileStore(path.join(DATA_DIR, 'leaderboard.json'));
setInterval(() => store.save(), 10000);
const stop = n => { try { for (const r of rooms) for (const p of r.players.values()) r.flush(p); } catch {} store.save(); process.exit(n); };
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => stop(0));
process.on('uncaughtException', e => { console.error(e); stop(1); }); // never lose scores: save, then let the system start the game again

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.txt': 'text/plain', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => { req.on('error', () => {}); try { answer(req, res); } catch { if (!res.headersSent) res.writeHead(400); res.end(); } });
function answer(req, res) {
  let p; try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (p.includes('\0')) { res.writeHead(400).end(); return; }
  if (p === '/health') { res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ ok: true, rooms: rooms.size, riders: [...rooms].reduce((n, r) => n + r.humans, 0) })); return; }
  const api = p.match(/\/api\/(\w+)$/); if (api) { handleApi(api[1], req, res); return; }
  if (p.endsWith('/board.json')) { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store', 'access-control-allow-origin': '*' }).end(JSON.stringify(store.board(new URL(req.url, 'http://x').searchParams.get('day'), ''))); return; }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.join(ROOT, p);
  if (!f.startsWith(ROOT + path.sep)) { res.writeHead(403).end(); return; }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) { res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found'); return; }
    let c = cache.get(f);
    if (!c || c.m !== st.mtimeMs) { const raw = fs.readFileSync(f); c = { m: st.mtimeMs, raw, ...(/\.(js|css|html)$/.test(f) ? { gz: zlib.gzipSync(raw), br: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 9 } }) } : {}) }; if (f.endsWith('.html')) c.csp = `script-src 'self' ${[...raw.toString().matchAll(/<script[^>]*>([^]*?)<\/script>/g)].filter(m => m[1]).map(m => `'sha256-${crypto.createHash('sha256').update(m[1]).digest('base64')}'`).join(' ')}; object-src 'none'; base-uri 'self'; frame-ancestors 'self' ${FRAMES}`; cache.set(f, c); } // only our own scripts run, and only our own sites may frame the page
    const h = { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': /vendor|fonts/.test(p) ? 'public, max-age=604800' : 'no-cache', etag: '"' + st.mtimeMs + '"', 'x-content-type-options': 'nosniff', 'referrer-policy': 'same-origin' }; if (c.csp) h['content-security-policy'] = c.csp;
    if (req.headers['if-none-match'] === h.etag) { res.writeHead(304, h).end(); return; }
    const ok = req.headers['accept-encoding'] || '', enc = !c.gz ? '' : /\bbr\b/.test(ok) ? 'br' : /gzip/.test(ok) ? 'gzip' : ''; if (enc) h['content-encoding'] = enc; if (c.gz) h.vary = 'accept-encoding';
    res.writeHead(200, h).end(enc === 'br' ? c.br : enc ? c.gz : c.raw);
  });
}
const cache = new Map();

// ---- accounts: passwords and recovery codes are stored only as salted scrypt hashes
const scrypt = promisify(crypto.scrypt), hashPw = async pw => { const salt = crypto.randomBytes(16).toString('base64url'); return salt + '.' + (await scrypt(pw, salt, 32)).toString('base64url'); };
const checkPw = async (pw, h) => { const [salt, k] = h.split('.'), a = await scrypt(pw, salt, 32), b = Buffer.from(k, 'base64url'); return a.length === b.length && crypto.timingSafeEqual(a, b); };
const DUMMY = await hashPw('nobody'), tries = new Map(); setInterval(() => tries.clear(), 10 * 60e3);
const limit = (k, n) => { const c = (tries.get(k) || 0) + 1; tries.set(k, c); return c > n; };
const code = () => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; return Array.from({ length: 16 }, (_, i) => (i && i % 4 === 0 ? '-' : '') + A[crypto.randomInt(A.length)]).join(''); };
const okKey = t => typeof t === 'string' && /^[\w-]{16,64}$/.test(t);
class Say extends Error {}
const API = {
  async world({ token }) { // the start menu's leaderboard: all riders of all lobbies, and what every open lobby is doing now
    const id = okKey(token) ? store.rider(token) : null, w = store.world(id), t = now(), at = new Map(); w.online = 0; w.lobbies = [...rooms].filter(r => r.humans).sort((a, b) => a.no - b.no).map(r => { const s = r.scores(), q = s.top[0]; w.online += r.humans; for (const p of r.players.values()) if (!p.bot) at.set(p.token, r.no); return { n: r.no, riders: r.humans, size: ROOM_SIZE, left: Math.max(0, Math.round(r.shiftEnd - t)), brk: r.onBreak ? 1 : 0, missions: r.missions || 0, firm: s.teams[0].pts ? s.teams[0].id : -1, lead: q?.[3] ? [q[1], q[2], q[3]] : null }; });
    for (const k of ['riders', 'missions']) for (const r of w[k]) { r.lobby = at.get(r.id) || 0; delete r.id; } return w; }, // ids stay on the server
  async me({ token }) { const id = store.rider(token), p = id && store.profile(id); return { p: p || null, user: id ? store.accountOf(id)?.user || null : null }; },
  async signup({ token, user, pass, name }) {
    user = String(user || '').trim(); if (!/^[A-Za-z0-9_]{3,16}$/.test(user) || isRude(user)) throw new Say('Username: 3 to 16 letters, numbers or _.'); if (typeof pass !== 'string' || pass.length < 8 || pass.length > 100) throw new Say('Password: at least 8 characters.');
    if (pass.toLowerCase().includes(user.toLowerCase())) throw new Say('The password must not contain your username.');
    const id = store.rider(token) || store.open(token), key = user.toLowerCase(); if (store.accountOf(id)) throw new Say('This rider already has an account.'); const rec = code(), hash = await hashPw(pass), rh = await hashPw(rec);
    if (store.accounts.has(key)) throw new Say('That username is taken.'); if (store.accountOf(id)) throw new Say('This rider already has an account.');
    if (!store.get(id)) store.hire(id, String(name || user).slice(0, 14), crypto.randomInt(4)); store.accounts.set(key, { user, hash, rec: rh, rider: id, made: store.today() }); store.dirty = true; store.save(); return { user, recovery: rec, p: store.profile(id) };
  },
  async login({ user, pass }) { const a = store.accounts.get(String(user || '').trim().toLowerCase()), ok = await checkPw(String(pass || '').slice(0, 100), a ? a.hash : DUMMY); if (!a || !ok) throw new Say('Wrong username or password.'); return { token: store.newKey(a.rider), user: a.user, p: store.profile(a.rider) }; },
  async reset({ user, recovery, pass }) { const a = store.accounts.get(String(user || '').trim().toLowerCase()), ok = await checkPw(String(recovery || '').trim().toUpperCase(), a ? a.rec : DUMMY); if (!a || !ok) throw new Say('Wrong username or recovery code.'); if (typeof pass !== 'string' || pass.length < 8 || pass.length > 100) throw new Say('Password: at least 8 characters.'); const rec = code(); a.hash = await hashPw(pass); a.rec = await hashPw(rec); store.signOut(a.rider); const token = store.newKey(a.rider); store.save(); return { token, user: a.user, recovery: rec, p: store.profile(a.rider) }; },
  async logout({ token }) { if (okKey(token)) { store.sessions.delete(sha(token)); store.dirty = true; } return {}; },
  async team({ token, team }) { const id = store.rider(token); if (!id) throw new Say('Ride one shift first.'); for (const r of rooms) for (const q of r.players.values()) if (q.token === id) throw new Say('Change company from inside your shift.'); const r = store.transfer(id, team | 0); if (!r.ok) throw new Say(r.why); return { p: store.profile(id) }; },
  async buy({ token, id, n }) { const r = store.rider(token), q = r ? store.buy(r, String(id), n | 0) : { why: 'Ride one shift first.' }; if (!q.ok) throw new Say(q.why); return { p: store.profile(r) }; },
  async equip({ token, slot, id }) { const r = store.rider(token), q = r ? store.equip(r, String(slot), id ? String(id) : '') : { why: 'Ride one shift first.' }; if (!q.ok) throw new Say(q.why); return { p: store.profile(r) }; },
  async remove({ token, pass }) { const id = store.rider(token), a = id && store.accountOf(id); if (!a || !await checkPw(String(pass || '').slice(0, 100), a.hash)) throw new Say('Wrong password.'); for (const r of rooms) for (const q of [...r.players.values()]) if (q.token === id) { r.one(q, { k: 'bye', why: 'Your account was deleted.' }); q.token = 'gone'; r.leave(q.id); } store.accounts.delete(a.user.toLowerCase()); store.riders.delete(id); for (const d of Object.values(store.runs)) { if (d.ghost && d.rows[id]?.[2] === d.ghost.ms) d.ghost = null; delete d.rows[id]; } store.signOut(id); store.save(); return {}; }
};
function handleApi(name, req, res) {
  const o = req.headers.origin, h = { 'content-type': 'application/json', 'cache-control': 'no-store' }, out = (c, b) => res.writeHead(c, h).end(JSON.stringify(b));
  if (o && ORIGINS.includes(o)) { h['access-control-allow-origin'] = o; h['access-control-allow-headers'] = 'content-type'; h.vary = 'origin'; } else if (!sameSite(req)) return out(403, { error: 'This site may not use the game server.' });
  if (req.method === 'OPTIONS') return res.writeHead(204, h).end(); if (req.method !== 'POST' || !Object.hasOwn(API, name) || !/json/.test(req.headers['content-type'] || '')) return out(404, { error: 'Not found' });
  const ip = ipOf(req); let s = ''; req.setEncoding('utf8');
  req.on('data', d => { s += d; if (s.length > 2000) req.destroy(); }); req.on('end', async () => {
    try { const b = JSON.parse(s || '{}'); if (!b || typeof b !== 'object') throw new Say('Bad request.'); if (['me', 'signup', 'team', 'remove', 'buy', 'equip'].includes(name) && !okKey(b.token)) throw new Say('Please reload the page.');
      if (!['me', 'world', 'logout', 'buy', 'equip'].includes(name) && limit('ip' + ip, 60) || (name === 'login' || name === 'reset') && limit('u' + String(b.user).toLowerCase(), 10) || name === 'remove' && limit('d' + sha(b.token), 5)) return out(429, { error: 'Too many tries. Wait ten minutes.' }); if (limit('a' + ip, 3000)) return out(429, { error: 'Too busy. Try again soon.' });
      out(200, await API[name](b)); } catch (e) { if (e instanceof Say) out(400, { error: e.message }); else { if (!(e instanceof SyntaxError)) console.error(e); out(400, { error: 'Something went wrong. Try again.' }); } } });
}

const rooms = new Set();
function roomFor(token) {
  for (const r of rooms) for (const p of r.players.values()) if (p.token === token) return r;
  for (const r of rooms) if (r.humans < ROOM_SIZE) return r;
  if (rooms.size >= MAX_ROOMS) return null;
  const r = new Room({ store, now, size: ROOM_SIZE }), used = new Set([...rooms].map(q => q.no)); r.no = 1; while (used.has(r.no)) r.no++; rooms.add(r); return r;
}
const online = new Map(); // open connections per internet address
const wss = new WebSocketServer({ server, maxPayload: 2048, verifyClient: ({ req }) => sameSite(req) && (online.get(ipOf(req)) || 0) < MAX_PER_IP });
wss.on('connection', (ws, req) => {
  const ip = ipOf(req); online.set(ip, (online.get(ip) || 0) + 1);
  let faults = 0, room = null, id = 0, tokens = 60, last = now(); ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  const joinTimer = setTimeout(() => { if (!room) ws.close(); }, 10000);
  ws.on('message', raw => {
    const t = now(); tokens = Math.min(60, tokens + (t - last) * 40); last = t; if ((tokens -= 1) < 0) return;
    let m; try { m = JSON.parse(raw); } catch { return; }
    try { take(m); } catch { if (++faults > 20) ws.terminate(); } // a poisoned message harms nobody but its sender
  });
  const take = m => {
    if (!m || typeof m !== 'object') return;
    if (!room) {
      if (m.k !== 'join' || typeof m.token !== 'string' || !/^[\w-]{16,64}$/.test(m.token)) return;
      let rid = store.rider(m.token); if (!rid) { if (limit('n' + ip, 200)) { ws.send(JSON.stringify({ k: 'bye', why: 'Too many new riders from your network. Wait ten minutes.' })); ws.close(); return; } rid = store.open(m.token); } room = roomFor(rid); if (!room) { ws.send(JSON.stringify({ k: 'bye', why: 'Every street is full. Try again in a minute.' })); ws.close(); return; }
      const r = room; room = null; id = r.join(s => { if (ws.readyState === 1 && ws.bufferedAmount < 1e6) ws.send(s); }, String(m.name ?? ''), rid, m.veh, m.mobile); room = r;
    } else room.message(id, m);
  };
  ws.on('close', () => { clearTimeout(joinTimer); const n = online.get(ip) - 1; if (n > 0) online.set(ip, n); else online.delete(ip); if (room) room.leave(id); });
});
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000);
let prev = now();
setInterval(() => { const t = now(), dt = Math.min(0.25, t - prev); prev = t; for (const r of rooms) { if (!r.humans) { rooms.delete(r); continue; } try { r.tick(dt); } catch (e) { console.error(e); } } }, 1000 / 14);
server.listen(PORT, HOST, () => console.log('Rides Mumbai is running on port ' + PORT));
