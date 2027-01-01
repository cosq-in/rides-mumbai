// Pedestrians: they walk the footpaths, cross the road lane by lane when there is a gap, and jump clear of riders.
import * as T from './vendor/three.js';
import { dress } from './look.js';
import * as M from './shared/map.js';
import { Kit } from './ride.js';

const SKIN = ['#b9774a', '#8d5533', '#d29a6a', '#a5683f', '#c58a5c'], TOP = ['#ff5d73', '#ffcf1f', '#1fa9d6', '#ffffff', '#ff8f4e', '#7ddc6f', '#b388ff', '#ff6fae', '#17a398', '#f2efe9'], LEG = ['#2f4f8a', '#3a3f4d', '#7a6a4a', '#5a3f7a', '#f2efe9', '#8a3040', '#1d2029'];
const [SKINS, TOPS, LEGS] = [SKIN, TOP, LEG].map(a => a.map(c => new T.Color(c))), V3 = T.Vector3, q0 = new T.Quaternion(), e0 = new T.Euler(), one = new V3(1, 1, 1), hide = new T.Matrix4().makeScale(0, 0, 0);
export function makePeople(scene, low) {
  const N = low ? 46 : 110, mat = dress(new T.MeshLambertMaterial({ vertexColors: true }), 'body'), mk = (f, n) => { const b = new Kit(1); f(b); const m = new T.InstancedMesh(b.build(), mat, n); m.frustumCulled = false; m.castShadow = !low && f.length > 0; for (let i = 0; i < n; i++) { m.setMatrixAt(i, hide); m.setColorAt(i, new T.Color(1, 1, 1)); } scene.add(m); return m; }, W = '#ffffff';
  const face = b => { b.ball(0, .2, 0, .19, W, .22, .2); b.ball(0, .18, .2, .03, W, .04, .035); b.limb([0, -.1, 0], [0, .06, 0], .075, .075, W); }, eyes = b => { for (const s of [-1, 1]) { b.ball(s * .07, .23, .178, .026, '#1a1210', .03, .014); b.box(s * .07, .275, .182, .07, .015, .02, '#15100e'); } };
  const P = {
    man: mk(b => { b.rb(0, 1.2, 0, .5, .66, .3, .12, W, 0, 0, 0, 3); b.box(0, 1, .152, .02, .4, .01, '#8a8a96'); }, N), lady: mk(b => { b.rb(0, 1.24, 0, .42, .58, .27, .11, W, 0, 0, 0, 3); b.geo(new T.CylinderGeometry(.21, .33, .62, 9), W, 0, .74, 0); b.geo(new T.BoxGeometry(.12, .95, .03), '#ffe9a8', .06, 1.14, .155, 1, 1, 1, 0, 0, .32); }, N),
    skin: mk(face, N), hairM: mk(b => { eyes(b); b.ball(0, .275, -.03, .2, '#17110f', .165, .2); b.box(0, .13, .19, .1, .02, .02, '#17110f'); }, N), hairF: mk(b => { eyes(b); b.ball(0, .265, -.035, .205, '#17110f', .185, .205); b.ball(0, .2, -.23, .1, '#17110f'); b.ball(.08, .26, -.24, .05, '#ff8f1f'); b.ball(0, .3, .185, .014, '#e5322d'); }, N),
    leg: mk(b => { b.limb([0, 0, 0], [0, -.72, 0], .1, .07, W); b.rb(0, -.79, .06, .13, .1, .28, .04, '#2b2433', 0, 0, 0, 3); }, N * 2), arm: mk(b => { b.limb([0, 0, 0], [0, -.32, 0], .075, .06, W); b.limb([0, -.32, 0], [0, -.58, .03], .05, .042, '#d8a07a'); b.ball(0, -.63, .035, .055, '#d8a07a'); }, N * 2),
    bag: mk(b => { b.rb(0, -.86, .03, .3, .34, .14, .05, W, 0, 0, 0, 3); b.limb([-.08, -.7, .03], [0, -.6, .03], .012, .012, '#1d2029', false); b.limb([.08, -.7, .03], [0, -.6, .03], .012, .012, '#1d2029', false); }, N), brolly: mk(b => { b.geo(new T.ConeGeometry(.85, .34, 9, 1, true), W, 0, 2.42, .1); b.geo(new T.ConeGeometry(.85, .34, 9, 1, true).scale(-1, 1, 1), '#c9ccd6', 0, 2.415, .1); b.limb([0, 1.3, .22], [0, 2.55, .1], .015, .015, '#1d2029', false); }, N) };
  const pp = Array.from({ length: N }, () => ({ on: false })), o = {}, size = new V3(), root = new T.Matrix4(), loc = new T.Matrix4(), out = new T.Matrix4(), pos = new V3(), pick = a => a[Math.random() * a.length | 0];
  function spawn(p, i, me, first) {
    for (let k = 0; k < 14; k++) {
      const a = Math.random() * 6.283, d = first ? 15 + Math.random() * 120 : 70 + Math.random() * (low ? 60 : 90), s = M.snap(me.x + Math.sin(a) * d, me.z + Math.cos(a) * d), e = M.edges[s.e]; if (e.t === 'S' || e.len < 50) continue; M.along(e, s.s, o); if (!first && Math.hypot(o.x - me.x, o.z - me.z) < 55) continue;
      Object.assign(p, { on: true, e, s: Math.max(6, Math.min(e.len - 6, s.s + (Math.random() - .5) * 20)), side: Math.random() < .5 ? 1 : -1, dir: Math.random() < .5 ? 1 : -1, v: 1.5 + Math.random() * 1.3, off: 2.1 + Math.random() * 1.5, mode: 'walk', next: Math.random() * 7, ph: Math.random() * 9, lady: Math.random() < .48, size: .92 + Math.random() * .16, wait: 0, jx: 0, jz: 0, fall: 0, h: 0, carry: Math.random() < .4, idle: Math.random() < .12 ? 5 + Math.random() * 12 : 0 }); p.lat = p.side * (e.w / 2 + p.off);
      place(p); if (M.wall(p.x, p.z) < .4 || !M.clsAt(p.x, p.z)) { p.off = 1.6; p.lat = p.side * (e.w / 2 + 1.6); place(p); if (M.wall(p.x, p.z) < .4) continue; }
      p.top = pick(TOPS); p.legs = pick(LEGS); p.skin = pick(SKINS); p.bagC = pick(TOPS); p.brol = pick(TOPS); return;
    }
    p.on = false;
  }
  function place(p) { M.along(p.e, p.s, o); p.rh = o.h; p.x = o.x + Math.cos(o.h) * p.lat + p.jx; p.z = o.z - Math.sin(o.h) * p.lat + p.jz; }
  // would a car sweep over this spot within the next moment?
  const danger = (x, z, cars, sec) => { for (const c of cars) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx) + Math.abs(dz) > 60) continue; const f = dx * Math.sin(c.h) + dz * Math.cos(c.h), r = Math.abs(dx * Math.cos(c.h) - dz * Math.sin(c.h)); if (r < c.w + .75 && f > -c.l - .8 && f < c.l + 1.2 + c.v * sec) return true; } return false; };
  const add = (m, c, at = root) => { const i = m.count++; m.setMatrixAt(i, at); if (c) m.setColorAt(i, c); }, set = (m, c, x, y, rx = 0, rz = 0) => { loc.compose(pos.set(x, y, 0), q0.setFromEuler(e0.set(rx, 0, rz, 'XYZ')), one); add(m, c, out.multiplyMatrices(root, loc)); };
  let started = false;
  function update(dt, t, me, cars, wet, solo, onHit, seen) {
    if (!started || (me.warp && me.warp !== started)) { started = me.warp || true; pp.forEach((p, i) => { p.on = false; spawn(p, i, me, true); }); }
    const spd = Math.hypot(me.vx, me.vz); for (const k in P) P[k].count = 0;
    for (let i = 0; i < N; i++) {
      const p = pp[i]; if (!p.on) { if (Math.random() < .2) spawn(p, i, me); if (!p.on) continue; }
      let move = 0, hand = 0; const hw = p.e.w / 2; p.ph += dt; p.next -= dt;
      if (p.fall > 0) { p.fall -= dt; p.jx += p.kx * dt; p.jz += p.kz * dt; p.kx *= Math.exp(-dt * 3); p.kz *= Math.exp(-dt * 3); }
      else if (p.leap > 0) { p.leap -= dt; p.jx += p.kx * dt; p.jz += p.kz * dt; move = 3; }
      else if (p.idle > 0) p.idle -= dt;
      else if (p.mode === 'walk') {
        const n = p.s + p.dir * p.v * dt; M.along(p.e, n, o); const lx = o.x + Math.cos(o.h) * p.lat, lz = o.z - Math.sin(o.h) * p.lat, mouth = M.clsAt(lx, lz) === M.ROAD; if (n < 5 || n > p.e.len - 5) p.dir *= -1; else if (M.wall(lx, lz) < .3) { p.dir *= -1; } else if (!(mouth && danger(lx, lz, cars, 1))) { p.s = n; move = p.v; }
        p.h = o.h + (p.dir > 0 ? 0 : Math.PI);
        if (p.next < 0) { p.next = 5 + Math.random() * 10; const zebra = p.s < 24 || p.s > p.e.len - 24 || M.bumps.some(b => b.e === p.e && Math.abs(b.s + 5 - p.s) < 12); M.along(p.e, p.s, o); const far = M.wall(o.x - Math.cos(o.h) * p.lat, o.z + Math.sin(o.h) * p.lat) > .5; if (far && Math.random() < (zebra ? .85 : .42)) { p.mode = 'cross'; p.to = -p.side; p.wait = 0; } }
      } else { // crossing: advance to the next strip only when it is clear, and wait between lanes with a hand up
        const step = p.to * 1.25, cx = Math.cos(p.rh), sz = -Math.sin(p.rh), inRoad = Math.abs(p.lat) < hw + .3, sec = inRoad ? .75 : 1.3; p.h = Math.atan2(cx * p.to, sz * p.to);
        const ahead = Math.abs(p.lat + step) < hw + .4 && danger(p.x + cx * step, p.z + sz * step, cars, sec);
        if (!ahead) { p.lat += p.to * (inRoad ? 3.5 : 2) * dt; move = 3; p.wait = 0; } else { p.wait += dt; hand = inRoad ? 1 : 0; if (inRoad && danger(p.x, p.z, cars, .45) && !danger(p.x - cx * p.to * 1.6, p.z - sz * p.to * 1.6, cars, .5)) { p.lat -= p.to * 4.5 * dt; move = 3; } if (!inRoad && p.wait > 9) { p.mode = 'walk'; p.next = 8; } }
        if (p.lat * p.to > hw + p.off) { p.side = p.to; p.mode = 'walk'; p.next = 8 + Math.random() * 12; p.dir = Math.random() < .5 ? 1 : -1; }
      }
      if (!p.leap || p.leap <= 0) if (!(p.fall > 0)) { p.jx *= Math.exp(-dt * 1.4); p.jz *= Math.exp(-dt * 1.4); }
      place(p); const dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
      if (d > (low ? 175 : 230)) { p.on = false; }
      if (solo !== 2 && !(p.fall > 0)) { // see the rider coming and jump; a real bump only knocks them on their bottom
        if (spd > 7 && !(p.leap > 0) && d < 26) { const ux = me.vx / spd, uz = me.vz / spd, f = dx * ux + dz * uz, r = dx * uz - dz * ux; if (f > 0 && f < spd * .62 && Math.abs(r) < 1.9) { const s = r >= 0 ? 1 : -1, k = M.wall(p.x + uz * s * 2.4, p.z - ux * s * 2.4) > .3 ? s : -s; p.leap = .36; p.kx = uz * k * 7.5; p.kz = -ux * k * 7.5; } }
        if (d < me.rad + .35 && me.y < 1) { if (spd > 5) { p.fall = 1.7; p.leap = 0; p.kx = me.vx * .35 + dx * 3; p.kz = me.vz * .35 + dz * 3; onHit(p); } else { const k = (me.rad + .36 - d) / (d || 1); p.jx += dx * k; p.jz += dz * k; } }
      }
      if (!seen(p.x, p.z)) continue; // the camera is looking elsewhere
      const cl = M.clsAt(p.x, p.z), gy = cl === M.ROAD || cl === M.RAIL ? 0 : .3, sw = move ? Math.sin(p.ph * (move > 2.5 ? 12 : 7.4)) * (move > 2.5 ? .75 : .5) : 0, hop = p.leap > 0 ? Math.sin(p.leap / .36 * Math.PI) * .55 : 0, down = p.fall > 0 ? Math.min(1, (1.7 - p.fall) * 5, p.fall * 2.5) : 0; p.hh = p.hh ?? p.h; p.hh += Math.atan2(Math.sin(p.h - p.hh), Math.cos(p.h - p.hh)) * Math.min(1, dt * 8);
      root.compose(pos.set(p.x, gy + hop - down * .62 + Math.abs(sw) * .04, p.z), q0.setFromEuler(e0.set(-down * .5, p.hh, 0, 'YXZ')), size.setScalar(p.size));
      const F = p.lady, up = down > .1 ? 1 : 0, wave = up ? 2.6 : hop ? 2.4 : 0, x = F ? .25 : .3, holds = wet > .1 && !up, k = F ? .6 : 1;
      add(F ? P.lady : P.man, p.top); set(P.skin, p.skin, 0, 1.6); set(F ? P.hairF : P.hairM, null, 0, 1.6); set(P.leg, p.legs, -.12, .85, up ? -1.45 * down : sw * k); set(P.leg, p.legs, .12, .85, up ? -1.35 * down : -sw * k);
      set(P.arm, p.top, -x, 1.45, holds ? -1.1 : wave ? -wave : -sw * .8, -.1); set(P.arm, p.top, x, 1.45, wave ? -wave : hand ? -1.5 : p.carry ? sw * .15 : sw * .8, .1); if (p.carry && !up) set(P.bag, p.bagC, x + .03, 1.45, hand ? -1.5 : sw * .15, .05); if (holds) add(P.brolly, p.brol);
    }
    for (const k in P) { P[k].visible = P[k].count > 0; if (P[k].count) { P[k].instanceMatrix.needsUpdate = P[k].instanceColor.needsUpdate = true; } }
  }
  return { update, pp };
}
