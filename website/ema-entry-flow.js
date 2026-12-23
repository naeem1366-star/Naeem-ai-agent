(()=>{'use strict';
const KEY='ema_intro_seen_v1';
const readSeen=()=>{try{return sessionStorage.getItem(KEY)==='1'}catch{return false}};
const markSeen=()=>{try{sessionStorage.setItem(KEY,'1')}catch{}};
function wire(rootId,videoId,buttonId,home){
 const root=document.getElementById(rootId),video=document.getElementById(videoId),button=document.getElementById(buttonId);
 if(!root||!video||!button)return;
 if(readSeen()){root.remove();return}
 let started=false,ended=false;
 const reveal=label=>{button.hidden=false;button.textContent=label};
 const continueNow=()=>{markSeen();if(home){location.href='app.html?intro=done'}else{root.classList.add('is-leaving');setTimeout(()=>root.remove(),450)}};
 button.addEventListener('click',async()=>{
  if(ended){continueNow();return}
  if(!started){try{video.muted=true;await video.play();started=true;button.hidden=true}catch(e){reveal(home?'شروع برنامه':'ورود به ایما');button.onclick=continueNow}}
  else continueNow();
 });
 video.addEventListener('playing',()=>{started=true;button.hidden=true},{once:true});
 video.addEventListener('ended',()=>{ended=true;reveal(home?'شروع برنامه':'ورود به ایما')});
 video.addEventListener('error',()=>{reveal(home?'شروع برنامه':'ورود به ایما');button.onclick=continueNow});
 const play=video.play();if(play&&typeof play.catch==='function')play.catch(()=>reveal('پخش ویدئو'));
 window.setTimeout(()=>{if(!started&&!ended)reveal('پخش ویدئو')},1800);
}
wire('ema-welcome-splash','ema-welcome-video','ema-welcome-enter',true);
wire('ema-app-intro','ema-app-intro-video','ema-app-intro-action',false);
})();