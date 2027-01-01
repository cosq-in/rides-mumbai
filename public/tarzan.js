// The man in the Tarzan chaddi, and the woman who walks in on his pitch. How they look, move and talk. How he runs is in shared/tarzan.js.
import * as T from './vendor/three.js';
import { Kit } from './ride.js';
import { dress } from './look.js';
import { canvasTex } from './world.js';
import { makeBrain } from './shared/tarzan.js';

const SKIN = '#8a5638', SHADE = '#6b4029', HAIR = '#120d0b', FUR = '#eb9a35', SPOT = '#5a2f14', STEEL = '#cfd6e0', side = f => { for (const s of [-1, 1]) f(s); }, kit = f => { const b = new Kit(0); f(b); return b.build(); };
// short and round, facing +z, hips at y = .62
const TEE = '#2a22b8', DENIM = '#4a6288', DARK = '#35496a', CREAM = '#c9d3e0';
const BODY = b => {
  b.ball(0, .72, 0, .37, FUR, .2, .33); b.cyl(0, .84, .02, .365, .07, SPOT); for (const [x, z, t] of [[-.1, .33, .1], [.1, .33, -.1], [0, .35, 0], [-.12, -.3, .1], [.12, -.3, -.1]]) b.rb(x, .6, z, .17, .36, .04, .018, FUR, 0, 0, t); // the chaddi, with flaps
  for (let i = 0; i < 16; i++) { const a = i * .393 + .1, y = .68 + (i % 3) * .06; b.ball(Math.sin(a) * .355, y, Math.cos(a) * .32, .045, SPOT, .035, .045); } for (const [x, y] of [[-.1, .55], [.08, .6], [.02, .48], [.14, .5]]) b.ball(x, y, .375, .032, SPOT, .03, .012);
  b.ball(0, 1.04, .06, .41, TEE, .34, .39); b.ball(0, 1.3, 0, .34, TEE, .22, .26); b.cyl(0, 1.5, .01, .13, .12, SKIN); side(s => b.limb([s * .25, 1.38, 0], [s * .36, 1.25, .01], .13, .125, TEE)); // blue tee, with a white scribble across it
  { const w = [[-.19, 1.16], [-.15, 1.27], [-.12, 1.14], [-.06, 1.22], [-.02, 1.15], [.03, 1.23], [.07, 1.15], [.12, 1.27], [.16, 1.17], [.2, 1.22]].map(([x, y]) => [x, y, .432 - x * x * .9 - Math.max(0, y - 1.14) * .45]); for (let i = 1; i < w.length; i++) b.limb(w[i - 1], w[i], .018, .018, '#ffffff'); b.limb([-.16, 1.08, .43], [.14, 1.1, .435], .014, .01, '#ffffff'); }
  b.ball(0, 1.72, .02, .25, SKIN, .25, .24); b.ball(0, 1.6, .08, .2, SKIN, .13, .17); side(s => { b.ball(s * .13, 1.66, .14, .1, SKIN, .09, .1); b.ball(s * .09, 1.755, .225, .042, '#ffffff', .042, .03); b.ball(s * .088, 1.755, .25, .024, '#1a1210', .027, .014); b.rb(s * .09, 1.85, .225, .12, .028, .03, .01, HAIR, 0, 0, -s * .1); b.ball(s * .25, 1.71, .01, .045, SKIN, .06, .035);
    b.geo(new T.TorusGeometry(.072, .009, 6, 20), CREAM, s * .093, 1.75, .285); b.limb([s * .165, 1.76, .28], [s * .25, 1.77, .03], .009, .009, CREAM, false); }); b.limb([-.022, 1.76, .29], [.022, 1.76, .29], .009, .009, CREAM, false); // clear glasses
  b.ball(0, 1.69, .265, .042, SHADE, .036, .035); for (let i = -3; i < 3; i++) { const f = k => [k * .026, 1.59 + k * k * .004, .25 - k * k * .004]; b.limb(f(i), f(i + 1), .013, .013, '#8a3a34'); } // a small smile
  b.ball(0, 1.87, -.035, .255, HAIR, .14, .25); for (let i = 0; i < 6; i++) b.limb([-.17 + i * .065, 1.92, .1], [-.11 + i * .07, 2.03 - Math.abs(i - 3) * .012, .17], .06, .035, HAIR); side(k => b.rb(k * .235, 1.78, .03, .03, .12, .09, .012, HAIR)); // short hair, brushed up in front
};
const SLEEVE = s => b => { b.limb([0, 0, 0], [s * .12, -.27, .02], .155, .13, DENIM); b.limb([s * .12, -.27, .02], [s * .13, -.25, .2], .13, .11, DENIM); b.cyl(s * .13, -.25, .22, .115, .05, DARK, Math.PI / 2); };
const COAT = b => { // denim jacket, worn open
  b.ball(0, 1.02, -.06, .46, DENIM, .38, .4); b.ball(0, 1.31, -.05, .4, DENIM, .25, .28); side(s => { b.limb([s * .15, 1.5, .1], [s * .25, 1.28, .26], .055, .05, DENIM); b.limb([s * .25, 1.28, .26], [s * .32, .98, .34], .05, .05, DENIM); b.limb([s * .32, .98, .34], [s * .29, .74, .3], .05, .045, DENIM); b.limb([s * .2, 1.4, .2], [s * .285, .99, .385], .009, .009, CREAM, false); b.rb(s * .12, 1.51, .09, .15, .05, .17, .02, DARK, .3, 0, -s * .5); b.rb(s * .33, 1.22, .235, .14, .12, .03, .012, DARK, 0, s * .55, 0); b.ball(s * .335, 1.25, .262, .012, CREAM); }); b.rb(0, 1.5, -.13, .34, .1, .06, .025, DARK); b.cyl(0, .72, -.05, .41, .05, DARK);
};
const COATFLY = b => { COAT(b); for (const s of [-1, 1]) { const k = new Kit(0); SLEEVE(s)(k); b.join(k, s * .33, 1.36, 0); } }; // in one piece, for when it is thrown
// her: dark curls, dusty pink top, black denim shorts, gold bangles
const PINK = '#c9828a', HERSKIN = '#cc936c', BLACK = '#22232b', CURL = '#1d1310';
const HER = b => {
  b.rb(0, 1.02, 0, .4, .26, .28, .1, BLACK, 0, 0, 0, 3); b.cyl(0, 1.14, 0, .185, .05, '#33353f'); b.ball(0, 1.14, .19, .016, STEEL); b.rb(0, 1.36, 0, .4, .46, .26, .11, PINK, 0, 0, 0, 3); b.rb(0, 1.54, 0, .48, .14, .24, .065, PINK, 0, 0, 0, 3); b.cyl(0, 1.66, 0, .06, .14, HERSKIN);
  b.ball(0, 1.83, .01, .165, HERSKIN, .195, .17); side(s => { b.ball(s * .062, 1.86, .155, .03, '#ffffff', .028, .02); b.ball(s * .06, 1.86, .172, .017, '#1a1210', .02, .01); b.rb(s * .065, 1.915, .155, .07, .013, .02, .006, CURL, 0, 0, s * .06); }); b.ball(0, 1.82, .18, .022, '#bd825c', .026, .024); b.ball(0, 1.765, .158, .038, '#ffffff', .012, .018); for (let i = -3; i < 3; i++) { const f = k => [k * .018, 1.745 + k * k * .0042, .166 - k * k * .003]; b.limb(f(i), f(i + 1), .0095, .0095, '#a8483f'); } // a big smile
  b.ball(0, 1.91, -.05, .2, CURL, .16, .19); for (let i = 0; i < 34; i++) { const a = 1.05 + i % 12 * .379, y = 2.0 - (i / 12 | 0) * .15, r = .19 + (i / 12 | 0) * .035; b.ball(Math.sin(a) * r, y + Math.sin(i * 2.3) * .03, -.04 + Math.cos(a) * r, .085, CURL, .085, .08); } for (let i = 0; i < 5; i++) b.ball(-.14 + i * .07, 2.02, .1 - Math.abs(i - 2) * .02, .06, CURL);
};
const HERARM = s => b => { b.limb([0, 0, 0], [s * .09, -.28, -.02], .068, .056, PINK); b.limb([s * .09, -.28, -.02], [s * .07, -.38, .07], .056, .05, PINK); b.limb([s * .07, -.38, .07], [s * .04, -.47, .17], .042, .034, HERSKIN); b.ball(s * .035, -.49, .2, .045, HERSKIN); if (s > 0) for (const k of [0, .025]) b.geo(new T.TorusGeometry(.046, .01, 6, 14), '#d9a93a', .048, -.45 - k * .6, .145 + k); };
const HERLEG = b => { b.limb([0, 0, 0], [0, -.16, 0], .115, .105, BLACK); b.limb([0, -.14, 0], [0, -.48, .01], .09, .07, HERSKIN); b.limb([0, -.48, .01], [0, -.86, -.01], .07, .045, HERSKIN); b.rb(0, -.93, .05, .12, .09, .27, .04, '#ffffff'); };
const ARM = s => b => { b.limb([0, 0, 0], [s * .12, -.27, .02], .115, .095, SKIN); b.limb([s * .12, -.27, .02], [s * .13, -.25, .32], .095, .07, SKIN); b.rb(s * .13, -.235, .41, .13, .05, .16, .02, SKIN); b.ball(s * .2, -.21, .37, .03, SKIN, .03, .05); if (s > 0) { b.rb(.13, -.195, .44, .13, .025, .24, .01, '#1a1b22'); b.rb(.13, -.18, .44, .11, .008, .2, .003, '#8fe3ff'); } else b.cyl(-.13, -.25, .25, .085, .05, '#1a1b22', Math.PI / 2); }; // elbows bent, palms up; his phone in one hand, a watch on the other
const LEG = b => { b.limb([0, 0, 0], [0, -.28, .02], .16, .12, SKIN); b.limb([0, -.28, .02], [0, -.52, -.02], .12, .08, SKIN); b.cyl(0, -.47, -.01, .095, .08, '#ffffff'); b.rb(0, -.55, .06, .17, .11, .32, .05, '#e5322d'); b.rb(0, -.6, .06, .18, .04, .34, .018, '#ffffff'); }; // sneakers

const RUN = ['Bhai ruk!', 'Oye, ek minute!', 'Reel dikhani hai!', 'Chaddi gir rahi hai, ruk!'];
const TALK = ['Suna? KFC ka SCROLL BAE!', 'Tum chicken khao, woh tumhare liye reels scroll kare', 'Poore 30 minute! Korean Dunked chicken ke saath', 'Isko bolte hain personal scroller. Job hai, bhai!', 'Main toh is job ke liye hi paida hua hoon. 6 7!'];

export function makeTarzan({ scene, me, S, feed, big, puff, tone, SFX, low, rad, top, busy }) {
  const c = makeBrain(TALK.length), root = new T.Group(), man = new T.Group(), limbs = []; let built = false, step = 0, yell = 0, beat = 0, gs = 0, coat = null, fly = null, ft = -1, fx = 0, fz = 0, fh = 0; const lady = new T.Group(), worn = [], hl = []; root.visible = lady.visible = false; scene.add(root, lady);
  const build = () => { built = true; const mat = dress(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 'body'), put = (g, x, y) => { const m = new T.Mesh(g, mat); m.position.set(x, y, 0); m.castShadow = !low; man.add(m); return m; }, on = (g, p) => { const m = new T.Mesh(g, mat); m.castShadow = !low; p.add(m); return m; }; root.add(man); put(kit(BODY), 0, 0); const leg = kit(LEG); limbs.push(put(leg, -.17, .62), put(leg, .17, .62), put(kit(ARM(-1)), -.33, 1.36), put(kit(ARM(1)), .33, 1.36)); man.scale.setScalar(1.12); worn.push(put(kit(COAT), 0, 0), on(kit(SLEEVE(-1)), limbs[2]), on(kit(SLEEVE(1)), limbs[3])); fly = on(kit(COATFLY), scene); fly.visible = false;
    const girl = new T.Group(); lady.add(girl); lady.girl = girl; on(kit(HER), girl); const l2 = kit(HERLEG); for (const [q, x, y] of [[l2, -.1, .98], [l2, .1, .98], [kit(HERARM(-1)), -.24, 1.54], [kit(HERARM(1)), .24, 1.54]]) { const m = on(q, girl); m.position.set(x, y, 0); hl.push(m); } girl.scale.setScalar(1.1); };
  const wear = v => { for (const m of worn) m.visible = v; };
  const talker = (on, y) => { let bub = null, text = '', bubT = 0; const hush = () => { if (bub) { on.remove(bub); bub.material.map.dispose(); bub.material.dispose(); bub = null; } text = ''; };
  const say = (l, sec) => { if (l === text) { bubT = sec; return; } hush(); text = l; bubT = sec; const t = canvasTex(512, 216, (g, w, h) => { const font = n => { g.font = `800 ${n}px Baloo,sans-serif`; }; font(44); const rows = []; let row = ''; for (const q of l.split(' ')) { const n = row ? row + ' ' + q : q; if (g.measureText(n).width > 440 && row) { rows.push(row); row = q; } else row = n; } rows.push(row); if (rows.length === 1 && l.length < 9) font(84); const H = rows.length === 1 ? 112 : 58 * rows.length + 30, W = Math.min(500, Math.max(...rows.map(r => g.measureText(r).width)) + 56), y = h - H - 4;
      g.fillStyle = '#1b1d2a'; g.beginPath(); g.roundRect((w - W) / 2, y, W, H, 26); g.fill(); g.fillStyle = '#fff6df'; g.beginPath(); g.roundRect((w - W) / 2 + 6, y + 6, W - 12, H - 12, 21); g.fill(); g.fillStyle = '#1b1d2a'; g.textAlign = 'center'; g.textBaseline = 'middle'; rows.forEach((r, i) => g.fillText(r, w / 2, y + H / 2 + (i - (rows.length - 1) / 2) * 52 + 3)); });
    bub = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false })); bub.scale.set(5.2, 5.2 * 216 / 512, 1); bub.position.y = y; on.add(bub); };
    return { say, hush, tick(dt) { if (bub && (bubT -= dt) <= 0) hush(); } }; };
  const him = talker(root, 3.65), her = talker(lady, 3.75), say = him.say, hush = () => { him.hush(); her.hush(); };
  const tarzan = () => { for (const [i, f] of [330, 440, 550, 440, 550, 440, 550, 440, 330].entries()) tone(f, .17, 'sawtooth', .07, i * .15, f * 1.04); }, clear = () => { c.reset(); hush(); root.visible = lady.visible = false; if (fly) fly.visible = false; ft = -1; };
  const clear2 = () => { hush(); root.visible = lady.visible = false; fly.visible = false; ft = -1; };
  return {
    brain: c, get him() { return c.mode === 'off' || S.run ? null : c; }, clear,
    tick(dt, lt, on) {
      if (S.run || S.brk || S.mode !== 'live') { if (root.visible || c.mode !== 'off') clear(); return; } if (!on) return;
      const ev = c.tick(dt, lt, me, !busy(), top()); if (c.mode === 'off') { if (ev === 'gone') clear2(); return; } if (!built) build();
      if (ev === 'chase' && c.line < 0) { wear(true); ft = -1; fly.visible = false; big('AAAA-AAA-AAAA!', 'Somebody is running after you'); feed('He wants to tell you something. Stop to listen'); tarzan(); yell = 2.5; }
      if (ev === 'six') { say('6 7!', 3.2); feed('“SIX SEVENNN!”'); } if (ev === 'say') { say(TALK[c.line], 3.2); feed('“' + TALK[c.line] + '”'); tone(260 + Math.random() * 60, .09, 'triangle', .16); tone(330, .12, 'triangle', .14, .11); }
      if (ev === 'rude') { say('Arre, sun toh le!', 2.5); } if (ev === 'told') { me.chai = 1; SFX.pick(); feed('You heard him out. Chai refilled'); } if (ev === 'ask') { him.hush(); her.say('Khol do na!', 2.6); feed('“Khol do na!”'); tone(520, .1, 'triangle', .15); tone(660, .16, 'triangle', .14, .12); } if (ev === 'throw') { wear(false); fly.visible = true; ft = 0; fx = c.x; fz = c.z; fh = c.h; say('Yeh lo!', 1.6); tone(200, .35, 'triangle', .16, 0, 900); } if (ev === 'laps') { say('AAAA-AAA-AAAA!', 2.4); tarzan(); } if (ev === 'over') { her.say('Haha, bas bas!', 2.5); say('Chal, bye! 6 7!', 3); }
      if (ev === 'tired') { say('Thak gaya, bhai...', 3); feed('He ran out of breath'); } if (ev === 'scared') say('Baad mein!', 2);
      if (c.mode === 'chase' && (yell -= dt) <= 0) { yell = 4 + Math.random() * 3; say(RUN[Math.random() * RUN.length | 0], 2.2); } him.tick(dt); her.tick(dt);
      const dx = c.x - me.x, dz = c.z - me.z, d = Math.hypot(dx, dz) || .01, R = .7 + rad(); if (d < R) { c.x = me.x + dx / d * R; c.z = me.z + dz / d * R; } // he hops out of the way, nobody gets hurt
      root.visible = d < 300; root.position.set(c.x, 0, c.z); root.rotation.y = c.h; const run = Math.min(1, c.v / 7), G = c.girl, six = c.mode === 'six' || c.mode === 'talk' && c.line === TALK.length - 1, talk = c.mode === 'talk'; step += dt * (6 + c.v * .55); const s = Math.sin(step) * run, w = Math.sin(lt * 8.5);
      limbs[0].rotation.x = s; limbs[1].rotation.x = -s; limbs[2].rotation.x = six ? -.25 + w * .5 : talk ? -.2 + Math.sin(lt * 5) * .2 : -s * .9; limbs[3].rotation.x = six ? -.25 - w * .5 : talk ? -.2 - Math.sin(lt * 4.1) * .25 : s * .9; // one palm up, one palm down: 6, 7
      if (c.mode === 'laps') { limbs[2].rotation.x = -2.3 + Math.sin(lt * 14) * .35; limbs[3].rotation.x = -2.3 - Math.sin(lt * 14) * .35; } if (c.mode === 'bye') { limbs[3].rotation.x = -2.5; limbs[3].rotation.z = Math.sin(lt * 12) * .4; } else limbs[3].rotation.z = 0;
      if (ft >= 0) { ft += dt; const k = Math.min(1, ft / 1.2); fly.position.set(fx - Math.cos(fh) * k * 3.2, Math.max(-.5, 5.2 * k * (1 - k) * 1.3 - .5 * k), fz + Math.sin(fh) * k * 3.2); fly.rotation.set(k * -1.5, fh + k * 9, 0); } // up it goes, and it lands on the road
      lady.visible = G.on && root.visible; if (G.on) { lady.position.set(G.x, 0, G.z); lady.rotation.y = G.h; const gr = Math.min(1, G.v / 3), fun2 = c.mode === 'laps'; gs += dt * (3 + G.v * 1.5); const q = Math.sin(gs) * gr; hl[0].rotation.x = q * .7; hl[1].rotation.x = -q * .7; hl[2].rotation.x = fun2 ? -1.1 : -q * .6; hl[3].rotation.x = fun2 ? -1.1 : q * .6; const clap = fun2 ? .25 + Math.abs(Math.sin(lt * 9)) * .35 : 0; hl[2].rotation.z = clap; hl[3].rotation.z = -clap; lady.girl.position.y = fun2 ? Math.abs(Math.sin(lt * 6)) * .05 : Math.abs(Math.cos(gs)) * gr * .05; } // she claps along
      man.position.y = Math.abs(Math.cos(step)) * run * .16; man.rotation.z = Math.sin(step) * run * .1 + (six ? w * .09 : 0); man.rotation.x = run * .12; man.scale.y = 1.12 * (1 + Math.sin(step * 2) * run * .03);
      if (c.mode === 'six' && (beat -= dt) <= 0) { beat = .37; tone(w > 0 ? 392 : 466, .12, 'square', .07); } if (run > .6 && d < 60 && Math.random() < dt * 8) puff(c.x, .2, c.z, 0, 1.2, 0, .3, .4, '#cfc3ae');
    },
  };
}
