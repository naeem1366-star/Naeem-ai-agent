// Run only in a fresh, disposable sandbox DB. No external data or payment provider used.
import {strict as assert} from 'node:assert';
import pg from 'pg';import {randomUUID} from 'node:crypto';import {economy,dbOptions,categories} from '../server/economy.mjs';import {starter,make} from '../shared/city.js';
const pool=new pg.Pool(dbOptions(process.env));const svc=economy({...process.env,IMA_TEST_GC:'0'});
const db=async sql=>(await pool.query(sql)).rows;
const A={staff:{id:'alpha',role:'owner'}},B={staff:{id:'beta',role:'finance'}},R={staff:{id:'rho',role:'review'}},V={staff:{id:'reader',role:'audit'}};
const code=()=>`SIM-${randomUUID().slice(0,8).toUpperCase()}`;
const play=(i,family)=>({room:'qa',plot:i,subject:'qa'+i,alias:'آوا',family,verified:true,canBuild:true,mine:()=>({version:1,bp:starter(i)})});
const u=play(1,'house-a'),v=play(2,'house-b'),z=play(3,'house-a');
const call=(i,action,d={},key=randomUUID())=>svc.run(i,{action,key,data:i.staff?{reason:'sandbox QA',...d}:d});const state=i=>call(i,'state');const fail=async (fn,status)=>assert.rejects(fn,e=>status?e.status===status:[400,403,409].includes(e.status));
let passed=0;async function test(label,fn){await fn();console.log('PASS',++passed,label)}
const fund=async(amount,kind='manual',extra={})=>call(A,'fund',{kind,ref:code(),currency:'EUR_TEST',amount,...extra});
const approveFund=id=>call(B,'fundReview',{id,ok:true});
const rate=async patch=>{const {version,author,created,reason,...rest}=(await state(A)).policy;return (await call(A,'rate',{...rest,...patch,previous:version})).version};
const submit=async(i,index,category='game',price=300)=>{const city=starter(i.plot);city.items.push(make('star',index%11+1,Math.floor(index/11),{id:'star'+index}));city.rule.seconds=60+index;
 return call({...i,mine:()=>({bp:city,version:index+1})},'submit',{category,style:'adventure',rights:true,version:index+1,price,piece:'star'+index})};
const publish=(id,opts={})=>call(R,'reviewWork',{id,ok:true,safety:true,ownership:true,quality:5,originality:5,...opts});
const reward=(id,ok=true)=>call(R,'reward',{id,ok,evidence:true});
const give=(wallet,amount)=>call(A,'gc',{wallet,ref:code(),amount,type:'purchase_gc'});
const guardian=wallet=>call(B,'guardian',{wallet,ref:code(),region:'ZZ',method:'sandbox',ok:true});
const run=async()=>{
 const fresh=await state(A);assert.equal(fresh.members.length,0,'Provide a NEW database.');
 const [m,n,l]=await Promise.all([state(u),state(v),state(z)]);const uid=m.me.id,vid=n.me.id;
 let p,work,sale,g,q;
 await test('No real-money mode, hidden test rate, no privileges for clients or auditors',async()=>{
  assert.throws(()=>economy({IMA_ECONOMY:'live'}));assert.equal(m.policy.ec_per_token,undefined);await fail(call(u,'fund'),403);await fail(call(V,'rate'),403);await fail(call(R,'gc'),403);await fail(call(u,'convert',{version:1,policy:1,tokens:2}),409);
 });
 await test('Idempotent two-person deposit; no budget before review',async()=>{
 const ref=code(),key=randomUUID(),d={amount:1,kind:'manual',currency:'EUR_TEST',ref};const a=await call(A,'fund',d,key);assert.deepEqual(await call(A,'fund',d,key),a);
 await fail(call(A,'fund',{...d,amount:2},key),409);await fail(call(A,'fundReview',{id:a.id,ok:true}),403);assert.equal(+(await state(A)).pool.funded,0);await approveFund(a.id);await fail(approveFund(a.id),409);assert.equal(+(await state(A)).pool.available,1);
 });
 await test('Activity ownership, safety and no duplicate content',async()=>{
  work=await submit(u,0);await fail(submit(u,0),409);await fail(publish(work.id,{safety:false}));await fail(publish(work.id,{ownership:false}));await fail(publish(work.id,{quality:1}));assert.equal((await state(v)).market.length,0);await publish(work.id);
 });
 await test('No unfunded reward; rollback preserves pending claim',async()=>{
  await fail(reward(work.claim),409);assert.equal(+(await state(u)).me.ec,0);assert.equal((await state(u)).works[0].reward,'pending');
  for(const k of ['manual','commission','sponsor','special'])await approveFund((await fund(2000,k)).id);
  p=await rate({enabled:true,daily_cap:1000000});
 });
 await test('Reward concurrency and 10 distinct eligible categories',async()=>{
  const r=await Promise.allSettled(Array.from({length:6},()=>reward(work.claim)));assert.equal(r.filter(x=>x.status==='fulfilled').length,1);assert.equal(+(await state(u)).me.ec,32500);
  for(const [j,k] of categories.entries()){
   if(j===0)continue;
   let user=u;if(k==='decor'){user={...u};const design=starter(1);design.items.push(make('gate',4,0,{id:'gate'}));user.mine=()=>({bp:design,version:12})}
   const a=k==='decor'?await call(user,'submit',{category:k,style:'toy',rights:true,price:0,version:12,piece:'gate'}):await submit(user,j,k);
   await publish(a.id);await reward(a.claim);
  }assert.equal((await state(A)).rewards.length,10);
 });
 await test('Negative balances denied and GC cannot be converted',async()=>{
  await fail(give(vid,-1));await give(vid,400);await fail(call(v,'convert',{version:p,policy:p,tokens:1}),409);await fail(call(v,'buy',{id:work.id,price:0,policy:p}));await fail(call(z,'buy',{id:work.id,price:300,policy:p}),403);
 });
 await test('One license only under concurrent buys, shares, private use and review',async()=>{
  const d={id:work.id,price:300,policy:p};const results=await Promise.allSettled([call(v,'buy',d),call(v,'buy',d)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);const row=(await state(A)).sales[0];sale=row.id;assert.equal(row.creator_ec,210);assert.equal(row.cost_gc,15);assert.equal(row.platform_gc,75);assert.equal(+(await state(v)).me.gc,100);
  const use=()=>call(R,'reviewSale',{id:sale,ok:true,evidence:true});await fail(use(),409);await fail(call(v,'installed',{id:work.id}),403);await call({...v,trustedInstall:true},'installed',{id:work.id});await call(v,'rateWork',{id:work.id,stars:4,feedback:'fun'});await fail(call(v,'rateWork',{id:work.id,stars:5,feedback:'fun'}),409);await use();await fail(use(),409);assert.equal((await state(u)).market.find(x=>x.id===work.id).players,1);
 });
 await test('Rejected sale refunds GC once, license disabled',async()=>{
  const t=(await state(v)).market.find(x=>!x.license&&x.price===300);await give(vid,200);
  const s=await call(v,'buy',{id:t.id,price:t.price,policy:p});await call(R,'reviewSale',{id:s.id,ok:false,evidence:false});assert.equal(+(await state(v)).me.gc,300);await fail(call(v,'readLicense',{id:t.id}),409);
 });
 await test('Concurrent conversion and immutable old rates',async()=>{
  const res=await Promise.allSettled(Array.from({length:5},()=>call(u,'convert',{version:p,policy:p,tokens:210})));assert.equal(res.filter(x=>x.status==='fulfilled').length,1);let before=(await state(A)).pool;
  q=await rate({ec_per_token:500,cents_per_token:4,daily_cents:180,fee_bp:100,legal_bp:100});assert.deepEqual((await state(A)).pool,before);await fail(call(u,'convert',{version:p,policy:p,tokens:10}),409);
  await call(u,'convert',{version:p,policy:q,tokens:1});assert.equal(+(await state(u)).me.ec,114210);
 });
 const withdraw=(tokens=100,extra={})=>call(u,'withdraw',{version:p,policy:q,guardian:g?.id,tokens,...extra});
 await test('Guardian, minimum, caps, immutable amount, hold concurrency',async()=>{
  await fail(withdraw());g=await guardian(uid);await fail(withdraw(2));await fail(withdraw(181),409);await fail(withdraw(30,{gross:1}));const res=await Promise.allSettled([withdraw(),withdraw()]);assert.equal(res.filter(x=>x.status==='fulfilled').length,1);assert.equal(+(await state(u)).me.held,100)
 });
 const go=async(id,status,staff=B,reference)=>{const row=(await state(B)).queue.find(x=>x.id===id);return call(staff,'withdrawReview',{id,seq:row.seq,status,reference})};
 await test('Blocked, appeal, information, rejection and hold reversal',async()=>{
  const id=(await state(u)).queue[0].id;await fail(go(id,'paid',B,code()));await go(id,'blocked');const c=await call(u,'appeal',{id,kind:'withdrawal'});await call(R,'case',{id:c.id,block:true});await go(id,'info');await go(id,'review');await go(id,'rejected');assert.equal(+(await state(u)).me.held,0);assert.equal(+(await state(u)).me.ima,211);
 });
 await test('Two actors for manual payment; same reference and double-payment rejected',async()=>{
  const {id}=await withdraw();await go(id,'review');await go(id,'approved');await go(id,'payable');const ref=code();await fail(go(id,'paid',B,ref),403);
  const arr=await Promise.allSettled([go(id,'paid',A,ref),go(id,'paid',A,ref)]);assert.equal(arr.filter(x=>x.status==='fulfilled').length,1);
  const current=await state(u);assert.equal(+current.me.paid,98);assert.equal(+current.me.held,0);assert.equal(+(await state(A)).pool.spent,100);
  const other=await withdraw(30);await go(other.id,'review');await go(other.id,'approved');await go(other.id,'payable');await fail(go(other.id,'paid',A,ref),409);await go(other.id,'rejected');
 });
 await test('Suspension does not delete old ledger; appeal restores access',async()=>{
  await call(R,'suspend',{wallet:uid,on:true});await fail(withdraw(10),403);const a=await call(u,'appeal',{kind:'suspension',id:uid});await call(R,'case',{id:a.id,block:true});assert.equal((await state(u)).me.suspended,false);
 });
 await test('Subscription allocation conserves cents; periodic financial statements',async()=>{
  const before=+(await state(A)).pool.funded;
  const sub=await fund(399,'subscription',{pool_bp:2500,plan:'plus',subscriber:uid});await approveFund(sub.id);assert.equal(+(await state(A)).pool.funded,before+99);assert.equal((await state(u)).plans[0].plan,'plus');
  for(const period of ['day','week','month']){const a=await call(V,'report',{period});assert(a.rows.some(t=>+t.subscriptions===399));assert(+a.pool.available>=0)}
 });
 await test('20 simultaneous wallets and isolated statements',async()=>{
  const each=await Promise.all(Array.from({length:20},(_,i)=>state(play(i+50))));assert.equal(new Set(each.map(x=>x.me.id)).size,20);assert(each.every(x=>x.tx.length===0&&x.queue.length===0));
 });
 await test('Rewards rejected when unsafe, content report and takedown',async()=>{
  const a=await call(v,'reportWork',{id:work.id,kind:'unsafe'});await call(R,'case',{id:a.id,block:true});assert(!(await state(v)).market.some(x=>x.id===work.id));await fail(call(v,'readLicense',{id:work.id}),409);
 });
 await test('Backend SQL grants, append-only protection and full reconciliation',async()=>{
  const conn=await pool.connect();try{await conn.query('begin; set local role ima_econ_backend');await assert.rejects(conn.query('delete from ima_econ.wallet_transactions where false'),{code:'42501'});await conn.query('rollback');await conn.query('begin');await assert.rejects(conn.query('update ima_econ.admin_audit_logs set reason=reason where false'),{code:'42501'});await conn.query('rollback');}finally{conn.release()}
  const [summary]=await db('select * from ima_econ.pool_state');assert.equal(+summary.funded,+summary.spent+(+summary.available)+(+summary.committed));const [bad]=await db('select count(*) n from ima_econ.balances where least(ec,gc,ima,held)<0');assert.equal(+bad.n,0);
  const [audit]=await db("select count(*) n from ima_econ.operations o where actor like 'staff:%' and not exists(select 1 from ima_econ.admin_audit_logs a where a.op_id=o.id)");assert.equal(+audit.n,0);
  console.log('reconciliation',summary);
 });
 console.log('FINANCIAL TEST GROUPS PASSED',passed);
};
try{await run()}finally{await svc.close();await pool.end()}
