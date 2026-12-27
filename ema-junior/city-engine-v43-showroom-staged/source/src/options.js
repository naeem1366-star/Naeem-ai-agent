import {add,btn} from './forms.js';
import {fa} from '../shared/city.js';
const defaults={gain:100,camera:100,scale:100,height:0,inset:0,layout:'dual',quality:'auto',weather:'auto',hour:'auto',meter:'no'};
const lists={layout:{dual:'دو دست · جوی‌استیک چپ',reverse:'دو دست · جوی‌استیک راست',oneL:'تک‌دست · چپ',oneR:'تک‌دست · راست'},quality:{auto:'تطبیقی',eco:'سبک',rich:'پر‌جزئیات'},weather:{auto:'متغیر',clear:'صاف',rain:'بارانی',snow:'برفی',fog:'مه‌آلود',storm:'طوفانی'},hour:{auto:'چرخهٔ ۱۲ دقیقه‌ای',sunrise:'طلوع',day:'روز',sunset:'غروب',night:'شب'},meter:{no:'خاموش',yes:'روشن'}};
const sliders={gain:[60,160,5],camera:[40,180,5],scale:[85,120,5],height:[0,80,5],inset:[0,80,5]};
export function settings(){
 const o={...defaults};try{const row=JSON.parse(localStorage.getItem('ima.control.4'));for(const k of Object.keys(o)){
 if(lists[k]?Object.hasOwn(lists[k],row[k]):Number.isFinite(row[k])&&row[k]>=sliders[k][0]&&row[k]<=sliders[k][1])o[k]=row[k]
 }}catch{} apply(o);return o;
}
export function apply(o){
 const st=document.documentElement.style;
 st.setProperty('--ratio',o.scale/100);st.setProperty('--lift',o.height+'px');st.setProperty('--inset',o.inset+'px');
 document.body.dataset.layout=o.layout;document.body.dataset.quality=o.quality;
 document.getElementById('meters').hidden=o.meter!=='yes';
 document.getElementById('night').classList.toggle('on',o.hour==='night');
 try{localStorage.setItem('ima.control.4',JSON.stringify(o))}catch{}
}
export function options(host,o,refresh,close){
 const grid=add(host,'div','options');
 function control(key,label){
  const row=add(grid,'label','setting');add(row,'b','',label);
  const input=add(row,lists[key]?'select':'input');input.id='opt-'+key;
  const out=add(row,'output');
  if(lists[key]){for(const [k,v] of Object.entries(lists[key]))input.add(new Option(v,k));out.remove()}
  else{const [min,max,step]=sliders[key];Object.assign(input,{type:'range',min,max,step});input.dir='ltr'}
  input.value=o[key];const text=()=>{out.textContent=fa(o[key])+(['height','inset'].includes(key)?' پیکسل':'٪')};text();
  input.oninput=()=>{o[key]=lists[key]?input.value:Number(input.value);text();apply(o)};
 }
 add(grid,'h3','','چیدمان کنترل‌ها');control('layout','شیوهٔ بازی');control('gain','حساسیت جوی‌استیک');control('camera','سرعت دوربین');control('scale','اندازهٔ دکمه‌ها');control('height','فاصله از پایین');control('inset','فاصله از لبه‌ها');
 add(grid,'p','muted','جهت حرکت را با دایره تعیین کن. دویدن با یک ضربه روشن و با ضربهٔ بعدی خاموش می‌شود. در حالت تک‌دست دوربین هم در جهت حرکت می‌چرخد. جای دکمه‌ها برای جلوگیری از هم‌پوشانی محدود می‌شود.');
 add(grid,'h3','','جهان و نمایش');control('quality','کیفیت تصویر');control('hour','زمان شهر');control('weather','آب‌وهوا');control('meter','آزمون لمس و فریم');
 add(grid,'p','muted','این تنظیمات روی همین دستگاه ذخیره می‌شوند. در حالت آزمون، تعداد لمس‌ها، جهت دسته، مختصات شخصیت و نرخ نمایش را روی صحنه می‌بینی.');
 const line=add(host,'div','line sticky');btn(line,'بازگشت به شهر',close,'primary');btn(line,'تنظیمات اولیه',()=>{Object.assign(o,defaults);apply(o);refresh()},'secondary');
}
