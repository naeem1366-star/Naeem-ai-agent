import {uuid,ref,positive,categories} from './economy.mjs';
import {check,number,shape} from './rules.mjs';
const bool=x=>{check(typeof x==='boolean');return x};
const bp=(n,max=10000)=>number(n,0,max);
const validRegion=x=>{check(typeof x==='string'&&/^[A-Z]{2}$/.test(x),'کد دوحرفی منطقه لازم است.');return x};
const method=x=>{check(['sandbox','manual_test','voucher_test'].includes(x));return x};
async function activeGuardian({need,policy},wallet){
 const g=await need('select * from guardian_checks where wallet=$1 order by created desc limit 1',wallet);
 check(g.approved&&g.expiry>Date.now()&&policy.countries.includes(g.region)&&policy.methods.includes(g.method),'تأیید مسیر آزمایشی بزرگسال موجود نیست یا مجاز نیست.',403);return g;
}
async function limits({policy,one},me,gross,exclude=null){
 const row=await one(`select coalesce(sum(gross) filter(where (case when status='paid' then updated else created end)>=date_trunc('day',now())),0) day_total,
 coalesce(sum(gross),0) month_total from withdrawal_queue where wallet=$1 and status<>'rejected' and id is distinct from $2 and (case when status='paid' then updated else created end)>=date_trunc('month',now())`,me,exclude);
 check(+row.day_total+gross<=policy.daily_cents&&+row.month_total+gross<=policy.monthly_cents,'بیش از سقف روزانه یا ماهانه است.',409);
}
export async function requestCash(ctx){
 const {d,me,op,policy,need,post,actor}=ctx;
 shape(d,['version','tokens','policy','guardian']);check(policy.enabled&&policy.version===d.policy,'برداشت متوقف است یا سیاست تغییر کرده است.',409);
 const g=await activeGuardian(ctx,me);check(d.guardian===g.id,'تأیید بزرگسال عوض شده است.',409);
 const n=positive(d.tokens),r=await need('select * from conversion_rates where version=$1',positive(d.version));
 check(n>=policy.min_tokens,'کمتر از حداقل تعداد توکن است.');const gross=positive(n*r.cents_per_token,2000000000);
 await limits(ctx,me,gross);
 const fee=Math.floor(gross*policy.fee_bp/10000),tax=Math.floor(gross*policy.legal_bp/10000),net=gross-fee-tax;
 const w=await need('insert into withdrawal_requests(wallet,version,policy,guardian,tokens,gross,fee,legal_fee,net,op_id)values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) returning id',me,r.version,policy.version,g.id,n,gross,fee,tax,net,op);
 await post(me,'hold',w.id,'sandbox withdrawal',{ima:-n,held:n,version:r.version});
 await need("insert into withdrawal_events(withdrawal,status,reason,actor,op_id) values($1,'submitted','sandbox',$2,$3) returning id",w.id,actor,op);
 return {...w,gross,fee,tax,net};
}
async function rewardLimit({one,policy},wallet,amount,category){
 check(amount<=policy.reward_cap,'بیشتر از سقف پاداش است.');
 const {total}=await one("select coalesce(sum(ec),0) total from creator_earnings where wallet=$1 and created>now()-interval '24 hours'",wallet);
 check(+total+amount<=policy.daily_cap,'سقف درآمد روزانه پر است.',409);
 if(category){const row=await one("select count(*)::int n from reward_ledger where wallet=$1 and category=$2 and created>now()-interval '24 hours'",wallet,category);check(row.n<3,'سقف سه فعالیت هم‌نوع پر شده است.',409)}
}
export async function adminCommand(ctx){
 const {one,need,all,actor,action,d,op,post,policy}=ctx;
 const fields=(...keys)=>shape(d,['reason',...keys]);
 const reason=d.reason.trim();
 if(action==='rate'){
  const cols=['ec_per_token','cents_per_token','min_tokens','daily_cents','monthly_cents','fee_bp','legal_bp','creator_bp','cost_bp','reward_cap','daily_cap','countries','methods','enabled'];fields(...cols,'previous');check(policy.version===d.previous,'سیاست جدیدتری ثبت شده است.',409);
  for(const k of cols.slice(0,11))number(d[k],0,10000000);
  bool(d.enabled);for(const [k,fn] of [['countries',validRegion],['methods',method]]){check(Array.isArray(d[k])&&d[k].length>0&&d[k].length<=30);d[k].forEach(fn)}
  return need(`insert into conversion_rates(author,reason,${cols.join(',')}) values($1,$2,${cols.map((k,i)=>'$'+(i+3)).join(',')}) returning version`,actor,reason,...cols.map(k=>d[k]));
 }
 if(action==='budget'){
  fields('category','base');check(categories.includes(d.category));return need('insert into event_budgets(category,base_ec,actor,reason)values($1,$2,$3,$4) returning id',d.category,positive(d.base),actor,reason);
 }
 if(action==='fund'){
  fields('kind','amount','ref','currency','pool_bp','plan','subscriber');check(d.currency==='EUR_TEST','فقط یوروی شبیه‌سازی‌شده.');
  const gross=positive(d.amount,100000000);let amount=gross;
  if(d.kind==='subscription'){
   check(['plus','studio'].includes(d.plan));check(gross===({plus:399,studio:799})[d.plan],'قیمت پلن صحیح نیست.');
   amount=positive(Math.floor(gross*bp(d.pool_bp)/10000));
  }
  const row=await need(`insert into reward_pool(kind,currency,cents,external_ref,note,author,op_id)values($1,$2,$3,$4,$5,$6,$7) returning id`,d.kind,d.currency,amount,ref(d.ref),reason,actor,op);
  if(d.kind==='subscription')await all('insert into subscription_revenue_allocations(id,gross_cents,pool_bp,plan,subscriber) values($1,$2,$3,$4,$5)',row.id,gross,d.pool_bp,d.plan,uuid(d.subscriber));
  return row;
 }
 if(action==='fundReview'){
  fields('id','ok');const p=await need('select * from reward_pool where id=$1',uuid(d.id));check(p.author!==actor,'تأیید باید با مدیر دیگری انجام شود.',403);
  return need('insert into pool_decisions(id,reviewer,approved,op_id) values($1,$2,$3,$4) returning id',p.id,actor,bool(d.ok),op);
 }
 if(action==='gc'){
  fields('wallet','amount','ref','type');check(['purchase_gc','test_gc'].includes(d.type));await all('insert into gc_receipts values($1,$2,$3)',ref(d.ref),uuid(d.wallet),op);
  return post(d.wallet,d.type,op,reason,{gc:positive(d.amount)});
 }
 if(action==='guardian'){
  fields('wallet','ref','region','method','ok');
  return need("insert into guardian_checks(wallet,region,method,adult_test_ref,approved,actor,expiry)values($1,$2,$3,$4,$5,$6,now()+interval '30 days') returning id",uuid(d.wallet),validRegion(d.region),method(d.method),ref(d.ref),bool(d.ok),actor);
 }
 if(action==='suspend'){
  fields('wallet','on');return need('update wallets set suspended=$2 where id=$1 returning id',uuid(d.wallet),bool(d.on));
 }
 if(action==='case'){
  fields('id','block');const row=await need("update cases set state='closed' where id=$1 and state='open' returning *",uuid(d.id));
  if(bool(d.block)){
   if(['rights','unsafe','quality'].includes(row.kind))await need("update works set status='blocked' where id=$1 returning id",row.target);
   else if(row.kind==='suspension')await need('update wallets set suspended=false where id=$1 returning id',row.account);
   else if(row.kind==='reward'){
    const c=await need("update reward_claims set status='pending',reason=null where id=$1 and status='rejected' returning work",row.target);
    await all("update works set status='pending',reviewer=null,safety=false,ownership=false where id=$1 and status='rejected'",c.work);
   }
   else if(row.kind==='withdrawal'){
    const w=await need('select * from withdrawal_queue where id=$1',row.target);
    if(w.status==='rejected')return {id:row.id,resubmit:true};
    await all("insert into withdrawal_events(withdrawal,status,reason,actor,op_id)values($1,'review',$2,$3,$4)",row.target,reason,actor,op);
   }
  }return {id:row.id};
 }
 if(action==='reviewWork'){
  fields('id','quality','originality','safety','ownership','ok');
  if(bool(d.ok))check(d.safety===true&&d.ownership===true,'مالکیت و ایمنی باید احراز شوند.');
  const work=await need(`update works set status=$2,quality=$3,originality=$4,ownership=$5,safety=$6,reviewer=$7 where id=$1 and status='pending' returning id`,uuid(d.id),d.ok?'approved':'rejected',positive(d.quality,5),positive(d.originality,5),bool(d.ownership),bool(d.safety),actor);
  if(!d.ok)await all("update reward_claims set status='rejected',reason=$2 where work=$1",work.id,reason);return work;
 }
 if(action==='reward'){
  fields('id','ok','evidence');
  const row=await need(`select t.*,c.base_ec,m.players,m.rating,m.votes from reward_claims c join works t on c.work=t.id join metrics m on m.id=t.id join wallets a on a.id=t.owner where c.id=$1 and c.status='pending' and not a.suspended`,uuid(d.id));
  if(bool(d.ok)){
   check(row.status==='approved'&&d.evidence===true,'تأیید انتشار و بررسی مدارک فعالیت لازم است.');
   const usage=Math.min(5,row.players),satisfaction=+row.rating;
   const amount=Math.floor(Math.min(row.base_ec,policy.reward_cap)*(row.quality*7+row.originality*6+usage*4+satisfaction*3)/100);
   await rewardLimit(ctx,row.owner,amount,row.category);
   await all('insert into reward_ledger(claim,wallet,category,ec,metrics,version,op_id)values($1,$2,$3,$4,$5,$6,$7)',d.id,row.owner,row.category,amount,{usage,satisfaction,q:row.quality,o:row.originality,evidence:true},policy.version,op);
   await post(row.owner,'reward',d.id,reason,{ec:amount});
  }
  return need('update reward_claims set status=$2,reason=$3 where id=$1 returning id',d.id,d.ok?'approved':'rejected',reason);
 }
 if(action==='reviewSale'){
  fields('id','ok','evidence');
  const x=await need(`select s.*,t.status,a.suspended seller_block,b.suspended buyer_block from marketplace_sales s join works t on s.work=t.id join wallets a on a.id=s.seller join wallets b on b.id=s.buyer where s.id=$1 and not exists(select 1 from sale_reviews v where v.sale=s.id)`,uuid(d.id));
  if(bool(d.ok)){
   check(d.evidence===true&&x.status==='approved'&&!x.seller_block&&!x.buyer_block,'فروش باید از نظر استفاده، مالکیت و سلامت حساب‌ها تأیید شود.');
   await need('update work_use set verified=true where work=$1 and buyer=$2 returning buyer',x.work,x.buyer);
   if(x.creator_ec){await rewardLimit(ctx,x.seller,x.creator_ec);await post(x.seller,'sale',x.id,reason,{ec:x.creator_ec,version:x.version})}
  }else if(x.price) await post(x.buyer,'refund',x.id,reason,{gc:x.price,version:x.version});
  return need('insert into sale_reviews(sale,accepted,op_id) values($1,$2,$3) returning sale',x.id,d.ok,op);
 }
 if(action==='withdrawReview'){
  fields('id','status','reference','seq');
  const x=await need('select * from withdrawal_queue where id=$1',uuid(d.id));
  check(String(x.seq)===String(d.seq)&&!['paid','rejected'].includes(x.status),'وضعیت درخواست عوض شده است.',409);
  const paid=d.status==='paid';
  if(['approved','payable','paid'].includes(d.status)){
   check(policy.enabled,'تسویه متوقف است.',403);
   await need('select id from wallets where id=$1 and not suspended',x.wallet);
   const g=await activeGuardian(ctx,x.wallet);check(g.id===x.guardian,'مسیر بزرگسال تغییر کرده؛ درخواست تازه لازم است.');
   await limits(ctx,x.wallet,x.gross,x.id);
  }
  if(paid){
   const a=await need("select actor from withdrawal_events where withdrawal=$1 and status='approved' order by seq desc limit 1",x.id);
   check(actor!==a.actor,'تأییدکننده و ثبت‌کنندهٔ پرداخت باید دو نفر باشند.',403);
  }
  const ev=await need('insert into withdrawal_events(withdrawal,status,reason,reference,actor,op_id)values($1,$2,$3,$4,$5,$6) returning id',x.id,d.status,reason,paid?ref(d.reference):null,actor,op);
  if(paid||d.status==='rejected')await post(x.wallet,paid?'settle':'release',x.id,reason,{ima:paid?0:x.tokens,held:-x.tokens,paid:paid?x.net:0,version:x.version});
  return ev;
 }
 check(false,'عملیات مالی تعریف نشده است.');
}
