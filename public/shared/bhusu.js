// How Bhusu thinks. No graphics in here, so tools/bhusu.mjs can test it.
// Bump into cows ten times and the tenth one falls over, turns red, shakes, grows and becomes Bhusu, who runs after you.
import * as M from './map.js';
export const TUNE = {
  cows: 10,       // how many cow bumps wake him
  run: .84,       // his running speed, as a share of your normal top speed
  charge: 7,      // when he charges: how much faster than your top speed he is (chai boost still beats him)
  every: 6,       // seconds between charges
  burst: 3,       // how long a charge lasts
  bumps: 3,       // belly bumps before he is too tired to go on
  time: 75,       // seconds he keeps going while you have an order
  idle: 40,       // the same when you have none
};
export const STEPS = [['fall', 1], ['red', 1.9], ['grow', 1.5], ['morph', 1], ['roar', 1.1]]; // the change, and how long each part takes
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clear = (a, b) => { const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d / 2.5); for (let i = 1; i < n; i++) if (M.wall(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n) < 1.2) return false; return true; };

export function makeBrain() {
  const c = { mode: 'off', x: 0, z: 0, h: 0, v: 0, t: 0, n: 0, hits: 0, k: 0, charging: false }; let at = 0, path = null, pathAt = 0, had = false, clock = 0, next = 0, stuck = 0, safe = 0, done = 0; const o = {};
  const end = why => { c.mode = 'leave'; c.t = 0; c.charging = false; return why; };
  // a cow was bumped. Returns how many so far; on the last one the change begins
  c.cow = w => { if (c.mode !== 'off') return 0; if (++c.n < TUNE.cows) return c.n; Object.assign(c, { mode: STEPS[0][0], x: w.x, z: w.z, h: w.h, v: 0, t: 0, k: 0, hits: 0, charging: false }); at = 0; path = null; had = false; clock = stuck = 0; next = TUNE.every * .6; return c.n; };
  // me: the rider { x, z, vx, vz }, order: the current order or null, top: the rider's normal top speed. Returns what just happened, or ''.
  c.tick = (dt, t, me, order, top) => {
    if (c.mode === 'off') return ''; c.t += dt; const dx = me.x - c.x, dz = me.z - c.z, d = c.d = Math.hypot(dx, dz);
    if (at < STEPS.length) { const s = STEPS[at]; c.k = Math.min(1, c.t / s[1]); if (s[0] === 'roar') c.h += Math.max(-5 * dt, Math.min(5 * dt, wrap(Math.atan2(dx, dz) - c.h))); if (c.t < s[1]) return ''; c.t = c.k = 0; c.mode = STEPS[++at]?.[0] || 'chase'; return c.mode; }
    if (c.mode === 'leave') { c.v *= Math.exp(-dt * 4); if (c.t > 4) { c.mode = 'off'; c.n = 0; return 'gone'; } return ''; }
    clock += dt; if (had && !order) return end('delivered'); had = !!order;
    if (c.mode === 'laugh') { c.v *= Math.exp(-dt * 5); if (c.hits >= TUNE.bumps) return c.t > 1.4 ? end('tired') : ''; if (c.t > 2.6) { c.mode = 'chase'; c.t = 0; } return ''; }
    if (clock > (order ? TUNE.time : TUNE.idle)) return end('escaped');
    if (c.charging ? clock > next : clock > next && d < 34) { c.charging = !c.charging; next = clock + (c.charging ? TUNE.burst : TUNE.every); if (c.charging) { steer(dt, t, me, d, top); return 'charge'; } }
    steer(dt, t, me, d, top); return '';
  };
  function steer(dt, t, me, d, top) {
    let tx, tz; if (d < 40 && clear(c, me)) { const lead = Math.min(.35, d / 80); tx = me.x + me.vx * lead; tz = me.z + me.vz * lead; path = null; } else { if (!path || t > pathAt) { pathAt = t + .5; done = 0; path = M.findPath(c.x, c.z, me.x, me.z); } done += c.v * dt; M.along(path, Math.min(path.len, done + Math.max(5, c.v * .2)), o); tx = o.x; tz = o.z; }
    const e = wrap(Math.atan2(tx - c.x, tz - c.z) - c.h), r = c.charging ? 2 : 4.2; c.h += Math.max(-r * dt, Math.min(r * dt, e)); // he cannot turn well while charging: step aside
    const want = (c.charging ? top + TUNE.charge : top * TUNE.run + Math.max(0, Math.min(11, (d - 12) * .3)) + Math.max(0, Math.min(30, (d - 50) * .5))) * Math.max(.25, Math.cos(Math.min(1.45, Math.abs(e)))); c.v += Math.max(-40 * dt, Math.min(22 * dt, want - c.v));
    c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; if (M.collide(c, 1.1)) c.v *= Math.exp(-dt * 4);
    stuck = c.v < 3 && d > 6 ? stuck + dt : 0; if (stuck > 1.5) { stuck = 0; const q = M.snap(c.x, c.z); M.along(M.edges[q.e], q.s, o); c.x = o.x; c.z = o.z; path = null; }
  }
  // is the rider (radius r) touching him? Gives how to push them out
  c.touch = (me, r) => { if (c.mode === 'off') return null; const dx = me.x - c.x, dz = me.z - c.z, d = Math.hypot(dx, dz) || .01, R = 1.35 + r; return d < R ? { nx: dx / d, nz: dz / d, by: R - d } : null; };
  c.hit = t => { if (c.mode !== 'chase' || t < safe) return false; safe = t + 2.5; c.hits++; c.mode = 'laugh'; c.t = 0; c.charging = false; next = clock + TUNE.every * .7; return true; };
  c.reset = () => { c.mode = 'off'; c.n = 0; };
  return c;
}
