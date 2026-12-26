/* Independent power-saving controller for Apple Book's Telegram shell. */
(() => {
  'use strict';
  const PD={ps:false,auto:true,lvl:25,vid:true,fx:true,pre:true,bg:true,dlP:true,dlV:true,dlF:false};
  const prefs=(()=>{try{return Object.assign({},PD,JSON.parse(localStorage.getItem('tg-prefs')||'{}'))}catch(_){return {...PD}}})();
  const batt={level:null,charging:true};
  let battery=null, observer=null, mediaFrame=0, mediaQueue=new Set(), disposed=false;
  function savePrefs(){try{localStorage.setItem('tg-prefs',JSON.stringify(prefs))}catch(_){}}
  function psActive(){return prefs.ps||(prefs.auto&&batt.level!=null&&!batt.charging&&batt.level*100<=prefs.lvl)}
  function optimizeMedia(m){
    if(!m||!psActive()||!(m instanceof HTMLMediaElement))return;
    if(!prefs.pre&&m.preload!=='none')m.preload='none';
    if(!prefs.vid&&m.tagName==='VIDEO'&&m.autoplay){m.autoplay=false;m.removeAttribute('autoplay');try{m.pause()}catch(_){}}
  }
  function applyMedia(root){
    if(!psActive())return;
    const scope=root||document;
    if(scope instanceof HTMLMediaElement)optimizeMedia(scope);
    if(scope.querySelectorAll)scope.querySelectorAll('video,audio').forEach(optimizeMedia);
  }
  function scheduleAddedNodes(records){
    if(!psActive()||disposed)return;
    for(const record of records)for(const node of record.addedNodes)if(node.nodeType===1)mediaQueue.add(node);
    if(!mediaQueue.size||mediaFrame)return;
    mediaFrame=requestAnimationFrame(()=>{
      mediaFrame=0;
      const batch=Array.from(mediaQueue);mediaQueue.clear();
      for(const node of batch)applyMedia(node);
    });
  }
  function applyPower(){
    const active=psActive(),classes=document.documentElement.classList;
    classes.toggle('tg-ps',active);classes.toggle('tg-nofx',active&&!prefs.fx);
    applyMedia();const badge=document.querySelector('#tg-psb');if(badge)badge.classList.toggle('on',active);
  }
  if(navigator.getBattery){navigator.getBattery().then(b=>{
    if(disposed)return;
    battery=b;const update=()=>{batt.level=b.level;batt.charging=b.charging;applyPower()};
    update();b.addEventListener('levelchange',update);b.addEventListener('chargingchange',update);
    window.addEventListener('pagehide',()=>{b.removeEventListener('levelchange',update);b.removeEventListener('chargingchange',update)},{once:true});
  }).catch(()=>{})}
  try{observer=new MutationObserver(scheduleAddedNodes);observer.observe(document.documentElement,{childList:true,subtree:true})}catch(_){}
  window.addEventListener('pagehide',()=>{
    disposed=true;if(observer)observer.disconnect();if(mediaFrame)cancelAnimationFrame(mediaFrame);mediaFrame=0;mediaQueue.clear();
  },{once:true});
  window.ABTGPower=Object.freeze({prefs,batt,savePrefs,psActive,applyMedia,applyPower});
})();
