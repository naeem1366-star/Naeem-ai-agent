import {strict as assert} from 'node:assert';import {randomUUID,randomBytes} from 'node:crypto';import {once} from 'node:events';import {launch} from '../server/main.mjs';import {office} from '../server/office.mjs';import {economy} from '../server/economy.mjs';import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';
const dir=mkdtempSync(join(tmpdir(),'ima-economy-')),env={...process.env,IMA_MODE:'app',IMA_APP_KEY:randomBytes(32).toString('hex'),IMA_DB:join(dir,'test.db'),IMA_TEST_GC:'0'};
const money=economy(env);const staff={staff:{id:'operator',role:'owner'}};const admin=(action,d={})=>money.run(staff,{action,data:{...d,reason:'Verification'},key:randomUUID()});
let server,base;
async function start(){server=launch(env);server.listen(0,'127.0.0.1');await once(server,'listening');base='http://127.0.0.1:'+server.address().port;}
async function stop(){server.closeAllConnections();server.close();await once(server,'close')}
const send=async(path,b,auth,expected=200)=>{const r=await fetch(base+'/v1/'+path,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+auth},body:JSON.stringify(b)});const out=await r.json();assert.equal(r.status,expected,JSON.stringify(out.error));return out};
const joinCity=async member=>{let t=await send('launch',{member,room:'seed',canBuild:true,canChat:true},env.IMA_APP_KEY);return send('join',{ticket:t.ticket})};
const cash=(a,action,data={},status=200)=>send('economy',{action,data,key:randomUUID()},a.token,status);
const astate=a=>cash(a,'state');
try{
 await start();const a=await joinCity('artist'),b=await joinCity('buyer');
 await send('economy',{action:'state'},'none',401);await cash(a,'gc',{},403);await cash(a,'installed',{},403);await cash(a,'readLicense',{},403);
 const s=await astate(b);assert.equal(s.me.plot,2);console.log('PASS: 2 HTTP members and inaccessible staff or internal methods');
 await admin('gc',{ref:'SIM-HOST-'+randomUUID().slice(0,7).toUpperCase(),wallet:s.me.id,type:'test_gc',amount:600});
 const design=await send('plan',{plot:1,version:0,text:'سه ستاره و یک سیبل در ۷۰ ثانیه',point:{x:6,z:0}},a.token);await send('commit',{plot:1,version:0,ticket:design.ticket},a.token);
 const item=await cash(a,'submit',{category:'game',style:'race',version:1,price:400,rights:true});const id=item.id;assert(!(await astate(b)).market.some(w=>w.id===id));
 await admin('reviewWork',{id,ok:true,quality:4,originality:4,safety:true,ownership:true});const next=await astate(b);assert(next.market.some(w=>w.id===id));console.log('PASS: city blueprint from session -> moderation -> public metadata');
 const sale=await cash(b,'buy',{id,price:400,policy:next.policy.version});let preview=await send('plan',{plot:2,version:0,license:id},b.token);assert.equal(preview.bp.rule.seconds,70);
 const commit=await send('commit',{plot:2,version:0,ticket:preview.ticket},b.token);assert(!commit.usageWarning);assert.equal(commit.me.bp.items.length,design.bp.items.length);await cash(b,'rateWork',{id,feedback:'design',stars:5});
 await admin('reviewSale',{id:sale.id,ok:true,evidence:true});const seller=await astate(a);assert.equal(+seller.me.ec,280);assert.equal(seller.market.find(x=>x.id===id).players,1);assert.equal(+seller.market.find(x=>x.id===id).rating,5);
 await send('undo',{plot:2,version:1},b.token);console.log('PASS: buy, licensed preview, install, rating, moderation, earnings, undo');
 const save=await cash(b,'backup',{version:2});await send('plan',{plot:1,version:1,backup:save.id},a.token,409);
 const restore=await send('plan',{plot:2,version:2,backup:save.id},b.token);assert.equal(restore.engine,'backup');assert.equal(+(await astate(b)).me.gc,150);console.log('PASS: paid archive preview, owner only');
 const piece=await cash(a,'submit',{category:'item',style:'toy',version:1,piece:design.bp.items.at(-1).id,price:10,rights:true});await admin('reviewWork',{id:piece.id,ok:true,quality:5,originality:4,safety:true,ownership:true});await cash(b,'buy',{id:piece.id,price:10,policy:next.policy.version});const add=await send('plan',{plot:2,version:2,license:piece.id},b.token);assert.equal(add.bp.items.length,b.me.bp.items.length+1);assert.equal(add.engine,'licensedPiece');console.log('PASS: single item installation is additive');
 await send('logout',{},a.token);await cash(a,'state',{},401);await stop();await start();const again=await joinCity('artist'),reloaded=await astate(again);assert.deepEqual(reloaded.me,seller.me);assert.deepEqual(reloaded.tx,seller.tx);assert.equal(again.me.version,1);console.log('PASS: logout, node restart and relogin preserve city, history and wallet');
 const guest=await joinCity('viewer');const {me}=await astate(guest);assert.notEqual(me.id,seller.me.id);assert(!JSON.stringify(await astate(guest)).includes(seller.me.id));console.log('PASS: no other wallet id or financial history in public state');
}finally{if(server.listening)await stop();await money.close();rmSync(dir,{recursive:true,force:true})}
