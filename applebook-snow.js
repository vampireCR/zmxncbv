/* Snow cap on the bottom dock: height field + scoopable blobs that fall and merge back. */
(function(){
'use strict';
if(window.__abSnow)return;window.__abSnow=1;
var weak=(navigator.deviceMemory||8)<=4||(navigator.hardwareConcurrency||8)<=4,
    calm=matchMedia('(prefers-reduced-motion: reduce)').matches,
    STEP=weak?9:6,FPS=weak?20:30,MAX=14,TOP=90,PAD=24,
    c=document.createElement('canvas'),g=c.getContext('2d'),h=[],base=[],blobs=[],w=0,last=0,raf=0,drip=0,px=null,ox=0,oy=0;
if(!g)return;
c.setAttribute('aria-hidden','true');
c.style.cssText='position:fixed;left:0;top:0;pointer-events:none;z-index:2147483000;display:none';
document.body.appendChild(c);
function resize(width){
  var d=Math.min(devicePixelRatio||1,1.5);w=width;c.width=w*d;c.height=(TOP+PAD)*d;c.style.width=w+'px';c.style.height=TOP+PAD+'px';g.setTransform(d,0,0,d,0,0);
  h=[];base=[];for(var i=0,n=Math.ceil(w/STEP)+1;i<n;i++){
    var x=i/(n-1),edge=Math.min(1,Math.min(x,1-x)*9);
    base[i]=Math.sqrt(Math.max(0,edge))*(10+3*Math.sin(i*.37)+2*Math.sin(i*.91));h[i]=base[i];}
}
function add(x,amount){var i=Math.round(x/STEP),k,j;for(k=-3;k<=3;k++){j=i+k;if(j>=0&&j<h.length&&base[j]>0)h[j]=Math.max(0,Math.min(22,h[j]+amount*(1-Math.abs(k)/4)));}}
function blob(x,y,r,vx,vy){if(blobs.length<MAX)blobs.push({x:x,y:y,r:r,vx:vx,vy:vy,age:0});}
function step(dt){
  var i,b,s;
  for(i=1;i<h.length-1;i++)h[i]+=((h[i-1]+h[i+1])/2-h[i])*.08+(base[i]-h[i])*dt*.08;
  if((drip-=dt)<0){drip=2+Math.random()*3;var x=PAD+Math.random()*(w-2*PAD),r=3+Math.random()*5;add(x,-r*.5);blob(x,TOP-20,r,(Math.random()-.5)*30,-90-Math.random()*90);}
  for(i=blobs.length-1;i>=0;i--){b=blobs[i];b.age+=dt;b.vy+=260*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
    if(b.x<b.r||b.x>w-b.r){b.vx*=-1;b.x=Math.max(b.r,Math.min(w-b.r,b.x));}
    s=TOP-(h[Math.round(b.x/STEP)]||0);
    if(b.vy>0&&b.y+b.r*.4>=s&&b.age>.15){add(b.x,b.r*.7);blobs.splice(i,1);}}
}
function draw(){
  var i,x;g.clearRect(0,0,w,TOP+PAD);g.fillStyle='#ecedf0';g.beginPath();g.moveTo(PAD/2,TOP+3);
  for(i=0;i<h.length;i++){x=Math.max(PAD/2,Math.min(w-PAD/2,i*STEP));g.lineTo(x,TOP-h[i]);}
  g.lineTo(w-PAD/2,TOP+3);g.closePath();g.fill();
  blobs.forEach(function(b){g.beginPath();g.ellipse(b.x,b.y,b.r,b.r*.92,0,0,7);g.fill();});
}
function place(){
  if(!document.documentElement.classList.contains('ab-winter-on')){c.style.display='none';return false;}
  var bar=document.getElementById('tg-bar');
  if(!bar||bar.classList.contains('hide')){bar=document.getElementById('ab-chat-composer');}
  if(!bar||bar.classList.contains('hide')){c.style.display='none';return false;}
  var r=bar.getBoundingClientRect();if(!r.width||!bar.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))){c.style.display='none';return false;}
  if(Math.round(r.width)!==w)resize(Math.round(r.width));
  c.style.display='block';
  var tx=r.left,ty=r.top-TOP-2;c.style.transform='translate('+(tx+ox)+'px,'+(ty+oy)+'px)';
  var q=c.getBoundingClientRect();ox+=tx-q.left;oy+=ty-q.top;c.style.transform='translate('+(tx+ox)+'px,'+(ty+oy)+'px)';return true;
}
function frame(t){
  raf=requestAnimationFrame(frame);
  if(t-last<1000/FPS)return;var dt=Math.min(.06,(t-last)/1000);last=t;
  if(place()){step(dt);draw();}
}
function start(){cancelAnimationFrame(raf);if(!document.hidden&&!calm)raf=requestAnimationFrame(frame);}
function still(){if(place())draw();}
function touch(e){
  if(calm||c.style.display==='none')return;
  var r=c.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,i=Math.round(x/STEP),d=h[i]||0;
  if(x<0||x>w||y<TOP-d-12||y>TOP+6){px=null;return;}
  var dx=px===null?0:x-px;px=x;
  if(d>3){add(x,-Math.min(7,d*.6));if(Math.abs(dx)>3||e.type==='pointerdown')blob(x,TOP-d-6,3+d*.35,dx*5+(Math.random()-.5)*40,-110-Math.random()*60);}
}
addEventListener('pointerdown',touch,{passive:true});
addEventListener('pointermove',touch,{passive:true});
document.addEventListener('visibilitychange',start);
if(calm){setInterval(function(){if(!document.hidden)still();},1000);}else start();
})();
