import {$,N,esc,dt,key,L,button as B,post,uuid,options,field as F,tick,section as box,empty,entries,badge,notify,tabs,names,table,csv} from './base.js';
const views={summary:'صندوق',members:'کاربران',review:'بررسی آثار',sales:'فروش',cash:'برداشت',policy:'سیاست‌ها',risk:'پرونده‌ها',reports:'گزارش و حسابرسی'};
let view='summary',data,token='',busy=false,command,report,previous;
const api=(action,d={},k=uuid())=>post('/ops',{action,data:d,key:k},token);
const can=k=>data.staff.role==='owner'||data.staff.role===k;
const actions=(r,x)=>can(r)?x:'مشاهده';
const wallet=id=>{const m=data.members.find(q=>q.id===id);return m?`${esc(m.alias)} ${N(m.plot)} · ${key(m.id)}`:key(id)};
const money=(labels)=>`<div class="grid">${labels.map(([name,n])=>`<div class="metric"><p>${name}</p><strong>${N(n)}</strong></div>`).join('')}</div>`;
const resolution=x=>x==null?badge('pending'):badge(x?'approved':'rejected');
const btn=(act,id,title,ok='')=>B(act,title,id,ok);
const audit=o=>`<details><summary>جزئیات</summary><pre>${esc(JSON.stringify(o,null,2))}</pre></details>`;
function summary(){const p=data.pool;
return money([['بودجهٔ آزاد',p.available],['ماندهٔ صندوق',p.remaining],['تعهدات باز',p.committed],['پرداخت خالص',p.paid],['کل تزریق مصوب',p.funded],['از تعهدات: رزروشده',p.held],['کل پرداخت و هزینه',p.spent],['کل درآمد اشتراک',data.funds.filter(f=>f.approved).reduce((n,x)=>n+(x.gross_cents||0),0)]])+
 box('صندوق پاداش ایما',`<p>همهٔ مبالغ برحسب سنت یوروی آزمایشی است. اعتبار آزاد برابر تزریق مصوب منهای پرداخت ناخالص و تعهدات باز است. ذخیرهٔ درخواست‌های برداشت در تعهدات منظور شده است.</p>`,actions('finance',B('fund','ثبت تزریق جدید','','primary')))+
 box('تزریق‌ها و تخصیص اشتراک',table(['تاریخ','منبع','شناسه','ناخالص اشتراک','سهم صندوق','ثبت‌کننده','شرح','تصمیم','اقدام'],data.funds.map(x=>[dt(x.recorded),L(x.kind),esc(x.external_ref),x.gross_cents?N(x.gross_cents):'—',N(x.cents),esc(x.author),esc(x.note),resolution(x.approved),x.approved===null?actions('finance',B('fundReview','تصمیم',x.id)):(esc(x.reviewer))])));
}
function members(){return box('کیف پول‌ها',table(['شهروند','اتاق','هویت','بازی','درآمدی','توکن','رزرو','درآمد کل','تسویه','عملیات'],data.members.map(m=>[wallet(m.id),esc(m.room),m.verified?'اپ':'مهمان',...[m.gc,m.ec,m.ima,m.held,m.earned,m.paid].map(N),actions('finance',btn('gc',m.id,'شارژ')+btn('guardian',m.id,'مسیر بزرگسال'))+actions('review',btn('suspend',m.id,m.suspended?'رفع تعلیق':'تعلیق','danger'))])))}
function review(){return box('صف بررسی آثار',data.works.map(w=>`<div class="record"><div class="space"><h3>${L(w.category)} · ${L(w.style)} · ${wallet(w.owner)}</h3>${badge(w.status)}</div><p>قیمت ${N(w.price)} · بودجهٔ پایه ${N(w.base_ec)} · استفادهٔ تأییدشده ${N(w.players)} · امتیاز ${N(w.rating)} · پاداش ${badge(w.reward)}</p>${audit(w)}<div class="row">${w.status==='pending'?actions('review',btn('reviewWork',w.id,'تصمیم برای انتشار','primary')):w.status==='approved'&&w.reward==='pending'?actions('review',btn('reward',w.claim,'بررسی پاداش','primary')):''}</div></div>`).join('')||empty())}
function sales(){return box('مجوزهای بازارچه',table(['تاریخ','اثر','خریدار','سازنده','بازی','درآمدی','هزینه','سهم پلتفرم','نصب','وضعیت','اقدام'],data.sales.map(t=>[dt(t.created),key(t.work),wallet(t.buyer),wallet(t.seller),N(t.price),N(t.creator_ec),N(t.cost_gc),N(t.platform_gc),t.source?'بله':'خیر',resolution(t.accepted),t.accepted===null?actions('review',btn('reviewSale',t.id,'بررسی')):'—'])))}
const route={submitted:['review','blocked','rejected'],review:['info','approved','blocked','rejected'],info:['review','rejected'],blocked:['review','rejected'],approved:['payable','blocked','rejected'],payable:['paid','blocked','rejected']};
function cash(){return box('تسویهٔ دستی شبیه‌سازی‌شده',`<p class="note warn">هیچ پرداخت بیرونی انجام ندهید. تنها شناسهٔ ساختگی با پیشوند SIM- ثبت کنید. ثبت نهایی به اپراتور دوم نیاز دارد.</p>`+data.queue.map(x=>`<div class="record"><div class="space"><b>${wallet(x.wallet)} · ${N(x.tokens)} توکن · نسخهٔ ${N(x.version)}</b>${badge(x.status)}</div><p>ناخالص ${N(x.gross)} · کارمزد ${N(x.fee)} · کسورات ${N(x.legal_fee)} · خالص ${N(x.net)} · ${esc(x.region)} / ${esc(x.method)} / ${esc(x.adult_test_ref)}</p><bdi class="key full">${esc(x.id)}</bdi>${audit(data.events.filter(t=>t.withdrawal===x.id))}${route[x.status]?actions('finance',btn('withdrawReview',x.id,'تغییر وضعیت')):esc(x.reference)}</div>`).join(''))}
const policyLabels={ec_per_token:'درآمدی برای هر توکن',cents_per_token:'سنت برای هر توکن',min_tokens:'حداقل توکن',daily_cents:'سقف روزانه (سنت)',monthly_cents:'سقف ماهانه (سنت)',fee_bp:'کارمزد (واحد پایه)',legal_bp:'کسورات (واحد پایه)',creator_bp:'سهم سازنده (واحد پایه)',cost_bp:'هزینهٔ فروش (واحد پایه)',reward_cap:'سقف هر پاداش',daily_cap:'سقف درآمد در ۲۴ ساعت'};
function policy(){const r=data.policy;return box('نسخهٔ '+N(r.version)+(r.enabled?' · شبیه‌سازی فعال':' · تبدیل متوقف'),`<p class="note">۱۰۰ واحد پایه یعنی ۱٪. نرخ‌های جدید فقط برای درآمد تازه‌اند. سیاست جاری برای کنترل سقف‌ها و درخواست‌های تازه به کار می‌رود.</p>`+table(['تنظیم','مقدار'],Object.entries(policyLabels).map(([k,l])=>[l,N(r[k])]).concat([['کشورها',esc(r.countries.join(', '))],['روش‌ها',esc(r.methods.join(', '))]])),actions('owner',B('rate','ثبت نسخهٔ تازه','','primary')))+box('پاداش پایهٔ فعالیت‌ها',table(['نوع','درآمدی پایه'],names.map(k=>[L(k),N(data.budgets.find(t=>t.category===k)?.base_ec||50000)])),actions('owner',B('budget','ثبت مبلغ جدید')))+box('تاریخچهٔ سیاست',data.rates.map(x=>`<div class="record">نسخهٔ ${N(x.version)} · ${dt(x.created)} · ${esc(x.author)} · ${esc(x.reason)} ${audit(x)}</div>`).join(''))}
function risk(){return box('نشانه‌ها برای بررسی انسانی',table(['حساب','نشانه','تعداد'],data.flags.map(x=>[wallet(x.wallet),L(x.signal),N(x.n)])))+box('گزارش و اعتراض',table(['تاریخ','حساب','موضوع','هدف','وضعیت','اقدام'],data.cases.map(x=>[dt(x.created),wallet(x.account),L(x.kind),key(x.target),badge(x.state),x.state==='open'?actions('review',btn('case',x.id,'رسیدگی')):'—'])))}
function reports(){return box('گزارش دوره‌ای',`<div class="row">${['day','week','month'].map((p,i)=>B('report',['روزانه','هفتگی','ماهانه'][i],p)).join('')}${B('totals','خروجی تعهدات CSV')}</div>`+(report?table(['دوره','نوع','تعداد','بازی','درآمدی','توکن','رزرو','تسویه','صندوق','اشتراک'],report.rows.map(r=>Object.values(r).map((x,i)=>i<2?esc(x):N(x))))+B('export','دریافت CSV'):' '))+box('دفتر تراکنش‌ها',entries(data.tx,true))+box('حسابرسی مدیران',data.logs.map(x=>`<div class="record">${dt(x.created)} · ${esc(x.actor)} · ${L(x.action)} · ${esc(x.reason)}${audit(x.detail)}</div>`).join('')||empty())}
function draw(){if(!token)return login();$('title').textContent=views[view];$('sub').textContent=data.staff.id+' · '+(data.staff.role==='review'?'ناظر':L(data.staff.role))+' · سنت آزمایشی · زمان گزارش UTC';$('exit').hidden=false;tabs(views,view);$('body').innerHTML=({summary,members,review,sales,cash,policy,risk,reports}[view])()}
function login(){token='';data=null;previous=null;report=null;$('exit').hidden=true;$('title').textContent='اتاق مالی';$('tabs').innerHTML='';$('sub').textContent='ورود محلی برای اپراتورهای مجاز';$('body').innerHTML=`<form id="login" class="login"><h2>ورود اپراتور</h2><p>فقط کلید اپراتور آزمایشی این سرور را وارد کنید.</p>${F('code','کد اپراتور','','password','autocomplete="off" required minlength="32"')}<button class="primary">ورود</button></form>`;$('login').onsubmit=async e=>{e.preventDefault();const code=e.target.elements.code.value;e.target.reset();try{token=(await post('/session',{code})).token;await refresh()}catch(e){fail(e)}}}
function fail(e){if(e.status===401)login();notify(e.message,true)}
async function refresh(){data=await api('state');draw()}
const num=(k,t,x)=>F(k,t,x,'number','required min="0" step="1"'),reference=()=>F('ref','مرجع ساختگی و یکتا','SIM-','text','required'), decision=()=>tick('ok','تأیید می‌کنم؛ بدون تیک، رد می‌شود.');
function dialog(act,id){
 const p=data.policy, w=data.queue.find(x=>x.id===id);let extra='',fixed={},label=L(act);if(id)fixed.id=id;
 if(act==='fund'){
 fixed.currency='EUR_TEST';extra=F('kind','منبع',['manual','commission','special','sponsor','subscription'])+num('amount','مبلغ کل به سنت آزمایشی',500)+reference()+`<div id="subFields" hidden>${F('plan','پلن',['plus','studio'])}${num('pool_bp','سهم صندوق از ۱۰۰۰۰',2500)}${F('subscriber','حساب مشترک',data.members.map(m=>[m.id,m.alias+' '+N(m.plot)+' · '+m.id.slice(0,8)]))}<small>مبلغ پلاس ۳۹۹ و استودیو ۷۹۹ سنت فرضی است.</small></div>`;
 }else if(act==='fundReview')extra=decision();
 else if(act==='gc'){fixed={wallet:id};extra=F('type','نوع',['test_gc','purchase_gc'])+num('amount','کردیت بازی',500)+reference()}
 else if(act==='guardian'){fixed={wallet:id};extra=reference()+F('region','منطقهٔ مجاز',p.countries)+F('method','مسیر ساختگی',p.methods)+decision()}
 else if(act==='suspend'){fixed={wallet:id,on:!data.members.find(x=>x.id===id).suspended};label=fixed.on?'تعلیق اقتصاد':'رفع تعلیق'}
 else if(act==='reviewWork')extra=num('quality','کیفیت از ۵',3)+num('originality','اصالت از ۵',3)+tick('safety','استاندارد ایمنی کودک را بررسی کردم.')+tick('ownership','مالکیت اثر احراز شد.')+decision();
 else if(['reward','reviewSale'].includes(act))extra=tick('evidence','مدرک فعالیت یا نصب، عدم تبانی و اصالت تأیید شد.')+decision();
 else if(act==='case')extra=tick('block','گزارش یا اعتراض وارد است؛ درخواست مرتبط را بررسی مجدد کن یا اثر متخلف را ببند.');
 else if(act==='withdrawReview'){fixed.seq=w.seq;label='تغییر مرحلهٔ برداشت';extra=F('status','مرحلهٔ بعد',route[w.status])+(w.status==='payable'?F('reference','فقط برای ثبت پرداخت شبیه‌سازی‌شده','SIM-'):'')}
 else if(act==='budget')extra=F('category','فعالیت',names)+num('base','پاداش پایه',50000);
 else if(act==='rate'){
 fixed.previous=p.version;extra=Object.entries(policyLabels).map(([k,v])=>num(k,v,p[k])).join('')+F('countries','کدها با ویرگول انگلیسی',p.countries.join(','))+F('methods','sandbox, manual_test, voucher_test',p.methods.join(','))+tick('enabled','تبدیل و تسویهٔ آزمایشی فعال باشد.',p.enabled)
 }else return;
 $('ctitle').textContent=label;$('yes').textContent='ثبت تصمیم';$('cbody').innerHTML=`<form class="form" id="editor">${extra}${F('reason','دلیل بدون مشخصات شخصی','','text','required minlength="3" maxlength="160"')}</form>`;
 if(act==='fund'){const change=$('editor').elements.kind;change.onchange=()=>{$('subFields').hidden=change.value!=='subscription'}}
 command=async()=>{const form=$('editor');if(!form.reportValidity())return;const d={...fixed};for(const input of form.elements)d[input.name]=input.type==='number'?Number(input.value):input.type==='checkbox'?input.checked:input.value.trim();if(act==='rate'){for(const k of ['countries','methods'])d[k]=d[k].split(',').map(x=>x.trim())}if(act==='fund'&&d.kind!=='subscription'){delete d.plan;delete d.pool_bp;delete d.subscriber}if(act==='withdrawReview'&&d.status!=='paid')delete d.reference;
 if('ok' in d&&!d.ok&&!window.confirm('این تصمیم رد خواهد شد. ادامه می‌دهید؟'))return;
 const sig=JSON.stringify([act,d]);if(previous?.sig!==sig)previous={sig,key:uuid()};
 await api(act,d,previous.key);previous=null;$('confirm').close();notify('تصمیم ثبت و حسابرسی شد.');report=null;await refresh()};$('confirm').showModal()
}
$('yes').onclick=async()=>{if(busy)return;busy=true;try{await command()}catch(e){$('confirm').close();fail(e)}finally{busy=false}};
$('no').onclick=()=>$('confirm').close();
document.addEventListener('click',async e=>{const el=e.target.closest('[data-act]');if(!el||busy||!token)return;const {act,id}=el.dataset;
 try{
 if(act==='tab'){view=id;draw();scrollTo(0,0)}
 else if(act==='refresh'){report=null;await refresh()}
 else if(act==='exit'){try{await post('/logout',{},token)}finally{login()}}
 else if(act==='report'){report=await api('report',{period:id,reason:'periodic report'});await refresh()}
 else if(act==='export')csv(report.rows,'IMA-test-report');
 else if(act==='totals'){const s=await api('report',{period:'day',reason:'commitment export'});csv([s.pool],'IMA-test-obligations')}
 else dialog(act,id);
 }catch(e){fail(e)}});
login();
