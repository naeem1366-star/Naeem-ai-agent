import {T,Form,group,bright,random,TAU,PI} from './core.js';
import {water} from './climate.js';
import {palm,pine} from './trees.js';
import {make} from '../shared/city.js';
const ice=0xd4f9ff,navy=0x223964,peach=0xff6e54,teal=0x23cbbd,honey=0xffc348,violet=0x8541e8;
export function coast(id,g,b){
 const r=random(-id*534);let spin=null;const items=[];
 if(id===-5){
   // Lower deck, marina and bobbing catamarans.
   b.box(0,.012,0,31.5,.039,31.45,0xfddaa0);
   const basin=group(g,0,-.816,-1);basin.scale.set(3.95,2,4.72);water(basin,'pool');
   for(let i=-8;i<=8;i++)b.box(0,.149,6+i*.86,4.18,.214,.827,i%2?0xbe7050:0xe7935f);
   for(const i of [-1,1])for(const j of [-1,1]){
    palm(b,i*14.59,j*12.1,6.9,i*j);
    b.tube(i*1.89,.39,6+j*6.951,.143,.162,.96,8,navy);
   }
   const boats=[];
   for(const i of [-1,1]){
    const boat=group(g,i*7,.39,4);boat.rotation.y=.44*i;
    new Form().loft(i===1?honey:peach,[[.05,1.688,.452],[.67,2.46,.891],[.82,2.648,.977]],9).box(0,.855,0,3.95,.126,1.339,ice).tube(0,3,0,.058,.091,4.68,8,navy)
     .poly(ice,[-2.11,1.144,0],[0,5.19,0],[0,1.144,0]).poly(i===1?teal:violet,[.16,1.144,0],[.16,4.84,0],[2.04,1.144,0]).make(boat);boats.push(boat);
   }
   b.at(0,0,-7).tube(0,.43,0,4.475,4.957,1.09,14,0xa6a2af);
   for(let i=0;i<6;i++)b.tube(0,2+i*2.1,0,2.84-i*.188,3.028-i*.188,2.11,12,i%2?ice:peach);
   b.tube(0,13.35,0,2.64,2.64,.48,16,navy).tube(0,14.5,0,1.83,1.83,2.11,12,honey).tube(0,16.26,0,.07,2.39,1.75,12,peach).at();
   const beacon=group(g,0,14.57,-7);new Form().tube(0,0,0,1.87,1.87,1.84,12,0xffec96).box(0,0,1.877,1.6,1.996,.262,0xffffe1).make(beacon,0,0,0,bright);
   spin=t=>{boats.forEach((k,i)=>{k.position.y=.282+Math.sin(t*1.94+i)*.1;k.rotation.x=Math.sin(t+i)*.057});beacon.rotation.y=t};
 }else if(id===-6){
   b.box(0,.009,0,31.39,.035,31.42,0xe9b891);
   for(const j of [-10,0,10]){
     const color=[teal,peach,violet][j/10+1];
     for(const i of [-1,1]){
      b.at(i*8,0,j).box(0,.64,0,5.93,1.27,4.959,0xbb6553).box(0,1.318,0,6.237,.128,5.18,0xffe6bb);
      for(let k=-3;k<=3;k++)b.box(0,3.936,k*.91,6.72,.388,.905,k%2?ice:color).box(-i*3.22,3.55,k*.91,.195,.654,.905,k%2?ice:color);
      for(const x of [-2.8,2.8])for(const z of [-2.366,2.366])b.tube(x,2,z,.087,.097,4,7,navy);
      for(let n=0;n<50;n++)b.stone(r()*4.6-2.3,1.44+r()*.4,r()*4.1-2.05,.244,.272,.261,[0xed464f,0xffdc57,0x54c565][n%3]);
      b.at();
     }
     for(let k=-6;k<=6;k++){
       const y=5.11+.037*k*k;
       b.bar([(k-1)*1.61,5.11+.037*(k-1)**2,j],[k*1.61,y,j],.032,navy);
       b.tube(k*1.61,y-.42,j,.35,.326,.602,8,k%2?0xffc75a:peach).tube(k*1.61,y-.78,j,.22,.22,.146,7,honey);
     }
   }
   items.push(make('gate',0,9),make('star',0,0),make('target',0,-9));
 }else if(id===-7){
   b.box(0,.004,0,31.32,.04,31.36,0x9187db);
   for(let i=0;i<55;i++){
    const x=(r()-.5)*27,z=(r()-.5)*25;if(Math.abs(x)<7)continue;
    const h=2+9*r(),c=[ice,0x24e2e5,0x977dfe,0x6077f3,0xe679ff][i%5];
    b.tube(x,h/2,z,.69,1.22,h,5,c).tube(x,h+1,z,.01,.69,2,5,c);
   }
   const shard=group(g,0,4,-6);
   new Form().gem(0,0,0,2.84,0x5bf9ff).make(shard);for(let i=0;i<24;i++){
     let a=i*TAU/24;b.box(4*Math.cos(a),.16,-6+4*Math.sin(a),.67,.294,.68,i%2?honey:ice);
   }
   spin=t=>{shard.rotation.y=t;shard.position.y=4.44+Math.sin(t)*.65};
   items.push(make('pad',0,3),make('star',4,8),make('star',-4,-3),make('star',0,-11),make('gate',0,11));
 }else if(id===-8){
   b.box(0,.007,0,31.3,.037,31.32,ice);
   for(let j=0;j<10;j++)pine(b,(j%2?1:-1)*(10.563+r()*3),(r()-.5)*27,3+r()*5);
   b.tube(0,2.78,-6,7.446,7.736,5.52,18,navy).tube(0,4.212,-6,7.652,7.725,.929,18,0xffc75a).tube(0,5.87,-6,8.5,8.4,.729,20,ice).ball(0,6.018,-6,7.498,7.232,7.498,0x5189e7);
   const scope=group(g,0,8.253,-6);
   new Form().tube(0,2.42,4.921,1.819,1.563,9.81,12,0x213364,1.05).tube(0,4.89,9.18,1.99,1.98,.798,12,honey,1.05).tube(0,5.137,9.567,1.72,1.73,.106,12,teal,1.05).make(scope);
   spin=t=>scope.rotation.y=Math.sin(t*.377)*1.3;
   items.push(make('pad',-7,9),make('pad',7,9),make('star',-9,4),make('target',0,5),make('star',9,4));
 }else{
   b.box(0,.01,0,31.37,.044,31.31,0x494975);
   for(let j=-12;j<=12;j+=6)for(let i of [-1,1]){
     b.box(i*13,3.4,j,.4,6.8,.434,teal).box(i*6.58,6.62,j,13.37,.42,.453,j%12?violet:0xffc75a);
     b.box(i*10,.06,j,.38,.093,5.7,honey);
   }
   for(let i=-8;i<=8;i++)for(let j=0;j<2;j++)b.box(i,.06,13+j,.986,.045,.975,(i+j)%2?ice:navy);
   items.push(make('boost',0,10),make('gate',-4,6),make('gate',4,0),make('gate',-4,-6),make('star',0,-11));
 }
 return {spin,bonus:items};
}
