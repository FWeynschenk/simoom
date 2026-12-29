// node tools/scene.mjs <dir> <name...>: stages single moments and takes a picture of each. Runs three at a time.
import { serve, open } from './page.mjs';
const still = { mx: 0, mz: 0, pitch: 0.1, yaw: 0 }, P = [390, 844], L = [844, 390], KEY = { isMobile: false, hasTouch: false };
const step = `const go=(n,o={})=>{for(let k=0;k<n;k++)S.sim.step(1/60,{mx:0,mz:0,yaw:S.inp.yaw,pitch:S.inp.pitch,...o})};const ticks=n=>{for(let k=0;k<n;k++)S.tick(1/30)};document.getElementById('title').style.display='none';S.freeze();`;
const SC = {
  sign: [P, `S.start(3);S.sim.t=9;go(100);S.sim.p.x=-6.7;S.sim.p.z=-2;S.face(-1.3,-.12);S.sim.noise=1;S.sim.p.inv=99;S.sim.thumpers=1;S.sim.callWorm();S.sim.worm.x=2;S.sim.worm.z=-5;S.sim.worm.drum={};S.sim.worm.fx=60;S.sim.worm.fz=-60;ticks(78)`],
  breach: [P, `S.start(3);go(100);S.face(0,.32);S.sim.p.inv=99;S.sim.callWorm();S.sim.worm.x=-1;S.sim.worm.z=-4;S.sim.worm.drum={};S.sim.worm.t=3.3;ticks(26)`],
  breach2: [L, `S.start(13);go(100);S.face(0,.2);S.sim.p.inv=99;S.sim.callWorm();S.sim.worm.x=2;S.sim.worm.z=-6;S.sim.worm.drum={};S.sim.worm.t=3.3;ticks(46)`],
  pop: [P, `S.start(2);go(150);S.sim.p.inv=99;const o=S.sim.orbs[0];o.x=0;o.z=-1;o.y=3.5;S.face(0,.17);S.tick(1/60);S.sim.cd=0;S.sim.step(1/60,{mx:0,mz:0,yaw:0,pitch:.19,fire:true});for(let i=0;i<22;i++)S.tick(1/60)`],
  sight: [P, `S.start(21);go(170);S.sim.p.inv=99;S.sim.sight=1;S.inp.sight=true;S.face(0,.12);S.sim.orbs.forEach((o,i)=>{o.x=i*4-2;o.z=0-i*3;o.y=3});ticks(24)`],
  mother: [L, `S.start(5);go(170);S.sim.p.inv=99;S.sim.shield=true;S.sim.arm='twin';S.face(0,.12);ticks(20)`],
  glass: [P, `S.start(10);go(200);S.sim.p.inv=99;S.sim.orbs[0].shell=0;S.sim.items.push({k:'shield',x:0,y:1,z:3,vy:0,t:0},{k:'twin',x:1.6,y:1,z:2,vy:0,t:0});S.sim.drums.push({x:-1.6,y:0,z:4,t:0,on:true,beat:.3});S.face(0,.02);ticks(10)`],
  old: [P, `S.start(23);S.sim.p.inv=99;S.sim.p.z=0;S.sim.old.next=0;go(290);for(let k=0;k<9;k++){const b=S.sim.old.boils[3],p=S.sim.p;S.face(Math.atan2(-(b.x-p.x),-(b.z-p.z)),Math.atan2(b.y-1.6,Math.hypot(b.x-p.x,b.z-p.z))-.1);S.tick(1/30)}`],
  win: [P, `S.start(4);S.sim.spice=31;S.sim.hits=0;S.sim.time=41;S.sim.end='win';S.sim.endT=2.1;ticks(3)`], dead: [L, `S.start(4);S.sim.end='dead';S.sim.how='orb';S.sim.endT=2.4;ticks(3)`],
  gear: [P, `S.save.spice=70;S.save.gear={reel:2,boots:1};S.map(4);document.getElementById('bGear').click()`], pause: [P, `S.start(4);document.getElementById('bPause').click()`],
  mapL: [L, `for(let i=0;i<14;i++)S.save.done[i]=[true,i%2===0,true];S.map(14)`], night: [P, `S.save.done={};for(let i=0;i<20;i++)S.save.done[i]=[true,true,true];S.map(20)`], home: [P, `document.getElementById('title').style.display='';ticks(70)`], homeL: [[1200, 630], `document.getElementById('title').style.display='';ticks(80)`],
  preview: [[1200, 630], `const t=document.getElementById('title');t.style.display='';t.querySelector('p').remove();document.getElementById('bStart').remove();ticks(80)`],
  keys: [[1280, 720], `S.start(0);go(120);S.face(0,.08);ticks(80)`, KEY],
};
const [dir, ...want] = process.argv.slice(2); for (const n of want) if (!SC[n]) { console.error('no such scene: ' + n + '. There are: ' + Object.keys(SC).join(' ')); process.exit(1); }
const list = want.length ? want : Object.keys(SC), s = await serve(); let bad = 0;
await Promise.all([0, 1, 2].map(async () => { for (let n; (n = list.shift());) { const [[w, h], js, o] = SC[n], p = await open(s.url, w, h, o); try { await p.waitForFunction(() => window.S && !document.getElementById('bStart').disabled, null, { timeout: 90000 }); await p.evaluate(`{${step}${js}}`); await p.evaluate(() => { S.state = 'still'; }); await p.waitForTimeout(600); await p.screenshot({ path: `${dir}/${n}.png`, timeout: 60000 }); } catch (e) { p.log.push(String(e).slice(0, 600)); } if (p.log.length) { bad++; console.log(n, p.log.join('\n')); } await p.context().browser().close(); } })); s.close(); console.log(bad ? bad + ' with errors' : 'all clean');
