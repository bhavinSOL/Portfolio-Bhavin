import {chromium} from '@playwright/test';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,channel:process.env.CHROME_PATH?undefined:'msedge',args:['--enable-gpu','--enable-unsafe-swiftshader']});
const quality=process.env.TIER||'Low',errors=[];
try{
const p=await browser.newPage({viewport:{width:1366,height:601}});
p.setDefaultTimeout(120000);
p.on('pageerror',e=>{console.error(e.message);errors.push(e.message)});
p.on('console',m=>{if(m.type()==='error'){console.error(m.text().slice(0,600));errors.push(m.text())}});
await p.addInitScript(quality=>{localStorage.setItem('lost-world-expedition-v1',JSON.stringify({prefs:{automatic:false,quality,lock:false,muted:true,audioChosen:true,fps:true}}));window.clockAt=450},quality);
await p.route('**/src/game/SkyCycle.tsx*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace(/const t\s*=\s*time\.current\b/,'const t = window.clockAt ?? time.current')})});
await p.route('**/src/game/Player.tsx*',async route=>{const response=await route.fetch();await route.fulfill({response,body:(await response.text()).replace(/:\s*spawn;/,': {x:9.5,z:-28.5};')})});
await p.goto(process.env.GAME_URL||'http://127.0.0.1:5174');
await p.getByRole('button',{name:'Enter the world'}).click();await p.locator('.hud').waitFor();
console.log(await p.evaluate(async()=>{
 const resources=performance.getEntriesByType('resource'),src=k=>resources.find(r=>r.name.includes(k)).name;
 const {input,useGame}=await import(src('/src/store.ts'));
 const {_roots}=await import(src('/@react-three_fiber.js'));
 const root=[..._roots.values()][0].store.getState(),{gl,scene,camera}=root;
 const ctx=gl.getContext(),dbg=ctx.getExtension('WEBGL_debug_renderer_info');
 const avatar=scene.getObjectByName('Expedition leader');
 input.yaw=-.74;input.pitch=-.13;
 const counts={};const render=gl.renderBufferDirect.bind(gl);
 gl.renderBufferDirect=function(cam,s,g,m,o,group){
 if(cam===camera&&o.isMesh){
 const n=o.name.replace(/\d+/g,'')||o.type;
 counts[n]=(counts[n]||0)+(g.index?.count||g.attributes.position.count)*(o.isInstancedMesh?o.count:1)/3;
 }
 return render(cam,s,g,m,o,group)
 };
 window.bench={root,avatar,input,useGame,counts};
 return [dbg&&ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL),avatar.position.toArray(),gl.domElement.width,gl.domElement.height]
}));
await p.waitForTimeout(1200);
for (const [phase,angle,time] of [['bank',-.74,450],['dark',-.74,1080],['cross',1.66,105]]){
 const result=await p.evaluate(async({angle,time})=>{
 const {root:{gl,camera,scene},avatar,input,counts}=window.bench;
 window.clockAt=time;input.yaw=angle;
 const raf=()=>new Promise(requestAnimationFrame);
 for(let i=0;i<10;i++)await raf();
 for(const n in counts)counts[n]=0;
 const frame=gl.info.render.frame,start=performance.now(),times=[];
 let a=start;
 for(let i=0;i<42;i++){await raf();const now=performance.now();times.push(now-a);a=now}
 return {fps:+(42000/(a-start)).toFixed(1),p95:Math.round(times.sort((a,b)=>a-b)[39]),calls:gl.info.render.calls,tri:gl.info.render.triangles,position:avatar.position.toArray(),eye:camera.position.toArray(),tiles:scene.getObjectsByProperty('name','Forest floor').filter(m=>m.visible).length,top:Object.entries(counts).sort((a,b)=>b[1]-a[1]).slice(0,14).map(([k,n])=>[k,Math.round(n/42)])};
 },{angle,time});
 console.log(phase,JSON.stringify(result));await p.screenshot({path:join(tmpdir(),'river-'+phase+'.png')});
 assert(result.tiles&&result.position[1]>-3.3);
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
