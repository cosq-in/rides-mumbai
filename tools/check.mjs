import * as M from '../public/shared/map.js'; import {Room,MemoryStore} from '../public/shared/room.js';
console.log('doors',M.doors.length,'chai',M.chai.length,'traffic',M.traffic.length,'cows',M.cows.length);
let bad=0,ds=[]; for(let i=0;i<300;i++){const o=M.makeOrder(1000,2500,{region:i%3});ds.push(o.dist); if(M.wall(o.px,o.pz)<1||M.wall(o.dx,o.dz)<1)bad++;} console.log('bad spots',bad,'dist',Math.min(...ds),Math.max(...ds));
// every pair of nodes joined; every path clear of walls
let blocked=0,n=0,q={};for(const e of M.edges)for(let s=0;s<e.len;s+=3){n++;M.along(e,s,q);if(M.wall(q.x,q.z)<4)blocked++;}console.log('tight road samples',blocked,'/',n);
let w=0,m=0;for(let t=0;t<300;t+=6){M.trafficTo(t);for(const c of M.traffic){M.trafficAt(c,q);m++;if(M.wall(q.x,q.z)<.8)w++;}}console.log('traffic in walls',w,'/',m);
let seen=0;for(let t=0;t<200;t++)for(let k=0;k<4;k++)for(let j=0;j<7;j++)if(M.trainCar(k,j,t,q))seen++;console.log('train cars avg',seen/200);
for(const d of ['2026-12-28','2026-12-29','2026-12-30']){const r=M.dailyRun(d);console.log(d,r.len,r.gates.map(g=>g.zone).join(' > '));}
let t=0;const store=new MemoryStore(),room=new Room({store,now:()=>t});for(let i=0;i<14*900;i++){t+=1/14;room.tick(1/14);}const s=room.scores();console.log(JSON.stringify(s.teams),s.top.slice(0,3).map(p=>p.slice(1)).join(' | '),[...room.players.values()].filter(p=>Number.isNaN(p.x)).length,'NaN');
