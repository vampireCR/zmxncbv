/* Profile add-ons extracted from the Telegram shell to keep the main bundle smaller. */
window.ABTGProfileFactory = function(api) {
  'use strict';
  var $=api.$, E=api.E, U=api.U, av=api.av, cu=api.cu, route=api.route;
  var push=api.push, persist=api.persist, toastx=api.toast, ago=api.ago;
/* ---------- profile sections (mood, blurbs, interests, friend space, links, relationship) ---------- */
var RELS=['In a relationship','Close bond','Best friend','Crush','Family'];
/* ---------- profile widgets: record player ---------- */
function ytId(v){v=String(v||'').trim();var m=v.match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([\w-]{11})/);if(m)return m[1];return /^[\w-]{11}$/.test(v)?v:''}
function recordCard(id,mk){var c=mk('d-record-player','<div class="d-record-title">✦ NOW PLAYING ✦</div><div class="d-record-stage"><iframe class="profile-player" title="Music player" loading="lazy" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation" allow="autoplay; encrypted-media; picture-in-picture" src="https://www.youtube-nocookie.com/embed/'+id+'?enablejsapi=1&playsinline=1&controls=0&modestbranding=1&rel=0&loop=1&playlist='+id+'"></iframe><div class="d-record" role="button" aria-label="Play or pause"></div></div><div class="d-record-hint">✦ TAP TO PLAY / PAUSE ✦</div>');
 var rec=c.querySelector('.d-record'),playing=false;rec.onclick=function(){var f=c.querySelector('iframe');playing=!playing;try{f.contentWindow.postMessage(JSON.stringify({event:'command',func:playing?'playVideo':'pauseVideo',args:[]}),'https://www.youtube-nocookie.com')}catch(e){}rec.classList.toggle('spin',playing)};return c}

function safeProfileGifUrl(value){
 var raw=String(value||'').trim();if(!raw||raw.length>2048)return '';
 try{
  var u=new URL(raw);
  if(u.protocol!=='https:'||!u.hostname||u.username||u.password||!/^https:/i.test(raw)||!(/\.gif$/i.test(u.pathname)))return '';
  var h=u.hostname.toLowerCase().replace(/^\[|\]$/g,'');
  if(h==='localhost'||h.endsWith('.localhost')||h.endsWith('.local')||h.endsWith('.internal')||h==='0.0.0.0'||h==='::1'||h==='::')return '';
  if(/^\d{1,3}(?:\.\d{1,3}){3}$/.test(h)){
   var a=h.split('.').map(Number);
   if(a.some(function(n){return n<0||n>255})||a[0]===10||a[0]===127||a[0]===0||a[0]===169&&a[1]===254||a[0]===192&&a[1]===168||a[0]===172&&a[1]>=16&&a[1]<=31)return '';
  }
  if(/^f[cd][0-9a-f:]*$/i.test(h)||/^fe[89ab][0-9a-f:]*$/i.test(h))return '';
  return u.href;
 }catch(e){return ''}
}

function sectionsPanel(){push('Profile sections',function(b,r){var u=cu();u.blurbs=u.blurbs||{};u.ints=u.ints||{};u.plinks=u.plinks||[];u.rel=u.rel||{};
 var fld=function(id,ph,v,ml,ta){return '<div class="tgfield">'+(ta?'<textarea id="'+id+'" rows="2" maxlength="'+ml+'" placeholder="'+ph+'">'+E(v||'')+'</textarea>':'<input id="'+id+'" maxlength="'+ml+'" placeholder="'+ph+'" value="'+E(v||'')+'">')+'</div>'};
 var fr=(u.friends||[]).map(U).filter(Boolean);
 b.innerHTML='<div class="tgcap" style="text-transform:uppercase;letter-spacing:.06em;margin-top:6px">Mood</div>'+fld('sx-mood','How are you feeling? e.g. 😌 chill',u.mood,60)
 +'<div class="tgcap" style="text-transform:uppercase;letter-spacing:.06em;margin-top:18px">Blurbs</div>'+fld('sx-about','About me',u.blurbs.about,500,1)+fld('sx-meet','Who I’d like to meet',u.blurbs.meet,300,1)
 +'<div class="tgcap" style="text-transform:uppercase;letter-spacing:.06em;margin-top:18px">Interests</div>'+[['general','General'],['music','Music'],['movies','Movies'],['tv','Television'],['books','Books'],['heroes','Heroes']].map(function(x){return fld('sx-i-'+x[0],x[1],u.ints[x[0]],200)}).join('')
 +'<div class="tgcap" style="text-transform:uppercase;letter-spacing:.06em;margin-top:18px">Links (https only)</div>'+[0,1,2].map(function(i){var l=u.plinks[i]||{};return '<div style="display:flex;gap:8px"><div class="tgfield" style="flex:1"><input id="sx-lt'+i+'" maxlength="30" placeholder="Title" value="'+E(l.t||'')+'"></div><div class="tgfield" style="flex:2"><input id="sx-lu'+i+'" maxlength="200" placeholder="https://" value="'+E(l.u||'')+'"></div></div>'}).join('')
 +'<div class="tgcap" style="text-transform:uppercase;letter-spacing:.06em;margin-top:18px">Profile media</div>'+fld('sx-song','YouTube link or music video ID',u.song?'https://youtu.be/'+u.song:'',120)+'<div class="tgfield"><label for="sx-gif-url">Direct HTTPS GIF URL (.gif)</label><input id="sx-gif-url" maxlength="2048" inputmode="url" autocomplete="url" placeholder="https://…/animation.gif" value="'+E(u.profileGifUrl||'')+'"></div><div class="tgfield"><label for="sx-gif-style">Display style</label><select id="sx-gif-style" style="width:100%;background:none;border:0;color:var(--tgt);font:inherit;font-size:16px;padding:15px 0;outline:0"><option value="card">Card</option><option value="banner">Wide banner</option><option value="sticker">Sticker</option><option value="inline">Compact animation</option></select></div><div class="ab-profile-gif-preview-wrap"><div class="tgcap">Live preview</div><div id="sx-gif-preview" class="ab-profile-gif-preview"></div></div>'
 +'<div class="tgcap" style="text-transform:uppercase;letter-spacing:.06em;margin-top:18px">Relationship</div><div style="display:flex;gap:8px"><div class="tgfield" style="flex:1"><select id="sx-rt" style="width:100%;background:none;border:0;color:var(--tgt);font:inherit;font-size:16px;padding:15px 0;outline:0"><option value="">None</option>'+RELS.map(function(x){return '<option'+(u.rel.type===x?' selected':'')+'>'+x+'</option>'}).join('')+'</select></div><div class="tgfield" style="flex:1"><select id="sx-rf" style="width:100%;background:none;border:0;color:var(--tgt);font:inherit;font-size:16px;padding:15px 0;outline:0"><option value="">Pick a friend</option>'+fr.map(function(f){return '<option value="'+f.id+'"'+(u.rel.id===f.id?' selected':'')+'>'+E(f.name)+'</option>'}).join('')+'</select></div></div><div class="tgfoot">Everything saves automatically and appears on your profile.</div>';
 var q=function(i){return $('#'+i,b)};
 q('sx-mood').onchange=function(){u.mood=this.value.trim();persist()};
 q('sx-about').onchange=function(){u.blurbs.about=this.value.trim();persist()};q('sx-meet').onchange=function(){u.blurbs.meet=this.value.trim();persist()};
 ['general','music','movies','tv','books','heroes'].forEach(function(k){q('sx-i-'+k).onchange=function(){u.ints[k]=this.value.trim();persist()}});
 function links(){u.plinks=[0,1,2].map(function(i){var t=q('sx-lt'+i).value.trim(),l=q('sx-lu'+i).value.trim();return /^https:\/\//i.test(l)?{t:t.slice(0,30),u:l.slice(0,200)}:null}).filter(Boolean);persist()}
 [0,1,2].forEach(function(i){q('sx-lt'+i).onchange=links;q('sx-lu'+i).onchange=function(){if(this.value&&!/^https:\/\//i.test(this.value.trim())){toastx('Links must start with https://');this.value=''}links()}});
 q('sx-song').onchange=function(){var v=this.value.trim();if(!v){u.song='';persist();return}var id=ytId(v);if(!id){toastx('Paste a YouTube link or an 11-character video ID.');this.value=u.song?'https://youtu.be/'+u.song:'';return}u.song=id;this.value='https://youtu.be/'+id;persist();toastx('Song saved')};
 q('sx-gif-style').value=['card','banner','sticker','inline'].indexOf(u.profileGifStyle)>-1?u.profileGifStyle:'card';
 function paintGifPreview(){var host=q('sx-gif-preview');if(!host)return;host.className='ab-profile-gif-preview '+q('sx-gif-style').value;host.replaceChildren();var url=safeProfileGifUrl(q('sx-gif-url').value);if(!url){host.textContent='Choose a GIF file or enter a direct HTTPS .gif URL';return}var im=document.createElement('img');im.alt='GIF preview';im.loading='lazy';im.decoding='async';im.referrerPolicy='no-referrer';im.src=url;im.onerror=function(){host.textContent='Could not load the GIF. Check the direct file URL.'};host.appendChild(im)}
 q('sx-gif-url').oninput=paintGifPreview;q('sx-gif-url').onchange=function(){var raw=this.value.trim(),safe=safeProfileGifUrl(raw);if(raw&&!safe){toastx('Use a direct HTTPS link to a .gif file. Local addresses are not allowed.');this.value=u.profileGifUrl||'';paintGifPreview();return}u.profileGifUrl=safe;persist();paintGifPreview()};q('sx-gif-style').onchange=function(){u.profileGifStyle=this.value;persist();paintGifPreview()};paintGifPreview();
 function rel(){u.rel={type:q('sx-rt').value,id:q('sx-rf').value};if(!u.rel.type||!u.rel.id)u.rel={};persist()}q('sx-rt').onchange=rel;q('sx-rf').onchange=rel})}

function profileGifMarkup(user){
 var url=safeProfileGifUrl(user&&user.profileGifUrl);if(!url)return '';
 var style=['card','banner','sticker','inline'].indexOf(user.profileGifStyle)>-1?user.profileGifStyle:'card';
 return '<div class="c tgx ab-profile-gif '+style+'"><h3>Profile animation</h3><div class="ab-profile-gif-frame"><img src="'+E(url)+'" alt="Profile animation" loading="lazy" decoding="async" referrerpolicy="no-referrer"></div></div>';
}
function profileExtras(){var route=api.route(),ct=$('#ct');if(!ct||route.p!=='prof'||$('.tgx',ct))return;var a=U(route.a);if(!a)return;var cards=ct.querySelectorAll(':scope>.c');if(cards.length<2||cards[1].classList.contains('mu'))return;
 var mk=function(cls,h){var d=document.createElement('div');d.className='c tgx '+cls;d.innerHTML=h;return d};
 var list=[];
 if(a.mood){cards[0].parentNode.insertBefore(mk('mood','<div class="ab-profile-mood"><span class="ab-profile-mood-label">Current mood</span><strong class="ab-profile-mood-value">'+E(a.mood)+'</strong></div>'),cards[1])}
 var gifCard=profileGifMarkup(a);if(gifCard){var gifNode=document.createElement('div');gifNode.innerHTML=gifCard;var gifElement=gifNode.firstChild,gifImage=gifElement&&gifElement.querySelector('img');if(gifImage)gifImage.onerror=function(){gifElement.remove()};cards[0].parentNode.insertBefore(gifElement,cards[1])}
 var sid=ytId(a.song);if(sid){cards[0].parentNode.insertBefore(recordCard(sid,mk),cards[1])}
 var b=a.blurbs||{};if(b.about||b.meet)list.push(mk('blurbs','<h3>Blurbs</h3><div class="inner">'+(b.about?'<div class="section"><h4>About me:</h4><p style="margin:2px 0 10px;white-space:pre-wrap">'+E(b.about)+'</p></div>':'')+(b.meet?'<div class="section"><h4>Who I’d like to meet:</h4><p style="margin:2px 0;white-space:pre-wrap">'+E(b.meet)+'</p></div>':'')+'</div>'));
 var it=a.ints||{},rows=[['General','general'],['Music','music'],['Movies','movies'],['Television','tv'],['Books','books'],['Heroes','heroes']].filter(function(r){return it[r[1]]});
 if(rows.length)list.push(mk('table-section','<h3>Interests</h3><div class="inner"><table class="details-table">'+rows.map(function(r){return '<tr><td class="mu" style="width:34%">'+r[0]+'</td><td>'+E(it[r[1]])+'</td></tr>'}).join('')+'</table></div>'));
 var fr=(a.friends||[]).map(U).filter(function(f){return f&&f.state==='ok'});
 if(fr.length)list.push(mk('friends','<h3>'+E(a.name.split(' ')[0])+'’s Friend Space</h3><div class="inner"><p class="count" style="margin:0 0 10px">'+a.friends.length+' friend'+(a.friends.length===1?'':'s')+'</p><div class="tgfs friends-grid">'+fr.slice(0,8).map(function(f){return '<a class="tgfa person" onclick="A(\'go\',\'prof\',\''+f.id+'\')">'+av(f,64)+'<p>'+E(f.name.split(' ')[0])+'</p></a>'}).join('')+'</div></div>'));
 var ls=(a.plinks||[]).filter(function(l){return l&&/^https:\/\//i.test(l.u||'')});
 if(ls.length)list.push(mk('links','<h3>Links</h3><div class="inner">'+ls.map(function(l){return '<div style="margin:5px 0"><a href="'+E(l.u)+'" target="_blank" rel="noopener noreferrer nofollow">'+E(l.t||l.u)+'</a></div>'}).join('')+'</div>'));
 if(a.rel&&a.rel.id&&U(a.rel.id)){var rf=U(a.rel.id);list.push(mk('','<h3>Relationship</h3><div class="inner" style="display:flex;align-items:center;gap:10px">'+av(rf,34)+'<span>'+E(a.rel.type||'Close bond')+': <a onclick="A(\'go\',\'prof\',\''+rf.id+'\')">'+E(rf.name)+'</a></span></div>'))}
 var me=cu(),bl=(a.blogs||[]).filter(function(x){var v=x.v||'public';return a.id===me.id||v==='public'||(v==='friends'&&((a.friends||[]).indexOf(me.id)>-1||(me.friends||[]).indexOf(a.id)>-1))}).sort(function(x,y){return y.t-x.t}).slice(0,3);
 if(bl.length){var cb=mk('blog-preview','<h3>Latest Blog Entries</h3><div class="inner">'+bl.map(function(x,i){return '<p data-bi="'+i+'" style="margin:4px 0;cursor:pointer">'+(x.m?E(x.m)+' ':'')+'<a>'+E(x.title)+'</a> <small class="mu">'+ago(x.t)+'</small></p>'}).join('')+'</div>');list.push(cb);cb.querySelectorAll('[data-bi]').forEach(function(p){p.onclick=function(){api.blogs() && api.blogs().blogRead({e:bl[+p.dataset.bi],a:a})}})}
 var ref=cards[1];list.forEach(function(c){ref.parentNode.insertBefore(c,ref.nextSibling);ref=c})}
  return Object.freeze({ profileExtras: profileExtras, sectionsPanel: sectionsPanel, safeProfileGifUrl: safeProfileGifUrl, ytId: ytId, recordCard: recordCard });
};
