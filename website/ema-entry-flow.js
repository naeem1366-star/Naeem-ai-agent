(()=>{'use strict';
const HOME_KEY='ema_home_intro_seen_v3';
const APP_KEY='ema_app_video_seen_v3';
const readSeen=key=>{try{return sessionStorage.getItem(key)==='1'}catch{return false}};
const markSeen=key=>{try{sessionStorage.setItem(key,'1')}catch{}};
function dismiss(root,key){if(!root?.isConnected)return;markSeen(key);root.classList.add('is-leaving');window.setTimeout(()=>root.remove(),450)}
function wireHome(){
 const root=document.getElementById('ema-welcome-splash');
 if(!root)return;
 if(readSeen(HOME_KEY)){root.remove();return}
 // The welcome animation is only an intro overlay. It must reveal the actual
 // website automatically; it must never redirect visitors to app.html.
 window.setTimeout(()=>dismiss(root,HOME_KEY),6500);
}
function wireApp(){
 const root=document.getElementById('ema-app-intro');
 if(!root)return;
 if(readSeen(APP_KEY)){root.remove();return}
 const video=root.querySelector('video');
 let done=false,timer=0;
 const finish=()=>{if(done)return;done=true;clearTimeout(timer);dismiss(root,APP_KEY)};
 // No "Start program" button: the sign-in page appears as soon as the video ends.
 video?.addEventListener('ended',finish,{once:true});
 video?.addEventListener('error',()=>{timer=window.setTimeout(finish,700)},{once:true});
 const scheduleFromDuration=()=>{
  const duration=Number(video?.duration);
  if(Number.isFinite(duration)&&duration>0){clearTimeout(timer);timer=window.setTimeout(finish,Math.min(90000,Math.ceil(duration*1000)+1200))}
 };
 video?.addEventListener('loadedmetadata',scheduleFromDuration,{once:true});
 if(video){
  scheduleFromDuration();
  const play=video.play?.();
  if(play&&typeof play.catch==='function')play.catch(()=>{timer=window.setTimeout(finish,900)});
 }
 // Failsafe for missing media metadata or a stalled stream.
 if(!timer)timer=window.setTimeout(finish,30000);
}
wireHome();
wireApp();
})();