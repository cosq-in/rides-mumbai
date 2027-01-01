// ATTACKS, rules side. To remove: set ATTACKS to false in settings.js (or delete this file, ../attacks.js and the lines marked ATTACKS).
import { wall } from './map.js';
export const REACH = 80, PIGEON_REACH = 170, WAIT = 4; // how far you can throw, how far pigeons fly, seconds between two tricks
export const TRICKS = [
  { id: 'kela', name: 'Banana peel', price: 40, how: 'Flies to the nearest rival. They spin out.', short: 'Banana' }, { id: 'tel', name: 'Oil spill', price: 80, how: 'A big slippery patch in front of the nearest rival.', short: 'Oil' }, { id: 'kabutar', name: 'Pigeon attack', price: 120, how: 'Pigeons cover the nearest rival’s screen.', short: 'Pigeon' },
  { id: 'cow', name: 'Holy cow', price: 150, how: 'A cow sits down behind you for 30 seconds.', short: 'Cow' }, { id: 'nimbu', name: 'Nimbu-mirchi', price: 100, how: 'Protects you from the next trick.', short: 'Shield' }];
const LIFE = { kela: 45, tel: 30, cow: 30 }, SIZE = { kela: 2.3, tel: 5 };
export class Attacks {
  constructor(room) { this.room = room; this.traps = []; this.next = 1; this.botAt = room.now() + 60; }
  safe(p, t) { return p.run || t < (p.calm || 0) || t - p.born < 45; } // new riders and people just hit are left alone
  // the rival a trick is aimed at: the one marked on the player's screen if there is one, otherwise the nearest
  aim(p, reach, to, t) { let best = null, bd = reach; for (const q of this.room.players.values()) { if (q === p || q.team === p.team || q.run) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (q.id === to && d < reach + 25) return q; if (d < bd && !this.safe(q, t)) { bd = d; best = q; } } return best; }
  use(p, id, { free, buy, to } = {}) {
    const r = this.room, t = r.now(), k = TRICKS.find(q => q.id === id), no = why => r.one(p, { k: 'trick', no: why }); if (!k || p.run || r.onBreak) return; if (t < (p.trickAt || 0)) return no('Wait a moment.');
    if (id === 'nimbu' && p.shield) return no('You are already protected.');
    const throws = id === 'kela' || id === 'tel', rival = throws || id === 'kabutar' ? this.aim(p, throws ? REACH : PIGEON_REACH, free ? 0 : to, t) : null, name = rival?.name.replace(' (bot)', '');
    if (id === 'kabutar' && !rival) return no('No rival close enough.'); if (rival && this.safe(rival, t)) return no(`${name} is safe for a few seconds. Try again soon.`);
    if (!free && !r.store.spend(p.token, id)) { if (!buy) return no('You have none left.'); const b = r.store.buy(p.token, id); if (!b.ok) return no(b.why); r.store.spend(p.token, id); r.one(p, { k: 'trick', bought: id }); } // none left: buy one and use it straight away
    p.trickAt = t + WAIT; if (!p.bot) { r.one(p, { k: 'me', p: r.store.profile(p.token) }); r.one(p, { k: 'trick', used: id, to: rival ? rival.id : 0 }); }
    if (id === 'nimbu') { p.shield = 1; r.all({ k: 'trick', kind: id, id: p.id, on: 1 }); return; }
    if (id === 'kabutar') return this.hit(rival, p, id, t);
    // thrown things land on the road just in front of the rival; with nobody near, they drop behind you
    let x = p.x - Math.sin(p.h) * (id === 'tel' ? 8 : 5), z = p.z - Math.cos(p.h) * (id === 'tel' ? 8 : 5); if (rival) { const v = Math.max(0, rival.v || 0); for (const k of [v * 1.1 + 2, v * .5, 0]) { x = rival.x + Math.sin(rival.h) * k; z = rival.z + Math.cos(rival.h) * k; if (wall(x, z) > 0) break; } }
    const r1 = n => Math.round(n * 10) / 10, q = { n: this.next++, kind: id, x: r1(x), z: r1(z), h: Math.round(p.h * 100) / 100, team: p.team, by: p.id, until: t + LIFE[id] }; if (rival) Object.assign(q, { fx: r1(p.x), fz: r1(p.z), at: t + .7, big: 1 });
    const mine = this.traps.filter(w => w.by === p.id); if (mine.length >= 3) this.drop(mine[0]); this.traps.push(q); r.all({ k: 'trap', q });
  }
  drop(q) { this.traps = this.traps.filter(w => w !== q); this.room.all({ k: 'trap', gone: q.n }); }
  hit(v, from, kind, t) { v.calm = t + 9; const r = this.room; if (v.shield) { v.shield = 0; r.all({ k: 'trick', kind: 'nimbu', id: v.id, on: 0, from: from?.id || 0 }); return; } if (v.bot) v.slow = t + 3.5; r.all({ k: 'trick', kind, id: v.id, from: from?.id || 0, hit: 1 }); }
  tick(t) {
    const r = this.room; for (const q of [...this.traps]) { if (t > q.until) { this.drop(q); continue; } if (q.kind === 'cow' || t < q.at) continue; for (const p of r.players.values()) if (p.team !== q.team && !this.safe(p, t) && (p.x - q.x) ** 2 + (p.z - q.z) ** 2 < (SIZE[q.kind] + (q.big ? 1.2 : 0)) ** 2) { this.hit(p, r.players.get(q.by), q.kind, t); if (q.kind === 'kela') { this.drop(q); break; } } }
    if (t > this.botAt) { this.botAt = t + 30 + Math.random() * 30; const L = [...r.players.values()], h = L.filter(p => !p.bot && !this.safe(p, t)), v = h[(Math.random() * h.length) | 0]; if (v) { const b = L.find(p => p.bot && p.team !== v.team && Math.hypot(p.x - v.x, p.z - v.z) < 130); if (b) this.use(b, Math.random() < .7 ? 'kela' : 'tel', { free: true }); } }
  }
  clear() { for (const q of [...this.traps]) this.drop(q); }
}
