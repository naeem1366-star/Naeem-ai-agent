(()=>{'use strict';
const splash=document.getElementById('ema-welcome-splash');
const canvas=document.getElementById('ema-welcome-canvas');
const mic=document.getElementById('ema-welcome-mic');
const caption=document.getElementById('ema-welcome-caption');
const skip=document.getElementById('ema-welcome-skip');
if(!splash||!canvas||!mic)return;
const ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let w=0,h=0,dpr=1,raf=0,start=0,stream=null,audio=null,analyser=null,data=null,energy=0,motion=0,lastMotion=0,finished=false,soundPlayed=false;
const count=Math.min(1150,Math.max(620,Math.floor(innerWidth*innerHeight/950)));
const points=Array.from({length:count},()=>{const z=Math.random()*2-1;return{a:Math.random()*Math.PI*2,z,r:Math.sqrt(1-z*z),from:Math.random()*Math.PI*2,delay:Math.random()*.7,size:.45+Math.random()*1.25,seed:Math.random()*6.28,warm:Math.random()>.79}});
function resize(){dpr=Math.min(devicePixelRatio||1,1.6);w=innerWidth;h=innerHeight;canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0)}
function rms(){if(!analyser||!data)return 0;analyser.getByteTimeDomainData(data);let s=0;for(let i=0;i<data.length;i++){const v=(data[i]-128)/128;s+=v*v}return Math.min(1,Math.sqrt(s/data.length)*5)}
function draw(now){raf=requestAnimationFrame(draw);if(document.hidden)return;if(!start)start=now;const elapsed=(now-start)/1000,ease=1-Math.pow(1-Math.min(1,elapsed/3.3),3);energy+=(Math.max(rms()*.95,motion*.9,(window.speechSynthesis?.speaking ? .35 : .025))-energy)*.11;motion*=.94;
ctx.clearRect(0,0,w,h);const cx=w/2,cy=h*.49,base=Math.min(w,h)*.205,halo=ctx.createRadialGradient(cx,cy,base*.1,cx,cy,base*2.7);halo.addColorStop(0,'rgba(75,230,190,.18)');halo.addColorStop(.48,'rgba(35,150,145,.07)');halo.addColorStop(1,'rgba(20,20,45,0)');ctx.fillStyle=halo;ctx.fillRect(0,0,w,h);
for(const p of points){const a=p.from+(p.a-p.from)*ease+elapsed*(.14+p.seed*.018),progress=Math.max(0,Math.min(1,(elapsed-p.delay*.5)/.78)),arrive=1-Math.pow(1-progress,3),cloud=.78+Math.sin(a*5+elapsed*1.35+p.seed)*.055+Math.cos(a*3-elapsed*.8)*.035+Math.sin(elapsed*1.7+p.seed*2+a*3)*(.025+energy*.12),radius=base*cloud*(1+energy*.44),orbit=p.r*radius,x=cx+Math.cos(a)*orbit*ease+Math.cos(p.from)*base*2.1*(1-ease),y=cy+Math.sin(a)*orbit*.82*ease+Math.sin(p.from)*base*1.9*(1-ease),depth=.56+.44*(p.z+1)/2,alpha=(.23+depth*.7)*(.77+Math.sin(elapsed*1.8+p.seed)*.2),col=p.warm?'rgba(255,157,91,'+(alpha*.9)+')':'rgba('+Math.round(95+depth*90)+','+Math.round(218+depth*30)+','+Math.round(197+depth*50)+','+alpha+')';ctx.beginPath();ctx.fillStyle=col;ctx.arc(x,y,p.size*(.65+depth*.75+energy*1.3),0,Math.PI*2);ctx.fill()}
for(let i=0;i<80;i++){const a=i*2.399+elapsed*.12,r=base*(1.12+.18*Math.sin(elapsed+i)),x=cx+Math.cos(a)*r*(.8+energy),y=cy+Math.sin(a)*r*.76*(.8+energy);ctx.fillStyle='rgba(255,178,116,'+(.08+energy*.25)+')';ctx.fillRect(x,y,1.1,1.1)}
if(elapsed>1.7&&caption.textContent==='در حال شکل‌گیری...')caption.textContent='ایما آماده است · برای مکالمه لمس کن';
}
function playArrivalSound(){if(soundPlayed)return;soundPlayed=true;try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;const ac=new AC();ac.resume();const now=ac.currentTime,g=ac.createGain();g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(.075,now+.35);g.gain.exponentialRampToValueAtTime(.0001,now+2.7);g.connect(ac.destination);[110,164.8,220,329.6].forEach((f,i)=>{const o=ac.createOscillator(),v=ac.createGain();o.type=i%2?'sine':'triangle';o.frequency.setValueAtTime(f*.58,now);o.frequency.exponentialRampToValueAtTime(f*1.45,now+1.15);v.gain.setValueAtTime(.0001,now);v.gain.exponentialRampToValueAtTime(.18/(i+1),now+.3);v.gain.exponentialRampToValueAtTime(.0001,now+2.5);o.connect(v);v.connect(g);o.start(now);o.stop(now+2.55)});setTimeout(()=>ac.close().catch(()=>{}),3000)}catch(e){}}
function onMotion(e){const a=e.accelerationIncludingGravity||e.acceleration;if(!a)return;const x=a.x||0,y=a.y||0,z=a.z||0,now=performance.now();if(lastMotion)motion=Math.max(motion*.85,Math.min(1,Math.sqrt(x*x+y*y+z*z)/18));lastMotion=now}
async function toggleMic(){playArrivalSound();try{if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;analyser=null;data=null;if(audio){await audio.close().catch(()=>{});audio=null}mic.setAttribute('aria-pressed','false');caption.textContent='برای مکالمه دوباره لمس کن';return}stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});audio=new(window.AudioContext||window.webkitAudioContext)();const source=audio.createMediaStreamSource(stream);analyser=audio.createAnalyser();analyser.fftSize=512;source.connect(analyser);data=new Uint8Array(analyser.fftSize);mic.setAttribute('aria-pressed','true');mic.firstChild.textContent='◉';caption.textContent='در حال شنیدن صدای تو...'}catch(e){caption.textContent='برای استفاده از میکروفون، اجازهٔ دسترسی بده';if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;analyser=null;data=null}}
function enableMotion(){try{if(typeof DeviceMotionEvent!=='undefined'&&typeof DeviceMotionEvent.requestPermission==='function'){DeviceMotionEvent.requestPermission().then(v=>{if(v==='granted')addEventListener('devicemotion',onMotion,{passive:true})}).catch(()=>{});}else addEventListener('devicemotion',onMotion,{passive:true})}catch(e){}}
function close(){if(finished)return;finished=true;splash.classList.add('is-leaving');setTimeout(()=>splash.remove(),900)}
mic.addEventListener('click',()=>{playArrivalSound();enableMotion();toggleMic()});
skip.addEventListener('click',close);
addEventListener('pointerdown',()=>{playArrivalSound();enableMotion()},{once:true,passive:true});
addEventListener('resize',resize,{passive:true});document.addEventListener('visibilitychange',()=>{if(document.hidden){if(raf)cancelAnimationFrame(raf);raf=0}else if(!raf)raf=requestAnimationFrame(draw)});
addEventListener('pagehide',()=>{if(stream)stream.getTracks().forEach(t=>t.stop());if(raf)cancelAnimationFrame(raf)});
resize();if(reduced){start=performance.now()-3300;draw(performance.now())}else raf=requestAnimationFrame(draw);
setTimeout(close,5800);
})();