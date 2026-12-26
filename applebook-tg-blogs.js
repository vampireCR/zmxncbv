/* Apple Book — Blogs feature module. Loaded before applebook-tg.js and initialized by its shell. */
(() => {
  'use strict';
  window.ABTGBlogsFactory = function (api) {
    const $ = api.$;
    const E = api.E;
    const I = api.I;
    const avr = api.avr;
    const nameHtml = api.nameHtml;
    const streakOf = api.streakOf;
    let bmode = 'latest';
    function blogAgo(t) { const s=Math.max(1,Math.round((Date.now()-t)/1000)); if(s<60)return 'just now'; if(s<3600)return Math.floor(s/60)+' min ago'; if(s<86400)return Math.floor(s/3600)+' h ago'; if(s<604800)return Math.floor(s/86400)+' d ago'; return new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}); }
function blogsAll(){var u=api.currentUser(),bl=u.blocked||[],out=[];(api.getState().users||[]).forEach(function(a){if((a.state&&a.state!=='ok')||bl.indexOf(a.id)>-1)return;(a.blogs||[]).forEach(function(b){var v=b.v||'public';if(a.id!==u.id){if(v==='private')return;if(v==='friends'&&(a.friends||[]).indexOf(u.id)<0&&(u.friends||[]).indexOf(a.id)<0)return}out.push({e:b,a:a})})});out.sort(function(x,y){return y.e.t-x.e.t});return out}
function likesOf(id){return (api.getState().users||[]).filter(function(a){return (a.blogLikes||[]).indexOf(id)>-1}).length}
function commentsOf(id){var l=[];(api.getState().users||[]).forEach(function(a){(a.blogComments||[]).forEach(function(c){if(c.e===id)l.push({c:c,a:a})})});l.sort(function(x,y){return x.c.t-y.c.t});return l}
var PROMPTS=['What made you smile this week?','Describe your perfect lazy Sunday.','A song that feels like home — and why.','Write a letter to yourself five years ago.','Something small that you are proud of.','A place you want to show someone you love.','Three things you are grateful for today.','Your most unexpected friendship.','What would you tell your younger self?','A meal that tastes like a memory.','Something you are afraid of — and what helps.','The best advice you ever received.','A tiny habit that changed your days.','Describe your room as if it were a person.','What does home mean to you?','A dream you remember from last night.','Someone who made your day easier.','If today had a colour, what would it be?','A book, film or game that stayed with you.','What are you learning right now?','Write about a rainy day.','A rule you break on purpose.','Your comfort ritual after a long day.','Something you want to forgive.','A goal for the next month.','What would a perfect morning look like?','The kindest thing you have done recently.','A secret talent you have.','Describe your city in three words.','What are you looking forward to?'];
function todayPrompt(){var d=new Date(),n=Math.floor((d-new Date(d.getFullYear(),0,0))/864e5);return PROMPTS[n%PROMPTS.length]}
function blogList(mode){
 var u=api.currentUser(),l=blogsAll();
 if(mode==='friends')l=l.filter(function(x){return (u.friends||[]).indexOf(x.a.id)>-1});
 if(mode==='mine')l=l.filter(function(x){return x.a.id===u.id});
 window.__AB_BLOG_DATA=l;
 window.__AB_BLOG_RENDER=function(x){
  var e=x.e,lk=likesOf(e.id),cm=commentsOf(e.id).length,vis=e.v==='private'?'🔒 Only me':e.v==='friends'?'👥 Friends':'';
  return '<div class="bcard" data-blog-id="'+E(String(x.a.id)+':'+String(e.id))+'"><div class="bh">'+avr(x.a,40)+'<div><b>'+nameHtml(x.a)+'</b><small>'+blogAgo(e.t)+(vis?' · '+vis:'')+'</small></div>'+(e.m?'<span class="bm">'+E(e.m)+'</span>':'')+'</div><h3>'+E(e.title)+'</h3><p>'+E(String(e.x||'').slice(0,220))+(String(e.x||'').length>220?'…':'')+'</p><div class="bf"><span>♡ '+lk+'</span><span>💬 '+cm+'</span></div></div>';
 };
 window.__AB_BLOG_OPEN=function(key){var item=(window.__AB_BLOG_DATA||[]).find(function(x){return String(x.a.id)+':'+String(x.e.id)===String(key)});if(item)blogRead(item)};
 if(!l.length)return '<div class="tgempty"><div class="big">'+I('blogs',38)+'</div><h3>'+(mode==='mine'?'You haven’t written yet':'No posts yet')+'</h3><p>Share what’s on your mind — your day, your feelings, your story.</p><button class="tgpill" onclick="TG.blogNew()">'+I('pen',18)+'Write a post</button></div>';
 if(window.ABVirtualList&&typeof ResizeObserver!=='undefined')return '<div id="tg-bl-virtual" aria-label="Blog posts"></div>';
 return l.map(function(x){return window.__AB_BLOG_RENDER(x)}).join('');
}
function page(){return '<div class="tgv"><div class="tgtop"><h1>Blogs</h1><button class="tgcircle" aria-label="New post" onclick="TG.blogNew()">'+I('pen',20)+'</button></div>'+promptCard()+'<div class="lchips" id="tg-bm">'+[['latest','Latest'],['friends','Friends'],['mine','My posts']].map(function(m){return '<button type="button" class="chip'+(bmode===m[0]?' on':'')+'" onclick="TG.bl(\''+m[0]+'\')">'+m[1]+'</button>'}).join('')+'</div><div id="tg-bl">'+blogList(bmode)+'</div></div>'}
function promptCard(){var u=api.currentUser(),s=streakOf(u);return '<div class="tgprompt"><div class="pk">'+I('sparkle',16)+' Today’s prompt</div><h3>'+E(todayPrompt())+'</h3><div class="pr"><button class="tgpill pw" onclick="TG.blogPrompt()">'+I('pen',16)+'Write about it</button><span class="ps">'+I('flame',16)+(s?s+'-day streak':'Start your streak')+'</span></div></div>'}
function bindBlogCards(root,mode){var l=blogsAll();var u=api.currentUser();if(mode==='friends')l=l.filter(function(x){return (u.friends||[]).indexOf(x.a.id)>-1});if(mode==='mine')l=l.filter(function(x){return x.a.id===u.id});root.querySelectorAll('.bcard').forEach(function(c,i){c.onclick=function(){var key=c.dataset.blogId;if(key&&window.__AB_BLOG_OPEN)window.__AB_BLOG_OPEN(key);else if(l[i])blogRead(l[i])}})}
function blogRead(it){api.push(it.a.id===api.currentUser().id?'My post':'Blog',function(b,r){var u=api.currentUser(),e=it.e,a=it.a;
 if(a.id===u.id)r.innerHTML='<button class="tgpill" id="br-edit">Edit</button>';
 b.innerHTML='<div class="bh" style="margin-top:8px" id="br-au">'+avr(a,46)+'<div><b>'+nameHtml(a)+'</b><small>'+new Date(e.t).toLocaleString('en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+'</small></div>'+(e.m?'<span class="bm">'+E(e.m)+'</span>':'')+'</div><h2 class="bt">'+E(e.title)+'</h2><div class="bx">'+E(e.x)+'</div><div style="display:flex;gap:10px;margin:18px 0"><button class="tgpill" id="br-like"></button></div><div class="tgcap" style="text-transform:uppercase;letter-spacing:.06em">Comments</div><div id="br-c"></div><div class="tgsv-comp" style="position:static;padding-top:6px"><div class="in"><input id="br-t" maxlength="300" placeholder="Write a comment" autocomplete="off"></div><button class="tgcircle" id="br-s" style="background:linear-gradient(135deg,#ff6f91,#b8325a)">'+I('send',20)+'</button></div>';
 var q=function(i){return $('#'+i,b)};
 function likeDraw(){var on=(u.blogLikes||[]).indexOf(e.id)>-1;q('br-like').innerHTML=(on?'♥ ':'♡ ')+likesOf(e.id)+' likes'}
 function cDraw(){var l=commentsOf(e.id);q('br-c').innerHTML=l.length?l.map(function(x){return '<div class="bcm">'+avr(x.a,32)+'<div><b>'+E(x.a.name)+'</b> <small>'+blogAgo(x.c.t)+'</small><div>'+E(x.c.x)+'</div></div>'+(x.a.id===u.id?'<button data-c="'+x.c.id+'" aria-label="Delete">'+I('trash',15)+'</button>':'')+'</div>'}).join(''):'<div class="tgfoot" style="padding:6px 2px">No comments yet. Be the first.</div>';
  q('br-c').querySelectorAll('[data-c]').forEach(function(x){x.onclick=function(){u.blogComments=(u.blogComments||[]).filter(function(c){return c.id!==x.dataset.c});api.persist();cDraw()}})}
 likeDraw();cDraw();
 q('br-like').onclick=function(){u.blogLikes=u.blogLikes||[];var i=u.blogLikes.indexOf(e.id);if(i>-1)u.blogLikes.splice(i,1);else u.blogLikes.push(e.id);if(u.blogLikes.length>400)u.blogLikes.shift();api.persist();likeDraw()};
 function send(){var v=q('br-t').value.trim();if(!v)return;u.blogComments=u.blogComments||[];u.blogComments.push({id:Date.now().toString(36)+Math.random().toString(36).slice(2,5),e:e.id,t:Date.now(),x:v.slice(0,300)});if(u.blogComments.length>150)u.blogComments.shift();api.persist();q('br-t').value='';cDraw()}
 q('br-s').onclick=send;q('br-t').onkeydown=function(ev){if(ev.key==='Enter')send()};
 $('#br-au',b).onclick=function(){api.closeAll();api.action('go','prof',a.id)};
 var ed=$('#br-edit',r);if(ed)ed.onclick=function(){blogCompose(e)}})}
function blogCompose(old,pre){api.push(old?'Edit post':'New post',function(b,r){var u=api.currentUser(),mood=old?old.m||'':'',vis=old?old.v||'public':'public';
 b.innerHTML='<div class="tgfield"><input id="bc-t" maxlength="80" placeholder="Title" value="'+E(old?old.title:(pre||''))+'"></div><div class="tgcap" style="margin-top:14px">How are you feeling?</div><div class="lchips" id="bc-m"></div><div class="tgfield"><textarea id="bc-x" rows="10" maxlength="4000" placeholder="Write about your day, your thoughts, your life…" style="min-height:220px">'+E(old?old.x:'')+'</textarea></div><div class="tgcap" id="bc-n" style="text-align:right"></div><div class="tgcap">Who can read it</div><div id="bc-v" style="margin-top:6px"></div><div style="margin-top:18px"><button class="tgbtn" id="bc-ok">'+(old?'Save':'Publish')+'</button></div>'+(old?'<button class="tgbtn red" id="bc-del" style="margin-top:10px">Delete post</button>':'')+'<div class="tgfoot">Be kind. Posts that break the Rules can be removed by moderators.</div>';
 var q=function(i){return $('#'+i,b)};
 function mDraw(){q('bc-m').innerHTML=(window.ABTG_MOODS||[]).map(function(m){return '<button type="button" class="chip'+(mood===m?' on':'')+'" data-m="'+m+'" style="font-size:20px;padding:5px 11px">'+m+'</button>'}).join('');q('bc-m').querySelectorAll('.chip').forEach(function(c){c.onclick=function(){mood=mood===c.dataset.m?'':c.dataset.m;mDraw()}})}mDraw();
 var vl=['public','friends','private'];q('bc-v').appendChild(api.segment(['Public','Friends','Only me'],vl.indexOf(vis),function(i){vis=vl[i]}));
 var cnt=function(){q('bc-n').textContent=q('bc-x').value.length+' / 4000'};q('bc-x').oninput=cnt;cnt();
 q('bc-ok').onclick=function(){var t=q('bc-t').value.trim(),x=q('bc-x').value.trim();if(!t||!x){api.toast('Add a title and some text.');return}u.blogs=u.blogs||[];
  if(old){old.title=t.slice(0,80);old.x=x.slice(0,4000);old.m=mood;old.v=vis;old.ed=Date.now()}else{if(u.blogs.length>=20){api.toast('You can keep up to 20 posts. Delete an old one first.');return}u.blogs.unshift({id:u.id.slice(0,6)+Date.now().toString(36),t:Date.now(),title:t.slice(0,80),x:x.slice(0,4000),m:mood,v:vis})}
  api.persist();api.toast(old?'Post saved':'Post published');api.closeAll();if(api.route().p==='tgblogs')api.render();else api.getTG().tab('blogs')};
 var dl=q('bc-del');if(dl)dl.onclick=function(){u.blogs=(u.blogs||[]).filter(function(z){return z.id!==old.id});api.persist();api.toast('Post deleted');api.closeAll();api.render()}})}


    return {
      page,
      blogRead,
      blogNew: function () { blogCompose(null); },
      blogPrompt: function () { blogCompose(null, todayPrompt()); },
      setMode: function (mode) { if (!['latest','friends','mine'].includes(mode)) return; bmode=mode; var c=$('#tg-bm'); if(c)c.querySelectorAll('.chip').forEach(function(x,i){x.classList.toggle('on',['latest','friends','mine'][i]===mode)}); var l=$('#tg-bl'); if(l){l.innerHTML=blogList(mode);bindBlogCards(l,mode);requestAnimationFrame(function(){window.ABVirtualViews?.refreshBlogs?.();});} },
      getMode: function () { return bmode; },
      bindBlogCards
    };
  };
})();
