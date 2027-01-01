// How Tarzan thinks. No graphics in here, so tools/tarzan.mjs can test it.
// He turns up now and then, runs after you, and if you stop he does the 6 7 and tells you about his favourite chicken news. Harmless.
import * as M from './map.js';
export const TUNE = {
  first: [35, 60],   // seconds of riding before he turns up, picked at random between these
  again: [90, 160],  // and after each visit
  time: 45,          // seconds he runs before giving up
  stop: 3,           // slower than this counts as stopping
  six: 3,            // seconds of 6 7 before he talks
  line: 2.8,         // seconds for each thing he says
  ask: 2.2,          // then she walks up and asks; seconds before the jacket comes off
  off: 1.1,          // seconds to throw it
  laps: 7,           // seconds he runs around her
  round: 2.1,        // how wide his circles are
};
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export function makeBrain(lines, rand = Math.random) {
  const between = ([a, b]) => a + rand() * (b - a), c = { mode: 'off', x: 0, z: 0, h: 0, v: 0, t: 0, d: 0, line: -1, girl: { on: false, x: 0, z: 0, h: 0, v: 0 }, wait: between(TUNE.first) }; let path = null, pathAt = 0, done = 0, run = 0, still = 0, stuck = 0, sx = 0, sz = 0, ang = 0, gx = 0, gz = 0, ix = 0, iz = 0; const o = {}, g = c.girl;
  const go = m => { c.mode = m; c.t = 0; path = null; return m; };
  function move(dt, t, x, z, top) { const d = Math.hypot(x - c.x, z - c.z); let tx = x, tz = z; if (d > 14) { if (!path || t > pathAt) { pathAt = t + .5; done = 0; path = M.findPath(c.x, c.z, x, z); } done += c.v * dt; M.along(path, Math.min(path.len, done + Math.max(4, c.v * .2)), o); tx = o.x; tz = o.z; } else path = null;
    const e = wrap(Math.atan2(tx - c.x, tz - c.z) - c.h); c.h += Math.max(-7 * dt, Math.min(7 * dt, e)); c.v += Math.max(-40 * dt, Math.min(26 * dt, Math.min(top, d * 3) * Math.max(.15, Math.cos(Math.min(1.5, Math.abs(e)))) - c.v)); c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; M.collide(c, .7);
    stuck = c.v < 2 && d > 9 ? stuck + dt : 0; if (stuck > 1.5) { stuck = 0; const q = M.snap(c.x, c.z); M.along(M.edges[q.e], q.s, o); c.x = o.x; c.z = o.z; path = null; } }
  const open = (ax, az, bx, bz) => { for (let i = 0; i <= 8; i++) if (M.wall(ax + (bx - ax) * i / 8, az + (bz - az) * i / 8) < 1) return false; return true; };
  // where she stands: beside him with room to run around her. And where she walks in from
  function enter(me) { let best = -1; for (const a of [-1.1, -.7, -1.5, 1.1, .7, 0, 1.6, 2.4, -2.4, 3.1]) { const h = me.h + a, x = c.x + Math.sin(h) * 3.4, z = c.z + Math.cos(h) * 3.4, q = Math.min(M.wall(x, z), 4) + Math.min(5, Math.hypot(x - me.x, z - me.z)) * .5 - Math.abs(a + 1.1) * .25; if (q > best) { best = q; gx = x; gz = z; } }
    let far = 0; ix = gx; iz = gz; for (let i = 0; i < 12; i++) for (const r of [6, 9, 13]) { const a = i * .5236, x = gx + Math.sin(a) * r, z = gz + Math.cos(a) * r; if (r > far && Math.hypot(x - me.x, z - me.z) > 5 && open(gx, gz, x, z)) { far = r; ix = x; iz = z; } }
    Object.assign(g, { on: true, x: ix, z: iz, h: Math.atan2(gx - ix, gz - iz), v: 0 }); return go('enter'); }
  const walk = (dt, x, z, v) => { const d = Math.hypot(x - g.x, z - g.z); g.v = d < .15 ? 0 : Math.min(v, d * 4); if (g.v) { g.h += wrap(Math.atan2(x - g.x, z - g.z) - g.h) * Math.min(1, dt * 8); const s = Math.min(d, g.v * dt); g.x += (x - g.x) / d * s; g.z += (z - g.z) / d * s; } return d; }, face = (w, x, z, dt) => { w.h += wrap(Math.atan2(x - w.x, z - w.z) - w.h) * Math.min(1, dt * 9); };
  // put him on the road behind the rider, out of sight
  c.start = me => { for (let i = 0; i < 12; i++) { const a = me.h + Math.PI + (rand() - .5) * (1 + i * .3), r = 28 + rand() * 12, q = M.snap(me.x + Math.sin(a) * r, me.z + Math.cos(a) * r); M.along(M.edges[q.e], q.s, o); const d = Math.hypot(o.x - me.x, o.z - me.z); if (d < 16 || d > 70 || M.wall(o.x, o.z) < 1) continue; c.x = o.x; c.z = o.z; c.h = Math.atan2(me.x - c.x, me.z - c.z); c.v = 8; c.d = d; c.line = -1; run = still = stuck = 0; return go('chase'); } c.wait = 5; return ''; };
  // me: the rider { x, z, vx, vz, h }, free: false while somebody else is already after them. Returns what just happened, or ''.
  c.tick = (dt, t, me, free, top) => {
    const sp = Math.hypot(me.vx, me.vz), d = c.d = Math.hypot(me.x - c.x, me.z - c.z); c.t += dt;
    if (c.mode === 'off') { if (free && sp > 8) c.wait -= dt; return c.wait <= 0 && free ? c.start(me) : ''; }
    if (c.mode === 'bye') { if (g.on) walk(dt, ix, iz, 4); c.v += (7 - c.v) * Math.min(1, dt * 3); c.h += dt * (c.t < .6 ? 4 : 0); c.x += Math.sin(c.h) * c.v * dt; c.z += Math.cos(c.h) * c.v * dt; if (M.collide(c, .7)) c.h += 1; if (c.t > 4) { c.mode = 'off'; g.on = false; c.wait = between(TUNE.again); return 'gone'; } return ''; }
    if (!free) return go('bye') && 'scared';
    if (g.on) { // the scene plays on even if the rider leaves
      if (d > 90) return go('bye') && 'over'; if (c.mode === 'enter') { c.v = 0; face(c, g.x, g.z, dt); const q = walk(dt, gx, gz, 4.2); return q < .2 || c.t > 6 ? go('ask') : ''; }
      g.v = 0; if (c.mode !== 'laps') { c.v = 0; face(c, g.x, g.z, dt); face(g, c.x, c.z, dt); if (c.mode === 'ask') return c.t > TUNE.ask ? go('throw') : ''; if (c.t <= TUNE.off) return ''; ang = Math.atan2(c.x - g.x, c.z - g.z); return go('laps'); }
      const r = Math.max(TUNE.round, Math.hypot(c.x - g.x, c.z - g.z) - dt * 3); c.v = Math.min(9, c.v + dt * 14); ang += c.v / r * dt; c.x = g.x + Math.sin(ang) * r; c.z = g.z + Math.cos(ang) * r; c.h = ang + Math.PI / 2; face(g, me.x, me.z, dt); return c.t > TUNE.laps ? go('bye') && 'over' : '';
    }
    if (c.mode === 'chase') {
      run += dt; if (run > TUNE.time) return go('bye') && 'tired'; still = sp < TUNE.stop ? still + dt : 0; move(dt, t, me.x, me.z, d < 7 ? sp : Math.min(top + 14, top * .8 + Math.max(0, d - 10) * .5));
      if (still > .5 && d < 34) { sx = me.x + Math.sin(me.h) * 5.5 - Math.cos(me.h) * 1.6; sz = me.z + Math.cos(me.h) * 5.5 + Math.sin(me.h) * 1.6; return go('come'); } return '';
    }
    if (sp > 7) { still = 0; const cut = c.mode !== 'come'; go('chase'); return cut ? 'rude' : ''; } // you rode off while he was talking: he comes after you and carries on where he stopped
    if (c.mode === 'come') { move(dt, t, sx, sz, 15); const q = Math.hypot(sx - c.x, sz - c.z); if (q < .8 || c.t > 3 && d < 12 || c.t > 7) { go('six'); return 'six'; } return ''; }
    c.v = 0; c.h += wrap(Math.atan2(me.x - c.x, me.z - c.z) - c.h) * Math.min(1, dt * 9);
    if (c.mode === 'six') { if (c.t < TUNE.six) return ''; c.mode = 'talk'; c.t = TUNE.line; }
    if (c.t >= TUNE.line) { c.t = 0; if (c.line + 1 >= lines) return enter(me) && 'told'; c.line++; return 'say'; } return '';
  };
  c.reset = () => { c.mode = 'off'; g.on = false; c.wait = between(TUNE.first); };
  return c;
}
