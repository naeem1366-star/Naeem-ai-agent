import {$,N,esc,dt,key,L,button as B,post,uuid,options,field,tick,section as box,empty,entries,badge,notify,tabs,names,styles,table} from './base.js';
let data,view='wallet',profile=null,confirmAction,busy=false,token=sessionStorage.getItem('ima.session');
const sections={wallet:'کیف من',market:'بازارچه',studio:'کارگاه من',cash:'تبدیل و تسویه',ledger:'تاریخچه',plans:'اشتراک‌ها'};
const api=(action,d={},id=uuid())=>post('/v1/economy',{action,data:d,key:id},token);
const detail=(h,v)=>`<div class="space"><p>${h}</p><b>${v}</b></div>`;
const amount=(x,unit='سنت')=>`${N(x)} ${unit}`;
const status=x=>badge(x==null?'pending':x?'approved':'rejected');
function confirm(title,html,fn){$('ctitle').textContent=title;$('cbody').innerHTML=html;confirmAction=fn;$('confirm').showModal()}
function count(v){return N(v.length)}
function wallet(){const m=data.me;return `<div class="dashboard"><div class="hero"><h2>کردیت درآمدی</h2><strong>${N(m.ec)}</strong><small>فقط از فعالیت‌های تأییدشده</small>${B('tab','رفتن به تبدیل ←','cash')}</div><div class="balance"><div class="cells"><i class="symbol">G</i><div><small>کردیت بازی</small><strong>${N(m.gc)}</strong></div></div><div class="cells"><i class="symbol gem">◆</i><div><small>توکن ایما</small><strong>${N(m.ima)}</strong></div></div></div><div class="metrics">${detail('کل درآمد',amount(m.earned,'کردیت'))}${detail('پاداش در انتظار',count(data.works.filter(x=>x.reward==='pending')))}${detail('توکن رزروشده',N(m.held))}${detail('تسویهٔ آزمایشی',amount(m.paid))}</div></div>`+
 box('آخرین تراکنش‌ها',data.tx.length?entries(data.tx.slice(0,4)):empty('اولین تراکنش تو اینجا نمایش داده می‌شود.'),B('tab','همهٔ تراکنش‌ها','ledger'))+
 `<div class="grid">${box('از ایده تا پاداش',`<ol class="list"><li>در شهر یک اثر بساز و ثبت کن.</li><li>از کارگاه من آن را برای بررسی بفرست.</li><li>بعد از تأیید جداگانه، پاداش را اینجا ببین.</li></ol>${B('tab','ارسال اثر','studio','primary')}`)}${box('فروشگاه ظاهر',`<p>این دو تغییر روی نمای بازی فعال می‌شوند. کردیت بازی برای تبدیل و برداشت نیست.</p>`+['frame','nightpack'].map((sku,i)=>`<div class="record space"><b>${i?'پوستهٔ شب برای منو':'قاب طلایی شخصیت'}</b>${data.perks.some(p=>p.sku===sku)?badge('approved'):B('unlock',N(i?200:100)+' کردیت بازی',sku)}</div>`).join(''))}</div>`}
function sketch(list=[]){
 const palette={blue:'#418cfe',teal:'#06c9cb',mint:'#69c846',green:'#229762',red:'#f44848',orange:'#ff8434',gold:'#ffbe26',pink:'#ff76b4',purple:'#9160fa',navy:'#224481',white:'#fffefa',cream:'#ffe6b5',brown:'#ae643e',black:'#34334b',gray:'#8293ab'};
 const items=list.map(([k,x,z,c])=>{const s=['house','villa','tower','cafe','library','castle','school'].includes(k)?7:['path','star','target'].includes(k)?1.2:2.6;
 return `<rect x="${x-s/2}" y="${z-s/2}" width="${s}" height="${s}" fill="${palette[c]}" stroke="#fff" stroke-width=".23" rx=".4"/>`}).join('');
 return `<svg class="blueprint" role="img" aria-label="چیدمان تقریبی قطعات اثر" viewBox="-17 -17 34 34"><rect x="-15" y="-15" width="30" height="30" rx="2" fill="#b6dd96"/>${items}</svg>`
}
function market(){
 const p=data.policy,items=data.market.filter(x=>!profile||x.plot===profile);
 return box(profile?`آثار ${esc(items[0]?.alias)} · ${N(profile)}`:'آثار تأییدشده',`<p>سهم سازنده ${N(p.creator_bp/100)}٪ درآمدی، هزینه ${N(p.cost_bp/100)}٪ و سهم ایما ${N((10000-p.cost_bp-p.creator_bp)/100)}٪ است. سهم‌های کسری در سهم ایما منظور می‌شوند. درآمد فروش پس از نصب و بررسی ثبت می‌شود.</p>`,profile?B('all','همهٔ سازندگان'):'')+
 (items.length?`<div class="grid">${items.map(t=>`<article class="tile">${sketch(t.sketch)}<div class="space"><h3>${L(t.category)} · ${L(t.style)}</h3>${badge('approved')}</div><div class="space">${B('creator',esc(t.alias)+' '+N(t.plot),t.plot)}${key(t.id)}</div><p>${N(t.pieces)} قطعه · ${N(t.players)} استفادهٔ تأییدشده · ${t.votes?N(t.rating)+' از ۵':'بدون رأی'}</p><div class="row">${t.mine?'اثر تو':t.accepted===false?badge('rejected'):t.license?`${data.canBuild?B('install','پیش‌نمایش نصب',t.id,'primary'):'فقط مشاهده'}${t.source&&!t.stars?B('rate','امتیازدهی',t.id):t.stars?N(t.stars)+' از ۵':''}`:B('buy',t.price?`خرید · ${N(t.price)} کردیت بازی`:'دریافت رایگان',t.id,'primary')}${!t.mine?B('flag','گزارش',t.id):''}</div></article>`).join('')}</div>`:empty('اثری برای نمایش نیست.'))
}
function studio(){
 const form=box('ارسال نسخهٔ ثبت‌شدهٔ زمین',`<p>انتشار و پاداش دو بررسی جدا دارند. بازی، مرحله و مأموریت باید هدف قابل بازی داشته باشند. برای رویدادها همان طرح به‌عنوان مدرک ارسال می‌شود. هیچ متن یا مشخصات شخصی ننویس.</p><div class="fields">${field('category','نوع فعالیت',names)}${field('style','موضوع اثر',styles)}${field('price','قیمت به کردیت بازی · صفر یعنی رایگان',100,'number','min="0" max="100000"')}<div id="piece" hidden>${field('piece','قطعهٔ اثر',data.design.items.map((i,j)=>[i.id,`${N(j+1)} · ${i.kind} / ${i.color}`]))}</div></div>${tick('rights','این اثر را خودم ساخته‌ام و اجازهٔ انتشارش را دارم.')}<div class="row">${B('submit','ارسال برای بررسی','','primary')}<a class="game" href="/?mode=build">بازگشت به ساخت</a></div>`,badge('نسخه '+N(data.design.version)));
 return (data.canBuild?form:empty('دسترسی ساخت برای این حساب بسته است.'))+
 box('بایگانی شخصی',`<p>با ۵۰ کردیت بازی یک نسخهٔ مستقل از زمینت ذخیره کن. هر نسخه را یک بار و تا سقف ۴۰ طرح می‌توانی نگه داری. بازگشت در کارگاه به تأییدت نیاز دارد.</p>`+data.backups.map(x=>`<div class="record space">نسخهٔ ${N(x.city_version)} · ${dt(x.created)} ${B('restore','پیش‌نمایش',x.id)}</div>`).join(''),data.canBuild&&!data.backups.some(x=>x.city_version===data.design.version)?B('archive','بایگانی · ۵۰'):'' )+
 box('آثار من',data.works.map(w=>`<div class="record"><div class="space"><b>${L(w.category)} · ${L(w.style)} ${key(w.id)}</b>${badge(w.status)}</div><p>پاداش: ${L(w.reward)} ${w.award?'· '+N(w.award)+' درآمدی':''} · ${N(w.players)} استفادهٔ تأییدشده · ${N(w.votes)} رأی</p>${w.reward==='rejected'?B('appeal','درخواست بازبینی پاداش',w.claim):''}</div>`).join('')||empty())+
 box('فروش و بازخورد',table(['تاریخ','اثر','مبلغ','سهم تو','هزینه','ایما','وضعیت','بازخورد'],data.sales.map(t=>[dt(t.created),key(t.work),N(t.price),N(t.creator_ec),N(t.cost_gc),N(t.platform_gc),status(t.accepted),L(t.feedback)])))+
 box('گزارش‌ها و اعتراض‌ها',table(['تاریخ','نوع','شناسه','وضعیت'],data.cases.map(t=>[dt(t.created),L(t.kind),key(t.target),badge(t.state)])));
}
function cash(){const p=data.policy,g=data.guardian;const allowed=g?.ok&&p.countries.includes(g.region)&&p.methods.includes(g.method);
 return box('تبدیل اعتبار درآمدی',p.enabled?`<p>نرخ هر بسته از زمان تأیید درآمد ثابت است. کردیت بازی را نمی‌توان تبدیل کرد.</p>${data.lots.map(l=>`<div class="record"><h3>نسخهٔ ${N(l.version)} · ${N(l.ec)} درآمدی · ${N(l.ima)} توکن</h3><p>هر ${N(l.ec_per_token)} درآمدی برابر یک توکن و هر توکن ${N(l.cents_per_token)} سنت آزمایشی</p><div class="row">${+l.ec>=l.ec_per_token?B('convert','تبدیل به توکن',l.version,'primary'):''}${+l.ima>=p.min_tokens&&allowed?B('withdraw','درخواست آزمایشی',l.version):''}</div></div>`).join('')||empty('هنوز بستهٔ قابل تبدیل نداری.')}<div class="note">حداقل: ${N(p.min_tokens)} توکن · سقف روزانه ${N(p.daily_cents)} و ماهانه ${N(p.monthly_cents)} سنت · کارمزد ${N(p.fee_bp/100)}٪ و کسورات ${N(p.legal_bp/100)}٪ · سیاست ${N(p.version)}<br>${allowed?'مسیر شبیه‌سازی‌شدهٔ بزرگسال تأیید شده است.':'تسویه فقط با تأیید آزمایشی مسیر بزرگسال مجاز است.'}</div>`:empty('مدیر هنوز تبدیل را فعال نکرده یا آن را موقتاً بسته است.'))+
 box('درخواست‌های من','<p class="note warn">پرداخت واقعی غیرفعال است. هیچ اطلاعات بانکی یا شخصی اینجا وارد نکن. واحد همهٔ مبلغ‌ها سنت یوروی فرضی است.</p>'+ (data.queue.map(q=>`<div class="record"><div class="space"><b>${N(q.tokens)} توکن · نسخه ${N(q.version)}</b>${badge(q.status)}</div><p>${dt(q.created)} · ناخالص ${N(q.gross)} · هزینه ${N(q.fee+q.legal_fee)} · خالص ${N(q.net)}</p><bdi class="key full">${esc(q.id)}</bdi><details><summary>مسیر درخواست</summary>${data.flow.filter(x=>x.withdrawal===q.id).map(x=>`<p>${dt(x.created)} · ${L(x.status)}</p>`).join('')}${q.reference?esc(q.reference):''}</details>${['blocked','info','rejected'].includes(q.status)?B('appeal','بازبینی درخواست',q.id):''}</div>`).join('')||empty()));
}
function plans(){return box('اشتراک اختیاری','<p>اینجا فقط سابقهٔ ثبت آزمایشی اشتراک را می‌بینی. درآمد به خرید اشتراک، دعوت دیگران یا ماندن در بازی وابسته نیست. هر دوره ۳۰ روزه است و تمدید خودکار ندارد.</p>')+`<div class="grid"><article class="tile"><h3>رایگان · ۰</h3><p>گشت، کارگاه، چالش و ارسال برای بررسی طبق مجوز حساب</p></article><article class="tile"><h3>پلاس · ۳۹۹ سنت آزمایشی</h3><p>قاب طلایی و پوستهٔ شب تا پایان دوره</p></article><article class="tile"><h3>استودیو · ۷۹۹ سنت آزمایشی</h3><p>مزایای پلاس و حاشیهٔ ویژهٔ بنفش شخصیت</p></article></div>`+box('دوره‌های من',table(['پلن','شروع','پایان','سنت'],data.plans.map(p=>[L(p.plan),dt(p.created),dt(p.expires),N(p.gross_cents)])))}
function draw(){const m=data.me;$('title').textContent=sections[view];$('sub').textContent=`${m.alias} ${N(m.plot)} · ${m.verified?'عضو برنامه':'مهمان این زبانه'} · شناسهٔ کیف ${m.id.slice(0,8)}`;tabs(sections,view);$('body').innerHTML=(m.suspended?box('دسترسی اقتصادی معلق است',B('appeal','درخواست بازبینی',m.id)): '')+({wallet,market,studio,cash,plans,ledger:()=>box('دفتر کامل تراکنش‌ها',entries(data.tx))}[view])();const sel=document.querySelector('[name=category]');if(sel)sel.onchange=()=>$('piece').hidden=!['item','decor'].includes(sel.value)}
const val=n=>document.querySelector(`[name="${n}"]`)?.value;
async function load(){try{
 if(!token){const j=await post('/v1/join',{},null);token=j.token;sessionStorage.setItem('ima.session',token)}
 data=await api('state');draw();
}catch(e){if(e.status===401)sessionStorage.removeItem('ima.session');$('sub').textContent='دریافت اطلاعات ممکن نشد';$('body').innerHTML=box('اتصال به حساب',`<p>${esc(e.message)}</p><a class="game" href="/">بازگشت به بازی</a>`);throw e}}
async function apply(action,d){
 if(busy)return;busy=true;const k='ima.pending.'+action,sig=JSON.stringify(d),prev=JSON.parse(sessionStorage.getItem(k)||'null'),id=prev?.sig===sig?prev.id:uuid();
 try{sessionStorage.setItem(k,JSON.stringify({sig,id}));await api(action,d,id);sessionStorage.removeItem(k);notify('ثبت شد. این محیط آزمایشی است.');await load()}
 catch(e){if(e.status&&e.status<500)sessionStorage.removeItem(k);notify(e.message,true)}finally{busy=false}
}
$('yes').onclick=()=>{const fn=confirmAction;const inputs={};for(const el of $('cbody').querySelectorAll('[name]'))inputs[el.name]=el.value;$('confirm').close();fn?.(inputs)};
$('no').onclick=()=>$('confirm').close();
document.addEventListener('click',e=>{
 const btn=e.target.closest('[data-act]');if(!btn||busy)return;
 const {act,id}=btn.dataset;if(act==='refresh'){location.reload();return}if(!data)return;
 const p=data.policy;
 if(act==='tab'){view=id;profile=null;draw();scrollTo(0,0)}
 if(act==='creator'||act==='all'){profile=act==='all'?null:+id;draw()}
 if(act==='unlock')confirm('فعال‌سازی ظاهر',`<p>${N(id==='frame'?100:200)} کردیت بازی کم می‌شود. در ورود بعدی به شهر تغییر را می‌بینی.</p>`,()=>apply('unlock',{sku:id}));
 if(act==='submit'){
  const d={version:data.design.version,category:val('category'),style:val('style'),price:+val('price'),rights:document.querySelector('[name=rights]').checked};if(['decor','item'].includes(d.category))d.piece=val('piece');
  if(!d.rights)return notify('مالکیت اثر را تأیید کن.',true);
  confirm('ارسال برای بررسی',`<p>نوع: ${L(d.category)} · قیمت: ${N(d.price)} کردیت بازی. ارسال، پاداش را تضمین نمی‌کند.</p>`,()=>apply('submit',d));
 }
 if(act==='archive')confirm('ذخیرهٔ نسخهٔ '+N(data.design.version),'<p>۵۰ کردیت بازی کم می‌شود. زمین فعلی دست‌نخورده می‌ماند.</p>',()=>apply('backup',{version:data.design.version}));
 if(act==='restore')location.assign('/?mode=build&backup='+encodeURIComponent(id));
 if(act==='install'&&['item','decor'].includes(data.market.find(t=>t.id===id).category))confirm('چیدن قطعه','<p>این قطعه در جای خالی زمینت پیش‌نمایش می‌شود و به تأیید جداگانه نیاز دارد.</p>',()=>location.assign('/?mode=build&license='+encodeURIComponent(id)));
 else if(act==='install')confirm('انتقال به کارگاه','<p>نسخهٔ خریداری‌شده را پیش‌نمایش کن. فقط با تأیید جداگانه در کارگاه، این طرح جایگزین کل زمینت می‌شود. بازگشت به طرح قبلی در تاریخچهٔ زمین ممکن است.</p>',()=>location.assign('/?mode=build&license='+encodeURIComponent(id)));
 if(act==='buy'){
  const t=data.market.find(x=>x.id===id),a=Math.floor(t.price*p.creator_bp/10000),f=Math.floor(t.price*p.cost_bp/10000);
  confirm('مجوز استفاده از اثر',`<p>${N(t.price)} کردیت بازی · سهم سازنده پس از تأیید: ${N(a)} درآمدی · هزینه ${N(f)} · ایما ${N(t.price-a-f)}</p><p>هر اثر فقط یک بار خریداری می‌شود. فروش دوبارهٔ نسخهٔ دیگران مجاز نیست.</p>`,()=>apply('buy',{id,price:t.price,policy:p.version}));
 }
 if(act==='rate')confirm('بازخورد دربارهٔ اثر',field('stars','امتیاز',[1,2,3,4,5].map(n=>[n,N(n)]),5)+field('feedback','بازخورد',['design','fun','hard','improve']),a=>apply('rateWork',{id,stars:+a.stars,feedback:a.feedback}));
 if(act==='flag')confirm('گزارش اثر',field('kind','موضوع',['rights','unsafe','quality']),a=>apply('reportWork',{id,kind:a.kind}));
 if(act==='appeal')confirm('درخواست بازبینی','<p>ناظر شهر سابقهٔ این مورد را بررسی می‌کند. برای اعتراض اطلاعات شخصی لازم نیست.</p>',()=>apply('appeal',{id,kind:id===data.me.id?'suspension':data.queue.some(q=>q.id===id)?'withdrawal':'reward'}));
 if(['convert','withdraw'].includes(act)){
  const l=data.lots.find(x=>x.version===+id),convert=act==='convert',max=convert?Math.floor(+l.ec/l.ec_per_token):+l.ima;
  confirm(convert?'تبدیل درآمد':'درخواست آزمایشی',field('tokens',`تعداد توکن · حداکثر ${N(max)}`,max,'number',`min="1" max="${max}"`)+`<p id="quote"></p>`,a=>apply(act,{version:+id,tokens:+a.tokens,policy:p.version,...(convert?{}:{guardian:data.guardian.id})}));
  const input=$('cbody').querySelector('input');input.oninput=()=>{let n=+input.value,g=n*l.cents_per_token,f=Math.floor(g*p.fee_bp/10000)+Math.floor(g*p.legal_bp/10000);$('quote').textContent=convert?`${N(n*l.ec_per_token)} کردیت درآمدی از بستهٔ ${N(id)} مصرف می‌شود.`:`ناخالص ${N(g)} · کسورات ${N(f)} · خالص ${N(g-f)} سنت فرضی. این مبلغ رزرو می‌شود. هیچ انتقال پولی رخ نمی‌دهد.`};input.oninput();
 }
});
load().catch(e=>notify(e.message,true));
