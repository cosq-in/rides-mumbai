// Things to buy with rupees earned in the game, and the daily missions.
import { AREAS, REGIONS, rng } from './map.js';
export const GEAR = [
  { id: 'kaali', slot: 'paint', name: 'Kaali-peeli', price: 600, c: '#22252e', a: '#ffd21f', text: 'TAXI (NOT REALLY)' },
  { id: 'truck', slot: 'paint', name: 'Truck art', price: 1200, c: '#1f6fd6', a: '#ffcf1f', b: '#ff3d8b', text: 'HORN OK PLEASE' },
  { id: 'filmi', slot: 'paint', name: 'Filmi pink', price: 900, c: '#ff3d8b', a: '#ffffff', b: '#ffd21f', text: 'ITEM NUMBER' },
  { id: 'rang', slot: 'paint', name: 'Holi hangover', price: 1500, c: '#ffffff', a: '#ff3d8b', b: '#17c3b2', text: 'BURA NA MAANO' },
  { id: 'sona', slot: 'paint', name: 'Pure sona', price: 5000, c: '#ffc21a', a: '#fff3b0', b: '#ff8f1f', text: 'EMI PENDING' },
  { id: 'matka', slot: 'hat', name: 'Matka', price: 300 }, { id: 'vada', slot: 'hat', name: 'Vada pav', price: 450 }, { id: 'kulfi', slot: 'hat', name: 'Kulfi', price: 500 }, { id: 'pagdi', slot: 'hat', name: 'Royal pagdi', price: 800 }, { id: 'mukut', slot: 'hat', name: 'Raja crown', price: 1500 }, { id: 'fan', slot: 'hat', name: 'Table fan', price: 1000 },
  { id: 'truckhorn', slot: 'horn', name: 'Truck horn', price: 250 }, { id: 'murga', slot: 'horn', name: 'Rooster', price: 300 }, { id: 'shehnai', slot: 'horn', name: 'Shehnai', price: 450 }, { id: 'dhol', slot: 'horn', name: 'Dhol', price: 500 }, { id: 'aunty', slot: 'horn', name: 'Angry aunty', price: 700 }];
export const gearOf = id => GEAR.find(g => g.id === id);

const T = [ // text, target, how much one happening counts for
  a => ({ text: `Deliver 2 orders to ${a.area}`, n: 2, f: e => e.drop === a.area ? 1 : 0 }), a => ({ text: `Drop 3 orders in the ${['North', 'Centre', 'South'][a.region]}`, n: 3, f: e => e.region === a.region ? 1 : 0 }),
  () => ({ text: 'Deliver 4 orders on time', n: 4, f: e => e.drop && e.onTime ? 1 : 0 }), () => ({ text: 'Deliver 2 weird orders', n: 2, f: e => e.weird ? 1 : 0 }), () => ({ text: 'Earn ₹900', n: 900, f: e => e.earn || 0 }), () => ({ text: 'Get 3 on-time drops in a row', n: 3, max: 1, f: e => e.streak || 0 }),
  () => ({ text: 'Finish today’s timed run', n: 1, f: e => e.run ? 1 : 0 }), () => ({ text: 'Deliver a flash order', n: 1, f: e => e.flash ? 1 : 0 }), () => ({ text: 'Deliver to 3 different areas', n: 3, max: 1, f: e => e.areas || 0 }), () => ({ text: 'Deliver on the Sea Link', n: 1, f: e => e.drop === 'Sea Link' ? 1 : 0 })];
export const MISSION_PAY = 200, ALL_PAY = 400;
const cache = {};
export function missionsFor(day) { if (cache[day]) return cache[day]; let s = 17; for (const c of day) s = Math.imul(s, 33) + c.charCodeAt(0) | 0; const r = rng(s), pool = T.slice(2), out = [T[r() < .5 ? 0 : 1]]; while (out.length < 3) out.push(pool.splice((r() * pool.length) | 0, 1)[0]); return cache[day] = out.map(f => f({ area: AREAS[(r() * AREAS.length) | 0], region: (r() * REGIONS.length) | 0 })); }

export const WEIRD = {
  cake: { food: 'a 3-tier wedding cake', name: 'Cake', tip: 'No drifting, no crashing!' }, soup: { food: '20 litres of hot sambar, no lid', name: 'Sambar', tip: 'Corner gently or it spills' }, goat: { food: 'one live goat (Raju)', name: 'Raju', tip: 'He will jump off. Go and get him' },
  balloon: { food: '200 birthday balloons', name: 'Balloons', tip: 'You are very light now' }, uncle: { food: 'a sleeping uncle', name: 'Uncle', tip: 'Do not wake him. No horn, no crash' } };
