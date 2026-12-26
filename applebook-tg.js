/* Apple Book shell: core helpers, chat list, contacts. Parts share one global scope; load order is fixed in index.html. */
'use strict';
var tg$=function(s,r){return(r||document).querySelector(s)};
var E=function(s){return typeof esc==='function'?esc(s):String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})};
var me_=function(){try{return typeof cu==='function'?cu():null}catch(e){return null}};
var hist=[],dir='tab',stack=[],lastPostRouteKey='',lastRenderedChatId='';
var chatScrollPositions=new Map();
function rememberChatScroll(id,el){if(!id||!el)return;var gap=Math.max(0,el.scrollHeight-el.scrollTop-el.clientHeight);chatScrollPositions.set(String(id),{top:el.scrollTop,atBottom:gap<96,gap:gap});if(chatScrollPositions.size>24)chatScrollPositions.delete(chatScrollPositions.keys().next().value);}
var TABS=[['contacts','tgcontacts','People'],['calls','tgcalls','Calls'],['chats','tgchats','Messages'],['chronicle','chronicleHome','Chronicle'],['blogs','tgblogs','Blogs'],['settings','tgset','Me']];

/* ---------- icons ---------- */
var IC=window.ABTG_ICONS||{};
function I(n,s){return '<svg class="tgi" viewBox="0 0 24 24" width="'+(s||22)+'" height="'+(s||22)+'" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">'+(IC[n]||'')+'</svg>'}

/* ---------- colours ---------- */
var PAL=[['#8f2947'],['#3aa832'],['#d9791e'],['#d0544f'],['#a94b65'],['#c9508f'],
 ['#8f2947','#702039'],['#b6e35c','#2e9a58'],['#f6bb4c','#d4683a'],['#ff9a74','#c8455f'],['#ec8cf4','#7f55d0'],['#d58da5','#8f2947'],['#ff90a6','#bd4585']];
function swBg(c){return c.length>1?'linear-gradient(135deg,'+c[0]+','+c[1]+')':c[0]}
function nameCss(c){if(!c||!c.length)return '';return c.length>1?'background:linear-gradient(90deg,'+c[0]+','+c[1]+');-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-text-fill-color:transparent':'color:'+c[0]}
function nameHtml(u){return '<span style="'+nameCss(u&&u.nameColor)+'">'+E(u?u.name:'')+'</span>'}
function ring(u){var c=u&&u.profColor;return c&&c.length?swBg(c):'linear-gradient(135deg,#8f2947,#4b2434)'}

/* ---------- prefs / power saving ---------- */
var ABTG_POWER=window.ABTGPower||{};
var prefs=ABTG_POWER.prefs||{};
var batt=ABTG_POWER.batt||{level:null,charging:true};
var savePrefs=ABTG_POWER.savePrefs||function(){};
var psActive=ABTG_POWER.psActive||function(){return false};
var applyMedia=ABTG_POWER.applyMedia||function(){};
var applyPower=ABTG_POWER.applyPower||function(){};

/* ---------- styles ---------- */
function css(){if(document.getElementById('tg-css-link'))return;var l=document.createElement('link');l.id='tg-css-link';l.rel='stylesheet';l.href='./applebook-tg.css?v=20261226-v44';document.head.appendChild(l)}

/* ---------- helpers ---------- */
function fmtB(iso){if(!iso)return '';var d=new Date(iso+'T00:00:00');return isNaN(d)?'':d.toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'})}
function fmtSize(b){if(b<1024)return b+' B';if(b<1048576)return (b/1024).toFixed(1)+' KB';if(b<1073741824)return (b/1048576).toFixed(1)+' MB';return (b/1073741824).toFixed(2)+' GB'}
function nameParts(u){var f=u.fname,l=u.lname;if(f==null&&l==null){var p=String(u.name||'').trim().split(/\s+/);f=p.shift()||'';l=p.join(' ')}return [f||'',l||'']}
function handle(u){var h=u.tgUsername||u.username||'';return h?'@'+h.replace(/^@/,''):''}
function avr(u,s){return '<span class="tgava" style="background:'+ring(u)+'">'+(typeof av==='function'?av(u,s):'')+'</span>'}
function toastx(m){if(typeof toast==='function')toast(m)}
function persist(){if(typeof save==='function')save()}
function hm2(t){var d=new Date(t),n=new Date();return d.toDateString()===n.toDateString()?d.toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'}):d.toLocaleDateString('en-GB',{day:'numeric',month:'short'})}
function tgPv(m,u){if(m.del)return 'Message deleted';var t=m.txt||'';var pre=m.from===u.id?'You: ':'';if(/^\[\[ABVOICE:/.test(t))return pre+'🎤 Voice message';if(/^\[\[ABSTICKER:/.test(t))return pre+'Sticker';if(m.image_url||m.image_path)return pre+(/\.(webm|ogg|oga|mp3|m4a|wav)(\?|$)/i.test(m.image_url||'')?'🎤 Voice message':'📷 Photo');return pre+t}
function shrink(file,max,q){return new Promise(function(res,rej){var r=new FileReader();r.onerror=rej;r.onload=function(){var im=new Image();im.onerror=rej;im.onload=function(){var k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=Math.round(im.width*k);c.height=Math.round(im.height*k);c.getContext('2d').drawImage(im,0,0,c.width,c.height);res(c.toDataURL('image/jpeg',q))};im.src=r.result};r.readAsDataURL(file)})}

P.login=function(){return '<section class="ab-auth"><div class="ab-auth-orbit ab-auth-orbit-a"></div><div class="ab-auth-orbit ab-auth-orbit-b"></div><div class="ab-auth-panel"><div class="ab-auth-brand"><span>APPLE BOOK<small>YOUR SOCIAL SPACE</small></span></div><div class="ab-auth-copy"><span class="ab-auth-kicker">A place to reconnect</span><h1>Good to see you again.</h1><p>Keep up with your people, share what matters, and make this space your own.</p></div><form class="ab-auth-form" onsubmit="event.preventDefault();A(\'login\')"><label for="e">Email address</label><input id="e" type="email" maxlength="254" autocomplete="username" placeholder="you@example.com" required><label for="p">Password</label><input id="p" type="password" maxlength="128" autocomplete="current-password" placeholder="Your password" required><div id="m" class="ab-auth-error" role="status" aria-live="polite"></div><button class="ab-auth-primary" type="submit">Sign in <span>→</span></button></form><div class="ab-auth-switch"><span>New to Apple Book?</span><button type="button" onclick="A(\'go\',\'reg\')">Create an account</button></div><p class="ab-auth-legal">By continuing, you agree to our <a onclick="A(\'go\',\'rules\')">Community Rules</a>.</p></div><div class="ab-auth-aside"><div class="ab-auth-aside-line"></div><span>CONNECTIONS, STORIES & COMMUNITY</span><strong>Make room<br>for real life.</strong><p>A quieter corner of the internet, built around people you know.</p></div></section>'};
/* ---------- page: chats ---------- */
function chatList(q){var u=me_();if(!u)return '';q=(q||'').trim().toLowerCase();var map={};
 (S.msgs||[]).forEach(function(m){if(!(m.from===u.id||m.to===u.id)||(m.dfm||[]).indexOf(u.id)>-1)return;var p=m.from===u.id?m.to:m.from;if(p===u.id)return;var o=map[p]||(map[p]={id:p,last:m,un:0});if(m.t>=o.last.t)o.last=m;if(m.to===u.id&&!m.read&&!m.del)o.un++});
 var rows=Object.keys(map).map(function(k){return map[k]}).filter(function(o){var a=U(o.id);return a&&a.state==='ok'&&(!q||a.name.toLowerCase().indexOf(q)>-1)}).sort(function(a,b){return b.last.t-a.last.t});
 var saved=(!q||'pocket'.indexOf(q)>-1)?'<div class="tgrow" onclick="TG.saved()"><span class="tgsaved">'+I('cloud',26)+'</span><div class="tgmid"><div class="tgl1"><b>Pocket</b></div><div class="tgl2"><span class="tgp2">'+E(lastSaved(u))+'</span></div></div></div>':'';
 var h=saved+rows.map(function(o){var a=U(o.id);return '<div class="tgrow'+(o.un?' unr':'')+'" onclick="A(\'go\',\'msgs\',\''+a.id+'\')">'+avr(a,52)+'<div class="tgmid"><div class="tgl1"><b>'+nameHtml(a)+'</b><span class="tgt">'+hm2(o.last.t)+'</span></div><div class="tgl2"><span class="tgp2">'+E(tgPv(o.last,u))+'</span>'+(o.un?'<span class="tgun">'+o.un+'</span>':'')+'</div></div></div>'}).join('');
 if(!rows.length&&!q)h+='<div class="tgempty"><div class="big">'+I('chats',38)+'</div><h3>No chats yet</h3><p>Add friends in People and start a conversation.</p><button class="tgpill" onclick="TG.tab(\'contacts\')">'+I('contacts',18)+'Find people</button></div>';
 if(!rows.length&&q)h+='<div class="tgempty"><p>No chats match “'+E(q)+'”.</p></div>';return h}
function lastSaved(u){var s=u.saved||[];if(!s.length)return 'Your private pocket';var l=s[s.length-1];return l.k==='i'?'📷 Photo':l.k==='s'?l.v+' Sticker':l.v}
function greet(){var h=new Date().getHours();return h<5?'Still up?':h<12?'Good morning':h<18?'Good afternoon':'Good evening'}
P.tgchats=function(){var u=cu(),on=(u.friends||[]).map(U).filter(function(a){return a&&a.state==='ok'&&isOnline(a)});
 return '<div class="tgv"><div class="tgtop"><div><small class="tghi">'+greet()+'</small><h1>'+E(u.name.split(' ')[0])+'</h1></div><div style="display:flex;gap:8px"><button class="tgsq" aria-label="Groups" onclick="A(\'go\',\'groups\')">'+I('group',20)+'</button><button class="tgsq" aria-label="New message" onclick="TG.tab(\'contacts\')">'+I('pen',20)+'</button></div></div>'
 +(on.length?'<div class="tgrail">'+on.slice(0,12).map(function(a){return '<a class="tgri" onclick="A(\'go\',\'msgs\',\''+a.id+'\')">'+avr(a,54)+'<i></i><span>'+E(a.name.split(' ')[0])+'</span></a>'}).join('')+'</div>':'')
 +'<label class="tgsearch">'+I('search',18)+'<input placeholder="Search messages" oninput="TG.fc(this.value)" autocomplete="off"></label><div class="tgsection-label">Recent conversations</div><div id="tg-cl">'+chatList('')+'</div></div>'};

/* ---------- page: contacts ---------- */
function contactRow(a){return '<div class="tgrow" onclick="A(\'go\',\'msgs\',\''+a.id+'\')"><span onclick="event.stopPropagation();A(\'go\',\'prof\',\''+a.id+'\')">'+avr(a,48)+'</span><div class="tgmid"><b>'+nameHtml(a)+'</b><div class="tgp2">'+(typeof pres==='function'?pres(a).replace(/<[^>]+>/g,''):'')+'</div></div></div>'}
function contactList(q){var u=me_();if(!u)return '';q=(q||'').trim().toLowerCase();var bl=u.blocked||[];
 var fr=(u.friends||[]).map(U).filter(function(a){return a&&a.state==='ok'&&bl.indexOf(a.id)<0&&(!q||a.name.toLowerCase().indexOf(q)>-1||(a.tgUsername||a.username||'').toLowerCase().indexOf(q)>-1)}).sort(function(a,b){return a.name.localeCompare(b.name)});
 var h='',cur='';fr.forEach(function(a){var l=(a.name[0]||'#').toUpperCase();if(l!==cur){cur=l;h+='<div class="tgletter">'+E(l)+'</div>'}h+=contactRow(a)});
 if(q.length>1){var oth=(S.users||[]).filter(function(a){return a.id!==u.id&&a.state==='ok'&&bl.indexOf(a.id)<0&&(u.friends||[]).indexOf(a.id)<0&&(a.name.toLowerCase().indexOf(q)>-1||(a.tgUsername||a.username||'').toLowerCase().indexOf(q)>-1)}).slice(0,20);if(oth.length)h+='<div class="tgletter">Global search</div>'+oth.map(function(a){return '<div class="tgrow" onclick="A(\'go\',\'prof\',\''+a.id+'\')">'+avr(a,48)+'<div class="tgmid"><b>'+nameHtml(a)+'</b><div class="tgp2">'+E(handle(a))+'</div></div></div>'}).join('')}
 if(!h)h='<div class="tgempty"><div class="big">'+I('contacts',38)+'</div><h3>'+(q?'Nobody found':'No contacts yet')+'</h3><p>'+(q?'Try another name or @username.':'Search for people above and send a friend request.')+'</p></div>';return h}
P.tgcontacts=function(){var u=cu(),rq=(u.reqs||[]).length;kq='';return '<div class="tgv"><div class="tgtop"><h1>People</h1></div><label class="tgsearch">'+I('search',18)+'<input placeholder="Search people and @username" oninput="TG.fk(this.value)" autocomplete="off"></label><div class="lchips" id="tg-km">'+kmodesHtml()+'</div>'+(rq?'<div class="tgrow" onclick="A(\'go\',\'friends\')"><span class="ico" style="width:44px;height:44px;border-radius:50%;background:linear-gradient(145deg,var(--ab-accent),var(--ab-accent-2));display:grid;place-items:center;color:#fff">'+I('plus',22)+'</span><div class="tgmid"><b>Friend requests</b><div class="tgp2">'+rq+' waiting</div></div><span class="tgun">'+rq+'</span></div>':'')+'<div id="tg-kl">'+(kmode==='contacts'?contactList(''):discoverList('',kmode))+'</div></div>'};

/* ---------- page: calls ---------- */
P.tgcalls=function(){return '<div class="tgv"><div class="tgtop"><h1>Calls</h1></div><div class="tgempty"><div class="big">'+I('calls',38)+'</div><h3>No calls yet</h3><p>Voice and video calls are coming soon to Apple Book. Your call history will appear here.</p><button class="tgpill" onclick="TG.tab(\'contacts\')">'+I('contacts',18)+'Find people</button></div></div>'};

/* ---------- page: settings ---------- */
function tgRow(ico,bg,label,val,on){return '<div class="tgrow" onclick="'+on+'"><span class="ico" style="background:'+bg+'">'+I(ico,20)+'</span><span style="flex:1;font-size:16px">'+label+'</span>'+(val?'<span class="tgv2">'+val+'</span>':'')+'<span class="tgc">'+I('chev',18)+'</span></div>'}
function streakOf(u){var days={};(u.blogs||[]).forEach(function(b){days[new Date(b.t).toDateString()]=1});var d=new Date(),n=0;if(!days[d.toDateString()])d.setDate(d.getDate()-1);while(days[d.toDateString()]){n++;d.setDate(d.getDate()-1)}return n}
function headHtml(){var u=cu(),hn=handle(u),ph=u.phone?E(u.phone):'';return '<div class="tgm-hero"><div class="tgm-cover" style="background:'+ring(u)+'"></div><button class="tgpill tgs-edit" onclick="TG.edit()">'+I('pen',16)+'Edit</button><div class="tgm-av">'+avr(u,100)+'</div><div class="tgm-name">'+nameHtml(u)+'</div><div class="tgm-sub">'+(hn?'<span>'+E(hn)+'</span>':'')+(ph?'<span>'+ph+'</span>':'')+(!hn&&!ph?'<span>online</span>':'')+'</div><div class="tgm-stats"><div><b>'+(u.friends||[]).length+'</b><span>friends</span></div><div><b>'+(u.blogs||[]).length+'</b><span>posts</span></div><div><b>'+streakOf(u)+'</b><span>day streak</span></div></div></div>'}
function tile(ico,c,label,on){return '<button type="button" class="tgm-t" onclick="'+on+'"><span class="stk" style="--c1:'+c[0]+';--c2:'+c[1]+'">'+I(ico,24)+'</span><b>'+label+'</b></button>'}
P.tgset=function(){var u=cu();var more=[['feed','#8f2947','Feed','feed'],['group','#3aa832','Groups','groups'],['cal','#d9791e','Events','events'],['bell','#d0544f','Notifications','notes'],['flag','#b59eaa','Rules','rules']];if(typeof mod==='function'&&mod())more.push(['shield','#8a5ad6','Admin panel','admin']);
 return '<div class="tgv"><div class="tgs-head" id="tgs-head">'+headHtml()+'</div>'
 +'<div class="tgm-tiles">'+tile('user',['var(--ab-accent)','var(--ab-accent-2)'],'My profile','TG.my()')+tile('layout',['#ec8cf4','#8a5ad6'],'Layouts','TG.layouts()')+tile('cloud',['var(--ab-accent)','var(--ab-accent-2)'],'Pocket','TG.saved()')+tile('lock',['#ff9db7','#c4395f'],'Passcode','TG.passcode()')+'</div>'
 +'<div class="tgg">'+tgRow('lock','linear-gradient(145deg,#8f94a3,#5b6070)','Privacy & Security','','TG.privacy()')+tgRow('data','linear-gradient(145deg,#5fd37a,#2e9a4c)','Storage & Data','','TG.data()')+tgRow('bolt','linear-gradient(145deg,#f7b955,#e0782a)','Battery Saver',psActive()?'On':'Off','TG.power()')+'</div>'
 +'<div class="tgg">'+more.map(function(m){return tgRow(m[0],m[1],m[2],'',"A('go','"+m[3]+"')")}).join('')+'</div></div>'};
