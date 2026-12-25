(()=>{'use strict';
const HOME_KEY='ema_home_intro_seen_v3';
const readSeen=key=>{try{return sessionStorage.getItem(key)==='1'}catch{return false}};
const markSeen=key=>{try{sessionStorage.setItem(key,'1')}catch{}};
function wireHome(){
 const root=document.getElementById('ema-welcome-splash');
 if(!root)return;
 if(readSeen(HOME_KEY)){root.remove();return}
 // The landing-page animation never blocks the app route or sign-in.
 window.setTimeout(()=>{if(!root.isConnected)return;markSeen(HOME_KEY);root.classList.add('is-leaving');window.setTimeout(()=>root.remove(),450)},6500);
}
wireHome();
})();
