// The Creta of Worli: how he looks, sounds and hits. How he drives is in shared/creta.js.
import * as T from './vendor/three.js';
import * as M from './shared/map.js';
import { Kit, WHEELS } from './ride.js';
import { dress, FX } from './look.js';
import { makeBrain } from './shared/creta.js';

const INK = '#15171d', BODY = '#f4f6f8', GLASS = '#1a222c', side = f => { for (const s of [-1, 1]) f(s); };
function model() { // a tall, square-shouldered SUV, facing +z
  const b = new Kit(1); b.fx = { [BODY]: FX.paint, [GLASS]: FX.glass, '#fff6c8': FX.lamp, '#ff2a2a': FX.tail };
  b.loft([[-2.16, 0, .9, .78, .2], [-2.08, 0, .92, .89, .36], [-1.6, 0, .94, .94, .42], [0, 0, .93, .95, .43], [1.5, 0, .92, .94, .41], [2.05, 0, .88, .88, .33], [2.17, 0, .86, .76, .2]], BODY, { n: 20, k: 6 });
  b.loft([[-1.98, 0, 1.3, .74, .05], [-1.7, 0, 1.5, .78, .26], [-.5, 0, 1.55, .8, .32], [.35, 0, 1.52, .78, .28], [1.05, 0, 1.28, .76, .04]], GLASS, { n: 16, k: 5 });
  b.loft([[-1.86, 0, 1.81, .62, .02], [-1.6, 0, 1.85, .73, .055], [-.4, 0, 1.88, .75, .06], [.28, 0, 1.84, .72, .05], [.46, 0, 1.79, .62, .02]], INK, { n: 16, k: 4 });
  b.box(0, .48, 0, 1.84, .2, 4.2, INK);
  side(s => {
    b.limb([s * .76, 1.27, 1.0], [s * .69, 1.8, .36], .045, .04, BODY, false); b.limb([s * .8, 1.28, -.35], [s * .73, 1.83, -.35], .04, .04, INK, false); b.limb([s * .78, 1.3, -1.9], [s * .7, 1.82, -1.6], .07, .05, BODY, false);
    b.limb([s * .62, 1.95, .2], [s * .62, 1.95, -1.5], .028, .028, '#cfd6e0'); // roof rails
    for (const z of [1.34, -1.32]) b.geo(new T.CylinderGeometry(1, 1, 1, 18), INK, s * .93, .5, z, .56, .07, .56, 0, 0, Math.PI / 2); // black arches
    b.box(s * .95, .58, 0, .04, .16, 2, INK); for (const z of [.55, -.55]) b.box(s * .965, 1.06, z, .02, .035, .18, '#cfd6e0');
    b.limb([s * .82, 1.3, .8], [s * 1.04, 1.36, .78], .025, .025, INK, false); b.ball(s * 1.08, 1.39, .78, .12, BODY, .085, .06);
    b.rb(s * .66, .84, 2.12, .26, .2, .1, .04, '#fff6c8', 0, 0, 0, 3); b.box(s * .74, 1.06, -2.13, .24, .1, .06, '#ff2a2a'); b.box(s * .84, .82, -2.1, .07, .34, .08, '#ff2a2a');
  });
  b.box(0, 1.08, 2.1, 1.6, .045, .06, '#fff6c8'); b.box(0, 1.08, -2.15, 1.5, .04, .05, '#ff2a2a'); // light bars right across
  b.rb(0, .8, 2.13, .98, .36, .08, .04, INK, 0, 0, 0, 3); for (let i = 0; i < 3; i++) for (let k = -3; k <= 3; k++) b.box(k * .13, .68 + i * .1, 2.18, .07, .05, .02, '#59606e');
  b.rb(0, .46, 2.1, 1.7, .14, .16, .05, '#cfd6e0', 0, 0, 0, 3); b.rb(0, .5, -2.1, 1.7, .14, .16, .05, '#cfd6e0', 0, 0, 0, 3); for (const z of [2.2, -2.19]) b.box(0, .56, z, .5, .12, .02, '#ffffff');
  for (let i = 0; i < 5; i++) b.ball(-.3 + i * .15, .98, 2.17, .045, i % 2 ? '#ff8f1f' : '#ffcf1f'); // a small garland, for luck
  return b.build();
}
const LINES = {
  hit: ['“Side me chala!”', '“Dent ka paisa kaun dega?”', '“Tu jaanta nahi mera baap kaun hai!”', '“Yeh Worli hai, beta!”'],
  spotted: ['“Worli mein delivery? MERE Worli mein?”', '“Oye! Scooter!”', '“Parcel ke saath tu bhi jayega!”'],
};
const any = l => l[Math.random() * l.length | 0];

export function makeCreta({ scene, me, S, feed, big, puff, tone, label, confetti, crash, SFX, low, rad, top }) {
  const c = makeBrain(), mat = dress(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'body'), g = new T.Group(); let built = false, wheels = [], beat = 0, say = null, sayT = 0, rest = 0;
  g.visible = false; scene.add(g);
  const build = () => { built = true; const m = new T.Mesh(model(), mat), W = WHEELS[0](); m.castShadow = !low; g.add(m); for (const z of [1.34, -1.32]) side(s => { const w = new T.Mesh(W, mat); w.scale.set(.28, .46, .46); w.position.set(s * .84, .46, z); g.add(w); wheels.push(w); }); };
  const bubbles = {}, shout = (short, l) => { if (say) g.remove(say); say = bubbles[short] ||= label(short, '#fff6df'); say.position.y = 3.4; g.add(say); sayT = 2.6; feed(any(l)); };
  const horn = () => { tone(392, .7, 'square', .1); tone(494, .7, 'square', .08); }, rev = () => { for (let i = 0; i < 3; i++) tone(70, .34, 'sawtooth', .2, i * .36, 210); };
  const END = { escaped: ['You lost him!', 'He is stuck behind a BEST bus'], left: ['You left Worli', 'He does not cross the Naka'], delivered: ['Delivered!', 'He cannot touch you now'], satisfied: ['He is bored of you', 'The Creta has somewhere to be'] };
  return {
    get car() { return c.mode === 'off' || S.run ? null : c; }, get hunting() { return ['rev', 'chase', 'gloat'].includes(c.mode); }, clear() { c.reset(); g.visible = false; },
    tick(dt, lt, on) {
      if (S.run || S.brk || S.mode !== 'live') { if (c.mode !== 'off') c.reset(); g.visible = false; return; }
      if (!on && this.hunting) return; // a menu is open: he waits
      const ev = c.tick(dt, lt, me, S.order, top()); if (c.mode === 'off') { g.visible = false; return; } if (!built) build();
      if (ev === 'spotted') { big('CRETA!', 'You have a Worli delivery. He does not like that. RUN!'); shout('OYE!', LINES.spotted); rev(); horn(); } else if (ev) { big(...END[ev]); if (ev === 'escaped' || ev === 'delivered') { me.chai = 1; confetti(me.x, me.z); SFX.cash(); feed('Survived the Creta. Chai refilled'); } }
      const k = c.touch(me, rad()); if (k) { me.x += k.nx * k.by; me.z += k.nz * k.by; const ran = k.close > 7 && c.v > 9 && c.hit(lt); crash(k.nx, k.nz, .34, '', k.vx, k.vz);
        if (ran) { me.kx = Math.sin(c.h) * 13 + k.nx * 4; me.kz = Math.cos(c.h) * 13 + k.nz * 4; me.vx *= .2; me.vz *= .2; me.spin = (Math.random() < .5 ? -1 : 1) * 3.2; me.air = 8; me.stun = 1.3; SFX.hit(); horn(); if (say) { g.remove(say); say = null; } feed(any(LINES.hit)); big(['Run over!', 'Again?!', 'Flattened!'][c.hits - 1] || 'Run over!', c.hits < 3 ? 'Get up! He is coming back' : 'That was the last one'); for (let i = 0; i < 16; i++) puff(me.x, 1.2, me.z, (Math.random() - .5) * 14, 4 + Math.random() * 6, (Math.random() - .5) * 14, .3, .8, i % 2 ? '#ffd257' : '#ffffff', 14, 0); }
        M.collide(me, rad()); }
      g.visible = Math.hypot(c.x - me.x, c.z - me.z) < 320; g.position.set(c.x, 0, c.z); g.rotation.y = c.h; g.rotation.z = c.mode === 'rev' ? Math.sin(lt * 60) * .012 : 0; for (const w of wheels) w.rotation.x += c.v / .46 * dt;
      if (sayT > 0 && (sayT -= dt) <= 0 && say) { g.remove(say); say = null; }
      if (c.mode === 'chase') { beat -= dt; if (beat <= 0) { beat = .16 + Math.min(.5, c.d / 120); tone(c.d < 22 ? 98 : 82, .09, 'sawtooth', Math.max(.04, .2 - c.d / 500), 0, 60); } rest -= dt; if (rest <= 0 && c.d < 30) { rest = 3.5; horn(); } if (c.v > 14 && Math.random() < dt * 26) puff(c.x - Math.sin(c.h) * 2.2, .3, c.z - Math.cos(c.h) * 2.2, 0, 1.4, 0, .5, .6, '#dfe5ee'); }
    },
  };
}
