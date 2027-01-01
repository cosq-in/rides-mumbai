// Lets simulated riders meet the Creta of Worli: node tools/creta.mjs
import assert from 'node:assert'; import * as M from '../public/shared/map.js'; import { makeBrain, TUNE, inWorli } from '../public/shared/creta.js';
const spots = M.AREAS.filter(n => /^Worli/.test(n)).flatMap(n => M.byArea[n]), DT = 1 / 60;
// style: 'still' stops dead when spotted, 'ride' goes to the drop, 'boost' also drinks chai, 'flee' runs straight out of Worli
function meet(seed, style, tz = 'Worli Naka') {
  const r = M.rng(seed), c = makeBrain(r), pick = a => a[r() * a.length | 0], far = M.doors.filter(d => { const q = Math.hypot(d.x - 500, d.z - 3000); return q > 380 && q < 620; }), a = pick(far), b = pick(spots), out = pick(far), order = { tz, dx: b.x, dz: b.z }, me = { x: a.x, z: a.z, vx: 0, vz: 0 }; let p = M.findPath(a.x, a.z, b.x, b.z), s = 0, v = 0, stun = 0, chai = 1, seen = 0, hits = 0, end = '', worst = 0, cur = order; const o = {};
  for (let i = 0, t = 0; i < 150 * 60; i++, t += DT) {
    const hunted = ['rev', 'chase', 'gloat'].includes(c.mode), boost = style === 'boost' && hunted && chai > 0; if (boost) chai -= DT * .3; stun = Math.max(0, stun - DT); M.along(p, s + 8, o); const bend = Math.abs(Math.atan2(Math.sin(o.h - (me.h ?? o.h)), Math.cos(o.h - (me.h ?? o.h))));
    const top = stun || style === 'still' && seen ? 0 : (style !== 'still' && !seen ? 26 : 31) * (1 - Math.min(.5, bend * .6)) + (boost ? 12 : 0); v += Math.max(-40 * DT, Math.min(20 * DT, top - v)); s += v * DT; M.along(p, s, o); me.vx = (o.x - me.x) / DT; me.vz = (o.z - me.z) / DT; me.x = o.x; me.z = o.z; me.h = o.h;
    if (s >= p.len - 2 && p.len > 20) { if (cur && style !== 'flee') cur = null; else if (!seen) { const q = pick(spots); p = M.findPath(me.x, me.z, q.x, q.z); s = 0; } }
    const ev = c.tick(DT, t, me, cur, 33); if (ev === 'spotted') { seen++; assert(inWorli(c.x, c.z), 'only starts in Worli'); if (style === 'flee') { p = M.findPath(me.x, me.z, out.x, out.z); s = 0; } } else if (ev) end = ev;
    assert(Number.isFinite(c.x + c.z + c.h + c.v)); if (c.mode !== 'off') worst = Math.min(worst, M.wall(c.x, c.z));
    const k = c.touch(me, 1); if (k && k.close > 7 && c.v > 9 && c.hit(t)) { hits++; stun = 1.3; v = 0; } if (end && i > 0 && c.mode === 'off') break; if (!cur && !hunted) break;
  }
  return { seen, hits, end, worst };
}
const N = 60, run = (style, tz) => { const q = Array.from({ length: N }, (_, i) => meet(i + 1, style, tz)), e = {}; for (const r of q) if (r.seen) e[r.end || 'none'] = (e[r.end || 'none'] || 0) + 1; const s = q.filter(r => r.seen); console.log(`${style.padEnd(5)} ${tz || 'Worli Naka'}: met ${s.length}/${N}, hits each ${(s.reduce((n, r) => n + r.hits, 0) / (s.length || 1)).toFixed(2)}, untouched ${s.filter(r => !r.hits).length}, ends ${JSON.stringify(e)}`); assert(q.every(r => r.seen <= 1 && r.hits <= TUNE.hits && r.worst > -1.5), 'once per order, at most three hits, never inside a wall'); return { q, s, e }; };
assert(run('ride', 'Colaba').s.length === 0, 'leaves other deliveries alone');
const still = run('still'); assert(still.s.length > N * .8 && still.s.every(r => r.hits === TUNE.hits), 'a rider who stops is run over three times');
const ride = run('ride'), boost = run('boost'), flee = run('flee'); assert(ride.s.length > N * .6, 'most riders meet him'); assert(ride.s.every(r => r.end) && flee.s.every(r => r.end), 'every chase ends');
assert(boost.s.filter(r => !r.hits).length >= ride.s.filter(r => !r.hits).length, 'chai helps'); console.log('the Creta behaves');
