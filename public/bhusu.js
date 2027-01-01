// Bhusu: the cow that has had enough. How he looks, sounds and bumps. How he runs is in shared/bhusu.js.
import * as T from './vendor/three.js';
import * as M from './shared/map.js';
import { Kit } from './ride.js';
import { dress } from './look.js';
import { cowKit } from './beasts.js';
import { makeBrain, TUNE } from './shared/bhusu.js';

const SKIN = '#b06a42', SHADE = '#94552f', HAIR = '#17110f', VEST = '#fff6ea', SHORTS = '#2f5fc4', side = f => { for (const s of [-1, 1]) f(s); }, kit = f => { const b = new Kit(0); f(b); return b.build(); };
// facing +z, hips at y = 1. Arms and legs are separate so that he can run
const BODY = b => {
  b.ball(0, 1.12, -.02, .5, SHORTS, .3, .42); b.box(0, 1.28, 0, .96, .05, .8, '#ffcf1f');
  b.ball(0, 1.52, .2, .6, VEST, .5, .6); b.ball(0, 1.32, .3, .5, SKIN, .3, .5); b.ball(0, 1.3, .8, .045, SHADE, .05, .03); // a proud belly that the vest does not quite cover
  b.ball(0, 2.02, -.04, .66, VEST, .42, .4); side(s => { b.ball(s * .27, 2.08, .27, .29, VEST, .22, .15); b.ball(s * .62, 2.24, -.03, .31, SKIN, .29, .3); b.ball(s * .3, 2.38, -.06, .3, SKIN, .17, .22); b.limb([s * .3, 2.02, .36], [s * .33, 2.46, .1], .075, .07, VEST); });
  b.cyl(0, 2.48, .01, .2, .24, SKIN); b.ball(0, 2.74, .04, .27, SKIN, .3, .27); b.ball(0, 2.6, .1, .22, SKIN, .15, .2); b.ball(0, 2.86, -.03, .28, HAIR, .2, .27);
  side(s => { b.ball(s * .1, 2.77, .285, .05, '#ffffff', .042, .03); b.ball(s * .095, 2.765, .312, .024, '#c4161c', .026, .014); b.rb(s * .11, 2.85, .29, .15, .035, .04, .014, HAIR, 0, 0, s * .38); b.ball(s * .275, 2.73, .02, .05, SKIN, .075, .04); b.limb([0, 2.645, .33], [s * .15, 2.63, .27], .034, .022, HAIR); b.limb([s * .15, 2.63, .27], [s * .21, 2.7, .2], .022, .008, HAIR);
    b.limb([s * .19, 2.95, .02], [s * .37, 3.06, .03], .065, .05, '#e8d3a2'); b.limb([s * .37, 3.06, .03], [s * .38, 3.3, .09], .05, .012, '#c9ac72'); }); // he keeps the horns
  b.ball(0, 2.69, .33, .05, SHADE, .045, .05); b.rb(0, 2.57, .3, .13, .035, .03, .012, '#ffffff'); b.geo(new T.TorusGeometry(.045, .012, 6, 14), '#ffd257', 0, 2.645, .385);
  for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283; b.ball(Math.sin(a) * .42, 2.3 - Math.cos(a) * .2, .06 + Math.cos(a) * .42, .07, i % 2 ? '#ff8f1f' : '#ffcf1f'); } // and the garland
};
const ARM = s => b => { b.limb([0, 0, 0], [s * .16, -.5, .02], .2, .17, SKIN); b.ball(s * .09, -.26, .08, .22, SKIN, .24, .2); b.limb([s * .16, -.5, .02], [s * .04, -.62, .5], .17, .11, SKIN); b.ball(s * .12, -.56, .2, .17, SKIN, .15, .2); b.ball(s * .02, -.62, .58, .15, SKIN, .14, .14); b.cyl(s * .05, -.615, .44, .125, .08, '#e5322d', Math.PI / 2); };
const LEG = b => { b.limb([0, 0, 0], [0, -.38, .04], .27, .21, SHORTS); b.limb([0, -.34, .03], [0, -.5, .03], .17, .15, SKIN); b.limb([0, -.5, .03], [0, -.88, -.02], .15, .09, SKIN); b.ball(0, -.64, -.06, .13, SKIN, .17, .13); b.rb(0, -.93, .08, .22, .12, .42, .05, '#3a2c26'); };

const LINES = {
  roar: ['“BHUSU AA GAYA!”', '“Das baar! DAS BAAR thoka mujhe!”', '“Main gaay nahi, main BHUSU hoon!”'], charge: ['“Ruk ja re!”', '“Khana idhar de!”', '“Bhusu bhookha hai!”'], hit: ['“Pet se maara!”', '“Yeh pet nahi, airbag hai”', '“Ek aur baar moo bol!”'],
}, any = l => l[Math.random() * l.length | 0];

export function makeBhusu({ scene, me, S, feed, big, puff, tone, confetti, crash, hurt, SFX, low, rad, top, rumble }) {
  const c = makeBrain(), skin = () => dress(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'body'), root = new T.Group(), man = new T.Group(), limbs = []; let cow = null, cowMat = null, src = null, step = 0, bumpAt = 0, thud = 0;
  root.visible = false; scene.add(root); const WHITE = new T.Color(1, 1, 1), RED = new T.Color(1, .1, .06), SIZE = 1.5;
  const build = () => { const mat = skin(), put = (g, p, x, y, z) => { const m = new T.Mesh(g, mat); m.position.set(x, y, z); m.castShadow = !low; p.add(m); return m; }; cowMat = skin(); cow = new T.Mesh(kit(cowKit), cowMat); cow.castShadow = !low; cow.rotation.order = 'YXZ'; root.add(cow, man); put(kit(BODY), man, 0, 0, 0); const leg = kit(LEG); limbs.push(put(leg, man, -.25, 1.02, 0), put(leg, man, .25, 1.02, 0), put(kit(ARM(-1)), man, -.74, 2.22, 0), put(kit(ARM(1)), man, .74, 2.22, 0)); };
  const moo = (v = .2, f = 190) => { tone(f, .9, 'sawtooth', v, 0, f * .55); tone(f * 1.5, .7, 'triangle', v * .6, .05, f * .8); }, burst = (n, cols, up) => { for (let i = 0; i < n; i++) puff(c.x + (Math.random() - .5) * 3, .6 + Math.random() * 3, c.z + (Math.random() - .5) * 3, (Math.random() - .5) * 12, up * Math.random(), (Math.random() - .5) * 12, .5, .9, cols[i % cols.length], 5, 1.2); };
  const back = () => { if (src) src.gone = false; src = null; root.visible = false; };
  const END = { delivered: ['Delivered!', 'Bhusu respects good service'], escaped: ['Bhusu gave up', 'He saw a vada pav stall'], tired: ['Bhusu is tired', 'Too much belly, not enough breath'] };
  return {
    get him() { return c.mode === 'off' || S.run ? null : c; }, clear() { c.reset(); back(); },
    cow(w) { // the rider hit this cow
      if (S.run || S.brk || S.mode !== 'live' || c.mode !== 'off') return feed('The cow has right of way'); const now = performance.now(); if (now - bumpAt < 900) return; bumpAt = now; const n = c.cow(w), left = TUNE.cows - n;
      if (left > 0) { feed(left === 1 ? 'Cow 9 of 10. Do NOT hit another one' : left < 4 ? `Cow ${n} of ${TUNE.cows}. They are talking about you` : `The cow has right of way (${n} of ${TUNE.cows})`); moo(.05 + n * .015, 200 - n * 6); return; }
      if (!cow) build(); src = w; w.gone = true; cowMat.color.copy(WHITE); man.visible = false; cow.visible = root.visible = true; big('10 cows!', 'Something is wrong with this one'); moo(.24, 150);
    },
    tick(dt, lt, on) {
      if (c.mode === 'off') return; if (S.run || S.brk || S.mode !== 'live') return this.clear(); if (!on) return; // a menu is open: he waits
      const ev = c.tick(dt, lt, me, S.order, top()), near = c.d < 60;
      if (ev === 'red') tone(60, 1.9, 'sawtooth', .16, 0, 160); if (ev === 'grow') { tone(90, 1.5, 'sawtooth', .2, 0, 420); big('Uh oh', 'It is growing'); } if (ev === 'morph') { burst(low ? 14 : 30, ['#ffffff', '#ff5d3a', '#ffcf1f'], 12); tone(700, .8, 'square', .12, 0, 90); man.visible = true; }
      if (ev === 'roar') { big('BHUSU!', S.order ? 'Deliver the food before he gets you' : 'RUN!'); feed(any(LINES.roar)); moo(.34, 120); if (near) rumble(.8); } if (ev === 'charge') { feed(any(LINES.charge)); moo(.2, 170); big('He is charging!', 'Turn! He cannot'); }
      if (END[ev]) { big(...END[ev]); if (ev !== 'tired') { me.chai = 1; confetti(me.x, me.z); SFX.cash(); feed('Survived Bhusu. Chai refilled'); } } if (ev === 'gone') { burst(12, ['#ffffff', '#e9d8c6'], 6); return back(); }
      const beast = ['fall', 'red', 'grow', 'morph'].includes(c.mode), k = c.k, m = c.mode, hitMe = c.touch(me, rad());
      if (hitMe) { me.x += hitMe.nx * hitMe.by; me.z += hitMe.nz * hitMe.by; const s = Math.sin(c.h), q = Math.cos(c.h); if (c.hit(lt)) { crash(hitMe.nx, hitMe.nz, .3, '', s * c.v, q * c.v); hurt(12); me.kx = s * 12 + hitMe.nx * 4; me.kz = q * 12 + hitMe.nz * 4; me.vx *= .2; me.vz *= .2; me.air = 9; me.spin = (Math.random() < .5 ? -1 : 1) * 3; me.stun = 1.2; tone(95, .4, 'sine', .4, 0, 45); tone(300, .25, 'triangle', .2, 0, 700); big(['BELLY BUMP!', 'BELLY BUMP x2!', 'MEGA BELLY!'][c.hits - 1] || 'BELLY BUMP!', c.hits < TUNE.bumps ? 'Get up! He is laughing' : 'He needs to sit down'); feed(any(LINES.hit)); for (let i = 0; i < 14; i++) puff(me.x, 1.2, me.z, (Math.random() - .5) * 13, 4 + Math.random() * 6, (Math.random() - .5) * 13, .3, .8, i % 2 ? '#ffd257' : '#ffffff', 14, 0); } M.collide(me, rad()); }
      root.visible = c.d < 320; root.position.set(c.x, 0, c.z); root.rotation.y = c.h; cow.visible = beast;
      if (beast) { const fall = m === 'fall' ? Math.min(1, k * k * 1.25) : 1, red = m === 'fall' ? 0 : m === 'red' ? k : 1, size = m === 'grow' ? 1 + k * k * 1.1 : m === 'morph' ? 2.1 * (1 - k) + .01 : 1, j = m === 'red' ? .03 + k * .09 : m === 'grow' ? .14 : m === 'morph' ? .1 : 0, w = () => (Math.random() - .5) * 2 * j;
        cow.rotation.z = fall * 1.45 + w() * .6; cow.rotation.x = w() * .4; cow.scale.setScalar(size); cow.position.set(w(), fall * .55 * size + Math.abs(w()), w()); cowMat.color.copy(WHITE).lerp(RED, red); if (red && Math.random() < dt * 22) puff(c.x + (Math.random() - .5) * 2, 1.4 * size, c.z + (Math.random() - .5) * 2, 0, 3, 0, .4, .7, '#dfe5ee'); }
      if (m === 'morph') man.scale.setScalar(SIZE * Math.max(.01, k * (1 + Math.sin(k * 9) * .18))); else if (!beast) { const sink = m === 'leave' ? Math.max(.01, 1 - Math.max(0, c.t - 3)) : 1; man.scale.setScalar(SIZE * sink); }
      const run = m === 'chase' || m === 'leave' ? Math.min(1, c.v / 12) : 0; step += dt * (5 + c.v * .32); const s = Math.sin(step) * run * 1.05, laugh = m === 'laugh' ? Math.abs(Math.sin(lt * 13)) : 0, roar = m === 'roar' ? Math.sin(Math.min(1, k * 1.3) * Math.PI) : 0, sit = m === 'leave' && c.v < 2;
      if (limbs.length) { limbs[0].rotation.x = s; limbs[1].rotation.x = -s; limbs[2].rotation.x = -s * .9 - roar * 1.9; limbs[3].rotation.x = s * .9 - roar * 1.9; limbs[2].rotation.z = -roar * .7 - laugh * .12; limbs[3].rotation.z = roar * .7 + laugh * .12; } man.position.y = Math.abs(Math.cos(step)) * run * .22 + laugh * .1; man.rotation.x = run * (c.charging ? .34 : .14) - roar * .2 - laugh * .12 + (sit ? .3 : 0); man.rotation.z = Math.sin(step) * run * .07;
      if (m === 'chase' && (thud -= dt) <= 0) { thud = Math.PI / (5 + c.v * .32); const v = Math.max(0, .2 - c.d / 350); if (v > .02) tone(66, .1, 'sine', v, 0, 38); if (near) { puff(c.x, .2, c.z, (Math.random() - .5) * 4, 1.5, (Math.random() - .5) * 4, .45, .5, '#cfc3ae'); if (c.d < 14) rumble(.12); } }
    },
  };
}
