(()=>{'use strict';
if(window.__emaWelcomeIntroScriptStarted)return;window.__emaWelcomeIntroScriptStarted=true;
const WELCOME_SESSION_KEY='ema_welcome_intro_played_v1';
const hasPlayedThisSession=()=>{try{return sessionStorage.getItem(WELCOME_SESSION_KEY)==='1'}catch(e){return false}};
const markPlayedThisSession=()=>{try{sessionStorage.setItem(WELCOME_SESSION_KEY,'1')}catch(e){}};
const splash=document.getElementById('ema-welcome-splash'),canvas=document.getElementById('ema-welcome-canvas'),mic=document.getElementById('ema-welcome-mic'),caption=document.getElementById('ema-welcome-caption'),greeting=document.getElementById('ema-welcome-greeting'),skip=document.getElementById('ema-welcome-skip');
if(!splash||!canvas||!caption||!skip)return;
if(hasPlayedThisSession()){splash.remove();return;}
const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
let w=0,h=0,dpr=1,raf=0,start=0,lastDraw=0,stream=null,audio=null,analyser=null,data=null,energy=0,motion=0,lastAccel=null,finished=false,soundStarted=false,audioStartPromise=null;
const referenceAudio=document.getElementById('ema-reference-audio');
const DURATION=15,count=Math.min(innerWidth<700?950:1500,Math.max(650,Math.floor(innerWidth*innerHeight/650)));
const points=Array.from({length:count},()=>{const z=Math.random()*2-1;return{a:Math.random()*6.283,b:Math.acos(z),r:Math.cbrt(Math.random()),seed:Math.random()*6.283,sx:(Math.random()-.5)*Math.max(innerWidth,innerHeight)*2.1,sy:(Math.random()-.5)*Math.max(innerWidth,innerHeight)*2.1,size:.28+Math.random()*.8,warm:Math.random()>.57,phase:Math.random()*6.283}});
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t)};
function resize(){dpr=Math.min(devicePixelRatio||1,1.55);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
function rms(){if(!analyser||!data)return 0;analyser.getByteTimeDomainData(data);let s=0;for(let i=0;i<data.length;i++){const v=(data[i]-128)/128;s+=v*v}return clamp(Math.sqrt(s/data.length)*10)}
function vortex(p,t,scale,cx,cy,e){const a=p.a+t*(.56+p.r*.3)+Math.sin(p.b*2+t*.7)*.22,b=p.b+t*.9+p.seed*.12+Math.sin(a*2+t)*.55,fold=.54+.35*Math.cos(p.a*2.15+t*1.18)+.13*Math.sin(p.b*3+t),r=scale*(.48+p.r*.55)*fold,curl=e*(7+22*p.r);return{x:cx+Math.cos(a)*r+Math.cos(b)*scale*.24+Math.sin(b*2+t)*curl,y:cy+Math.sin(a*1.9+t*.52)*r*.56+Math.sin(b)*scale*.34+Math.cos(a*3-t)*curl,z:Math.cos(p.b*2+a+t)*.5+.5}}
function draw(now){raf=requestAnimationFrame(draw);if(document.hidden)return;if(now-lastDraw<40)return;lastDraw=now;const rawTime=soundStarted&&referenceAudio?referenceAudio.currentTime:0,duration=referenceAudio&&Number.isFinite(referenceAudio.duration)&&referenceAudio.duration>0?referenceAudio.duration:15,t=rawTime/duration*15,cx=w*.5,cy=h*.49,base=Math.min(w,h)*.31,level=Math.min(1,rms()*1.25),target=Math.max(level,motion*1.1);energy+=(target-energy)*(target>energy?.34:.11);motion*=.91;ctx.clearRect(0,0,w,h);
const bg=ctx.createRadialGradient(cx,cy,base*.05,cx,cy,base*2.4);bg.addColorStop(0,'rgba(28,66,79,.16)');bg.addColorStop(.52,'rgba(20,29,53,.08)');bg.addColorStop(1,'rgba(4,6,16,0)');ctx.fillStyle=bg;ctx.fillRect(0,0,w,h);
let phase,scale,converge=0;if(t<2.15){phase='arrive';converge=ease(t/2.15);scale=base*.42}else if(t<10.15){phase='bloom';scale=base*(1.12+.22*Math.sin((t-2.15)*.55))}else if(t<13.55){phase='gather';converge=ease((t-10.15)/3.4);scale=base*.42}else{phase='final';converge=1;scale=base*.34}
for(const p of points){const voiceWide=1+energy*.78,voiceTall=1+energy*.14;const sr=scale*(.72+.28*p.r)*(1+energy*.68),sphere={x:cx+Math.cos(p.a)*Math.sin(p.b)*sr*voiceWide,y:cy+Math.cos(p.b)*sr*.82*voiceTall,z:(Math.sin(p.b)+1)*.5};let pos;
if(phase==='arrive'){const flow=vortex(p,t*.62,base*.18,cx,cy,energy),from={x:cx+p.sx,y:cy+p.sy};pos={x:mix(from.x,sphere.x,converge)+flow.x*.055*(1-converge),y:mix(from.y,sphere.y,converge)+flow.y*.055*(1-converge),z:sphere.z}}
else if(phase==='gather'||phase==='final'){const flow=vortex(p,t,base*.12,cx,cy,energy),amount=phase==='final'?1:ease((t-10.15)/3.4);pos={x:mix(flow.x,cx+Math.cos(p.a)*base*.08,amount),y:mix(flow.y,cy+Math.sin(p.a)*base*.08,amount),z:sphere.z}}
else{const local=t-2.15;pos=vortex(p,local*1.25,scale*(1+energy*1.15),cx,cy,energy)}
const depth=.42+pos.z*.58,j=energy*(3+18*p.r),x=cx+(pos.x-cx)*voiceWide+Math.sin(t*8+p.phase)*j,y=cy+(pos.y-cy)*voiceTall+Math.cos(t*7+p.phase)*j,alpha=clamp((.36+depth*.56)*(phase==='arrive'?mix(.1,1,ease(t/2.15)):1)*(phase==='final'?1-converge*.55:1),.05,.95),color=p.warm?'rgba(255,174,128,'+alpha+')':'rgba(143,229,235,'+alpha+')',size=p.size*(.56+depth*.72+energy*2.6);
ctx.beginPath();ctx.fillStyle=color;ctx.shadowBlur=energy>.08?3+energy*8:1.5;ctx.shadowColor=p.warm?'#ffb080':'#8de8ed';ctx.arc(x,y,size,0,Math.PI*2);ctx.fill()}
ctx.shadowBlur=0;
if(phase==='bloom'){const ft=t-2.15;for(let k=0;k<4;k++){ctx.beginPath();const off=k*Math.PI/2;for(let j=0;j<=72;j++){const u=j/72*Math.PI*2,tw=u*2+ft*1.15+off,r=base*(.3+.68*Math.pow(Math.sin(u*1.5+ft*.8),2))*(1+energy*.32),x=cx+Math.cos(u+ft*.35)*r,y=cy+Math.sin(u*2+ft*.42)*r*.56+Math.sin(tw)*base*.19;if(j===0)ctx.moveTo(x,y);else ctx.lineTo(x,y)}ctx.strokeStyle=k%2?'rgba(130,226,233,.10)':'rgba(255,178,132,.12)';ctx.lineWidth=.65+energy*.7;ctx.stroke()}}
if(t>=13.25&&greeting)greeting.classList.add('show');if(t>=1.8&&t<13.2&&caption.textContent==='ذرات در حال پیوند...')caption.textContent='جریان انرژی ایما';}
async function startReferenceAudio(){
 if(!referenceAudio||soundStarted||hasPlayedThisSession())return;
 if(audioStartPromise)return audioStartPromise;
 audioStartPromise=(async()=>{
  try{
   referenceAudio.currentTime=0;
   await referenceAudio.play();
   soundStarted=true;
   markPlayedThisSession();
   start=performance.now();
   caption.textContent='حرکت و صدا با هم هماهنگ‌اند';
  }catch(e){
   audioStartPromise=null;
   caption.textContent='برای شروع موسیقی، یک‌بار صفحه را لمس کن';
  }
 })();
 return audioStartPromise;
}
async function toggleMic(){try{await startReferenceAudio();if(stream){stream.getTracks().forEach(x=>x.stop());stream=null;analyser=null;data=null;if(audio){await audio.close().catch(()=>{});audio=null}mic.setAttribute('aria-pressed','false');caption.textContent='برای واکنش زنده به صدا، دوباره لمس کن';return}stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});audio=new(window.AudioContext||window.webkitAudioContext)();const source=audio.createMediaStreamSource(stream);analyser=audio.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.48;source.connect(analyser);data=new Uint8Array(analyser.fftSize);mic.setAttribute('aria-pressed','true');caption.textContent='ایما صدای تو را دنبال می‌کند'}catch(e){caption.textContent='برای واکنش به صدا، اجازهٔ میکروفون را فعال کن';if(stream)stream.getTracks().forEach(x=>x.stop());stream=null}}
function onMotion(e){const a=e.acceleration||e.accelerationIncludingGravity;if(!a)return;const v=[a.x||0,a.y||0,a.z||0];if(lastAccel){const d=Math.hypot(v[0]-lastAccel[0],v[1]-lastAccel[1],v[2]-lastAccel[2]);motion=Math.max(motion*.82,clamp(d/6))}lastAccel=v}
function enableMotion(){try{if(typeof DeviceMotionEvent!=='undefined'&&typeof DeviceMotionEvent.requestPermission==='function')DeviceMotionEvent.requestPermission().then(v=>{if(v==='granted')addEventListener('devicemotion',onMotion,{passive:true})}).catch(()=>{});else addEventListener('devicemotion',onMotion,{passive:true})}catch(e){}}
function close(){if(finished)return;finished=true;markPlayedThisSession();if(referenceAudio)referenceAudio.pause();if(stream)stream.getTracks().forEach(x=>x.stop());stream=null;analyser=null;data=null;if(audio){audio.close().catch(()=>{});audio=null}if(raf)cancelAnimationFrame(raf);raf=0;splash.classList.add('is-leaving');setTimeout(()=>splash.remove(),900)}
if(referenceAudio)referenceAudio.addEventListener('ended',close,{once:true});skip.addEventListener('click',async()=>{if(skip.disabled||finished)return;skip.disabled=true;skip.textContent='در حال پخش...';enableMotion();await startReferenceAudio();if(!soundStarted){skip.disabled=false;skip.textContent='دوباره تلاش کن';}});addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0}else if(!raf)raf=requestAnimationFrame(draw)});addEventListener('pagehide',()=>{if(stream)stream.getTracks().forEach(x=>x.stop());if(raf)cancelAnimationFrame(raf)});resize();raf=requestAnimationFrame(draw);
})();