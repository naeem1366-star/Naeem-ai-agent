import {check} from './rules.mjs';
export async function loadState({one,all,me,policy,w,identity,admin}){
 if(admin){
 const state={sandbox:true,staff:identity.staff,policy,pool:await one('select * from pool_state')};
 for(const [k,q] of Object.entries({
  rates:'select * from conversion_rates order by version desc',members:'select * from balances order by room,plot',
  funds:'select p.*,d.approved,d.reviewer,s.plan,s.gross_cents,s.pool_bp,s.subscriber from reward_pool p left join pool_decisions d using(id) left join subscription_revenue_allocations s using(id) order by p.recorded desc',
  budgets:'select distinct on(category) * from event_budgets order by category,id desc',
  tx:'select * from wallet_transactions order by created desc',
  queue:'select q.*,g.region,g.method,g.adult_test_ref from withdrawal_queue q join guardian_checks g on g.id=q.guardian order by q.created desc',
  works:`select t.*,c.id claim,c.status reward,c.base_ec,m.rating,m.players,m.votes from works t join reward_claims c on c.work=t.id join metrics m on m.id=t.id order by t.created desc`,
  sales:`select s.*,u.source,v.accepted,r.stars,r.feedback from marketplace_sales s left join sale_reviews v on v.sale=s.id left join work_use u on u.work=s.work and u.buyer=s.buyer left join ratings r on r.work=s.work and r.buyer=s.buyer order by s.created desc`,
  cases:'select * from cases order by created desc',
  logs:'select * from admin_audit_logs order by created desc',
  flags:`select a.wallet,'linked' signal,count(*)::int n from family_signals a join family_signals b on a.family_hash=b.family_hash and a.wallet<>b.wallet group by a.wallet
    union all select s.buyer,'reciprocal',count(*) from marketplace_sales s join marketplace_sales v on s.seller=v.buyer and s.buyer=v.seller group by s.buyer
    union all select buyer,'burst',count(*) from marketplace_sales where created>now()-interval '1 hour' group by buyer having count(*)>=5
    union all select seller,'repeat_pair',count(*) from marketplace_sales group by seller,buyer having count(*)>=3
    union all select w.owner,'event_repeat',count(*) from works w where category in ('host','contest','event') and w.created>now()-interval '1 day' group by owner having count(*)>=3
    union all select g.wallet,'adult_link',count(distinct b.wallet) from guardian_checks g join guardian_checks b on b.adult_test_ref=g.adult_test_ref and b.wallet<>g.wallet group by g.wallet`,
  events:'select * from withdrawal_events order by seq desc',
  rewards:'select * from reward_ledger order by created desc'
 }))state[k]=await all(q);
 return state;
 }
 const pub={sandbox:true,me:await one('select * from balances where id=$1',me),policy:{...policy,reason:undefined,author:undefined},canBuild:identity.canBuild};
 const city=identity.mine();pub.design={version:city.version,items:city.bp.items.map(({kind,id,color})=>({kind,id,color}))};
 for(const [k,q] of Object.entries({
  tx:'select id,op_id,kind,version,source,gc,ec,ima,held,paid,created from wallet_transactions where wallet=$1 order by created desc',
  lots:'select * from lots where wallet=$1 and (ec+ima+held)>0 order by version',
  queue:'select id,version,tokens,net,gross,fee,legal_fee,status,created,updated,reference from withdrawal_queue where wallet=$1 order by created desc',
  flow:'select e.withdrawal,e.status,e.created from withdrawal_events e join withdrawal_requests w on w.id=e.withdrawal where wallet=$1 order by e.seq',
  backups:'select id,city_version,created from snapshots where wallet=$1 order by created desc',
  perks:'select sku from perks where wallet=$1',
  works:`select t.id,t.category,t.style,t.status,t.price,t.created,c.id claim,c.status reward,c.base_ec,m.players,m.votes,m.rating,r.ec award from works t join reward_claims c on c.work=t.id join metrics m on m.id=t.id left join reward_ledger r on r.claim=c.id where t.owner=$1 order by t.created desc`,
  sales:`select s.id,s.work,s.price,s.creator_ec,s.platform_gc,s.cost_gc,s.created,v.accepted,r.stars,r.feedback from marketplace_sales s left join sale_reviews v on v.sale=s.id left join ratings r on r.work=s.work and r.buyer=s.buyer where seller=$1 order by s.created desc`,
  cases:'select id,kind,target,state,created from cases where account=$1 order by created desc',
  plans:`select s.plan,d.created,d.created+interval '30 days' as expires,s.gross_cents from subscription_revenue_allocations s join pool_decisions d using(id) where s.subscriber=$1 and d.approved order by d.created desc`
 }))pub[k]=await all(q,me);
 pub.guardian=await one('select id,region,method,(approved and expiry>now()) ok from guardian_checks where wallet=$1 order by created desc limit 1',me);
 pub.market=await all(`select t.id,t.category,t.style,t.price,t.created,t.owner=$1 mine,jsonb_array_length(t.blueprint->'items') pieces,w.plot,w.alias,m.players,m.rating,m.votes,
 s.id license,r.stars,u.source,v.accepted,(select jsonb_agg(jsonb_build_array(obj->'kind',obj->'x',obj->'z',obj->'color')) from jsonb_array_elements(t.blueprint->'items') obj) sketch from works t join wallets w on w.id=t.owner join metrics m on m.id=t.id
 left join marketplace_sales s on s.work=t.id and s.buyer=$1 left join sale_reviews v on v.sale=s.id left join work_use u on u.work=t.id and u.buyer=$1 left join ratings r on r.work=t.id and r.buyer=$1
 where t.status='approved' and w.room=$2 and not w.suspended and not(w.plot=any($3::int[])) order by t.created desc`,me,w.room,identity.blocks||[]);
 if(!policy.enabled){delete pub.policy.ec_per_token;delete pub.policy.cents_per_token;for(const l of pub.lots){delete l.ec_per_token;delete l.cents_per_token;delete l.committed}}
 return pub;
}
export async function report({all,one,d}){
 check(['day','week','month'].includes(d.period));
 const rows=await all(`with flows as (
 select created,kind,ec,gc,ima,held,paid,0 as fund,0 as subscription from wallet_transactions
 union all select d.created,'fund:'||p.kind,0,0,0,0,0,p.cents,coalesce(s.gross_cents,0) from reward_pool p join pool_decisions d using(id) left join subscription_revenue_allocations s using(id) where d.approved)
 select date_trunc($1,created)::date::text period,kind,count(*) n,sum(gc) gc,sum(ec) ec,sum(ima) ima,sum(held) held,sum(paid) net_paid,sum(fund) funded,sum(subscription) subscriptions from flows group by 1,2 order by 1 desc,2`,d.period);
 return {rows,pool:await one('select * from pool_state')};
}
