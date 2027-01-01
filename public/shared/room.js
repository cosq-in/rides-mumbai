// Game rules. The server runs this for online play; the browser runs the same file for solo practice.
import { traffic, signals, lightAt, findPath, along, makeOrder, spawnPoint, wall, rainAt, dailyRun, zoneAt, AREAS, REGIONS, regionOf, MAX_SPEED } from './map.js';
import { ATTACKS, FINE, CATCH_CHANCE, EVENTS, WEIRD_ORDERS } from './settings.js';
import { GEAR, gearOf, missionsFor, MISSION_PAY, ALL_PAY, WEIRD } from './shop.js';
import { Attacks, TRICKS } from './attacks.js'; // ATTACKS

export const TEAMS = [
  { id: 0, name: 'Tamatar', tag: 'Late, but with feeling', color: '#e5322d', ink: '#ffffff', items: 'Hot food' },
  { id: 1, name: 'InstaMaal', tag: 'Your maal, instantly-ish', color: '#ff7a1a', ink: '#1a1208', items: 'Groceries' },
  { id: 2, name: 'Zaptoh', tag: 'Ten minutes, give or take forty', color: '#7a35d6', ink: '#ffffff', items: 'Anything' },
  { id: 3, name: 'Jhapkit', tag: 'Here before you blink. Do not blink.', color: '#17a35b', ink: '#ffffff', items: 'Everything' },
];
export const SHIFT = 480, BREAK = 14, REACH = 9, GATE = 10, EMOTES = ['Side please!', 'Jaldi jaldi!', 'Arre yaar!', 'Five stars pls'];
const BOT_NAMES = ['Pinky', 'Raju', 'Bablu', 'Chintu', 'Guddu', 'Munna', 'Tinku', 'Sweety', 'Pappu', 'Lallan', 'Bunty', 'Dolly', 'Golu', 'Mintu', 'Rinku', 'Sonu'];
const BAD = /(fuck|shit|bitch|cunt|nigg|chutiy|madarch|behench|bhench|bhosd|gaand|randi|lund\b|rape|hitler)/i;
export const isRude = s => BAD.test(String(s).replace(/[ _.\-]/g, ''));
export function cleanName(n) {
  n = String(n ?? '').normalize('NFKC').replace(/[^\p{L}\p{M}\p{N} _.\-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 14);
  return !n || BAD.test(n.replace(/[ _.\-]/g, '')) ? 'Rider ' + (100 + ((Math.random() * 900) | 0)) : n;
}
const near = (p, x, z, d) => (p.x - x) ** 2 + (p.z - z) ** 2 < d * d;
const r1 = v => Math.round(v * 10) / 10;

export class Room {
  constructor({ store, now, botsPerTeam = 2, size = 50 }) {
    this.size = size; this.seed = EVENTS ? 1 + (Math.random() * 1e6 | 0) : 0; this.n = 0; this.busy = new Map(); this.jobs = 0; // how often each area has been used lately
    this.store = store; this.now = now; this.min = botsPerTeam; this.players = new Map(); this.next = 1;
    this.shiftEnd = now() + SHIFT; this.onBreak = false; this.flash = null; this.flashAt = now() + 35;
    this.tricks = ATTACKS ? new Attacks(this) : null; // ATTACKS
    this.scoreDirty = true; this.lastScores = 0; this.balance();
  }
  get humans() { let n = 0; for (const p of this.players.values()) if (!p.bot) n++; return n; }
  all(m) { const s = JSON.stringify(m); for (const p of this.players.values()) if (p.send) p.send(s); }
  one(p, m) { if (p.send) p.send(JSON.stringify(m)); }
  roster() { this.all({ k: 'roster', p: [...this.players.values()].map(p => [p.id, p.name, p.team, p.bot ? 1 : 0, p.veh, p.gear || {}]) }); }
  count(team, bots) { let n = 0; for (const p of this.players.values()) if (p.team === team && !!p.bot === bots) n++; return n; }

  balance() { // every company fields the same number of riders; bots fill the gaps
    const hum = TEAMS.map(t => this.count(t.id, false)), want = Math.min(8, Math.max(this.min, ...hum)); // a full lobby has no need of bots
    for (const t of TEAMS) {
      let bots = [...this.players.values()].filter(p => p.bot && p.team === t.id);
      while (bots.length && bots.length + hum[t.id] > want) { const b = bots.pop(); this.leaveFlash(b); this.players.delete(b.id); }
      while (bots.length + hum[t.id] < want) { const b = this.make({ team: t.id, bot: true, name: this.botName(), veh: (Math.random() * 3) | 0, gear: Math.random() < .55 ? { paint: GEAR[(Math.random() * 5) | 0].id, hat: GEAR[5 + (Math.random() * 6 | 0)].id } : {} }); b.skill = 20 + Math.random() * 7; bots.push(b); }
    }
    this.scoreDirty = true;
  }
  botName() { const used = new Set([...this.players.values()].map(p => p.name)); return BOT_NAMES.map(n => n + ' (bot)').find(n => !used.has(n)) || 'Bot ' + this.next; }
  make(o) {
    const s = spawnPoint(), p = { id: this.next++, x: s.x, z: s.z, h: s.h, v: 0, boost: 0, score: 0, done: 0, streak: 0, order: null, stage: 0, offers: null, budget: 30, last: this.now(), born: this.now(), cond: 100, stun: 0, emoteAt: 0, send: null, ...o };
    this.players.set(p.id, p); return p;
  }
  join(send, name, token, veh = 0, mobile = 0) {
    for (const q of this.players.values()) if (!q.bot && q.token === token) { this.one(q, { k: 'bye', why: 'You joined from another tab.' }); this.leave(q.id); }
    name = cleanName(name);
    let rec = this.store.get(token);
    const fresh = !rec; if (!rec) { const n = TEAMS.map(t => [this.count(t.id, false) + Math.random() * 0.5, t.id]).sort((a, b) => a[0] - b[0]); rec = this.store.hire(token, name, n[0][1]); }
    const p = this.make({ name, token, team: rec.team, send, life: rec.areas || [], gear: rec.gear?.on || {}, since: this.now(), dist: 0, pend: {}, veh: Math.max(0, Math.min(2, veh | 0)), mobile: mobile ? 1 : 0 });
    this.balance();
    this.one(p, { k: 'welcome', id: p.id, team: p.team, name, x: p.x, z: p.z, h: p.h, t: this.now(), total: rec.total, riders: this.humans, size: this.size, fresh: fresh ? 1 : 0, seed: this.seed, traps: this.tricks?.traps || [], end: this.shiftEnd, brk: this.onBreak, flash: this.flash });
    this.roster(); this.offer(p); this.one(p, { k: 'me', p: this.store.profile(p.token) }); return p.id;
  }
  leave(id) { const p = this.players.get(id); if (!p) return; this.flush(p); this.leaveFlash(p); this.players.delete(id); this.balance(); this.roster(); }
  leaveFlash(p) { if (this.flash && this.flash.by === p.id) { Object.assign(this.flash, { by: 0, px: r1(p.x), pz: r1(p.z) }); this.all({ k: 'flash', f: this.flash }); } }

  offer(p) {
    p.trail ||= []; p.areas ||= new Set(); const taken = new Set(), here = zoneAt(p.x, p.z), want = n => (taken.has(n) ? .02 : 1) * (n === here ? .15 : 1) * (p.trail.includes(n) ? .08 : 1) * (p.areas.has(n) ? .4 : 1.4) * (p.life && !p.life.includes(n) ? 2.5 : 1) / (1 + (this.busy.get(n) || 0) * .6);
    // always one drop in the north, one in the centre and one in the south; first comes the part of town this rider has seen least
    p.seen ||= [-.6, 0, 0]; const order = [0, 1, 2].sort((a, b) => p.seen[a] + (a === regionOf(here) ? .5 : 0) - p.seen[b] - (b === regionOf(here) ? .5 : 0) || Math.random() - .5);
    p.offers = order.map(region => { const o = makeOrder(p.x, p.z, { region, want }); taken.add(o.tz); taken.add(o.fz); o.fresh = p.areas.has(o.tz) ? 0 : 1; return o; });
    if (WEIRD_ORDERS && !p.bot && Math.random() < .6) { const o = p.offers[(Math.random() * 3) | 0], w = Object.keys(WEIRD); o.weird = w[(Math.random() * w.length) | 0]; o.food = WEIRD[o.weird].food; }
    p.order = null; p.stage = 0; p.loose = 0; p.autoAt = this.now() + 9;
    this.one(p, { k: 'offers', o: p.offers, at: p.autoAt });
  }
  accept(p, i) {
    if (!p.offers || !p.offers[i]) return;
    p.order = p.offers[i]; p.offers = null; for (const n of [p.order.fz, p.order.tz]) { this.busy.set(n, (this.busy.get(n) || 0) + 1); p.trail.push(n); } p.trail = p.trail.slice(-14); p.seen[p.order.region]++; if (++this.jobs % 20 === 0) for (const [n, v] of this.busy) this.busy.set(n, v * .6); p.stage = 1; this.one(p, { k: 'order', o: p.order, stage: 1 });
  }
  payout(p, base, on, what) {
    const surge = rainAt(this.now()) > 0 ? 1.5 : 1, mult = 1 + Math.min(p.streak, 10) * 0.1, pts = Math.round((base + on) * mult * surge);
    p.score += pts; p.done++; this.scoreDirty = true; if (!p.bot) this.mission(p, { earn: pts, flash: what.startsWith('Flash') ? 1 : 0 }); if (!p.bot) this.note(p, { jobs: 1, onTime: on > 0 ? 1 : 0, flash: what.startsWith('Flash') ? 1 : 0, streak: p.streak });
    if (!p.bot) { const total = this.store.add(p.token, p.name, p.team, pts); this.one(p, { k: 'paid', pts, tip: on, mult, surge, streak: p.streak, total, what }); }
    return pts;
  }

  message(id, m) {
    const p = this.players.get(id); if (!p || !m || typeof m !== 'object') return;
    const t = this.now();
    if (m.k === 's') {
      const { x, z, h, v } = m; if (![x, z, h, v].every(Number.isFinite)) return;
      p.budget = Math.min(44, p.budget + (t - p.last) * MAX_SPEED * 1.1); p.last = t;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > p.budget || wall(x, z) < -1.2) { if (t - (p.fixAt || 0) > 0.4) { p.fixAt = t; this.one(p, { k: 'fix', x: p.x, z: p.z }); } return; }
      p.budget -= d; p.dist += d; if (!p.run && !this.onBreak) this.watchLights(p, x, z, v, t); if (p.stage === 2 && Number.isFinite(m.c)) p.cond = Math.max(0, Math.min(p.cond, m.c)); p.x = x; p.z = z; p.h = h % (Math.PI * 2); p.v = Math.max(-20, Math.min(60, v)); p.boost = m.b ? 1 : 0;
      if (p.run) this.runStep(p, t);
    } else if (m.k === 'pick') this.accept(p, m.i | 0);
    else if (m.k === 'cancel') { if (p.order) { p.streak = 0; this.offer(p); } }
    else if (m.k === 'em') { if (t - p.emoteAt > 1.2) { p.emoteAt = t; this.all({ k: 'em', id: p.id, i: Math.max(0, Math.min(EMOTES.length - 1, m.i | 0)), horn: m.i === -1 ? 1 : 0 }); } }
    else if (m.k === 'ping') this.one(p, { k: 'pong', c: m.c, t });
    else if (m.k === 'board') this.one(p, { k: 'board', ...this.store.board(typeof m.day === 'string' ? m.day : null, p.token) });
    else if (m.k === 'me') { this.flush(p); this.one(p, { k: 'me', p: this.store.profile(p.token) }); }
    else if (m.k === 'knock') { const c = traffic[m.i | 0]; if (p.run || !c || ![4, 5, 7].includes(c.kind) || t < (p.knockAt || 0)) return; p.knockAt = t + .25; const n = v => Math.max(-30, Math.min(30, +v || 0)); for (const q of this.players.values()) if (q !== p && !q.bot && !q.run) this.one(q, { k: 'knock', i: m.i | 0, d: m.d < 0 ? -1 : 1, x: n(m.x), z: n(m.z) }); } // a bike, cycle or thela went over: everyone sees it
    else if (m.k === 'goat') p.loose = m.on ? 0 : t + 30;
    else if (m.k === 'buy' || m.k === 'equip') { const r = m.k === 'buy' ? this.store.buy(p.token, String(m.id), m.n | 0) : this.store.equip(p.token, String(m.slot), m.id ? String(m.id) : ''); p.gear = this.store.get(p.token).gear?.on || {}; this.one(p, { k: 'me', p: this.store.profile(p.token), why: r.why || '', did: r.ok ? m.k : '' }); if (r.ok) this.roster(); }
    else if (m.k === 'trick' && this.tricks) this.tricks.use(p, String(m.id), { buy: !!m.buy, to: m.to | 0 }); // ATTACKS
    else if (m.k === 'team') this.transfer(p, m.team | 0);
    else if (m.k === 'run') this.startRun(p, t);
    else if (m.k === 'fin') this.finishRun(p, t, m.ms);
    else if (m.k === 'quit' && p.run) { p.run = null; if (!this.onBreak) this.offer(p); }
  }

  // ---- career record: small notes are gathered here and written to the store now and then
  note(p, o) { for (const k in o) p.pend[k] = k === 'streak' ? Math.max(p.pend[k] || 0, o[k]) : (p.pend[k] || 0) + o[k]; }
  flush(p) { if (p.bot) return; const t = this.now(); this.store.track(p.token, { ...p.pend, secs: t - p.since, km: p.dist / 330 }); p.pend = {}; p.since = t; p.dist = 0; }
  transfer(p, team) { // change company: once a day, and this shift's score starts again
    const r = this.store.transfer(p.token, team); if (!r.ok) { this.one(p, { k: 'moved', why: r.why }); return; }
    this.leaveFlash(p); p.team = team; p.score = p.done = p.streak = 0; this.balance(); this.one(p, { k: 'moved', team, p: this.store.profile(p.token) }); this.roster(); if (!p.run && !this.onBreak) this.offer(p);
  }

  // ---- traffic police: crossing a stop line on red is a gamble
  clock(t) { return t - (this.shiftEnd - SHIFT - (this.onBreak ? BREAK : 0)); }
  watchLights(p, x, z, v, t) {
    if (v < 3 || t < (p.copAt || 0)) return;
    for (const q of signals) { if (Math.abs(q.x - x) > 45 || Math.abs(q.z - z) > 45) continue; for (const l of q.legs) { const s = Math.sin(l.h), c = Math.cos(l.h), f0 = (p.x - l.x) * s + (p.z - l.z) * c, f1 = (x - l.x) * s + (z - l.z) * c; if (f0 >= 0 || f1 < 0 || f1 > 6 || Math.abs((x - l.x) * c - (z - l.z) * s) > l.w / 2 + .5 || lightAt(q, l.g, this.clock(t)) !== 0) continue;
      p.copAt = t + 5; if (Math.random() >= CATCH_CHANCE) { this.one(p, { k: 'cop', caught: 0 }); return; }
      const paid = this.store.fine(p.token, FINE); p.score = Math.max(0, p.score - FINE); this.scoreDirty = true; this.note(p, { fines: 1 }); this.one(p, { k: 'cop', caught: 1, fine: FINE, paid }); this.one(p, { k: 'me', p: this.store.profile(p.token) }); return; } }
  }
  mission(p, e) { if (p.bot) return; for (const d of this.store.mission(p.token, e)) { const total = this.store.add(p.token, p.name, p.team, d.pay); p.score += d.pay; this.scoreDirty = true; if (!d.all) this.missions = (this.missions || 0) + 1; this.one(p, { k: 'mission', ...d, total }); } }

  // ---- today's run: a solo time trial, timed and checked here
  startRun(p, t) {
    this.leaveFlash(p); const day = this.store.today(), d = dailyRun(day);
    Object.assign(p, { offers: null, order: null, stage: 0, x: d.x, z: d.z, h: d.h, v: 0, budget: 20, last: t, run: { day, d, i: 0, go: t + 4, path: [], at: 0 } });
    this.one(p, { k: 'run', day, go: p.run.go, d, ghost: this.store.ghost(day) });
  }
  runStep(p, t) {
    const r = p.run, e = t - r.go; if (e < 0) return;
    if (e >= r.at && r.path.length < 1500) { r.path.push(Math.round(e * 100) / 100, r1(p.x), r1(p.z), Math.round(p.h * 100) / 100); r.at = e + 0.25; }
    const g = r.d.gates[r.i]; if (g && near(p, g.x, g.z, GATE + 2)) r.i++;
  }
  finishRun(p, t, ms) {
    const r = p.run; if (!r) return; p.run = null;
    if (r.i < r.d.gates.length) { this.one(p, { k: 'ran', bad: 1 }); if (!this.onBreak) this.offer(p); return; }
    const mine = (t - r.go) * 1000; ms = Number.isFinite(ms) && Math.abs(ms - mine) < 900 ? Math.round(ms) : Math.round(mine);
    const res = this.store.submit(r.day, p, ms, r.path); this.note(p, { runs: 1 }); this.mission(p, { run: 1 }); if (res.first) this.store.add(p.token, p.name, p.team, 100);
    this.one(p, { k: 'ran', ms, ...res }); if (res.rank === 1 && res.pb) this.all({ k: 'record', name: p.name, team: p.team, ms });
    if (!this.onBreak) this.offer(p);
  }

  progress(p, t) {
    if (this.onBreak || p.run) return;
    if (p.offers && t > p.autoAt) this.accept(p, 0);
    const o = p.order;
    if (o && p.stage === 1 && near(p, o.px, o.pz, REACH)) { p.stage = 2; p.cond = 100; p.due = t + o.limit; p.wp = null; this.one(p, { k: 'order', o, stage: 2, due: p.due }); }
    else if (o && p.stage === 2 && t > (p.loose || 0) && near(p, o.dx, o.dz, REACH)) {
      const left = p.due - t, on = left > 0;
      p.streak = on ? p.streak + 1 : 0;
      const fresh = !p.areas.has(o.tz); p.areas.add(o.tz); if (!p.bot) { const v = this.store.visit(p.token, o.tz); if (v) { p.life = v.all; this.one(p, { k: 'stamp', area: o.tz, n: v.all.length, of: AREAS.length, gift: v.gift }); if (v.gift) this.store.add(p.token, p.name, p.team, v.gift); } }
      const wb = o.weird ? Math.round(o.pay * (p.cond / 100 - .2)) : 0; this.mission(p, { drop: o.tz, region: o.region, weird: o.weird && p.cond > 0 ? 1 : 0, onTime: on, streak: p.streak, areas: p.areas.size });
      this.payout(p, wb + (fresh ? 20 : 0) + (on ? o.pay : Math.round(o.pay * 0.5)), on ? Math.round(o.pay * 0.6 * Math.min(1, left / o.limit)) : 0, (on ? (left > o.limit * 0.45 ? 'Early! Customer is suspicious' : 'On time') : 'Late. One star.') + (fresh ? ' · New area +₹20' : '') + (o.weird ? ` · ${WEIRD[o.weird].name} ${Math.round(p.cond)}% ${wb < 0 ? '−₹' + -wb : '+₹' + wb}` : ''));
      p.wp = null; this.offer(p);
    }
  }
  tickFlash(t) {
    if (this.onBreak) return;
    let f = this.flash;
    if (!f) { if (t > this.flashAt) { const o = makeOrder(0, 0, { region: (Math.random() * 3) | 0, anywhere: true }); this.flash = { px: o.px, pz: o.pz, dx: o.dx, dz: o.dz, from: o.from, fz: o.fz, tz: o.tz, by: 0, pay: 250, until: t + 200, safe: 0 }; this.all({ k: 'flash', f: this.flash, ev: 'new' }); } return; }
    if (t > f.until) { this.flash = null; this.flashAt = t + 30; this.all({ k: 'flash', f: null, ev: 'expired' }); return; }
    const c = this.players.get(f.by);
    if (!c) { for (const p of this.players.values()) if (!p.run && near(p, f.px, f.pz, REACH)) { f.by = p.id; f.safe = t + 3; p.wp = null; this.all({ k: 'flash', f, ev: 'grab' }); break; } return; }
    if (near(c, f.dx, f.dz, REACH)) { this.flash = null; this.flashAt = t + 40; c.wp = null; const s = c.streak; c.streak = 0; this.payout(c, f.pay, 0, 'Flash order delivered'); c.streak = s; this.all({ k: 'flash', f: null, ev: 'done', by: c.id }); return; }
    if (t > f.safe) for (const p of this.players.values()) if (p !== c && !p.run && p.team !== c.team && !p.bot && near(p, c.x, c.z, 5)) { f.by = p.id; f.safe = t + 4; c.wp = null; this.all({ k: 'flash', f, ev: 'steal', from: c.id }); break; }
  }
  botGoal(b) {
    const f = this.flash;
    if (f && f.by === b.id) return [f.dx, f.dz];
    if (f && !f.by && b.chase === undefined) b.chase = Math.random() < 0.3;
    if (!f) b.chase = undefined;
    if (f && !f.by && b.chase) return [f.px, f.pz];
    return b.order ? (b.stage === 1 ? [b.order.px, b.order.pz] : [b.order.dx, b.order.dz]) : null;
  }
  moveBot(b, dt) {
    if (!b.order && !b.offers) this.offer(b);
    if (b.offers) this.accept(b, (Math.random() * b.offers.length) | 0);
    const g = this.botGoal(b); if (!g) return; const key = g[0] + ',' + g[1];
    if (b.goal !== key || !b.wp) { b.goal = key; b.wp = findPath(b.x, b.z, g[0], g[1]); b.s = 0; }
    const sp = this.now() < (b.slow || 0) ? b.skill * .25 : b.skill; b.s += sp * dt; b.v = sp; const q = along(b.wp, b.s, {}), side = 2.6, tx = q.x + Math.cos(q.h) * side, tz = q.z - Math.sin(q.h) * side, k = Math.min(1, dt * 5);
    b.x += (tx - b.x) * k; b.z += (tz - b.z) * k; b.h = q.h;
    if (b.s >= b.wp.len) { b.x += (g[0] - b.x) * 0.3; b.z += (g[1] - b.z) * 0.3; b.v = 0; }
  }
  tick(dt) {
    const t = this.now();
    if (t > this.shiftEnd) {
      if (!this.onBreak) {
        this.onBreak = true; this.shiftEnd = t + BREAK; const s = this.scores(); for (const p of this.players.values()) if (!p.bot && p.done) { this.note(p, { shifts: 1, wins: s.teams[0].id === p.team ? 1 : 0 }); this.flush(p); }
        this.all({ k: 'over', next: this.shiftEnd, teams: s.teams, top: s.top });
      } else {
        this.onBreak = false; this.missions = 0; this.shiftEnd = t + SHIFT; if (EVENTS) this.seed = 1 + (Math.random() * 1e6 | 0); this.tricks?.clear(); // ATTACKS
        this.flash = null; this.flashAt = t + 35;
        for (const p of this.players.values()) { p.score = 0; p.done = 0; p.streak = 0; p.areas = new Set(); if (!p.bot) { if (!p.run) this.offer(p); } else { p.order = null; p.offers = null; p.wp = null; } }
        this.all({ k: 'start', end: this.shiftEnd, seed: this.seed }); this.scoreDirty = true;
      }
    }
    for (const p of this.players.values()) { if (p.bot && !this.onBreak) this.moveBot(p, dt); else if (p.bot) p.v = 0; this.progress(p, t); }
    this.tickFlash(t); if (!this.onBreak) this.tricks?.tick(t); // ATTACKS
    { // nearby riders every tick, the rest of the city twice a second: keeps 50 players light on mobile data
      const far = this.n++ % 7 === 0, L = []; for (const p of this.players.values()) if (!p.run) L.push([p, JSON.stringify([p.id, r1(p.x), r1(p.z), Math.round(p.h * 100) / 100, r1(p.v), (p.boost ? 1 : 0) | (p.stage === 2 ? 2 : 0) | (p.stage === 2 && p.order.weird ? (Object.keys(WEIRD).indexOf(p.order.weird) + 1) << 2 : 0) | (p.shield ? 32 : 0)])]);
      for (const q of this.players.values()) if (q.send && !q.run) { let s = ''; for (const [p, j] of L) if (p !== q && (far || Math.abs(p.x - q.x) + Math.abs(p.z - q.z) < 650)) s += (s ? ',' : '') + j; q.send('{"k":"snap","t":' + t.toFixed(3) + ',"p":[' + s + ']}'); }
    }
    if (this.n % 420 === 0) for (const p of this.players.values()) this.flush(p);
    if (this.scoreDirty && t - this.lastScores > 1) { this.scoreDirty = false; this.lastScores = t; this.all({ k: 'scores', ...this.scores() }); }
  }
  scores() {
    const teams = TEAMS.map(t => ({ id: t.id, pts: 0 })); for (const p of this.players.values()) teams[p.team].pts += p.score;
    for (const q of teams) { const n = [...this.players.values()].filter(p => p.team === q.id).length, big = Math.max(...TEAMS.map(t => this.count(t.id, true) + this.count(t.id, false))); if (n && n < big) q.pts = Math.round(q.pts * big / n); } // uneven companies are compared per rider
    return { teams: teams.sort((a, b) => b.pts - a.pts), top: [...this.players.values()].sort((a, b) => b.score - a.score).slice(0, 60).map(p => [p.id, p.name, p.team, p.score, p.done]) };
  }
}

const DAYS = 14, INDIA = 5.5 * 3600e3;
export class MemoryStore { // solo practice; also the base of the server's file store
  constructor() { this.riders = new Map(); this.teams = [0, 0, 0, 0]; this.runs = {}; }
  today() { return new Date(Date.now() + INDIA).toISOString().slice(0, 10); } // a new run at midnight in Mumbai
  get(t) { return this.riders.get(t) || null; }
  hire(t, name, team) { const r = { name, team, total: 0 }; if (ATTACKS) r.items = { kela: 2, nimbu: 1 }; // ATTACKS: a small welcome gift
    this.riders.set(t, r); this.changed?.(); return r; }
  // wallet: everything earned minus everything spent. Spending never lowers a rider's place on the leaderboard
  buy(t, id, n = 1) { const r = this.riders.get(t), g = gearOf(id), k = ATTACKS && TRICKS.find(q => q.id === id), it = g || k; if (!r) return { why: 'Ride one shift first.' }; if (!it) return { why: 'Not for sale.' }; const own = r.gear ||= { own: [], on: {} }; if (g && own.own.includes(id)) return { why: 'You already have it.' }; if (k && (r.items?.[id] || 0) >= 9) return { why: 'You can carry 9 at most.' }; n = k ? Math.max(1, Math.min(n | 0 || 1, 9 - (r.items?.[id] || 0))) : 1; if (r.total - (r.spent || 0) < it.price * n) return { why: 'Not enough rupees. Deliver something!' };
    r.spent = (r.spent || 0) + it.price * n; if (g) { own.own.push(id); own.on[g.slot] = id; } else (r.items ||= {})[id] = (r.items[id] || 0) + n; this.changed?.(); return { ok: 1 }; }
  equip(t, slot, id) { const r = this.riders.get(t), g = id && gearOf(id); if (!r || !['paint', 'hat', 'horn'].includes(slot) || id && (!g || g.slot !== slot || !r.gear?.own.includes(id))) return { why: 'You do not own that.' }; r.gear ||= { own: [], on: {} }; if (id) r.gear.on[slot] = id; else delete r.gear.on[slot]; this.changed?.(); return { ok: 1 }; }
  spend(t, id) { const r = this.riders.get(t); if (!r?.items?.[id]) return false; r.items[id]--; this.changed?.(); return true; }
  fine(t, n) { const r = this.riders.get(t); if (!r) return 0; const q = Math.min(n, Math.max(0, r.total - (r.spent || 0))); r.spent = (r.spent || 0) + q; this.changed?.(); return q; }
  mission(t, e) { const r = this.riders.get(t), d = this.today(), out = []; if (!r) return out; if (r.mis?.d !== d) r.mis = { d, v: [0, 0, 0] }; const done0 = r.mdone || 0; missionsFor(d).forEach((m, i) => { const was = r.mis.v[i], inc = m.f(e); if (!inc || was >= m.n) return; r.mis.v[i] = Math.min(m.n, m.max ? Math.max(was, inc) : was + inc); this.changed?.(); if (r.mis.v[i] >= m.n) { r.mdone = done0 + out.length + 1; out.push({ text: m.text, pay: MISSION_PAY }); } }); if (out.length && missionsFor(d).every((m, i) => r.mis.v[i] >= m.n)) { r.mfull = (r.mfull || 0) + 1; out.push({ text: 'All three missions done', pay: ALL_PAY, all: 1 }); } return out; }
  // the whole city's leaderboard: every rider of every lobby, by money and by missions. Sorted lists are reused for 3 seconds
  world(t) {
    const day = this.today(), now = Date.now(); if (!this.top || now - this.top.at > 3000) { const all = [...this.riders].filter(q => q[1].total > 0 || q[1].mdone), M = missionsFor(day), firms = TEAMS.map(t => ({ id: t.id, pts: this.teams[t.id], riders: 0, missions: 0 })); let today = 0; for (const [, r] of all) { firms[r.team].riders++; firms[r.team].missions += r.mdone || 0; if (r.mis?.d === day) today += M.filter((m, i) => r.mis.v[i] >= m.n).length; }
      const cash = (a, b) => b[1].total - a[1].total, jobs = (a, b) => (b[1].mdone || 0) - (a[1].mdone || 0) || cash(a, b); this.top = { at: now, count: all.length, today, firms: firms.sort((a, b) => b.pts - a.pts), riders: all.slice().sort(cash).slice(0, 50), missions: all.filter(q => q[1].mdone).sort(jobs).slice(0, 50) }; }
    const T = this.top, me = this.riders.get(t), row = ([k, r], i) => ({ id: k, rank: i + 1, name: r.name, team: r.team, total: r.total, missions: r.mdone || 0, full: r.mfull || 0, you: k === t ? 1 : 0 }), out = { count: T.count, today: T.today, firms: T.firms, riders: T.riders.map(row), missions: T.missions.map(row) };
    if (me) for (const [k, better] of [['riders', r => r.total > me.total], ['missions', r => (r.mdone || 0) > (me.mdone || 0) || (r.mdone || 0) === (me.mdone || 0) && r.total > me.total]]) if (!out[k].some(r => r.you) && (k === 'riders' ? me.total : me.mdone)) { let n = 0; for (const r of this.riders.values()) if (better(r)) n++; out[k].push(row([t, me], n)); } // your own row, however far down
    return out;
  }
  day(r) { const d = this.today(); r.days ||= {}; const h = r.days[d] ||= { e: 0, j: 0, s: 0, km: 0 }; for (const k of Object.keys(r.days).sort().slice(0, -30)) delete r.days[k]; return h; }
  track(t, o) { const r = this.riders.get(t); if (!r) return; const s = r.stats ||= {}, h = this.day(r); for (const k in o) s[k] = k === 'streak' ? Math.max(s[k] || 0, o[k]) : Math.round(((s[k] || 0) + o[k]) * 100) / 100; h.j += o.jobs || 0; h.s = Math.round(h.s + (o.secs || 0)); h.km = Math.round((h.km + (o.km || 0)) * 100) / 100; this.changed?.(); }
  visit(t, n) { const r = this.riders.get(t); if (!r || (r.areas ||= []).includes(n)) return null; r.areas.push(n); this.changed?.(); return { all: r.areas, gift: r.areas.length === AREAS.length ? 5000 : r.areas.length % 10 === 0 ? 500 : 0 }; } // Mumbai Darshan passport
  transfer(t, team) { const r = this.riders.get(t); if (!r) return { why: 'Ride one shift first.' }; if (!TEAMS[team]) return { why: 'No such company.' }; if (r.team === team) return { why: 'You already work there.' }; if (r.moved === this.today()) return { why: 'You already changed company today. Try again tomorrow.' }; r.team = team; r.moved = this.today(); this.changed?.(); return { ok: 1 }; }
  profile(t) { const r = this.riders.get(t); if (!r) return null; const best = Object.entries(this.runs).filter(([, d]) => d.rows[t]).map(([d, q]) => [d, q.rows[t][2], 1 + Object.values(q.rows).filter(z => z[2] < q.rows[t][2]).length]); const up = [...this.riders.values()].filter(q => q.total > r.total).length; return { name: r.name, team: r.team, total: r.total, rank: up + 1, stats: r.stats || {}, days: r.days || {}, areas: r.areas || [], regions: REGIONS, runs: best.sort().reverse(), canMove: r.moved !== this.today(), wallet: r.total - (r.spent || 0), gear: r.gear || { own: [], on: {} }, items: r.items || {}, missions: missionsFor(this.today()).map((m, i) => ({ text: m.text, n: m.n, v: r.mis?.d === this.today() ? r.mis.v[i] : 0 })) }; }
  add(t, name, team, pts) { const r = this.riders.get(t) || this.hire(t, name, team); r.name = name; r.total += pts; this.day(r).e += pts; this.teams[team] += pts; this.changed?.(); return r.total; }
  submit(day, p, ms, path) {
    const d = this.runs[day] ||= { rows: {}, ghost: null }, old = d.rows[p.token], pb = !old || ms < old[2];
    if (pb) d.rows[p.token] = [p.name, p.team, ms, p.mobile || 0];
    if (!d.ghost || ms < d.ghost.ms) d.ghost = { ms, name: p.name, team: p.team, veh: p.veh, path };
    for (const k of Object.keys(this.runs).sort().slice(0, -DAYS)) delete this.runs[k];
    this.changed?.(); const best = d.rows[p.token][2], all = Object.values(d.rows);
    return { pb, first: !old, best, rank: 1 + all.filter(r => r[2] < best).length, of: all.length, path: pb ? path : undefined };
  }
  ghost(day) { return this.runs[day]?.ghost || null; }
  board(day, token) {
    const days = [...new Set([this.today(), ...Object.keys(this.runs)])].sort().reverse(), d = days.includes(day) ? day : days[0], rows = Object.entries(this.runs[d]?.rows || {}).sort((a, b) => a[1][2] - b[1][2]).map(([t, r]) => [...r, t === token ? 1 : 0]);
    return { riders: [...this.riders].filter(r => r[1].total > 0).sort((a, b) => b[1].total - a[1].total).slice(0, 50).map(([t, r]) => [r.name, r.team, r.total, t === token ? 1 : 0]), teams: this.teams.map((p, i) => [i, p]).sort((a, b) => b[1] - a[1]), day: d, days, run: rows.filter((r, i) => i < 100 || r[4]) };
  }
}
