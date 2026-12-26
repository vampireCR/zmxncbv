/* Apple Book shell: settings panels. Parts share one global scope; load order is fixed in index.html. */
'use strict';
function push(title,build,onclose){var el=document.createElement('div');el.className='tgp';el.innerHTML='<div class="tgp-top"><button class="tgp-back" aria-label="Back">'+I('back',22)+'</button><div class="tgp-title">'+E(title)+'</div><div class="tgp-right"></div></div><div class="tgp-body"></div>';document.body.appendChild(el);
 tg$('.tgp-back',el).onclick=pop;el.__close=onclose;build(tg$('.tgp-body',el),tg$('.tgp-right',el),el);stack.push(el);void el.offsetWidth;requestAnimationFrame(function(){el.classList.add('in')});return el}
function pop(){var el=stack.pop();if(!el)return;el.classList.remove('in');el.classList.add('out');var a=document.activeElement;if(a&&a.blur)a.blur();setTimeout(function(){el.remove()},480);if(el.__close)try{el.__close()}catch(e){}}
function closeAll(){stack.splice(0).forEach(function(e){e.remove()})}
function seg(labels,idx,cb){var s=document.createElement('div');s.className='tgseg';s.style.setProperty('--n',labels.length);s.innerHTML='<i></i>'+labels.map(function(l,i){return '<button type="button">'+l+'</button>'}).join('');var th=tg$('i',s),bs=s.querySelectorAll('button');function set(i,silent){th.style.transform='translateX('+(i*100)+'%)';bs.forEach(function(b,j){b.classList.toggle('on',i===j)});if(!silent)cb(i)}bs.forEach(function(b,i){b.onclick=function(){set(i)}});set(idx,true);s.set=set;return s}
function sw(on,cb){var l=document.createElement('label');l.className='tgsw';l.innerHTML='<input type="checkbox"'+(on?' checked':'')+'><i></i>';tg$('input',l).onchange=function(){cb(this.checked)};return l}

/* edit profile */
function editPanel(){push('Edit Profile',function(b,r,el){var u=cu(),np=nameParts(u),own=u.id==='owner';
 b.innerHTML='<div style="text-align:center;padding-top:8px"><div id="tge-av">'+avr(u,112)+'</div><button class="tgchange" id="tge-ph">Change photo</button><input type="file" accept="image/*" id="tge-f" style="display:none"></div>'
 +'<div class="tgfield stack"><div><input id="tge-fn" placeholder="First name" maxlength="30" value="'+E(np[0])+'"'+(own?' disabled':'')+'></div><div><input id="tge-ln" placeholder="Last name" maxlength="30" value="'+E(np[1])+'"'+(own?' disabled':'')+'></div></div>'
 +'<div class="tgcap">Enter your name and add profile photo</div>'
 +'<div class="tgfield" style="margin-top:22px"><textarea id="tge-bio" rows="2" maxlength="140" placeholder="Bio">'+E(u.bio||'')+'</textarea></div><div class="tgcap">A few words about you</div>'
 +'<div class="tgfield stack" style="margin-top:22px"><div class="tgdr"><span class="ic">'+I('cake',24)+'</span><span class="l">Birthday</span><span class="r" id="tge-bd">'+(fmtB(u.bday)||'8 Apr 2007')+'</span><input type="date" id="tge-bdi" value="'+E(u.bday||'')+'"></div>'
 +'<div class="tgdr"><span class="ic">'+I('phone',22)+'</span><span class="l">Number</span><span class="tgtxtin"><input id="tge-ph2" type="tel" inputmode="tel" maxlength="20" placeholder="+380 99 999 99 99" value="'+E(u.phone||'')+'"></span></div>'
 +'<div class="tgdr"><span class="tgat">@</span><span class="l">Username</span><span class="tgtxtin"><input id="tge-un" maxlength="25" autocapitalize="none" autocomplete="off" spellcheck="false" placeholder="@username" value="'+E(handle(u))+'"></span></div>'
 +'<div class="tgdr" id="tge-col" style="cursor:pointer"><span class="ic">'+I('pen',22)+'</span><span class="l">Color</span><span class="r" id="tge-dots" style="display:flex;gap:6px">'+dots(u)+'</span><span class="tgc" style="color:var(--tgm)">'+I('chev',18)+'</span></div>'
 +'<div class="tgdr" id="tge-sec" style="cursor:pointer"><span class="ic">'+I('feed',22)+'</span><span class="l">Profile sections</span><span class="tgc" style="color:var(--tgm);margin-left:auto">'+I('chev',18)+'</span></div>'
 +'<div class="tgdr" id="tge-lay" style="cursor:pointer"><span class="ic">'+I('layout',22)+'</span><span class="l">Layout</span><span class="r">'+E(u.layout?u.layout.title:'None')+'</span><span class="tgc" style="color:var(--tgm)">'+I('chev',18)+'</span></div></div>'
 +'<button class="tgbtn red" id="tge-out" style="margin-top:26px;display:flex;gap:8px;align-items:center;justify-content:center">'+I('logout',20)+'Log out</button>';
 r.innerHTML='<button class="tgpill" id="tge-done">Done</button>';
 var q=function(id){return tg$('#'+id,b)};
 var reload=function(){q('tge-av').innerHTML=avr(cu(),112)};
 q('tge-ph').onclick=function(){q('tge-f').click()};
 q('tge-f').onchange=function(){var f=this.files[0];if(!f)return;shrink(f,320,.82).then(function(d){u.pic=d;persist();reload();headRefresh();toastx('Photo updated')}).catch(function(){toastx('Could not read this image.')})};
 var nameSave=function(){if(own)return;var f=q('tge-fn').value.trim(),l=q('tge-ln').value.trim();if(!f){toastx('First name is required.');q('tge-fn').value=nameParts(u)[0];return}var full=(f+' '+l).trim();if(typeof res==='function'&&res(full)){toastx('This name is reserved.');return}u.fname=f;u.lname=l;u.name=full;persist();headRefresh()};
 q('tge-fn').onchange=nameSave;q('tge-ln').onchange=nameSave;
 q('tge-bio').onchange=function(){u.bio=this.value.trim().slice(0,140);persist()};
 q('tge-bdi').onchange=function(){u.bday=this.value;q('tge-bd').textContent=fmtB(this.value)||'8 Apr 2007';persist()};
 q('tge-ph2').onchange=function(){this.value=this.value.replace(/[^\d+ ()\-]/g,'').trim();u.phone=this.value;persist();headRefresh()};
 q('tge-un').onchange=function(){var v=this.value.trim().replace(/^@/,'').toLowerCase();if(!v){u.tgUsername='';this.value='';persist();headRefresh();return}
  if(!/^[a-z0-9_]{3,24}$/.test(v)){toastx('Username: 3–24 letters, digits or _');this.value=handle(u);return}
  if((S.users||[]).some(function(z){return z.id!==u.id&&((z.tgUsername||'').toLowerCase()===v||(z.username||'').toLowerCase()===v)})){toastx('This username is taken.');this.value=handle(u);return}
  u.tgUsername=v;this.value='@'+v;persist();headRefresh();toastx('Username saved')};
 q('tge-col').onclick=function(){colorPanel(function(){q('tge-dots').innerHTML=dots(cu())})};
 q('tge-lay').onclick=function(){layoutsPanel()};q('tge-sec').onclick=function(){if(ABTG_PROFILE)ABTG_PROFILE.sectionsPanel()};
 q('tge-out').onclick=function(){closeAll();A('out')};
 tg$('#tge-done',r).onclick=function(){document.activeElement&&document.activeElement.blur&&document.activeElement.blur();setTimeout(function(){persist();pop()},60)};
 })}
function dots(u){var h='';[u.profColor,u.nameColor].forEach(function(c){h+='<span style="width:18px;height:18px;border-radius:50%;background:'+(c&&c.length?swBg(c):'#5b4a53')+';display:inline-block"></span>'});return h}
function headRefresh(){var h=tg$('#tgs-head');if(h&&cu())h.innerHTML=headHtml()}

/* colour panel */
function colorPanel(done){push('Color',function(b,r,el){var u=cu(),pend={p:u.profColor||null,n:u.nameColor||null},tab=0;
 b.innerHTML='<div id="cp-seg" style="display:flex;justify-content:center;margin-top:4px"></div><div class="cp-stage" id="cp-stage"></div><div class="cp-grid" id="cp-grid"></div><div class="tgcap" id="cp-cap" style="text-align:center"></div><div class="cp-apply"><button class="tgbtn" id="cp-ok">Apply Style</button></div>';
 var stage=tg$('#cp-stage',b),grid=tg$('#cp-grid',b),cap=tg$('#cp-cap',b);
 function draw(){var c=tab?pend.n:pend.p,sel=JSON.stringify(c||null);
  if(!tab){stage.style.background=c&&c.length?'linear-gradient(160deg,'+c[0]+'33,'+(c[1]||c[0])+'55),#211820':'linear-gradient(160deg,#5a1f33,#211820)';stage.innerHTML='<span class="tgava" style="background:'+(c&&c.length?swBg(c):ring({}))+'">'+av(u,92)+'</span><div style="font-size:24px;font-weight:800;margin-top:10px">'+E(u.name)+'</div><div style="color:#d3c4cb;margin-top:2px">online</div>';cap.textContent='Your profile card and cover use this color.'}
  else{var col=c&&c.length?c:null,bc=col?col[0]:'var(--ab-accent)';stage.style.background='linear-gradient(160deg,#542638,#24151e)';stage.innerHTML='<div class="bub"><div class="nm" style="'+(col?nameCss(col):'color:#e7809a')+'">'+E(u.name)+'</div><div class="rp" style="border-color:'+bc+'"><div class="nm" style="font-size:14px;margin:0;'+(col?nameCss(col):'color:#e7809a')+'">'+E(u.name)+'</div>Reply to your message</div>Your name and replies to your messages will appear in the selected color.</div>';cap.textContent='This color is used for your name and replies to your messages.'}
  grid.innerHTML=PAL.map(function(c,i){return '<button type="button" class="cp-sw'+(JSON.stringify(c)===sel?' on':'')+'" data-i="'+i+'" style="background:'+swBg(c)+'" aria-label="Color '+(i+1)+'"></button>'}).join('');
  grid.querySelectorAll('.cp-sw').forEach(function(bt){bt.onclick=function(){var c=PAL[+bt.dataset.i],cur=tab?pend.n:pend.p,v=JSON.stringify(cur)===JSON.stringify(c)?null:c;if(tab)pend.n=v;else pend.p=v;draw()}})}
 var sg=seg(['Profile','Name'],0,function(i){tab=i;stage.style.opacity=0;setTimeout(function(){draw();stage.style.opacity=1},140)});stage.style.transition='opacity .18s,background .5s';tg$('#cp-seg',b).appendChild(sg);draw();
 tg$('#cp-ok',b).onclick=function(){u.profColor=pend.p;u.nameColor=pend.n;persist();headRefresh();toastx('Style applied');pop()}},done)}

/* my profile */
function myPanel(){push('My Profile',function(b){var u=cu();var rw=function(i,l,v){return '<div class="tgdr"><span class="ic">'+i+'</span><span class="l" style="color:inherit">'+l+'</span><span class="r" style="color:inherit;opacity:.75">'+(v?E(v):'Not set')+'</span></div>'};
 b.innerHTML='<div id="lay-my" class="profile general-about"><div class="c profile-info" style="text-align:center"><div class="cv" style="height:70px;margin:-16px -16px 0;border-radius:20px 20px 0 0;background:'+ring(u)+'"></div><div class="profile-pic" style="margin-top:-46px">'+avr(u,104)+'</div><h2 style="font-size:25px;margin:10px 0 2px"><span class="pname">'+E(u.name)+'</span></h2><div style="font-size:14px;opacity:.7">online</div></div>'
 +'<div class="c table-section" style="padding:0">'+rw(I('phone',22),'Mobile',u.phone)+rw('<span class="tgat">@</span>','Username',handle(u))+rw(I('cake',24),'Birthday',fmtB(u.bday))+'</div>'
 +(u.bio?'<div class="c blurbs"><h3 class="heading" style="margin:0 0 6px;font-size:13px">Bio</h3><div class="inner" style="font-size:16px;line-height:1.4">'+E(u.bio)+'</div></div>':'')+'</div>'
 +'<div style="display:flex;gap:10px;margin-top:6px"><button class="tgpill" id="mp-lay" style="flex:1;justify-content:center">'+I('layout',18)+(u.layout?'Layout: '+E(u.layout.title):'Choose layout')+'</button><button class="tgpill" id="mp-open" style="flex:1;justify-content:center">Open full profile</button></div>';
 if(u.layout&&u.layout.css&&!abLayoutGone(u.layout)){mountScoped(tg$('#lay-my',b),'lay-my',layCss(u.layout));ensureThemeContrast(tg$('#lay-my',b));}
 tg$('#mp-lay',b).onclick=layoutsPanel;tg$('#mp-open',b).onclick=function(){closeAll();A('go','prof',u.id)}})}

/* saved messages */
var STK=['😀','😂','😍','🥳','😎','🤩','🥹','😴','🤯','🔥','❤️','💯','👍','🙏','🎉','✨','🍎','🦆','🐱','🌹','☕','🎧','🚀','🌈'];
function savedPanel(){push('Pocket',function(b,r,el){b.classList.add('flex');var u=cu();u.saved=u.saved||[];
 b.innerHTML='<div class="tgsv-list" id="sv-l"></div><div class="tgsv-comp"><div class="tgsv-pick" id="sv-p">'+STK.map(function(s){return '<button type="button">'+s+'</button>'}).join('')+'</div><button class="tgcircle" id="sv-a" aria-label="Attach photo">'+I('clip',20)+'</button><div class="in"><input id="sv-t" placeholder="Message" autocomplete="off"></div><button class="tgcircle" id="sv-s" aria-label="Stickers">'+I('smile',22)+'</button><button class="tgcircle" id="sv-go" aria-label="Send" style="background:linear-gradient(135deg,var(--ab-accent),var(--ab-accent-2))">'+I('send',20)+'</button></div><input type="file" accept="image/*" id="sv-f" style="display:none">';
 var L=tg$('#sv-l',b);
 function draw(scroll){var s=u.saved;L.innerHTML=s.length?s.map(function(m,i){var t=new Date(m.t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});var inner=m.k==='i'&&/^data:image\//.test(m.v)?'<img src="'+E(m.v)+'" alt="">':m.k==='s'?'':E(m.v);return '<div class="tgsb'+(m.k==='s'?' st':'')+'">'+(m.k==='s'?E(m.v):inner)+'<small>'+t+'<button data-d="'+i+'" aria-label="Delete">'+I('trash',13)+'</button></small></div>'}).join(''):'<div class="tgsv-empty"><div class="big">'+I('cloud',44)+'</div><h3>Your pocket</h3><p>Tuck away notes, photos and stickers. It is your private space — only you can see it, on every device you sign in on.</p></div>';
  L.querySelectorAll('[data-d]').forEach(function(x){x.onclick=function(){u.saved.splice(+x.dataset.d,1);persist();draw()}});if(scroll!==false)L.scrollTop=L.scrollHeight}
 function add(k,v){u.saved.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),t:Date.now(),k:k,v:v});if(u.saved.length>300)u.saved.shift();persist();draw()}
 function sendT(){var t=tg$('#sv-t',b);var v=t.value.trim();if(!v)return;add('t',v.slice(0,2000));t.value=''}
 tg$('#sv-go',b).onclick=sendT;tg$('#sv-t',b).onkeydown=function(e){if(e.key==='Enter')sendT()};
 tg$('#sv-a',b).onclick=function(){tg$('#sv-f',b).click()};
 tg$('#sv-f',b).onchange=function(){var f=this.files[0];this.value='';if(!f)return;shrink(f,800,.65).then(function(d){add('i',d)}).catch(function(){toastx('Could not read this image.')})};
 tg$('#sv-s',b).onclick=function(){tg$('#sv-p',b).classList.toggle('open')};
 tg$('#sv-p',b).querySelectorAll('button').forEach(function(x){x.onclick=function(){add('s',x.textContent);tg$('#sv-p',b).classList.remove('open')}});
 draw()})}

/* privacy */
function privacyPanel(){push('Privacy & Security',function(b){var u=cu(),n=(u.blocked||[]).length,peers=(u.friends||[]).map(U).filter(Boolean);
 var options=peers.map(function(a){return '<option value="'+E(a.id)+'">'+E(a.name)+'</option>'}).join('');
 b.innerHTML='<div class="tgg" style="margin-top:10px">'+tgRow('block','linear-gradient(145deg,#f0716f,#c4393f)','Blocked Users',String(n),'TG.blocked()')+tgRow('key','linear-gradient(145deg,#5fd37a,#2e9a4c)','Two-Step Verification','Off','TG.two()')+tgRow('lock','linear-gradient(145deg,var(--ab-accent),var(--ab-accent-2))','Passcode Lock',LK?'On':'Off','TG.passcode()')+'</div>'+
 '<section class="tgp-card" style="padding:14px;margin-top:16px;border:1px solid var(--tgb);border-radius:16px;background:var(--tgc)"><b style="display:block;margin-bottom:7px">Encrypted conversations</b><p class="tgfoot" style="margin:0 0 10px">Manage end-to-end encryption outside the message composer.</p>'+(peers.length?'<label for="ab-e2ee-peer" class="tgcap">Choose a contact</label><select id="ab-e2ee-peer" style="width:100%;margin:6px 0 10px">'+options+'</select>':'<p class="tgfoot">Add a friend before setting up an encrypted conversation.</p>')+'<button type="button" class="tgbtn" id="ab-e2ee-manage" '+(peers.length?'':'disabled')+'>Manage encryption</button></section>'+
 '<section class="tgp-card" style="padding:14px;margin-top:12px;border:1px solid var(--tgb);border-radius:16px;background:var(--tgc)"><b style="display:block;margin-bottom:7px">Browser notifications</b><p class="tgfoot" style="margin:0 0 10px">Receive new-message alerts when this browser supports push notifications.</p><button type="button" class="tgbtn" id="ab-push-manage">Check notification settings</button></section>'+
 '<div class="tgfoot">Control who can contact you and how your account is protected.</div>';
 var enc=tg$('#ab-e2ee-manage',b);if(enc)enc.onclick=function(){var peer=tg$('#ab-e2ee-peer',b)?.value;if(!peer)return toastx('Choose a contact first.');if(!window.ABChatSettings?.configureE2EE)return toastx('Encryption settings are unavailable.');enc.disabled=true;Promise.resolve(window.ABChatSettings.configureE2EE(peer)).catch(function(e){toastx(e.message||'Could not update encryption settings.')}).finally(function(){enc.disabled=false})};
 var pushBtn=tg$('#ab-push-manage',b);if(pushBtn){var refresh=function(){Promise.resolve(window.ABPush?.isEnabled()).then(function(on){pushBtn.textContent=on?'Disable browser notifications':'Enable browser notifications'}).catch(function(){pushBtn.textContent='Notifications unavailable'})};refresh();pushBtn.onclick=function(){if(!window.ABChatSettings?.toggleBrowserPush)return toastx('Notification settings are unavailable.');pushBtn.disabled=true;Promise.resolve(window.ABChatSettings.toggleBrowserPush()).then(refresh).catch(function(e){toastx(e.message||'Could not update notifications.')}).finally(function(){pushBtn.disabled=false})}}
})}
function blockedPanel(){push('Blocked Users',function(b){var u=cu();function draw(){var l=(u.blocked||[]).map(U).filter(Boolean);b.innerHTML=l.length?'<div class="tgg" style="margin-top:10px">'+l.map(function(a){return '<div class="tgrow" style="cursor:default">'+avr(a,44)+'<div class="tgmid"><b>'+nameHtml(a)+'</b><div class="tgp2">'+E(handle(a))+'</div></div><button class="tgpill" data-u="'+a.id+'">Unblock</button></div>'}).join('')+'</div><div class="tgfoot">Blocked users cannot message you or see your profile.</div>':'<div class="tgempty"><div class="big">'+I('block',38)+'</div><h3>No blocked users</h3><p>People you block will appear here.</p></div>';
  b.querySelectorAll('[data-u]').forEach(function(x){x.onclick=function(){u.blocked=(u.blocked||[]).filter(function(i){return i!==x.dataset.u});persist();toastx('User unblocked');draw()}})}draw()})}
function twoPanel(){push('Two-Step Verification',function(b){var em=typeof OE==='string'?OE:'';b.innerHTML='<div style="text-align:center;padding:28px 6px 8px"><div style="width:96px;height:96px;margin:0 auto 16px;border-radius:50%;display:grid;place-items:center;background:linear-gradient(145deg,#5fd37a,#2e9a4c);color:#fff">'+I('key',46)+'</div><h2 style="margin:0 0 10px;font-size:22px;color:var(--tgt)">Extra layer of security</h2><p style="color:var(--tgm);line-height:1.5;margin:0 0 18px;font-size:15px">To enable two-step verification, you need to contact the administrator. To get in touch, write to this email:</p></div><a href="mailto:'+E(em)+'" class="tgbtn" style="display:flex;gap:10px;justify-content:center;align-items:center;text-decoration:none;color:#fff">'+I('mail',20)+E(em)+'</a>'})}

/* data & storage */
function dataPanel(){push('Storage & Data',function(b){b.innerHTML='<div class="tgg" style="margin-top:10px">'+tgRow('data','linear-gradient(145deg,var(--ab-accent),var(--ab-accent-2))','Storage Usage','','TG.usage()')+'</div>'
 +'<div class="tgcap" style="margin-top:22px;text-transform:uppercase;letter-spacing:.06em">Profile & theme backup</div><div class="tgg"><div class="tgrow" id="ab-export-profile" role="button" tabindex="0"><span class="ico" style="background:linear-gradient(145deg,var(--ab-accent),var(--ab-accent-2))">'+I('download',20)+'</span><span style="flex:1;font-size:15px;font-weight:650">Export profile & themes</span><span class="tgc">JSON</span></div></div><div class="tgfoot">Saves your profile details, avatar, GIF, profile layout, theme preferences and app settings to one JSON file. Passwords and authentication tokens are never included.</div>'
 +'<div class="tgcap" style="margin-top:22px;text-transform:uppercase;letter-spacing:.06em">Automatic media download</div><div class="tgg" style="margin-top:6px" id="dl"></div><div class="tgfoot">Photos, voice messages and files can be downloaded automatically while you are online.</div>'
 +'<div class="tgg"><div class="tgrow" id="dc" style="color:#ff6b7f"><span class="ico" style="background:linear-gradient(145deg,#f0716f,#c4393f)">'+I('trash',20)+'</span><span style="flex:1;font-size:16px">Clear cache</span></div></div><div class="tgfoot">Removes temporary files stored by this app. Your messages and photos stay safe.</div>';
 var dl=tg$('#dl',b);[['dlP','Photos'],['dlV','Voice messages'],['dlF','Files']].forEach(function(x){var d=document.createElement('div');d.className='tgtg';d.innerHTML='<span class="l">'+x[1]+'</span>';d.appendChild(sw(prefs[x[0]],function(v){prefs[x[0]]=v;savePrefs()}));dl.appendChild(d)});
 function exportProfile(){
  var user=cu();if(!user)return toastx('Sign in to export your profile.');
  var profile={};Object.keys(user).forEach(function(k){if(!/^(?:pw|salt|pass|password|hash|token|secret|session|credential|auth)/i.test(k))profile[k]=user[k]});
  var themeStorage={};
  try{
   for(var ti=0;ti<localStorage.length;ti++){
    var tk=localStorage.key(ti);
    if(tk==='ab2theme'||tk==='tg-prefs'||/^abx-(accent|language|surface-|layout|theme|profile)/i.test(tk||'')){
     var tv=localStorage.getItem(tk);if(tv!==null)themeStorage[tk]=tv;
    }
   }
  }catch(e){}
  var payload={format:'AppleBook.ProfileThemeBackup',version:1,createdAt:new Date().toISOString(),profile:profile,preferences:prefs,themeStorage:themeStorage,notes:{containsCredentials:false,excludesPasswordHash:true,excludesPasswordSalt:true,includesProfileGif:!!profile.profileGifUrl,includesProfileLayout:!!profile.layout}};
  var blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json;charset=utf-8'});
  var url=URL.createObjectURL(blob),a=document.createElement('a'),stamp=new Date().toISOString().replace(/[:.]/g,'-');
  a.href=url;a.download='applebook-profile-theme-'+stamp+'.json';a.style.display='none';document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(url)},1500);
  toastx('Profile and theme backup exported.');
 }
 var ex=tg$('#ab-export-profile',b);ex.onclick=exportProfile;ex.onkeydown=function(e){if(e.key==='Enter'||e.key===' '){e.preventDefault();exportProfile()}};
 tg$('#dc',b).onclick=function(){var p=window.caches?caches.keys().then(function(k){return Promise.all(k.map(function(x){return caches.delete(x)}))}):Promise.resolve();p.then(function(){toastx('Cache cleared')}).catch(function(){toastx('Could not clear cache')})}
})}
function usagePanel(){push('Storage Usage',function(b){var u=cu();b.innerHTML='<div class="tgtot"><b id="su-t">…</b><span>used by Apple Book on this device</span></div><div class="tgbar" id="su-b"></div><div class="tgg" id="su-l" style="margin-top:18px"></div><div class="tgfoot">Sizes are approximate. Cached files can be removed in Data and Storage.</div>';
 var photos=0,pc=0,voice=0,vc=0,txt=0,tc=0,sv=0,sc=0;
 (S.msgs||[]).forEach(function(m){if(m.from!==u.id&&m.to!==u.id)return;var url=m.image_url||'',t=m.txt||'';if(/^\[\[ABVOICE:/.test(t)){voice+=t.length;vc++;return}if(url){var aud=/\.(webm|ogg|oga|mp3|m4a|wav)(\?|$)/i.test(url)||/^data:audio/.test(url);if(aud){vc++;voice+=/^data:/.test(url)?url.length:0}else{pc++;photos+=/^data:/.test(url)?url.length:0}}else{tc++;txt+=t.length+120}});
 if(u.pic){photos+=u.pic.length;pc++}(u.saved||[]).forEach(function(m){sc++;sv+=String(m.v).length+60});
 var ls=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);ls+=k.length+(localStorage.getItem(k)||'').length}}catch(e){}
 var other=Math.max(0,ls-photos-voice-txt-sv);
 var go=function(cache){var rows=[['Photos',photos,'#f06a8a',pc+' items'],['Voice messages',voice,'#f5a04a',vc+' items'],['Saved Messages',sv,'var(--ab-accent)',sc+' items'],['Messages',txt,'#5fd37a',tc+' messages'],['App data',other,'#a07af0','Profile, settings, drafts'],['Cache',cache,'#8d99a8','Temporary files']];
  var tot=rows.reduce(function(a,r){return a+r[1]},0)||1;tg$('#su-t',b).textContent=fmtSize(tot===1?0:tot);
  tg$('#su-l',b).innerHTML=rows.map(function(r){return '<div class="tgst"><span class="d" style="background:'+r[2]+'"></span><span class="tgnm">'+r[0]+'</span><span class="s">'+fmtSize(r[1])+'</span><span class="pc">'+Math.round(r[1]/tot*100)+'%</span><small>'+r[3]+'</small></div>'}).join('');
  tg$('#su-b',b).innerHTML=rows.map(function(r){return '<span style="background:'+r[2]+'" data-w="'+(r[1]/tot*100)+'"></span>'}).join('');setTimeout(function(){b.querySelectorAll('#su-b span').forEach(function(s){s.style.width=s.dataset.w+'%'})},60)};
 if(navigator.storage&&navigator.storage.estimate)navigator.storage.estimate().then(function(e){go(Math.max(0,(e.usage||0)-ls))}).catch(function(){go(0)});else go(0)})}

/* power saving */
function powerPanel(){push('Battery Saver',function(b,r,el){
 b.innerHTML='<div id="ps-seg" style="margin-top:8px"></div><div class="tgpsb" id="tg-psb">Power saving is active — heavy effects are limited.</div>'
 +'<div class="tgcap" style="margin-top:22px;text-transform:uppercase;letter-spacing:.06em">Power saving mode</div><div class="tgg" style="margin-top:6px"><div class="tgtg" id="ps-auto"><span class="l">Turn on automatically<small>Switches on by itself when the battery is low</small></span></div><div class="tgsl" id="ps-sl"><div class="tgcap" style="padding:0;text-align:center">When below</div><div class="val" id="ps-v"></div><input type="range" id="ps-r" min="5" max="50" step="5"><div class="ticks"><span>5%</span><span>25%</span><span>50%</span></div></div></div><div class="tgfoot" id="ps-bt"></div>'
 +'<div class="tgcap" style="margin-top:22px;text-transform:uppercase;letter-spacing:.06em">Resource-intensive processes</div><div class="tgg" style="margin-top:6px" id="ps-res"></div><div class="tgfoot">Choose what is allowed to keep running while power saving is on.</div>';
 var s=seg(['Off','On'],prefs.ps?1:0,function(i){prefs.ps=!!i;savePrefs();applyPower();upd()});tg$('#ps-seg',b).appendChild(s);
 tg$('#ps-auto',b).appendChild(sw(prefs.auto,function(v){prefs.auto=v;savePrefs();applyPower();upd()}));
 var rg=tg$('#ps-r',b);rg.value=prefs.lvl;function paint(){tg$('#ps-v',b).textContent=prefs.lvl+'%';rg.style.setProperty('--p',((prefs.lvl-5)/45*100)+'%')}paint();rg.oninput=function(){prefs.lvl=+rg.value;paint();savePrefs();applyPower();upd()};
 function upd(){tg$('#ps-sl',b).style.opacity=prefs.auto?1:.4;tg$('#ps-sl',b).style.pointerEvents=prefs.auto?'':'none';tg$('#tg-psb',b).classList.toggle('on',psActive());tg$('#ps-bt',b).textContent=batt.level!=null?'Battery: '+Math.round(batt.level*100)+'%'+(batt.charging?' · charging':''):'Battery level is not available in this browser.'}upd();
 var rs=tg$('#ps-res',b);[['vid','Autoplay video','Play videos automatically'],['fx','Interface effects','Animations and glass blur'],['pre','Preload media','Load media before you open it'],['bg','Background update','Refresh data in the background']].forEach(function(x){var d=document.createElement('div');d.className='tgtg';d.innerHTML='<span class="l">'+x[1]+'<small>'+x[2]+'</small></span>';d.appendChild(sw(prefs[x[0]],function(v){prefs[x[0]]=v;savePrefs();applyPower()}));rs.appendChild(d)});
 },function(){var h=tg$('#tgs-head');var rw=document.querySelector('.tgv .tgrow .tgv2');})}
