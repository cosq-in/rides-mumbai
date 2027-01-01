// How the Creta of Worli thinks. No graphics in here, so tools/creta.mjs can test it.
// He cruises Worli. Ride past him with a delivery for Worli and he comes after you, once per order.
import * as M from './map.js';
export const TUNE = {
  see: 26,        // how close you must pass to set him off
  rev: 1.2,       // seconds of revving before he goes: your head start
  over: 3,        // how much faster than your normal top speed he is (chai boost still beats him)
  turn: 1.9,      // how sharply he can turn; lower makes corners a better escape
  time: 32,       // seconds until he gives up
  lose: 150,      // get this far away and he has lost you
  hits: 3,        // then he is satisfied
};
export const inWorli = (x, z) => /^Worli/.test(M.zoneAt(x, z));
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clear = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 2.5); for (let i = 1; i < n; i++) if (M.wall(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n) < 1.3) return false; return true; };
const SPOTS = M.AREAS.filter(n => /^Worli/.test(n)).flatMap(n => M.byArea[n]), MID = SPOTS.reduce((m, s) => ({ x: m.x + s.x / SPOTS.length, z: m.z + s.z / SPOTS.length }), { x: 0, z: 0 });

export function makeBrain(rand = Math.random) {
  const c = { mode: 'off', x: 0, z: 0, h: 0, v: 0, hits: 0, t: 0, order: null }; let path = null, pathAt = 0, done = null, away = 0, stuck = 0, safe = 0, goal = null, wide = 0, laid = null; const o = {};
  const spot = (p, near) => { let b = null, bd = 1e9; for (let i = 0; i < 24; i++) { const s = SPOTS[rand() * SPOTS.length | 0], d = Math.hypot(s.x - p.x, s.z - p.z); if (d < near) continue; if (d < bd) { bd = d; b = s; } } return b; };
  const onWay = (p, q) => { const l = M.findPath(p.x, p.z, q.dx, q.dz); for (let s = 80; s < l.len - 25; s += 8) { M.along(l, s, o); if (inWorli(o.x, o.z) && Math.hypot(o.x - p.x, o.z - p.z) > 75) return { x: o.x, z: o.z, h: o.h + Math.PI }; } return null; }; // the first stretch of Worli on the rider's route, facing them
  function steer(dt, tx, tz, top) { const e = wrap(Math.atan2(tx - c.x, tz - c.z) - c.h), r = TUNE.turn * (1.25 - .5 * Math.min(1, c.v / 45)); c.h += Math.max(-r * dt, Math.min(r * dt, e)); const want = top * Math.max(.3, Math.cos(Math.min(1.4, Math.abs(e)))); c.v += Math.max(-46 * dt, Math.min(24 * dt, want - c.v)); roll(dt); }
  function roll(dt) { c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; if (M.collide(c, 1.25)) c.v *= Math.exp(-dt * 5); }
  function follow(dt, t, to, top) { if (!path || t > pathAt) { pathAt = t + .5; path = M.findPath(c.x, c.z, to.x, to.z); } const s = M.snap(c.x, c.z); M.along(path, Math.max(7, c.v * .38) + (s.d > 6 ? 0 : 2), o); const side = top < 15 ? 2.6 : 0; steer(dt, o.x + Math.cos(o.h) * side, o.z - Math.sin(o.h) * side, top); }
  const end = why => { c.mode = 'leave'; c.t = 0; done = c.order; c.order = null; path = null; goal = null; return why; };
  // me: the rider { x, z, vx, vz }, order: the current order or null, top: the rider's normal top speed. Returns what just happened, or ''.
  c.tick = (dt, t, me, order, top) => {
    const d = Math.hypot(me.x - c.x, me.z - c.z), hot = order && order !== done && /^Worli/.test(order.tz) ? order : null; c.t += dt; c.d = d;
    if (c.mode === 'off') { if (Math.hypot(me.x - MID.x, me.z - MID.z) > 380) return ''; const w = hot && onWay(me, hot); if (w) { Object.assign(c, { mode: 'cruise', v: 0, t: 0, hits: 0, ...w }); laid = hot; path = goal = null; return ''; } const s = spot(me, 75); if (!s) return ''; const q = M.snap(s.x, s.z); M.along(M.edges[q.e], q.s, o); Object.assign(c, { mode: 'cruise', x: o.x, z: o.z, h: o.h, v: 0, t: 0, hits: 0 }); path = goal = null; return ''; }
    if (c.mode === 'cruise') {
      if (d > 430) { c.mode = 'off'; return ''; }
      if (hot && d < TUNE.see && inWorli(c.x, c.z)) { Object.assign(c, { mode: 'rev', t: 0, order: hot, hits: 0 }); away = stuck = wide = 0; return 'spotted'; }
      if (hot && laid !== hot && d > 170) { laid = hot; const w = onWay(me, hot); if (w && Math.hypot(w.x - me.x, w.z - me.z) > 75) { Object.assign(c, w); c.v = 0; path = null; } } // too far off to be seen: wait on their route instead
      if (hot && Math.hypot(me.x - MID.x, me.z - MID.z) < 300) goal = me; else if (!goal || goal === me || Math.hypot(goal.x - c.x, goal.z - c.z) < 16) goal = spot(c, 60) || MID; // with a Worli order on board he happens to come your way
      if (goal === me && d > 60 && !inWorli(me.x, me.z) && inWorli(c.x, c.z) && !inWorli(c.x + Math.sin(c.h) * 14, c.z + Math.cos(c.h) * 14)) { c.v *= Math.exp(-dt * 4); return ''; } // waits at the edge of Worli
      follow(dt, t, goal, 11); return '';
    }
    if (c.mode === 'leave') { goal ||= spot(me, 120) || MID; follow(dt, t, goal, 22); if (c.t > 5 && d > 60 || c.t > 20) { c.mode = d > 60 ? 'off' : 'cruise'; goal = path = null; } return ''; }
    if (order !== c.order) return end('delivered');
    if (c.mode === 'rev') { c.v *= Math.exp(-dt * 6); c.h += Math.max(-2.6 * dt, Math.min(2.6 * dt, wrap(Math.atan2(me.x - c.x, me.z - c.z) - c.h))); if (c.t > TUNE.rev) { c.mode = 'chase'; c.t = 0; path = null; } return ''; }
    if (c.mode === 'gloat') { c.v *= Math.exp(-dt * 2.2); roll(dt); if (c.hits >= TUNE.hits) return c.t > 1.2 ? end('satisfied') : ''; if (c.t > 2.6) { c.mode = 'chase'; c.t = c.left; path = null; } return ''; }
    if (c.t > TUNE.time || d > TUNE.lose) return end('escaped');
    away = inWorli(me.x, me.z) ? 0 : away + dt; if (away > 3) return end('left');
    const lead = Math.min(.5, d / 70), aim = { x: me.x + me.vx * lead, z: me.z + me.vz * lead }; const off = Math.abs(wrap(Math.atan2(me.x - c.x, me.z - c.z) - c.h)); if (wide > 0) { wide -= dt; if (d > 24) wide = 0; } else if (d < 15 && off > 1.1) wide = 1.3;
    if (wide > 0) { path = null; steer(dt, c.x + Math.sin(c.h) * 9, c.z + Math.cos(c.h) * 9, 24); } // you are inside his turning circle: he swings out and comes round again
    else if (d < 45 && clear(c, me)) { path = null; steer(dt, aim.x, aim.z, top + TUNE.over); } else follow(dt, t, me, top + TUNE.over);
    stuck = c.v < 4 ? stuck + dt : 0; if (stuck > 1.5) { stuck = 0; const q = M.snap(c.x, c.z); M.along(M.edges[q.e], q.s, o); c.x = o.x; c.z = o.z; path = M.findPath(c.x, c.z, me.x, me.z); pathAt = t + .5; M.along(path, 6, o); c.h = Math.atan2(o.x - c.x, o.z - c.z); }
    return '';
  };
  // is the rider (radius r) touching the car? Gives how to push them out, and whether they were run over
  c.touch = (me, r) => { if (c.mode === 'off') return null; const s = Math.sin(c.h), k = Math.cos(c.h), dx = me.x - c.x, dz = me.z - c.z, f = dx * s + dz * k, q = dx * k - dz * s, pf = 2.2 + r - Math.abs(f), pq = .95 + r * .75 - Math.abs(q); if (pf <= 0 || pq <= 0) return null; const side = pq < pf, i = Math.sign(side ? q : f) || 1, nx = side ? k * i : s * i, nz = side ? -s * i : k * i; return { nx, nz, by: side ? pq : pf, vx: s * c.v, vz: k * c.v, close: (s * c.v - me.vx) * nx + (k * c.v - me.vz) * nz }; };
  c.hit = t => { if (c.mode !== 'chase' || t < safe) return false; safe = t + 2.5; c.hits++; c.left = c.t; c.mode = 'gloat'; c.t = 0; return true; };
  c.reset = () => { c.mode = 'off'; c.order = done = path = goal = laid = null; };
  return c;
}
