/* Apple Book shell: blogs, discover, passcode. Parts share one global scope; load order is fixed in index.html. */
'use strict';
var MOODS=window.ABTG_MOODS=['😌','😊','😍','🥹','😢','😡','😴','🤔','🎉','🔥'];
function tgAgo(t){var s=Math.max(1,Math.round((Date.now()-t)/1000));if(s<60)return 'just now';if(s<3600)return Math.floor(s/60)+' min ago';if(s<86400)return Math.floor(s/3600)+' h ago';if(s<604800)return Math.floor(s/86400)+' d ago';return new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
var ABTG_BLOGS = window.ABTGBlogsFactory ? window.ABTGBlogsFactory({
  $: tg$, E: E, I: I, avr: avr, nameHtml: nameHtml,
  streakOf: streakOf, getState: function(){return window.S;},
  currentUser: function(){return cu();}, push: push, closeAll: closeAll,
  persist: persist, toast: toastx, segment: seg,
  action: function(){return window.A.apply(window, arguments);},
  route: function(){return window.R||{};}, render: function(){return window.render();},
  getTG: function(){return window.TG||{};}
}) : null;
if (ABTG_BLOGS) P.tgblogs = ABTG_BLOGS.page;
var ABTG_PROFILE = window.ABTGProfileFactory ? window.ABTGProfileFactory({
  $: tg$, E: E, U: U, av: av, cu: cu, ago: tgAgo, push: push, persist: persist, toast: toastx,
  route: function(){return window.R||{};}, blogs: function(){return ABTG_BLOGS;}
}) : null;
/* ---------- discover ---------- */
var kmode='all',kq='';
function isOnline(a){try{return /online/i.test(String(pres(a)).replace(/<[^>]+>/g,''))&&!/offline|ago/i.test(String(pres(a)).replace(/<[^>]+>/g,''))}catch(e){return false}}
function discoverList(q,mode){
 var u=cu(),bl=u.blocked||[];q=(q||'').trim().toLowerCase();
 var l=(S.users||[]).filter(function(a){var name=String(a.name||'Member').toLowerCase(),username=String(a.tgUsername||a.username||'').toLowerCase();return a.id!==u.id&&a.state==='ok'&&bl.indexOf(a.id)<0&&(!q||name.indexOf(q)>-1||username.indexOf(q)>-1)});
 if(mode==='online')l=l.filter(isOnline);
 l.sort(mode==='new'?function(a,b){return (b.joined||0)-(a.joined||0)}:function(a,b){return String(a.name||'Member').localeCompare(String(b.name||'Member'))});
 if(mode==='new')l=l.slice(0,30);
 if(!l.length)return '<div class="tgempty"><div class="big">'+I('contacts',38)+'</div><h3>'+(mode==='online'?'Nobody online':'No people found')+'</h3><p>'+(mode==='online'?'Check back in a little while.':'Try another name.')+'</p></div>';
 return '<div class="tgdisc">'+l.map(function(a){
   var online=isOnline(a),label=online?'Online':mode==='new'?'Recently joined':(a.status?'Has a status':'Member');
   return '<div class="tgdc" onclick="A(\'go\',\'prof\',\''+a.id+'\')">'+avr(a,64)+'<div class="tgdc-copy"><b>'+nameHtml(a)+'</b><small>'+E(handle(a)||(a.school||''))+'</small><span class="tgdc-status">'+label+'</span></div>'+(online?'<i class="tgon" aria-label="Online"></i>':'')+'</div>';
 }).join('')+'</div>';
}
function kmodesHtml(){return [['all','All members'],['contacts','Friends'],['new','Recently joined'],['online','Online']].map(function(x){return '<button type="button" class="chip'+(kmode===x[0]?' on':'')+'" onclick="TG.km(\''+x[0]+'\')">'+x[1]+'</button>'}).join('')}

/* ---------- passcode lock (local, PBKDF2) ---------- */
var LK=(function(){try{return JSON.parse(localStorage.getItem('tg-lock')||'null')}catch(e){return null}})(),hiddenAt=0,lockEl=null;
function b64(buf){var a=new Uint8Array(buf),s='';for(var i=0;i<a.length;i++)s+=String.fromCharCode(a[i]);return btoa(s)}
function unb64(s){var b=atob(s),a=new Uint8Array(b.length);for(var i=0;i<b.length;i++)a[i]=b.charCodeAt(i);return a}
function pbk(pin,salt){return crypto.subtle.importKey('raw',new TextEncoder().encode(pin),'PBKDF2',false,['deriveBits']).then(function(k){return crypto.subtle.deriveBits({name:'PBKDF2',salt:salt,iterations:200000,hash:'SHA-256'},k,256)}).then(b64)}
function lockSave(){try{if(LK)localStorage.setItem('tg-lock',JSON.stringify(LK));else localStorage.removeItem('tg-lock')}catch(e){}}
function sameHash(a,b){if(a.length!==b.length)return false;var d=0;for(var i=0;i<a.length;i++)d|=a.charCodeAt(i)^b.charCodeAt(i);return d===0}
function pinPad(title,sub,cb,opts){opts=opts||{};var el=document.createElement('div');el.className='tgl';var pin='';
 el.innerHTML='<div class="tgl-in"><div class="tgl-ic">'+I('lock',30)+'</div><h2>'+E(title)+'</h2><p id="tgl-s">'+E(sub||'')+'</p><div class="tgl-dots"><i></i><i></i><i></i><i></i></div><div class="tgl-pad">'+[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(function(k){return k===''?'<span></span>':'<button type="button" data-k="'+k+'">'+k+'</button>'}).join('')+'</div>'+(opts.cancel?'<button type="button" class="tgl-x">Cancel</button>':'')+'</div>';
 document.body.appendChild(el);var ds=el.querySelectorAll('.tgl-dots i');
 function paint(){ds.forEach(function(d,i){d.classList.toggle('on',i<pin.length)})}
 var ctl={shake:function(msg){el.classList.remove('bad');void el.offsetWidth;el.classList.add('bad');pin='';paint();if(msg)tg$('#tgl-s',el).textContent=msg},close:function(){el.remove()},msg:function(m){tg$('#tgl-s',el).textContent=m},reset:function(){pin='';paint()}};
 el.querySelectorAll('[data-k]').forEach(function(b){b.onclick=function(){var k=b.dataset.k;if(k==='⌫')pin=pin.slice(0,-1);else if(pin.length<4)pin+=k;paint();if(pin.length===4){var p=pin;setTimeout(function(){cb(p,ctl)},120)}}});
 var x=tg$('.tgl-x',el);if(x)x.onclick=function(){el.remove();if(opts.cancel)opts.cancel()};
 el.tabIndex=-1;return ctl}
function doLock(){if(!LK||lockEl||!me_())return;
 var wait=function(){return Math.max(0,Math.ceil(((LK.until||0)-Date.now())/1000))};
 var ctl=pinPad('Enter Passcode',wait()?'Try again in '+wait()+' s':'Apple Book is locked',function(pin,c){if(wait()){c.shake('Try again in '+wait()+' s');return}
  pbk(pin,unb64(LK.s)).then(function(h){if(sameHash(h,LK.h)){LK.f=0;LK.until=0;lockSave();lockEl=null;c.close()}else{LK.f=(LK.f||0)+1;if(LK.f>=5){LK.until=Date.now()+Math.min(3600,30*Math.pow(2,LK.f-5))*1000}lockSave();c.shake(LK.f>=5?'Too many attempts. Try again in '+wait()+' s':'Wrong passcode')}})});
 lockEl=ctl}
function setPasscode(done){pinPad('New Passcode','Enter a 4-digit passcode',function(p1,c1){c1.close();pinPad('Repeat Passcode','Enter it once more',function(p2,c2){if(p1!==p2){c2.shake('Passcodes do not match');return}var salt=crypto.getRandomValues(new Uint8Array(16));pbk(p1,salt).then(function(h){LK={s:b64(salt),h:h,m:LK&&LK.m!=null?LK.m:1,f:0,until:0};lockSave();c2.close();toastx('Passcode turned on');if(done)done()})},{cancel:done})},{cancel:done})}
function verifyPasscode(ok){pinPad('Enter Passcode','Confirm it is you',function(pin,c){pbk(pin,unb64(LK.s)).then(function(h){if(sameHash(h,LK.h)){c.close();ok()}else c.shake('Wrong passcode')})},{cancel:function(){}})}
function passcodePanel(){push('Passcode Lock',function(b){function draw(){var on=!!LK;
 b.innerHTML='<div style="text-align:center;padding:24px 8px 6px"><div style="width:92px;height:92px;margin:0 auto 14px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,var(--ab-accent),var(--ab-accent-2));color:#fff">'+I('lock',44)+'</div><h2 style="margin:0 0 8px;color:var(--tgt);font-size:22px">'+(on?'Passcode is on':'Protect your chats')+'</h2><p style="color:var(--tgm);line-height:1.5;font-size:14.5px;margin:0">When a passcode is set, Apple Book asks for it every time you open the app, so nobody can read your messages on this device.</p></div>'
 +(on?'<div class="tgcap" style="margin-top:20px;text-transform:uppercase;letter-spacing:.06em">Auto-lock</div><div class="lchips" id="pc-m"></div><div class="tgg"><div class="tgrow" id="pc-now"><span class="ico" style="background:linear-gradient(145deg,#5fd37a,#2e9a4c)">'+I('lock',20)+'</span><span style="flex:1;font-size:16px">Lock now</span></div><div class="tgrow" id="pc-ch"><span class="ico" style="background:linear-gradient(145deg,var(--ab-accent),var(--ab-accent-2))">'+I('key',20)+'</span><span style="flex:1;font-size:16px">Change passcode</span></div></div><button class="tgbtn red" id="pc-off" style="margin-top:16px">Turn passcode off</button>':'<div style="margin-top:22px"><button class="tgbtn" id="pc-on">Turn passcode on</button></div>')
 +'<div class="tgfoot">The passcode is stored only on this device as a salted hash (PBKDF2, 200,000 rounds). If you forget it, sign out and sign in again to reset it.</div>';
 var q=function(i){return tg$('#'+i,b)};
 if(on){var ms=[[0,'Immediately'],[1,'1 min'],[5,'5 min'],[60,'1 hour']];q('pc-m').innerHTML=ms.map(function(m){return '<button type="button" class="chip'+(LK.m===m[0]?' on':'')+'" data-m="'+m[0]+'">'+m[1]+'</button>'}).join('');q('pc-m').querySelectorAll('.chip').forEach(function(c){c.onclick=function(){LK.m=+c.dataset.m;lockSave();draw()}});
  q('pc-now').onclick=function(){doLock()};q('pc-ch').onclick=function(){verifyPasscode(function(){setPasscode(draw)})};q('pc-off').onclick=function(){verifyPasscode(function(){LK=null;lockSave();toastx('Passcode turned off');draw()})}}else q('pc-on').onclick=function(){setPasscode(draw)}}
 draw()})}
document.addEventListener('visibilitychange',function(){if(document.hidden){hiddenAt=Date.now();return}if(LK&&me_()&&(LK.m===0||Date.now()-hiddenAt>=(LK.m||0)*60000))doLock()});

/* ---------- public API ---------- */
window.TG={tab:function(n){var t=TABS.filter(function(x){return x[0]===n})[0];if(!t)return;if(window.R&&R.p===t[1]&&!stack.length){window.scrollTo({top:0,behavior:'smooth'});return}hist=[];dir='tab';closeAll();window.R={p:t[1]};render()},
 back:function(){var h=hist.pop();dir='back';if(!me_()){window.R={p:'login'};render();return}if(h){window.R={p:h.p,a:h.a};render()}else{window.R={p:'tgchats'};render()}},
 edit:editPanel,layouts:layoutsPanel,my:myPanel,saved:savedPanel,privacy:privacyPanel,blocked:blockedPanel,two:twoPanel,data:dataPanel,usage:usagePanel,power:powerPanel,profileLayoutCss:layCss,scopeLayoutCss:function(css,selector,bg){return scopeCss(css,selector,bg)},layoutPlaceholders:applyLayoutPlaceholders,ensureControlContrast:ensureThemeContrast,
 fc:function(v){var e=tg$('#tg-cl');if(e)e.innerHTML=chatList(v)},fk:function(v){kq=v;var e=tg$('#tg-kl');if(e)e.innerHTML=kmode==='contacts'?contactList(v):discoverList(v,kmode)},km:function(m){kmode=m;var c=tg$('#tg-km');if(c)c.innerHTML=kmodesHtml();var e=tg$('#tg-kl');if(e)e.innerHTML=m==='contacts'?contactList(kq):discoverList(kq,m)},sections:function(){if(ABTG_PROFILE)ABTG_PROFILE.sectionsPanel()},passcode:passcodePanel,blogNew:function(){if(ABTG_BLOGS)ABTG_BLOGS.blogNew()},blogPrompt:function(){if(ABTG_BLOGS)ABTG_BLOGS.blogPrompt()},bl:function(m){if(ABTG_BLOGS)ABTG_BLOGS.setMode(m)}};
