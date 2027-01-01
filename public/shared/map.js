// The city, shared by the server and the browser so both agree on every wall, road and timetable.
// North is -z, west is -x. City data is traced from the Mumbai map picture (see tools/trace.py).
import D from './city-data.js';
export const U = D.U, GW = D.W, GH = D.H, WX = GW * U, WZ = GH * U, S = D.S, CW = D.cw, CH = D.ch, MARKS = D.marks;
export const WATER = 0, ROAD = 1, BUILD = 2, LOT = 3, GREEN = 4, SAND = 5, RAIL = 6;
export const MAX_SPEED = 52;
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function unpack(s, n, w, bits) { // runs of equal values, each row stored as its difference from the row above (tools/citydata.py writes it)
  const b = atob(s), o = new Uint8Array(n), top = (1 << bits) - 1; let p = 0; for (let i = 0; i < b.length;) { const c = b.charCodeAt(i++), v = c >> bits; let m = c & top; if (!m) for (let k = 0, q = 128; q > 127; k += 7) { q = b.charCodeAt(i++); m |= (q & 127) << k; } if (v) o.fill(v, p, p + m); p += m; } for (let i = w; i < n; i++) o[i] ^= o[i - w]; return o; }
export const cls = unpack(D.cls, GW * GH, GW, 5), cells = unpack(D.cells, CW * CH, CW, 4);
export function clsAt(x, z) { const c = Math.floor(x / U), r = Math.floor(z / U); return c < 0 || r < 0 || c >= GW || r >= GH ? WATER : cls[r * GW + c]; }

// ---- smooth distance to the nearest wall or water edge
const sd = (() => {
  const n = GW * GH, a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) { const c = i % GW, r = (i / GW) | 0, s = cls[i] === WATER || cls[i] === BUILD || !c || !r || c === GW - 1 || r === GH - 1; a[i] = s ? 0 : 99; b[i] = s ? 99 : 0; }
  const Q = Math.SQRT2;
  for (const d of [a, b]) {
    for (let i = GW + 1; i < n; i++) { let v = d[i]; if (v) { v = Math.min(v, d[i - 1] + 1, d[i - GW] + 1, d[i - GW - 1] + Q, d[i - GW + 1] + Q); d[i] = v; } }
    for (let i = n - GW - 2; i >= 0; i--) { let v = d[i]; if (v) { v = Math.min(v, d[i + 1] + 1, d[i + GW] + 1, d[i + GW + 1] + Q, d[i + GW - 1] + Q); d[i] = v; } }
  }
  for (let i = 0; i < n; i++) a[i] = (a[i] > 0 ? a[i] - 0.5 : 0.5 - b[i]) * U;
  return a;
})();
export function wall(x, z) {
  const u = Math.max(0, Math.min(GW - 1.001, x / U - 0.5)), v = Math.max(0, Math.min(GH - 1.001, z / U - 0.5)), c = u | 0, r = v | 0, f = u - c, g = v - r, i = r * GW + c;
  return (sd[i] * (1 - f) + sd[i + 1] * f) * (1 - g) + (sd[i + GW] * (1 - f) + sd[i + GW + 1] * f) * g;
}
export function collide(p, rad) {
  let hit = null;
  for (let k = 0; k < 3; k++) {
    const d = wall(p.x, p.z); if (d >= rad) break;
    let nx = wall(p.x + 1.5, p.z) - wall(p.x - 1.5, p.z), nz = wall(p.x, p.z + 1.5) - wall(p.x, p.z - 1.5); const l = Math.hypot(nx, nz); if (l < 1e-4) break;
    nx /= l; nz /= l; p.x += nx * (rad - d + 0.01); p.z += nz * (rad - d + 0.01); hit = { x: nx, z: nz };
  }
  return hit;
}

// ---- polylines with arc length
export function line(flat) {
  const n = flat.length / 2, x = new Float64Array(n), z = new Float64Array(n), s = new Float64Array(n), hd = new Float64Array(n), turn = new Float64Array(n), box = [1e9, -1e9, 1e9, -1e9]; // hd: heading of each stretch, turn: the bend at its far end
  for (let i = 0; i < n; i++) { x[i] = flat[2 * i]; z[i] = flat[2 * i + 1]; if (i) { s[i] = s[i - 1] + Math.hypot(x[i] - x[i - 1], z[i] - z[i - 1]); hd[i - 1] = Math.atan2(x[i] - x[i - 1], z[i] - z[i - 1]); } box[0] = Math.min(box[0], x[i]); box[1] = Math.max(box[1], x[i]); box[2] = Math.min(box[2], z[i]); box[3] = Math.max(box[3], z[i]); }
  for (let i = 0; i < n - 2; i++) { const q = hd[i + 1] - hd[i]; turn[i] = Math.atan2(Math.sin(q), Math.cos(q)); }
  return { n, x, z, s, hd, turn, box, len: s[n - 1] };
}
export function along(l, s, o) {
  s = Math.max(0, Math.min(l.len, s)); let a = 0, b = l.n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (l.s[m] <= s) a = m; else b = m; }
  const f = (s - l.s[a]) / (l.s[b] - l.s[a] || 1), dx = l.x[b] - l.x[a], dz = l.z[b] - l.z[a];
  o.x = l.x[a] + dx * f; o.z = l.z[a] + dz * f;
  // ease the heading through each vertex so vehicles turn instead of snapping
  const h0 = l.hd[a]; let h = h0; const near = f < 0.5 ? a - 1 : b; if (near >= 0 && near + 1 < l.n && near !== a) { const q = near > a ? l.turn[a] : -l.turn[near]; h = h0 + q * Math.abs(f - 0.5); }
  o.h = h; return o;
}
export const nodes = Object.keys(D.nodes).map(k => ({ id: k, x: D.nodes[k][0], z: D.nodes[k][1], r: D.nodes[k][2], e: [] }));
export const PIERS = D.piers, DECK = 11.6; // the railway runs above the streets on a viaduct
export const edges = D.edges.map(([a, b, w, t, p], i) => { nodes[a].e.push(i); nodes[b].e.push(i); return { a, b, w, t, ...line(p) }; });
export const rail = line(D.rail);

// squared distance to the box around a road: far ones need no closer look
const toBox = ({ box: B }, x, z) => { const a = Math.max(B[0] - x, 0, x - B[1]), b = Math.max(B[2] - z, 0, z - B[3]); return a * a + b * b; };
export function snap(x, z) { // nearest point on the road network
  let best = 1e18, o = { e: 0, s: 0 };
  edges.forEach((e, i) => { if (toBox(e, x, z) > best + 1e-6) return; for (let k = 1; k < e.n; k++) { const ax = e.x[k - 1], az = e.z[k - 1], dx = e.x[k] - ax, dz = e.z[k] - az, q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = (ax + dx * q - x) ** 2 + (az + dz * q - z) ** 2; if (d < best) { best = d; o = { e: i, s: e.s[k - 1] + (e.s[k] - e.s[k - 1]) * q }; } } });
  o.d = Math.sqrt(best); return o;
}
function piece(e, s0, s1, out) { const p = along(e, s0, {}); out.push(p.x, p.z); if (s1 > s0) { for (let k = 0; k < e.n; k++) if (e.s[k] > s0 && e.s[k] < s1) out.push(e.x[k], e.z[k]); } else for (let k = e.n - 1; k >= 0; k--) if (e.s[k] < s0 && e.s[k] > s1) out.push(e.x[k], e.z[k]); const q = along(e, s1, {}); out.push(q.x, q.z); }
export function findPath(x0, z0, x1, z1) {
  const A = snap(x0, z0), B = snap(x1, z1), ea = edges[A.e], eb = edges[B.e], N = nodes.length, dist = new Float64Array(N).fill(1e18), prev = new Int32Array(N).fill(-1), via = new Int32Array(N).fill(-1), done = new Uint8Array(N), out = [];
  dist[ea.a] = A.s; dist[ea.b] = Math.min(dist[ea.b], ea.len - A.s);
  for (;;) { let u = -1; for (let i = 0; i < N; i++) if (!done[i] && dist[i] < 1e17 && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0) break; done[u] = 1; for (const k of nodes[u].e) { const e = edges[k], v = e.a === u ? e.b : e.a, d = dist[u] + e.len; if (d < dist[v]) { dist[v] = d; prev[v] = u; via[v] = k; } } }
  const da = dist[eb.a] + B.s, db = dist[eb.b] + eb.len - B.s;
  if (A.e === B.e && Math.abs(A.s - B.s) <= Math.min(da, db)) piece(ea, A.s, B.s, out);
  else {
    let v = da < db ? eb.a : eb.b; const last = v, chain = []; while (prev[v] >= 0) { chain.push([prev[v], via[v]]); v = prev[v]; }
    piece(ea, A.s, v === ea.a && !(v === ea.b && ea.len - A.s < A.s) ? 0 : ea.len, out);
    for (const [u, k] of chain.reverse()) { const e = edges[k]; e.a === u ? piece(e, 0, e.len, out) : piece(e, e.len, 0, out); }
    piece(eb, last === eb.a ? 0 : eb.len, B.s, out);
  }
  const c = []; for (let i = 0; i < out.length; i += 2) if (!i || Math.hypot(out[i] - c[c.length - 2], out[i + 1] - c[c.length - 1]) > 0.5) c.push(out[i], out[i + 1]);
  if (c.length < 4) c.push(c[0] + 0.6, c[1]);
  return line(c);
}

const ZONES = [['Bandra', 560, 2545], ['Bandra Reclamation', 640, 2530], ['Mahim', 745, 2570], ['Matunga', 785, 2640], ['Shivaji Park', 712, 2745], ['Dadar', 770, 2800], ['Dadar East', 835, 2855], ['Prabhadevi', 620, 2890], ['Worli Koliwada', 495, 2850], ['Worli Sea Face', 445, 3030], ['Worli', 500, 3000], ['Worli Naka', 515, 3080], ['Lower Parel', 600, 3020], ['Parel', 725, 3030], ['Lalbaug', 690, 3150], ['Mahalaxmi', 560, 3220], ['Haji Ali', 460, 3260], ['Breach Candy', 335, 3400], ['Pedder Road', 412, 3380], ['Tardeo', 480, 3385], ['Mumbai Central', 550, 3410], ['Byculla', 665, 3370], ['Mazgaon', 770, 3420], ['Sewri', 780, 3230], ['Malabar Hill', 300, 3590], ['Walkeshwar', 258, 3690], ['Girgaon', 530, 3575], ['Chowpatty', 440, 3552], ['Grant Road', 490, 3485], ['Nagpada', 610, 3475], ['Marine Lines', 595, 3670], ['Marine Drive', 560, 3745], ['CSMT', 680, 3745], ['Masjid Bunder', 705, 3635], ['Ballard Estate', 715, 3790], ['Fort', 665, 3820], ['Churchgate', 605, 3810], ['Nariman Point', 535, 3880], ['Colaba', 615, 3960], ['Cuffe Parade', 520, 4030], ['Navy Nagar', 400, 4120], ['Kala Ghoda', 645, 3885], ['Sea Link', 500, 2640], ['Sea Link', 472, 2740], ['Sea Link', 445, 2870]].map(([n, x, z]) => [n, (x - 230) * U, (z - 2500) * U]);
export function zoneAt(x, z) { let b = '', d = 1e18; for (const q of ZONES) { const m = (q[1] - x) ** 2 + (q[2] - z) ** 2; if (m < d) { d = m; b = q[0]; } } return b; }
export { ZONES };

// ---- places at the roadside
const hits = (x, z, r) => { for (let a = 0; a < 6.28; a += 0.785) if (clsAt(x + Math.sin(a) * r, z + Math.cos(a) * r) === BUILD) return true; return false; };
export const doors = [];
{ const p = {}; for (const e of edges) { if (e.t === 'S') continue; for (let s = 34; s < e.len - 34; s += 24) { along(e, s, p); for (const q of [1, -1]) { const nx = Math.cos(p.h) * q, nz = -Math.sin(p.h) * q, x = p.x + nx * (e.w / 2 - 2.2), z = p.z + nz * (e.w / 2 - 2.2); if (hits(p.x + nx * (e.w / 2 + 9), p.z + nz * (e.w / 2 + 9), 5) && wall(x, z) > 1.8) doors.push({ x, z, nx, nz, h: p.h + (q < 0 ? Math.PI : 0) }); } } } }
const KITCHENS = ['Vada Pav Vault', 'Pav Bhaji Palace', 'Misal Machine', 'Biryani Bureau', 'Dosa Department', 'Kanda Bhaji Corner', 'Irani Chai House', 'Frankie Factory', 'Sev Puri Senate', 'Idli Institute', 'Momo Ministry', 'Thali Theatre', 'Kebab Kendra', 'Falooda Forum', 'Bombil Bistro', 'Khichdi Kart', 'Modak Mansion', 'Bhel Bhavan', 'Paneer Parliament', 'Sandwich Sarkar', 'Tapri Express', 'Kulfi Club', 'Chinese Bhel Cartel', 'Poha Point', 'Butter Chicken Bank', 'Maggi Mafia', 'Jalebi Junction', 'Thecha Tech', 'Puran Poli Post', 'Lassi Lounge', 'Pani Puri Plaza', 'Usal Union', 'Keema Kingdom', 'Batata Bank'];
const FOODS = ['one egg, handle with love', 'biryani for a cat', '40 plates of jalebi', 'a birthday cake, wrong name', 'dhokla for the whole office', 'a coconut with a straw', 'nimbu-mirchi, for luck', 'one slipper (left)', 'homework, very late', 'a sari and safety pins', '12 vada pav', 'extra-butter pav bhaji', 'misal, no spice', 'biryani, zero elaichi', 'a 4-foot paper dosa', 'one single onion', 'chai for 9', 'an ice cream cake', 'coriander, urgently', 'hot gulab jamun', 'one AA battery', 'pani puri, unbroken', 'a cricket bat', 'sabudana khichdi', 'schezwan everything', 'milk and one candle', 'three kinds of chips', 'filter coffee', 'a phone charger', 'mango pickle'];
const HOMES = ['Sea Breeze CHS, flat 402', 'Shanti Niwas, no lift', 'Laxmi Chawl, room 17', 'Om Sai Tower B', 'Galaxy Heights, 19th floor', 'Paradise CHS (ask watchman)', 'Behind the medical shop', 'Rose Villa, green gate', 'Kohinoor Residency', 'Ganesh Krupa, 2nd floor', 'Opposite the other bakery', 'Sunrise Apts, C wing', 'Studio 9, night shift', 'The PG, terrace room', 'Old Mill Compound', 'Silver Sands, flat 12'];
// every area gets its share: doors are grouped by area, and thin areas borrow plain roadside spots
for (const d of doors) d.zone = zoneAt(d.x, d.z);
export const AREAS = [...new Set(ZONES.map(z => z[0]))], byArea = Object.fromEntries(AREAS.map(n => [n, doors.filter(d => d.zone === n)]));
{ const p = {}; for (const e of edges) { if (e.t === 'S') continue; for (let s = 40; s < e.len - 40; s += 30) { along(e, s, p); for (const q of [1, -1]) { const nx = Math.cos(p.h) * q, nz = -Math.sin(p.h) * q, x = p.x + nx * (e.w / 2 - 2.2), z = p.z + nz * (e.w / 2 - 2.2), a = byArea[zoneAt(x, z)]; if (a && a.length < 8 && wall(x, z) > 1.8 && clsAt(p.x + nx * (e.w / 2 + 5), p.z + nz * (e.w / 2 + 5)) !== WATER) a.push({ x, z, nx, nz, h: p.h + (q < 0 ? Math.PI : 0), zone: zoneAt(x, z) }); } } } for (const e of edges) if (e.t === 'S') { byArea['Sea Link'] = []; for (let s = e.len * .2; s < e.len * .8; s += 40) { along(e, s, p); for (const q of [1, -1]) { const nx = Math.cos(p.h) * q, nz = -Math.sin(p.h) * q; byArea['Sea Link'].push({ x: p.x + nx * (e.w / 2 - 2.4), z: p.z + nz * (e.w / 2 - 2.4), nx, nz, h: p.h + (q < 0 ? Math.PI : 0), zone: 'Sea Link' }); } } }
  for (const n of [...AREAS]) if (!byArea[n].length) { delete byArea[n]; AREAS.splice(AREAS.indexOf(n), 1); } }
const SOUTH = /Malabar|Walkeshwar|Girgaon|Chowpatty|Marine|CSMT|Masjid|Ballard|Fort|Churchgate|Nariman|Colaba|Cuffe|Navy|Kala/, NORTH = /Bandra|Sea Link|Mahim|Matunga|Shivaji|Dadar|Prabhadevi|Worli/;
export const REGIONS = [AREAS.filter(n => NORTH.test(n)), AREAS.filter(n => !NORTH.test(n) && !SOUTH.test(n)), AREAS.filter(n => SOUTH.test(n))], regionOf = n => NORTH.test(n) ? 0 : SOUTH.test(n) ? 2 : 1;
const PR = rng(77), pick = (a, r) => a[(r() * a.length) | 0], gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const kitchens = []; // at least one in every area, then extra ones wherever the gaps are widest
{ const names = [...KITCHENS, ...KITCHENS.map(n => n + ' 2')]; let i = 0; for (const n of AREAS) if (n !== 'Sea Link') kitchens.push({ ...pick(byArea[n], PR), name: names[i++], zone: n }); for (; i < 62; i++) { let best = null, bd = -1; for (let k = 0; k < 40; k++) { const d = pick(doors, PR); let m = 1e9; for (const o of kitchens) m = Math.min(m, gap(o, d)); if (m > bd) { bd = m; best = d; } } kitchens.push({ ...best, name: names[i] }); } }
export const chai = [];
for (let k = 0; chai.length < 46 && k < 4000; k++) { const d = pick(doors, PR); if (kitchens.every(o => gap(o, d) > 25) && chai.every(o => gap(o, d) > 170)) chai.push(d); }
export const potholes = [], cows = [], bumps = [];
const HZ = (() => { const d = new Date(Date.now() + 19800e3).toISOString().slice(0, 10); let h = 9; for (const c of d) h = Math.imul(h, 31) + c.charCodeAt(0) | 0; return rng(h); })();
{ const p = {}, city = edges.filter(e => !e.t), clear = (x, z) => { for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) if (clsAt(x + a, z + b) === RAIL) return false; return true; }, len = city.reduce((n, e) => n + e.len, 0), any = r => { let q = r() * len; for (const e of city) if ((q -= e.len) < 0) return e; return city[0]; };
  const spot = (r, m, end = 30) => { const e = any(r), s = end + r() * Math.max(1, e.len - 2 * end); along(e, s, p); const q = (r() - 0.5) * m; return { x: p.x + Math.cos(p.h) * q, z: p.z - Math.sin(p.h) * q, h: p.h, e, s }; };
  for (let k = 0; bumps.length < 95 && k < 3000; k++) { const q = spot(HZ, 0, 34); if (q.e.len > 90 && clear(q.x, q.z) && bumps.every(o => gap(o, q) > 75)) bumps.push({ ...q, w: q.e.w }); }
  for (let k = 0; potholes.length < 290 && k < 3000; k++) { const q = spot(HZ, 13, 20); if (bumps.some(o => gap(o, q) < 9) || !clear(q.x, q.z)) continue; potholes.push({ x: q.x, z: q.z, r: 0.8 + HZ() * 1.1, wet: HZ() < 0.35 }); if (HZ() < 0.3) potholes.push({ x: q.x + (HZ() - 0.5) * 5, z: q.z + (HZ() - 0.5) * 5, r: 0.6 + HZ() * 0.5, wet: false }); } // some come in families
  for (let i = 0; i < 22; i++) cows.push(spot(PR, 3)); cows.forEach(c => { c.h = PR() * 6.28; }); }
// height of a speed breaker under a point (0 when there is none)
export function bumpAt(x, z, list = bumps) { for (const b of list) { const dx = x - b.x, dz = z - b.z; if (Math.abs(dx) + Math.abs(dz) > 16) continue; const f = dx * Math.sin(b.h) + dz * Math.cos(b.h); if (Math.abs(f) < 1.5 && Math.abs(dx * Math.cos(b.h) - dz * Math.sin(b.h)) < b.w / 2) return 0.34 * Math.cos(f / 1.5 * Math.PI / 2); } return 0; }

// Orders are meant to pull riders across the whole city: the caller says which part of town the drop is in.
// want(area) says how welcome an area is: places this rider or this lobby has seen a lot of lately score low.
const weigh = (list, w, rand) => { let t = 0; const c = list.map(q => (t += Math.max(1e-6, w(q)))), r = rand() * t; return list[Math.max(0, c.findIndex(v => v >= r))]; };
const STUCK = ['White hatchback, hazards on', 'Broken-down bus, seat 14', 'Family taking photos', 'Man arguing with his sat-nav', 'Wedding car, flat tyre'];
export function makeOrder(x, z, { rand = Math.random, region = -1, want = () => 1, anywhere = false } = {}) {
  const k = anywhere ? pick(kitchens, rand) : weigh(kitchens, q => { const d = Math.hypot(q.x - x, q.z - z); return d < 60 ? 0 : Math.exp(-d / 170) * want(q.zone); }, rand);
  const pool = (region < 0 ? AREAS : REGIONS[region]).map(n => { const a = byArea[n], d = a[(rand() * a.length) | 0]; return { d, n, g: gap(d, k) }; }).filter(q => q.n !== k.zone && q.g > 260), { d, n } = weigh(pool, q => want(q.n) * Math.exp(-q.g / 620), rand);
  const dist = Math.round(findPath(k.x, k.z, d.x, d.z).len);
  return { from: k.name, fz: k.zone, px: k.x, pz: k.z, to: pick(n === 'Sea Link' ? STUCK : HOMES, rand), tz: n, dx: d.x, dz: d.z, food: pick(FOODS, rand), dist, region: regionOf(n), pay: Math.round((20 + dist / 10) * (dist > 1800 ? 1.3 : dist > 900 ? 1.15 : 1)), limit: Math.round(11 + dist / 18) };
}
export function spawnPoint(rand = Math.random) { const d = pick(byArea[pick(AREAS, rand)], rand); return { x: d.x - d.nx * 2, z: d.z - d.nz * 2, h: d.h }; }
export function dailyRun(day) { // the same five stops for everyone, new every day
  let s = 7; for (const c of day) s = Math.imul(s, 31) + c.charCodeAt(0) | 0; const r = rng(s), at = spawnPoint(r), g = []; let c = at, len = 0;
  const seen = new Set([zoneAt(at.x, at.z)]);
  for (let i = 0; i < 5; i++) { let b = null, bd = 1e9; for (let k = 0; k < 26; k++) { const n = pick(AREAS, r), d = i % 2 ? pick(byArea[n], r) : pick(kitchens, r), zn = d.zone; if (seen.has(zn) || g.some(q => gap(q, d) < 330)) continue; const w = Math.abs(findPath(c.x, c.z, d.x, d.z).len - 560) - Math.min(350, gap(at, d) * .25); if (w < bd) { bd = w; b = d; } } b = b || pick(doors, r); const zn = b.zone; seen.add(zn); g.push({ x: b.x, z: b.z, name: i % 2 ? pick(HOMES, r) : b.name || 'Kitchen', zone: zn, pick: i % 2 ? 0 : 1 }); len += findPath(c.x, c.z, b.x, b.z).len; c = b; }
  g[4].pick = 0; g[4].name = 'Office, 5th floor'; const p = findPath(at.x, at.z, g[0].x, g[0].z), q = along(p, Math.min(8, p.len / 2), {}); return { x: q.x, z: q.z, h: q.h, gates: g, len: Math.round(len) };
}

// ---- clockwork: traffic, trains and rain are pure functions of shared time (seconds)
const streets = [];
{ // join roads end to end through junctions so each lane belongs to exactly one line of traffic
  const used = new Set(), dirAt = (e, n) => e.a === n ? Math.atan2(e.x[1] - e.x[0], e.z[1] - e.z[0]) : Math.atan2(e.x[e.n - 2] - e.x[e.n - 1], e.z[e.n - 2] - e.z[e.n - 1]);
  const grow = (k, n) => { const out = []; for (;;) { const hin = dirAt(edges[k], n) + Math.PI; let b = -1, bd = 0.9; for (const j of nodes[n].e) if (!used.has(j)) { const q = Math.abs(Math.atan2(Math.sin(dirAt(edges[j], n) - hin), Math.cos(dirAt(edges[j], n) - hin))); if (q < bd) { bd = q; b = j; } } if (b < 0) return out; used.add(b); out.push([b, n]); n = edges[b].a === n ? edges[b].b : edges[b].a; k = b; } };
  const pts = (k, n) => { const e = edges[k], o = []; for (let i = 0; i < e.n; i++) { const j = e.a === n ? i : e.n - 1 - i; o.push(e.x[j], e.z[j]); } return o; };
  edges.map((e, i) => [e.len, i]).sort((a, b) => b[0] - a[0]).forEach(([, i]) => { if (used.has(i)) return; used.add(i); const e = edges[i], f = grow(i, e.b), b = grow(i, e.a); let p = []; for (const [k, n] of b.reverse()) { const o = pts(k, n), rev = []; for (let j = o.length - 2; j >= 0; j -= 2) rev.push(o[j], o[j + 1]); p = p.concat(rev.slice(p.length ? 2 : 0)); } p = p.concat(pts(i, e.a).slice(p.length ? 2 : 0)); for (const [k, n] of f) p = p.concat(pts(k, n).slice(2)); streets.push({ ...line(p), edges: [i, ...f.map(q => q[0]), ...b.map(q => q[0])], w: e.w, fast: 'SMW'.includes(e.t) && e.t !== '' }); });
}

// ---- traffic lights: the busier junctions, well apart; roads that pass straight through share a green
export const signals = [];
export function offRoad(x, z) { // how far a spot is from the nearest tarmac; below zero is on it
  let b = 1e9; for (const n of nodes) b = Math.min(b, Math.hypot(n.x - x, n.z - z) - n.r); for (const e of edges) if (Math.sqrt(toBox(e, x, z)) - e.w / 2 < b + 1e-6) for (let k = 1; k < e.n; k++) { const ax = e.x[k - 1], az = e.z[k - 1], dx = e.x[k] - ax, dz = e.z[k] - az, q = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(ax + dx * q - x, az + dz * q - z) - e.w / 2); } return b; }
// where a signal pole can stand beside a stop line: on the pavement behind the kerb, clear of every road. side 1 is the driver's left
function poleAt(e, p, h, side) {
  const c = Math.cos(h) * side, n = -Math.sin(h) * side, at = o => [p.x + c * (e.w / 2 + o) - Math.sin(h) * .9, p.z + n * (e.w / 2 + o) - Math.cos(h) * .9], q = at(e.t === 'S' ? 1.4 : 1.9); if (offRoad(...q) < 1.2) return null; if (e.t === 'S') return q;
  for (let o = 4.7; o > 2.5; o -= .6) if (![WATER, ROAD, BUILD].includes(clsAt(...at(o)))) return clsAt(...q) === BUILD ? null : q; return null;
}
{ const st = i => streets.findIndex(l => l.edges.includes(i)), cand = nodes.map((n, i) => ({ n, i, d: n.e.length, big: n.e.some(k => 'MW'.includes(edges[k].t) && edges[k].t) })).filter(q => q.d >= 3).sort((a, b) => b.d - a.d || b.big - a.big || a.i - b.i);
  for (const { n, i } of cand) {
    if (signals.some(q => Math.hypot(q.x - n.x, q.z - n.z) < 135)) continue;
    const legs = n.e.map(k => { const e = edges[k], out = e.a === i; for (let d = n.r + 6; d < Math.min(n.r + 34, e.len / 2 + 1); d++) { const p = along(e, out ? d : e.len - d, {}), h = out ? p.h + Math.PI : p.h, left = poleAt(e, p, h, 1), right = poleAt(e, p, h, -1); if (left) return { k, h, w: e.w, s: st(k), x: p.x, z: p.z, d, len: e.len, poles: right ? [left, right] : [left] }; } return null; }); if (legs.includes(null)) continue; // h: heading of traffic arriving on this leg
    const count = {}; for (const l of legs) count[l.s] = (count[l.s] || 0) + 1; const through = Object.keys(count).filter(k => count[k] > 1).map(Number); let G = through.length || 1; const stems = legs.filter(l => !through.includes(l.s));
    for (const l of legs) l.g = Math.max(0, through.indexOf(l.s)); if (stems.length) { if (through.length < 2) { stems.forEach((l, j) => { l.g = through.length ? 1 : j ? 1 : 0; }); G = 2; } else for (const l of stems) { let b = -1; for (const m of legs) if (through.includes(m.s)) { const c = Math.abs(Math.cos(m.h - l.h)); if (c > b) { b = c; l.g = m.g; } } } }
    if (G < 2) continue; const green = G > 2 ? 10 : 13; signals.push({ x: n.x, z: n.z, r: n.r, node: i, legs, G, green, slot: green + 4.5, off: (i * 7) % 31 });
  } }
export function lightAt(q, g, t) { const p = (t + q.off) % (q.slot * q.G), s = p - g * q.slot; return s >= 0 && s < q.green ? 2 : s >= q.green && s < q.green + 3 ? 1 : 0; } // 2 green 1 amber 0 red

// ---- traffic: a small driving model. It uses plain arithmetic in fixed steps from a common start,
// so every player who reaches the same moment has computed exactly the same cars.
export const traffic = [], lanes = [];
// kind: 0 taxi 1 rickshaw 2 car 3 bus 4 motorbike 5 bicycle 6 truck 7 handcart; half length, half width
export const SIZE = [[2.15, 0.95], [1.7, 0.8], [2.15, 0.95], [4.5, 1.33], [1.1, 0.42], [1, 0.36], [3.7, 1.25], [1.5, 0.75]];
{ const lane = (l, q, v, space, kinds) => {
    const a = 24, S0 = l.len - 2 * a; if (S0 < 40) return; const A = Math.PI * q, L = 2 * S0 + 2 * A, n = Math.max(1, Math.round(L / space)), g = L / n, stops = [], cars = [];
    for (const sg of signals) for (let i = 1; i < l.n - 1; i++) if (Math.hypot(l.x[i] - sg.x, l.z[i] - sg.z) < 0.6) { const s = l.s[i], mine = sg.legs.filter(o => l.edges.includes(o.k)), to = d => mine.find(o => (Math.sin(o.h) * (l.x[i] - l.x[i - 1]) + Math.cos(o.h) * (l.z[i] - l.z[i - 1])) * d > 0) || mine[0], F = to(1), B = to(-1), f = s - F.d - .6 - a, b = 2 * S0 + A - (s + B.d + .6 - a); if (f > 6 && f < S0) stops.push({ at: f, sg, g: F.g }); if (b > S0 + A + 6 && b < 2 * S0 + A) stops.push({ at: b, sg, g: B.g }); break; }
    stops.sort((x, y) => x.at - y.at);
    for (let i = 0; i < n; i++) { const c = { l, q, a, S0, L, kind: pick(kinds, PR), s0: (i + (PR() - 0.5) * 0.3) * g, v0: v * (0.78 + PR() * 0.44), p: PR() * 6.28, s: 0, o: 0, v: 0, k: 0 }; cars.push(c); traffic.push(c); }
    cars.forEach((c, i) => { c.next = n > 1 ? cars[(i + 1) % n] : null; }); // who drives ahead
    lanes.push({ L, cars, stops, acc: kinds[0] === 4 ? 9 : kinds[0] === 5 ? 3 : 5.5 }); };
  for (const l of streets) { if (l.len < 110) continue;
    if (l.fast) { lane(l, l.w * 0.16, 25 + PR() * 4, 88, [0, 2, 2, 4]); lane(l, l.w * 0.36, 15 + PR() * 4, 66, [0, 1, 2, 3, 6, 0]); }
    else { lane(l, 1.15, 21 + PR() * 5, 190, [4]); lane(l, 4.95, 12 + PR() * 6, 52, [0, 1, 2, 0, 1, 2, 1, 3, 6]); lane(l, 7.25, 4.8 + PR() * 2, 130, [5, 5, 7]); } } }
// ---- city events: three per shift, worked out from the shift's seed so every player and every car agrees
export function eventsFor(seed) {
  if (!seed) return []; const r = rng(seed * 7919), kinds = ['cricket', 'baraat', 'flood'].sort(() => r() - .5), city = edges.filter(e => !e.t && e.len > 210), out = [], q = {};
  kinds.forEach((kind, i) => { const t0 = 45 + i * 145 + r() * 25, dur = kind === 'baraat' ? 110 : 95; let e, s, k = 0; do { e = pick(city, r); s = e.len * (.4 + r() * .2); along(e, s, q); } while (k++ < 40 && (out.some(o => Math.hypot(o.x - q.x, o.z - q.z) < 700) || bumps.some(b => b.e === e && Math.abs(b.s - s) < 18) || (kind === 'flood' && [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].some(a => [60, 120].some(R => clsAt(q.x + Math.sin(a * .628) * R, q.z + Math.cos(a * .628) * R) === WATER))))); out.push({ kind, t0, t1: t0 + dur, e: edges.indexOf(e), s, x: q.x, z: q.z, h: q.h, w: e.w, half: kind === 'baraat' ? Math.min(46, e.len / 2 - 40) : kind === 'cricket' ? 15 : 150, zone: zoneAt(q.x, q.z) }); });
  return out;
}
const DT = 0.2, BR = 9; let step = -1, seedNow = 0;
function blockRoads() { const ev = eventsFor(seedNow).filter(o => o.kind !== 'flood'); for (const w of lanes) { w.base ||= w.stops; w.stops = w.base; const c = w.cars[0], l = c.l; for (const o of ev) { if (!l.edges.includes(o.e)) continue; let b = 1e9, s = 0; for (let i = 0; i < l.n; i++) { const d = (l.x[i] - o.x) ** 2 + (l.z[i] - o.z) ** 2; if (d < b) { b = d; s = l.s[i]; } } const A = Math.PI * c.q, f = s - o.half - 9 - c.a, g = 2 * c.S0 + A - (s + o.half + 9 - c.a); w.stops = w.stops.concat([f, g].filter((v, i) => i ? v > c.S0 + A + 6 && v < 2 * c.S0 + A : v > 6 && v < c.S0).map(at => ({ at, ev: o }))); } w.stops.sort((x, y) => x.at - y.at); } }
function begin() { blockRoads(); for (const w of lanes) for (const c of w.cars) { c.s = c.o = ((c.s0 % w.L) + w.L) % w.L; c.v = c.v0 * 0.7; c.k = 0; while (c.k < w.stops.length && w.stops[c.k].at < c.s) c.k++; } step = 0; }
function advance() {
  const t = step * DT;
  for (const w of lanes) { const n = w.cars.length, m = w.stops.length; for (let i = 0; i < n; i++) {
    const c = w.cars[i]; c.o = c.s; let v = c.v + w.acc * DT, top = c.v0; if (v > top) v = top; // drivers speed up to their own pace...
    if (n > 1) { const f = w.cars[(i + 1) % n]; let gap = f.o - c.s; if (i === n - 1) gap = f.s - c.s; if (gap < 0) gap += w.L; gap -= SIZE[c.kind][0] + SIZE[f.kind][0] + 1.6; const safe = gap <= 0 ? 0 : Math.sqrt(2 * BR * 0.6 * gap); if (v > safe) v = safe; } // ...keep their distance...
    if (m) { const q = w.stops[c.k % m]; let d = q.at - c.s - SIZE[c.kind][0]; if (c.k >= m) d += w.L; if (d < 90 && d > -1) { const st = q.ev ? (t > q.ev.t0 - 9 && t < q.ev.t1 ? 0 : 2) : lightAt(q.sg, q.g, t); if (st < 2 && d > c.v * c.v / (2 * BR) * 0.85 - 0.6) { const safe = d <= 0.3 ? 0 : Math.sqrt(2 * BR * 0.55 * (d - 0.3)); if (v > safe) v = safe; } } } // ...and stop for red
    if (v < c.v - BR * 1.6 * DT) v = c.v - BR * 1.6 * DT; if (v < 0) v = 0; c.v = v; c.s += v * DT;
    if (m && c.k < m && c.s - 0.01 > w.stops[c.k].at - SIZE[c.kind][0] + 1.2) c.k++;
    if (c.s >= w.L) { c.s -= w.L; c.o -= w.L; c.k = 0; }
  } }
  step++;
}
let blend = 0;
export function trafficTo(t, seed = 0) { if (seed !== seedNow) { seedNow = seed; step = -1; } t = Math.max(0, t); const want = Math.floor(t / DT) + 1; if (step < 0 || want < step) begin(); while (step < want) advance(); blend = t / DT - (want - 1); }
export const trafficS = c => { const s = c.o + (c.s - c.o) * blend; return s < 0 ? s + c.L : s; };
export function trafficAt(c, o, back = 0) { // back: how far behind its usual place it is, after being knocked over
  let s = trafficS(c) - back; if (s < 0) s += c.L; const A = Math.PI * c.q; let lat, fw = 0, dh = 0; o.v = c.v;
  if (s < c.S0) { along(c.l, c.a + s, o); lat = c.q; }
  else if ((s -= c.S0) < A) { const g = s / c.q; along(c.l, c.a + c.S0, o); lat = Math.cos(g) * c.q; fw = Math.sin(g) * c.q; dh = -g; }
  else if ((s -= A) < c.S0) { along(c.l, c.a + c.S0 - s, o); lat = -c.q; dh = Math.PI; }
  else { const g = (s - c.S0) / c.q; along(c.l, c.a, o); lat = -Math.cos(g) * c.q; fw = -Math.sin(g) * c.q; dh = Math.PI - g; }
  o.x += Math.cos(o.h) * lat + Math.sin(o.h) * fw; o.z += -Math.sin(o.h) * lat + Math.cos(o.h) * fw; o.h += dh; return o; // India drives on the left
}
export const TRAINS = 4, TRAIN_CARS = 7, CAR_LEN = 17; const TV = 52, TL = rail.len + TRAIN_CARS * CAR_LEN;
export function trainCar(k, j, t, o) { // car j of train k; false while it is off the map
  const c = (t * TV + k * TL * 2 / TRAINS) % (2 * TL), s = c < TL ? c - j * CAR_LEN : 2 * TL - c - (TRAIN_CARS - 1 - j) * CAR_LEN; if (s < 4 || s > rail.len - 2) return false; along(rail, s, o); if (c >= TL) o.h += Math.PI; return true;
}
export const RAIN_CYCLE = 240, RAIN_LEN = 50;
export function rainAt(t) { const s = t % RAIN_CYCLE, a = RAIN_CYCLE - RAIN_LEN; return s < a ? 0 : Math.min(1, (s - a) / 5, (RAIN_CYCLE - s) / 5); }
