import {createRequire} from 'node:module';
import {createHash,randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {check,number,shape,validate,Problem} from './rules.mjs';
import {challenges,starter} from '../shared/city.js';
import {loadState,report} from './statements.mjs';
import {adminCommand,requestCash} from './finance.mjs';
const hash=(s)=>createHash('sha256').update(s).digest('hex');
export const categories=['game','level','map','item','mission','decor','event','contest','host','creative'];
const styles=['parkour','race','puzzle','football','adventure','island','garden','home','toy','weekly','season'];
const staffOps={audit:[],review:['reviewWork','reward','reviewSale','case','suspend','guardian'],finance:['fund','fundReview','gc','withdrawReview','guardian'],owner:['fund','fundReview','gc','withdrawReview','guardian','rate','budget','reviewWork','reward','reviewSale','case','suspend']};
export const uuid=x=>{check(typeof x==='string'&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(x),'شناسه معتبر نیست.');return x};
export const ref=x=>{check(typeof x==='string'&&/^SIM-[A-Z0-9_-]{4,32}$/.test(x),'شناسه باید آزمایشی و با پیشوند SIM- باشد.');return x};
export const positive=(n,m=1000000)=>number(n,1,m);
export function dbOptions(env){
 if(env.IMA_DATABASE_URL){
  const url=new URL(env.IMA_DATABASE_URL);check(['postgresql:','postgres:'].includes(url.protocol)&&!url.search,'Use a PostgreSQL URL without query parameters');
  return {connectionString:url.toString(),ssl:{rejectUnauthorized:true,...(env.IMA_DB_CA?{ca:readFileSync(env.IMA_DB_CA,'utf8')}:{})}};
 }
 check(['localhost','::1','127.0.0.1'].includes(env.PGHOST)||env.PGHOST?.startsWith('/'),'Set a local PGHOST or IMA_DATABASE_URL.');
 return {host:env.PGHOST,user:env.PGUSER,database:env.PGDATABASE,port:+env.PGPORT||5432,password:env.PGPASSWORD};
}
export function economy(env){
 if(!env.IMA_ECONOMY)return null;
 check(env.IMA_ECONOMY==='sandbox','Only sandbox is implemented.');
 const pg=createRequire(import.meta.url)('pg');const pool=new pg.Pool({...dbOptions(env),max:6,connectionTimeoutMillis:5500,idleTimeoutMillis:10000});
 pool.on('error',e=>console.warn('Database unavailable',e.code));
 async function run(identity,body){
  shape(body,['action','key','data']); const {action,key,data:d={}}=body;
  check(typeof action==='string'&&/^[a-zA-Z]{1,24}$/.test(action)&&d&&typeof d==='object'&&!Array.isArray(d));
  const staff=identity.staff, admin=!!staff;
  if(admin) check(Object.hasOwn(staffOps,staff.role)&&(['state','report'].includes(action)||staffOps[staff.role].includes(action)),'این نقش مجوز انجام عملیات را ندارد.',403);
  else check(['state','submit','buy','rateWork','reportWork','appeal','convert','withdraw','unlock','readLicense','installed','backup','readBackup'].includes(action),'عملیات مجاز نیست.',403);
  if(!['state','readLicense','readBackup'].includes(action))uuid(key);
  let c;
  try{
   c=await pool.connect();await c.query('begin isolation level read committed');await c.query(`set local role ima_econ_backend; set local search_path=ima_econ,pg_catalog;set local timezone='UTC';set local statement_timeout='8s';set local lock_timeout='5s'`);
   const all=async(sql,...args)=>(await c.query(sql,args)).rows;
   const one=async(...args)=>(await all(...args))[0];
   const need=async(...args)=>{const x=await one(...args);check(x,'رکورد موجود نیست یا وضعیت آن تغییر کرده است.',409);return x};
   // One transaction lock for this pilot pool. All decisions are read AFTER this point.
   await one('select pg_advisory_xact_lock(4923127,11)');
   let w,me;
   if(!admin){
    const {room,subject,plot,alias,verified,family}=identity;
    w=await need(`insert into wallets(room,subject,plot,alias,verified) values($1,$2,$3,$4,$5) on conflict(room,subject) do update set alias=excluded.alias where wallets.plot=excluded.plot returning *`,room,subject,plot,alias,!!verified);me=w.id;
    if(env.IMA_TEST_GC==='1'&&!verified&&!(await one("select 1 from wallet_transactions where wallet=$1 and kind='test_gc'",me))){
    const welcome=await need("insert into operations(actor,request,op,fingerprint)values('system', $1,'sandbox starter','test') returning id",me);
    await all("insert into wallet_transactions(wallet,op_id,kind,version,gc,source,reason) values($1,$2,'test_gc',1,500,$2,'test allocation only')",me,welcome.id);
    }
    if(family) await all('insert into family_signals(wallet,family_hash) values($1,$2) on conflict do nothing',me,hash(room+'|'+family));
    if(w.suspended)check(['state','appeal','reportWork'].includes(action),'سرویس اقتصادی حساب معلق است. بازی عادی آزاد است.',403);
   }
   const actor=admin?'staff:'+staff.id:'member:'+me;
   const policy=await need('select * from conversion_rates order by version desc limit 1');
   const ctx={all,one,need,me,w,actor,admin,identity,policy,action,d};
   if(['state','readLicense','readBackup'].includes(action)){
    let result=action==='state'?await loadState(ctx):action==='readBackup'?await need('select id,blueprint from snapshots where wallet=$1 and id=$2',me,uuid(d.id)):await need(`select t.category,t.blueprint,t.id from works t join marketplace_sales s on s.work=t.id join wallets o on o.id=t.owner where s.buyer=$1 and t.id=$2 and t.status='approved' and not o.suspended and not(o.plot=any($3::int[])) and not exists(select 1 from sale_reviews v where v.sale=s.id and not v.accepted)`,me,uuid(d.id),identity.blocks||[]);
    await c.query('commit');return result;
   }
   const fingerprint=hash(JSON.stringify([action,d]));
   const prior=await one('select o.fingerprint,r.result from operations o join receipts r on r.op_id=o.id where o.actor=$1 and o.request=$2',actor,key);
   if(prior){check(prior.fingerprint===fingerprint,'شناسهٔ تکراری با دادهٔ متفاوت.',409);await c.query('commit');return prior.result}
   const op=(await need('insert into operations(actor,request,op,fingerprint) values($1,$2,$3,$4) returning id',actor,key,action,fingerprint)).id;
   ctx.op=op;ctx.post=async(wallet,kind,source,reason,{gc=0,ec=0,ima=0,held=0,paid=0,version=policy.version})=>{
    return need('insert into wallet_transactions(wallet,op_id,kind,source,reason,version,gc,ec,ima,held,paid) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id',wallet,op,kind,source,reason,version,gc,ec,ima,held,paid);
   };
   let result;
   if(admin){
    const reason=d.reason; check(typeof reason==='string'&&reason.trim().length>=3&&reason.length<=160&&!/[<>@]|https?:|[۰-۹0-9]{7}/i.test(reason),'دلیل کوتاه و بدون اطلاعات شخصی الزامی است.');
    result=action==='report'?await report(ctx):await adminCommand(ctx);
    await all('insert into admin_audit_logs(op_id,actor,action,reason,detail) values($1,$2,$3,$4,$5)',op,actor,action,reason,{input:d,result:action==='report'?{rows:result.rows.length}:result});
   }else result=await member(ctx);
   await all('insert into receipts(op_id,result) values($1,$2)',op,result);await c.query('commit');return result;
  }catch(e){
   if(c)await c.query('rollback').catch(()=>{});if(e instanceof Problem)throw e;
   if(e.code==='23505')throw new Problem('این رویداد، اثر یا مرجع قبلاً ثبت شده است.',409);
   if(e.code==='P0001')throw new Problem(e.message==='pool shortfall'?'بودجهٔ آزاد صندوق کافی نیست.':e.message==='insufficient balance'?'موجودی این واحد کافی نیست.':'ترتیب عملیات معتبر نیست.',409);
   if(['23514','23503','22003','22P02','23502'].includes(e.code))throw new Problem('مقادیر یا ارتباط رکوردها معتبر نیست.',400);
   console.error('Economy transaction rolled back:',e.code||e.name);throw new Problem('سرویس اقتصادی در دسترس نیست. تغییر ناقص ذخیره نمی‌شود.',503);
  }finally{c?.release()}
 }
 return {run,close:()=>pool.end()};
}
async function member(ctx){
 const {one,need,all,actor,policy,me,identity,w,action,d,op,post}=ctx;
 if(action==='backup'){
  shape(d,['version']);check(identity.canBuild,'مجوز ساخت لازم است.',403);
  const city=identity.mine();check(d.version===city.version,'نسخه عوض شده است.',409);validate(city.bp);
  const total=await one('select count(*)::int n from snapshots where wallet=$1',me);check(total.n<40,'سقف ۴۰ طرح بایگانی شده است.');
  const snap=await need('insert into snapshots(wallet,city_version,blueprint,op_id) values($1,$2,$3,$4) returning id',me,d.version,city.bp,op);
  await post(me,'unlock',snap.id,'snapshot',{gc:-50});return snap;
 }
 if(action==='submit'){
  shape(d,['category','style','price','rights','piece','version']);check(identity.canBuild&&d.rights===true&&categories.includes(d.category)&&styles.includes(d.style),'مجوز انتشار و تأیید مالکیت لازم است.',403);
  const price=number(d.price,0,100000);const city=identity.mine();check(d.version===city.version,'نسخهٔ زمین تغییر کرده؛ ابتدا صفحه را به‌روز کن.',409);check(city.version>0,'ابتدا در کارگاه یک طرح تازه بساز و ثبت کن.');let bp=structuredClone(city.bp);
  if(['item','decor'].includes(d.category)){
   const item=bp.items.find(o=>o.id===d.piece);check(item,'قطعه را انتخاب کن.');bp.items=[{...item,x:0,z:0}];bp.rule={seconds:90,ordered:false};
  }
  if(['game','level','mission'].includes(d.category))check(bp.items.some(x=>challenges.includes(x.kind)),'اول دروازه، سیبل یا ستاره در زمینت ثبت کن.');
  validate(bp);check(bp.items.length>0,'اثر خالی قابل انتشار نیست.');
  const builtIn=starter(identity.plot);
  const encode=({id,...o})=>JSON.stringify(Object.entries(o).sort());
  if(['item','decor'].includes(d.category)){
   check(!builtIn.items.some(o=>encode({...o,x:0,z:0})===encode(bp.items[0])),'قطعهٔ اولیه را بدون تغییر ارسال نکن.');
  }else check(JSON.stringify(builtIn.items.map(encode).sort())!==JSON.stringify(bp.items.map(encode).sort()),'طرح اولیه را تغییر بده.');
  const content=bp.items.map(({id,...part})=>JSON.stringify(Object.entries(part).sort())).sort();
  const fingerprint=hash(JSON.stringify([content,bp.rule.seconds,bp.rule.ordered]));
  const {n}=await one("select count(*)::int n from works where owner=$1 and created>now()-interval '1 day'",me);check(n<12,'سقف ارسال روزانه پر شده است.',429);
  const work=await need('insert into works(owner,category,style,city_version,fingerprint,blueprint,price)values($1,$2,$3,$4,$5,$6,$7) returning id',me,d.category,d.style,city.version,fingerprint,bp,price);
  const budget=await one('select base_ec from event_budgets where category=$1 order by id desc limit 1',d.category);
  const claim=await need('insert into reward_claims(work,base_ec) values($1,$2) returning id',work.id,Math.min(budget?.base_ec??50000,policy.reward_cap));
  return {id:work.id,claim:claim.id};
 }
 if(action==='buy'){
  shape(d,['id','price','policy']);check(policy.version===d.policy,'تعرفه تغییر کرد. صفحه را تازه کن.',409);
  const work=await need(`select t.*,a.plot from works t join wallets a on a.id=t.owner where t.id=$1 and a.room=$2 and t.status='approved' and not a.suspended and a.id<>$3`,uuid(d.id),w.room,me);
  check(work.price===d.price,'قیمت تغییر کرد.');check(!identity.blocks?.includes(work.plot),'ارتباط مسدود است.',403);
  const related=await one('select 1 from family_signals a join family_signals b using(family_hash) where a.wallet=$1 and b.wallet=$2',me,work.owner);check(!related,'این معامله نیاز به بررسی ارتباط حساب‌ها دارد.',403);
  const creator=Math.floor(work.price*policy.creator_bp/10000),fee=Math.floor(work.price*policy.cost_bp/10000);
  const sale=await need('insert into marketplace_sales(buyer,seller,work,price,creator_ec,cost_gc,platform_gc,version,op_id) values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id',me,work.owner,work.id,work.price,creator,fee,work.price-creator-fee,policy.version,op);
  if(work.price)await post(me,'buy',sale.id,'market license',{gc:-work.price});return sale;
 }
 if(action==='installed'){
  check(identity.trustedInstall,'تنها پس از ثبت در کارگاه.',403);
  await all(`insert into work_use(buyer,work,source) values($1,$2,'installed') on conflict do nothing`,me,uuid(d.id));return {ok:true};
 }
 if(action==='rateWork'){
  await need(`select 1 from marketplace_sales s join works t on t.id=s.work where s.work=$1 and s.buyer=$2 and t.status='approved' and not exists(select 1 from sale_reviews v where v.sale=s.id and not v.accepted)`,uuid(d.id),me);
  shape(d,['id','stars','feedback']);return need('insert into ratings(buyer,work,stars,feedback) values($1,$2,$3,$4) returning stars',me,uuid(d.id),positive(d.stars,5),d.feedback);
 }
 if(action==='reportWork'||action==='appeal'){
  shape(d,['id','kind']); const id=uuid(d.id);
  if(action==='reportWork'){
    check(['rights','unsafe','quality'].includes(d.kind));
    await need('select 1 from works t join wallets w on t.owner=w.id where t.id=$1 and w.room=$2 and t.status=$3',id,w.room,'approved');
  }else{
    check(['withdrawal','suspension','reward'].includes(d.kind));
    if(d.kind==='withdrawal')await need("select 1 from withdrawal_queue where wallet=$1 and id=$2 and status in ('blocked','rejected','info')",me,id);
    if(d.kind==='suspension')check(w.suspended&&id===me);
    if(d.kind==='reward')await need("select 1 from reward_claims c join works t on c.work=t.id where t.owner=$1 and c.id=$2 and c.status='rejected'",me,id);
  }
  return need('insert into cases(account,kind,target) values ($1,$2,$3) returning id',me,d.kind,id);
 }
 if(action==='unlock'){
  shape(d,['sku']);check(['frame','nightpack'].includes(d.sku));
  await all('insert into perks(wallet,sku,op_id) values($1,$2,$3)',me,d.sku,op);
  return post(me,'unlock',op,d.sku,{gc:d.sku==='frame'?-100:-200});
 }
 if(action==='convert'){
  shape(d,['version','tokens','policy']);check(policy.enabled&&policy.version===d.policy,'تبدیل متوقف است یا نرخ تغییر کرده است.',409);
  const tokens=positive(d.tokens),r=await need('select * from conversion_rates where version=$1',positive(d.version));
  const cost=positive(tokens*r.ec_per_token,2000000000);
  return post(me,'convert',op,'fixed vintage',{ec:-cost,ima:tokens,version:r.version});
 }
 if(action==='withdraw')return requestCash(ctx);
 check(false,'عملیات نامعتبر است.');
}
