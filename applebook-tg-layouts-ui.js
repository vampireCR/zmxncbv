/* Apple Book shell: profile layouts UI. Parts share one global scope; load order is fixed in index.html. */
'use strict';
var BUILT=Array.isArray(window.ABTG_BUILTIN_LAYOUTS)?window.ABTG_BUILTIN_LAYOUTS.slice():[];
var USERLAY=Array.isArray(window.ABTG_LAYOUTS)?window.ABTG_LAYOUTS:[];
var MORE_LAY=Array.isArray(window.ABTG_MORE_LAYOUTS)?window.ABTG_MORE_LAYOUTS:[];
var layoutCataloguePromise=null;
function ensureLayoutCatalogue(){
 if(Array.isArray(window.ABTG_LAYOUTS)){USERLAY=window.ABTG_LAYOUTS;return Promise.resolve(USERLAY)}
 if(layoutCataloguePromise)return layoutCataloguePromise;
 layoutCataloguePromise=new Promise(function(resolve,reject){var script=document.createElement('script');script.src='./applebook-tg-layouts.js?v=20261226-v45';script.async=true;script.onload=function(){USERLAY=Array.isArray(window.ABTG_LAYOUTS)?window.ABTG_LAYOUTS:[];BUILT=MORE_LAY.concat(USERLAY).concat(BUILT.filter(function(b){return ['b-silver','f-term'].indexOf(b.id)<0}));resolve(USERLAY)};script.onerror=function(){layoutCataloguePromise=null;reject(new Error('The layout catalogue could not be loaded. Check your connection and try again.'))};document.head.appendChild(script)});
 return layoutCataloguePromise;
}
BUILT=MORE_LAY.concat(USERLAY).concat(BUILT.filter(function(b){return ['b-silver','f-term'].indexOf(b.id)<0}));
var scopeCss=window.ABTG_CSS.scopeCss,NAVH=window.ABTG_CSS.NAVH,FOOTH=window.ABTG_CSS.FOOTH,decorate=window.ABTG_CSS.decorate;
function mountScoped(el,id,css){var st=document.createElement('style'),c=lpCache.get(css);if(c===undefined){c=scopeCss(css,'#__LP');lpCache.set(css,c);if(lpCache.size>60)lpCache.delete(lpCache.keys().next().value)}st.textContent=c.split('#__LP').join('#'+id).split('__LP-').join(id+'-');el.appendChild(st)}
var lpvN=0;
function previewBox(css){var u=cu(),id='lpv'+(++lpvN);var d=document.createElement('div');d.className='lpv';d.innerHTML='<div id="'+id+'" class="lpvin profile general-about">'+NAVH+'<div class="lay-main"><div class="c profile-info"><div class="cv" style="height:46px;margin:-14px -16px 0;border-radius:0"></div><div class="profile-pic" style="display:flex;gap:12px;align-items:center;margin-top:-20px">'+av(u,60)+'<div><h2 style="margin:0;font-size:17px"><span class="pname">'+E(u.name)+'</span></h2><small>online</small></div></div></div><div class="c blurbs"><h3 class="heading">Blurbs</h3><div class="inner"><div class="section"><h4>About me:</h4><p style="margin:0 0 8px">Hello! This is how your profile looks. <a>A link</a></p></div><button class="b" type="button">Message</button></div></div><div class="c friends"><h3 class="heading">Friend Space</h3><div class="inner"><div class="tgfs"><a class="tgfa person">'+av(u,64)+'<p>You</p></a><a class="tgfa person">'+av(u,64)+'<p>Anna</p></a><a class="tgfa person">'+av(u,64)+'<p>Max</p></a><a class="tgfa person">'+av(u,64)+'<p>Eva</p></a></div></div></div></div>'+FOOTH+'</div>';mountScoped(d,id,css);return d}
var LAYBG={};
LAYBG['u-mist']="body{background:url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='900' height='700' viewBox='0 0 900 700'><filter id='s' x='0' y='0' width='100%' height='100%'><feTurbulence type='fractalNoise' baseFrequency='.0045 .009' numOctaves='6' seed='11'/><feColorMatrix values='0 0 0 0 .22 0 0 0 0 .25 0 0 0 0 .32 3.4 0 0 0 -1.35'/></filter><rect width='900' height='700' fill='%23fff'/><rect width='900' height='700' filter='url(%23s)' opacity='.85'/></svg>\") center/cover no-repeat,#fff!important}";
function withBg(id,css){return LAYBG[id]?css+'\n'+LAYBG[id]:css}
function layCss(L){var b=L&&L.src&&BUILT.filter(function(x){return x.id===L.src})[0],css=withFriends(b?withBg(b.id,b.css):(L&&L.css)||'');return css+'\ninput,textarea,select{background:rgba(255,255,255,.12)!important;color:inherit!important;border:1px solid currentColor!important;border-radius:9px;padding:9px 11px}input::placeholder,textarea::placeholder{color:inherit!important;opacity:.68}input:focus,textarea:focus,select:focus{outline:2px solid currentColor;outline-offset:2px}'}
function withFriends(css){if(/\.person/.test(css))return css;var m=css.match(/\.profile-pic img\{([^}]*)\}/),r='border-radius:12px!important';if(m){r=m[1].replace(/animation:[^;]*;?/g,'').replace(/transform:[^;]*;?/g,'').replace(/width:[^;]*;?/g,'').replace(/height:[^;]*;?/g,'')}return css+'\n.person img,.person svg{'+r+'}'}
function allLayouts(){var l=BUILT.map(function(b){return {id:b.id,title:b.title,tags:b.tags,css:withFriends(withBg(b.id,b.css)),by:null,t:1}});(S.users||[]).forEach(function(a){(a.layouts||[]).forEach(function(x){l.push({id:x.id,title:x.title,tags:x.tags||[],css:x.css,by:a.id,t:x.t||0})})});
 l.forEach(function(x){x.uses=(S.users||[]).filter(function(a){return a.layout&&a.layout.src===x.id}).length});return l}
var lazyIO=null,lazyQueue=[],lazyBusy=false,lpCache=new Map();
function lazyPump(){if(lazyBusy)return;var s=lazyQueue.shift();if(!s)return;lazyBusy=true;setTimeout(function(){lazyBusy=false;if(s.isConnected&&s.dataset.on&&!s.firstChild){s.appendChild(previewBox(s.abCss));ensureThemeContrast(s.parentNode)}lazyPump()},32)}
function lazyPreview(card,css){var s=document.createElement('div');s.className='lpslot';s.abCss=css;card.appendChild(s);
 if(!window.IntersectionObserver){s.dataset.on='1';lazyQueue.push(s);return lazyPump()}
 if(!lazyIO)lazyIO=new IntersectionObserver(function(es){es.forEach(function(e){var t=e.target;if(e.isIntersecting){t.dataset.on='1';lazyQueue.push(t)}else{delete t.dataset.on;t.textContent=''}});lazyPump()},{rootMargin:'120px'});
 lazyIO.observe(s)}
function abLayoutGone(l){return !!l&&/^(u-(pink|90s|ridge|forest|bullets|cinna|snow)|[ux]-noir)$/.test(l.src||l.id||'')}
function useLayout(L){var u=cu();u.layout={src:L.id||'',title:L.title||'Custom',css:String(L.css).slice(0,30000)};persist();toastx('Layout applied to your profile');closeAll();setTimeout(function(){A('go','prof',u.id)},120)}
function removeLayout(){var u=cu();u.layout=null;persist();toastx('Layout removed')}
function layoutsPanel(){if(!Array.isArray(window.ABTG_LAYOUTS))return ensureLayoutCatalogue().then(function(){layoutsPanel()}).catch(function(e){toastx(e.message||'Could not load layouts')});push('Layouts',function(b,r){var u=cu(),tab=0,tag='';
 r.innerHTML='<button class="tgcircle" id="ly-new" aria-label="Share a layout" style="width:42px;height:42px">'+I('plus',22)+'</button>';
 b.innerHTML='<div id="ly-seg" style="margin-top:6px"></div><div class="tgfoot" id="ly-cur" style="padding-top:12px"></div><div class="lchips" id="ly-tags"></div><div id="ly-list"></div>';
 var list=tg$('#ly-list',b);
 function draw(){var all=allLayouts(),fav=u.favLayouts||[];
  tg$('#ly-cur',b).innerHTML=u.layout?'Your profile uses <b style="color:var(--tgt)">'+E(u.layout.title)+'</b>. <a href="#" id="ly-see" style="color:#e7809a">View profile</a> · <a href="#" id="ly-rm" style="color:#e7809a">Remove</a>':'Pick a layout to restyle your profile. Everyone who visits you will see it.';
  var sp=tg$('#ly-see',b);if(sp)sp.onclick=function(e){e.preventDefault();closeAll();A('go','prof',u.id)};var rm=tg$('#ly-rm',b);if(rm)rm.onclick=function(e){e.preventDefault();removeLayout();draw()};
  var cnt={};all.forEach(function(x){x.tags.forEach(function(t){cnt[t]=(cnt[t]||0)+1})});
  var tags=Object.keys(cnt).sort(function(a,c){return cnt[c]-cnt[a]}).slice(0,14);
  tg$('#ly-tags',b).innerHTML=tags.map(function(t){return '<button type="button" class="chip'+(t===tag?' on':'')+'" data-t="'+E(t)+'">'+E(t)+' <i>'+cnt[t]+'</i></button>'}).join('');
  tg$('#ly-tags',b).querySelectorAll('.chip').forEach(function(c){c.onclick=function(){tag=tag===c.dataset.t?'':c.dataset.t;draw()}});
  var l=all.filter(function(x){return(!tag||x.tags.indexOf(tag)>-1)&&(tab!==2||fav.indexOf(x.id)>-1)});
  l.sort(function(a,c){return tab===1?c.t-a.t:(c.uses-a.uses)||(c.t-a.t)});
  if(lazyIO)lazyIO.disconnect();lazyQueue=[];list.innerHTML='';if(!l.length){list.innerHTML='<div class="tgempty"><p>'+(tab===2?'No favorite layouts yet. Open a layout and tap the heart.':'No layouts found.')+'</p></div>';return}
  l.forEach(function(x){var by=x.by?U(x.by):null,c=document.createElement('div');c.className='lcard';c.innerHTML='<div class="lh"><b>'+E(x.title)+'</b><span>'+(x.uses?x.uses+' using':'')+'</span></div><div class="ls">'+(by?'by '+E(by.name):'Apple Book')+' · '+x.tags.map(E).join(' · ')+'</div>';c.onclick=function(){layoutDetail(x,draw)};list.appendChild(c);lazyPreview(c,x.css)})}
 var sg=seg(['Popular','Recent','Favorite'],0,function(i){tab=i;draw()});tg$('#ly-seg',b).appendChild(sg);tg$('#ly-new',r).onclick=function(){layoutCreate(draw)};draw()})}
function layoutDetail(x,after){push(x.title,function(b){var u=cu(),fav=function(){return(u.favLayouts||[]).indexOf(x.id)>-1},by=x.by?U(x.by):null;
 b.innerHTML='<div class="ls" style="padding:6px 2px">'+(by?'by '+E(by.name):'Apple Book')+' · '+x.tags.map(E).join(' · ')+'</div><div id="ld-pv"></div><div class="tgcap" style="margin-top:14px">Code</div><textarea id="ld-code" readonly class="lcode"></textarea><div style="display:flex;gap:10px;margin-top:12px"><button class="tgpill" id="ld-copy" style="flex:1;justify-content:center">Copy code</button><button class="tgpill" id="ld-fav" style="flex:1;justify-content:center"></button></div><div style="margin-top:14px"><button class="tgbtn" id="ld-use">Use on my profile</button></div>'+(x.by===u.id?'<button class="tgbtn red" id="ld-del" style="margin-top:10px">Delete my layout</button>':'')+'<div class="tgfoot">You can also paste this code in Share a Layout to make your own version.</div>';
 tg$('#ld-pv',b).appendChild(previewBox(x.css));ensureThemeContrast(tg$('#ld-pv',b));tg$('#ld-code',b).value=x.css;
 var fb=tg$('#ld-fav',b);function fl(){fb.innerHTML=(fav()?'♥ Favorited':'♡ Add to favorites')}fl();
 fb.onclick=function(){u.favLayouts=u.favLayouts||[];var i=u.favLayouts.indexOf(x.id);if(i>-1)u.favLayouts.splice(i,1);else u.favLayouts.push(x.id);persist();fl()};
 tg$('#ld-copy',b).onclick=function(){var t=tg$('#ld-code',b);t.select();try{navigator.clipboard.writeText(x.css).then(function(){toastx('Code copied')},function(){document.execCommand('copy');toastx('Code copied')})}catch(e){document.execCommand('copy');toastx('Code copied')}};
 tg$('#ld-use',b).onclick=function(){useLayout(x)};
 var dl=tg$('#ld-del',b);if(dl)dl.onclick=function(){u.layouts=(u.layouts||[]).filter(function(z){return z.id!==x.id});persist();toastx('Layout deleted');pop();if(after)after()}},null)}
function layoutCreate(after){push('Share a Layout',function(b){var u=cu();
 b.innerHTML='<div class="tgfield"><input id="lc-t" maxlength="40" placeholder="Layout name"></div><div class="tgfield"><input id="lc-g" maxlength="60" placeholder="Tags: dark, glass, neon"></div><div class="tgcap" style="margin-top:14px">CSS code</div><textarea id="lc-c" class="lcode" placeholder="body{background:#111;color:#fff}\n.section{border-radius:20px}\na{color:hotpink!important}"></textarea><div class="tgfoot" id="lc-n"></div><div style="display:flex;gap:10px;margin-top:8px"><button class="tgpill" id="lc-img" style="flex:1;justify-content:center">Insert image</button><button class="tgpill" id="lc-help" style="flex:1;justify-content:center">Selectors</button></div><input type="file" accept="image/*" id="lc-f" style="display:none"><div class="tgcap" style="margin-top:16px">Preview</div><div id="lc-pv"></div><div style="margin-top:16px"><button class="tgbtn" id="lc-use">Use on my profile</button></div><button class="tgbtn red" id="lc-pub" style="margin-top:10px">Publish to Layouts</button>';
 var q=function(i){return tg$('#'+i,b)},cur=u.layout&&u.layout.src&&u.layout.src.charAt(0)!=='b'?'':'';
 if(u.layout&&u.layout.css)q('lc-c').value=u.layout.css;var tm=0;
 function prev(){var p=q('lc-pv');p.innerHTML='';p.appendChild(previewBox(q('lc-c').value||'/* empty */'));ensureThemeContrast(p);q('lc-n').textContent=q('lc-c').value.length+' / 30000 characters'}
 q('lc-c').oninput=function(){clearTimeout(tm);tm=setTimeout(prev,300)};prev();
 q('lc-img').onclick=function(){q('lc-f').click()};
 q('lc-f').onchange=function(){var f=this.files[0];this.value='';if(!f)return;shrink(f,520,.55).then(function(d){var t=q('lc-c'),s=t.selectionStart||t.value.length;var ins="url('"+d+"')";t.value=t.value.slice(0,s)+ins+t.value.slice(s);prev();toastx('Image inserted ('+Math.round(d.length/1024)+' KB)')}).catch(function(){toastx('Could not read this image.')})};
 q('lc-help').onclick=function(){alert('Selectors you can style:\nbody — whole profile background and text\n.profile-info — top card (avatar, name)\n.section — every card\n.heading, h2, h3 — card titles\n.profile-pic img — avatar\n.cv — cover banner\na, button, input — links and controls\n:root{--x:..} — CSS variables\n\nImages must be data: URLs (use Insert image). External links are blocked for safety.')};
 function code(){var c=q('lc-c').value.trim();if(!c){toastx('Paste or write some CSS first.');return null}return c}
 q('lc-use').onclick=function(){var c=code();if(!c)return;useLayout({id:'',title:q('lc-t').value.trim()||'My layout',css:c})};
 q('lc-pub').onclick=function(){var c=code(),t=q('lc-t').value.trim();if(!c)return;if(!t){toastx('Give your layout a name.');return}u.layouts=u.layouts||[];if(u.layouts.length>=6){toastx('You can publish up to 6 layouts. Delete one first.');return}
  var L={id:u.id.slice(0,6)+Date.now().toString(36),title:t,tags:q('lc-g').value.split(',').map(function(s){return s.trim().toLowerCase().slice(0,16)}).filter(Boolean).slice(0,6),css:c.slice(0,30000),t:Date.now()};u.layouts.push(L);persist();toastx('Layout published');pop();if(after)after()}},null)}
var PSATTR=['data-profile-style','data-profile-font','data-profile-density'],psSaved=null,lpObserver=null;
function layoutOff(){if(lpObserver){lpObserver.disconnect();lpObserver=null}var st=tg$('#lay-css'),bg=tg$('#lay-bg'),h=document.documentElement;if(st)st.remove();if(bg)bg.remove();h.classList.remove('tg-lay');if(psSaved){PSATTR.forEach(function(a){if(psSaved[a]!=null)h.setAttribute(a,psSaved[a])});psSaved=null}}
function cssColorRgb(value){
 var v=String(value||'').trim(),m=v.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[,/\s]+([\d.]+))?\s*\)$/i);
 if(m)return {r:+m[1],g:+m[2],b:+m[3],a:m[4]==null?1:+m[4]};
 var h=v.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);if(h){var x=h[1];if(x.length===3)x=x.split('').map(function(c){return c+c}).join('');return {r:parseInt(x.slice(0,2),16),g:parseInt(x.slice(2,4),16),b:parseInt(x.slice(4,6),16),a:1}}
 return null;
}
function colorLum(c){var a=[c.r,c.g,c.b].map(function(v){v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});return .2126*a[0]+.7152*a[1]+.0722*a[2]}
function applyControlContrast(root){
 if(!root)return;root.querySelectorAll('button,.b,input[type="button"],input[type="submit"]').forEach(function(el){
  var cs=getComputedStyle(el),fg=cssColorRgb(cs.color),bg=cssColorRgb(cs.backgroundColor),image=cs.backgroundImage;
  if(image&&image!=='none'){var match=image.match(/(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})|rgba?\([^)]*\))/i);if(match)bg=cssColorRgb(match[0])||bg}
  if(!bg||bg.a<.2){var par=el.parentElement;while(par&&par!==root){var ps=getComputedStyle(par),pc=cssColorRgb(ps.backgroundColor);if(pc&&pc.a>.5){bg=pc;break}par=par.parentElement}}
  if(!fg||!bg||bg.a<.2)return;
  var L1=colorLum(fg),L2=colorLum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
  if(ratio<4.5){var white=(1.05)/(L2+.05),black=(L2+.05)/.05;el.style.setProperty('color',white>=black?'#ffffff':'#111827','important')}
 });
}
function applyTextContrast(root){
 if(!root)return;root.querySelectorAll('h1,h2,h3,h4,p,small,label,span,a,strong,b,td,th,li,summary,footer,figcaption').forEach(function(el){
  if(!el.textContent||!el.textContent.trim())return;
  var cs=getComputedStyle(el),fg=cssColorRgb(cs.color),bg=cssColorRgb(cs.backgroundColor),image=cs.backgroundImage;
  if(image&&image!=='none'){var match=image.match(/(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})|rgba?\([^)]*\))/i);if(match)bg=cssColorRgb(match[0])||bg}
  var par=el.parentElement;
  while((!bg||bg.a<.2)&&par&&par!==root.parentElement){var ps=getComputedStyle(par),pc=cssColorRgb(ps.backgroundColor),pi=ps.backgroundImage;if(pi&&pi!=='none'){var pm=pi.match(/(?:#(?:[0-9a-f]{3}|[0-9a-f]{6})|rgba?\([^)]*\))/i);if(pm)pc=cssColorRgb(pm[0])||pc}if(pc&&pc.a>.2){bg=pc;break}par=par.parentElement}
  if(!fg||!bg||bg.a<.2)return;
  var L1=colorLum(fg),L2=colorLum(bg),ratio=(Math.max(L1,L2)+.05)/(Math.min(L1,L2)+.05);
  if(ratio<4.5){var white=1.05/(L2+.05),black=(L2+.05)/.05;el.style.setProperty('color',white>=black?'#ffffff':'#111827','important')}
 });
}
function ensureThemeContrast(root){applyControlContrast(root);applyTextContrast(root)}
function applyLayoutPlaceholders(root,layout){
 if(!root||!layout)return;var title=String(layout.title||'your layout').replace(/[<>"']/g,'').slice(0,42);
 root.querySelectorAll('input:not([type=file]):not([type=checkbox]):not([type=radio]):not([type=range]):not([type=submit]):not([type=button]),textarea').forEach(function(el){
  var key=(el.name||el.id||'').toLowerCase(),copy='Add a short note inspired by “'+title+'”…';
  if(/wall|body/.test(key))copy='Write a post inspired by “'+title+'”…';
  else if(/css/.test(key))copy='Customize “'+title+'”…';
  else if(/title/.test(key))copy='A title that fits “'+title+'”';
  else if(/artist/.test(key))copy='Artist or performer for “'+title+'”';
  else if(/audio/.test(key))copy='HTTPS audio for “'+title+'”';
  else if(/cover/.test(key))copy='Cover art that matches “'+title+'”';
  else if(/gif/.test(key))copy='Direct GIF URL for “'+title+'”';
  else if(/search|q/.test(key))copy='Search entries in “'+title+'”';
  el.placeholder=copy;
 });
 ensureThemeContrast(root);
}
function layoutOnProfile(){var ct=tg$('#ct'),t=(window.R&&R.p==='prof')?U(R.a):null;
 if(!t||!t.layout||!t.layout.css||abLayoutGone(t.layout)||!ct){layoutOff();return}if(tg$('#lay',ct))return;if(!ct.querySelector(':scope>.c'))return;
 var w=document.createElement('div');w.id='lay';w.className='profile general-about';w.dataset.layoutId=t.layout.src||t.layout.id||'custom';w.insertAdjacentHTML('afterbegin',NAVH);var mn=document.createElement('div');mn.className='lay-main';w.appendChild(mn);Array.prototype.slice.call(ct.children).forEach(function(c){if(!c.classList.contains('tg-back'))mn.appendChild(c)});w.insertAdjacentHTML('beforeend',FOOTH);ct.appendChild(w);
 decorate(w,mn);
 var bg=tg$('#lay-bg');if(!bg){bg=document.createElement('div');bg.id='lay-bg';document.body.appendChild(bg)}
 var st=tg$('#lay-css');if(!st){st=document.createElement('style');st.id='lay-css';document.head.appendChild(st)}
 st.textContent=scopeCss(layCss(t.layout),'#lay','#lay-bg');applyLayoutPlaceholders(w,t.layout);if(lpObserver)lpObserver.disconnect();lpObserver=new MutationObserver(function(){applyLayoutPlaceholders(w,t.layout)});lpObserver.observe(w,{childList:true,subtree:true});var h=document.documentElement;if(!psSaved){psSaved={};PSATTR.forEach(function(a){psSaved[a]=h.getAttribute(a);h.removeAttribute(a)})}h.classList.add('tg-lay')}
