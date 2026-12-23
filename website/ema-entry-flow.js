(()=>{'use strict';
const KEY='ema_intro_seen_v1';
const readSeen=()=>{try{return sessionStorage.getItem(KEY)==='1'}catch{return false}};
const markSeen=()=>{try{sessionStorage.setItem(KEY,'1')}catch{}};
function wire(rootId,buttonId,home){
 const root=document.getElementById(rootId),button=document.getElementById(buttonId);
 if(!root||!button)return;
 if(readSeen()){root.remove();return}
 const continueNow=()=>{markSeen();if(home){location.href='app.html?intro=done'}else{root.classList.add('is-leaving');setTimeout(()=>root.remove(),450)}};
 button.addEventListener('click',continueNow);
 if(home){window.setTimeout(()=>{if(root.isConnected){button.hidden=false;button.textContent='شروع برنامه'}},6500)}
}
wire('ema-welcome-splash','ema-welcome-enter',true);
wire('ema-app-intro','ema-app-intro-action',false);
})();