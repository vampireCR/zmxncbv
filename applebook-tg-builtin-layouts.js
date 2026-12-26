/* Apple Book Telegram shell — built-in profile layout catalog.
 * Kept out of the interaction controller to reduce its parse/maintenance footprint.
 */
(function(){
'use strict';
function buttonInk(hex){var h=String(hex||'').trim().replace('#','');if(!/^(?:[0-9a-f]{3}|[0-9a-f]{6})$/i.test(h))return '#fff';if(h.length===3)h=h.split('').map(function(x){return x+x}).join('');var n=parseInt(h,16),r=(n>>16)&255,g=(n>>8)&255,b=n&255;[r,g,b]=[r,g,b].map(function(v){v/=255;return v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4)});var lum=.2126*r+.7152*g+.0722*b;return lum>.42?'#17202a':'#fff'}
function mk(id,title,tags,o){var r=o.rad==null?12:o.rad,btn=o.btn||[o.link,o.alt||buttonInk(o.link)];return {id:id,title:title,tags:tags,css:
`body{background:${o.bg};color:${o.txt};font-family:${o.font||'system-ui,-apple-system,Segoe UI,sans-serif'};padding:14px${r>16?';border-radius:'+r+'px':''}}
.c,.profile-info{background:${o.card}!important;border:${o.bd}!important;border-radius:${r}px!important;color:${o.txt}!important;box-shadow:${o.sh||'none'}!important}
.heading,h2,h3{color:${o.head}!important;${o.hx||''}}
a{color:${o.link}!important}
.profile-pic img{${o.pic||'border-radius:50%!important'}}
.cv{background:${o.cv||o.link}!important}
button,.b{background:${btn[0]}!important;color:${btn[1]}!important;border:0!important;border-radius:${Math.min(r,18)}px!important}${o.x?'\n'+o.x:''}`}}
var BUILT=[
/* adapted from your layouts */
{id:'b-silver',title:'Silver Gothic',tags:['gothic','minimal','serif','light'],css:`:root{--text:#181a1f;--accent:#4b4147;--blood:#7a1515;--line:#9aa5b4;--font:Georgia,'Times New Roman',serif}
body{font-family:var(--font);color:var(--text);background:radial-gradient(circle at center,#f6f8fb,#dde3eb 90%);padding:14px;border:3px double #7c8796}
a{color:var(--accent)!important;font-weight:600}
a:hover{color:var(--blood)!important;text-decoration:underline}
.c,.profile-info{background:rgba(248,250,252,.9)!important;border:1px dashed var(--line)!important;border-radius:0!important;box-shadow:none!important;color:var(--text)!important}
.profile-info{border:3px double #7c8796!important;background:linear-gradient(180deg,#fff,#e4e9f0)!important}
.heading,h2,h3{color:var(--text)!important;text-align:center;letter-spacing:.08em;font-family:var(--font);text-shadow:0 1px 0 #fff}
.profile-pic img{filter:grayscale(1) contrast(1.2);border:2px solid #7c8796;border-radius:0!important}
.cv{background:linear-gradient(120deg,#9aa5b4,#e4e9f0)!important}
button,.b{background:#fff!important;color:var(--text)!important;border:1px solid var(--line)!important;border-radius:0!important}
td:first-child,th{background:linear-gradient(180deg,#fff,#dce3ec);color:var(--text)!important}
::selection{background:#4b4147;color:#fff}`},
{id:'x-emo',title:'Emo Old School (B/W/Red)',tags:['emo','dark','red','retro'],css:`body{background:#000 repeating-linear-gradient(135deg,transparent 0 8px,rgba(255,255,255,.04) 8px 9px);color:#fff;font-family:'Arial Black',Impact,sans-serif;padding:14px;letter-spacing:.04em}
.c,.profile-info{background:rgba(0,0,0,.55)!important;border:3px solid #fff!important;border-radius:0!important;box-shadow:0 0 10px #000,6px 6px 0 #e00000!important;color:#fff!important}
.heading,h2,h3{color:#fff!important;text-transform:uppercase;border-bottom:2px solid #e00000;padding-bottom:4px}
a{color:#fff!important;text-decoration:underline dotted}
a:hover{color:#ff1a1a!important}
.profile-pic img{border:10px solid transparent!important;box-shadow:0 0 10px #000;filter:grayscale(1) contrast(1.3);border-radius:0!important}
.cv{background:linear-gradient(90deg,#000,#e00000)!important}
td,th{border:2px solid #fff}
input,textarea{background:#fff!important;color:#000!important;border:3px solid #e00000!important;border-radius:0!important}
button,.b{background:#e00000!important;color:#fff!important;border:2px solid #fff!important;border-radius:0!important;text-transform:uppercase}
::selection{background:#e00000;color:#fff}`},
{id:'x-blood',title:'Blood Moon',tags:['gothic','dark','red','glow'],css:`:root{--br:#d00000;--bb:#ff1a1a;--tx:#f0e6e6}
body{background:radial-gradient(circle at 50% -10%,#5a0000,#1a0000 45%,#050000);color:var(--tx);font-family:'Palatino Linotype',Georgia,serif;font-size:105%;padding:14px;border:1px solid rgba(208,0,0,.6);box-shadow:inset 0 0 40px rgba(208,0,0,.35)}
.c,.profile-info{background:linear-gradient(rgba(40,0,0,.45),rgba(20,0,0,.65))!important;border:1px solid rgba(208,0,0,.5)!important;border-left:5px solid var(--bb)!important;border-radius:4px 12px 12px 4px!important;color:var(--tx)!important;box-shadow:0 10px 30px rgba(0,0,0,.7),inset 0 0 20px rgba(208,0,0,.3)!important;text-shadow:1px 1px 3px #000}
.heading,h2,h3{color:var(--bb)!important;letter-spacing:.14em;text-shadow:0 0 8px var(--bb);text-transform:uppercase}
a{color:var(--bb)!important;font-weight:bold;text-shadow:0 0 5px rgba(255,26,26,.8)}
a:hover{color:#ff6666!important}
.profile-pic img{border-radius:50%!important;border:3px dashed var(--br);padding:3px;background:#000;filter:contrast(1.1) sepia(.2) hue-rotate(-20deg);animation:pulseBlood 2s infinite alternate}
@keyframes pulseBlood{0%{box-shadow:0 0 10px var(--br),inset 0 0 5px var(--br)}100%{box-shadow:0 0 30px var(--bb),inset 0 0 15px var(--bb)}}
.cv{background:linear-gradient(90deg,#3c0000,#d00000)!important}
td:first-child,th{background:rgba(60,0,0,.85);color:var(--bb)!important}
button,.b{background:#1a0000!important;color:var(--bb)!important;border:1px solid var(--br)!important;border-radius:4px!important;box-shadow:0 0 10px rgba(208,0,0,.5)}`},
/* Apple Book originals */
{id:'b-glass',title:'Burgundy Glass',tags:['dark','glass','burgundy'],css:`body{background:linear-gradient(160deg,#4a1226,#12080d);padding:14px;border-radius:24px;color:#fbeff3}
.c,.profile-info{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,255,255,.18)!important;border-radius:20px!important;-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);color:#fbeff3!important;box-shadow:0 10px 30px rgba(0,0,0,.35)!important}
.heading,h2,h3{color:#ffb3c6!important;letter-spacing:.04em}
a{color:#ff9db7!important}
button,.b{background:#7a1d3d!important;color:#fff!important;border:1px solid #ff9db7!important}
.profile-pic img{border-radius:50%!important;box-shadow:0 0 0 3px #ff9db7,0 0 24px rgba(255,77,122,.5)}
.cv{background:linear-gradient(120deg,#ff4d7a,#7a1d3d)!important}`},
{id:'b-neon',title:'Neon Night',tags:['dark','neon','glow','mono'],css:`body{background:#05060f;padding:14px;color:#d9f6ff;font-family:ui-monospace,Menlo,Consolas,monospace}
.c,.profile-info{background:#0b0d1f!important;border:1px solid #00e5ff!important;border-radius:6px!important;box-shadow:0 0 14px rgba(0,229,255,.35),inset 0 0 18px rgba(0,229,255,.1)!important;color:#d9f6ff!important}
.heading,h2,h3{color:#ff3df2!important;text-shadow:0 0 10px rgba(255,61,242,.7);text-transform:uppercase;letter-spacing:.12em}
a{color:#00e5ff!important}
button,.b{background:#00e5ff!important;color:#07111b!important;border:1px solid #ff3df2!important}
.profile-pic img{border:2px solid #ff3df2;box-shadow:0 0 18px #ff3df2;border-radius:6px!important}
.cv{background:linear-gradient(90deg,#ff3df2,#00e5ff)!important}`},
{id:'b-paper',title:'Soft Paper',tags:['light','cute','warm','serif'],css:`body{background:#f7efe2;padding:14px;color:#3a2e22;font-family:Georgia,serif;border-radius:18px}
.c,.profile-info{background:#fffaf0!important;border:1px solid #d9c7a6!important;border-radius:14px!important;color:#3a2e22!important;box-shadow:3px 4px 0 #e5d6b8!important}
.heading,h2,h3{color:#8a4b2a!important;font-style:italic}
a{color:#a3552b!important}
button,.b{background:#8a4b2a!important;color:#fff!important;border:1px solid #d9c7a6!important}
.profile-pic img{border-radius:12px!important;border:4px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,.2);transform:rotate(-2deg)}
.cv{background:linear-gradient(120deg,#e8b07a,#f7d9b0)!important}`},
/* minimal */
mk('m-paper','Paper White',['minimal','light'],{bg:'#fafafa',txt:'#1a1a1a',card:'#fff',bd:'1px solid #e5e5e5',head:'#111',link:'#111',rad:6,font:'Helvetica,Arial,sans-serif',cv:'#e5e5e5',btn:['#111','#fff']}),
mk('m-ink','Mono Ink',['minimal','mono','light'],{bg:'#fff',txt:'#000',card:'#fff',bd:'2px solid #000',head:'#000',link:'#000',rad:0,font:'ui-monospace,Menlo,Consolas,monospace',sh:'4px 4px 0 #000',cv:'#000',btn:['#000','#fff'],pic:'border-radius:0!important;border:2px solid #000;filter:grayscale(1)',x:'a{text-decoration:underline}'}),
mk('m-mist','Soft Mist',['minimal','light','soft'],{bg:'linear-gradient(160deg,#f8f0f3,#fffafb)',txt:'#3c3038',card:'rgba(255,255,255,.82)',bd:'1px solid #e8d9e0',head:'#8f2947',link:'#8f2947',rad:18,cv:'linear-gradient(120deg,#d58da5,#ead6df)'}),
mk('m-sand','Sand',['minimal','light','warm'],{bg:'#f3ead9',txt:'#4a3b2a',card:'#fbf5e8',bd:'1px solid #e0d2b4',head:'#8a5a2b',link:'#8a5a2b',rad:12,font:'Georgia,serif',cv:'linear-gradient(120deg,#d9b98a,#f0dfc0)'}),
mk('m-dark','Dark Minimal',['minimal','dark'],{bg:'#0d0d0d',txt:'#e8e8e8',card:'#181818',bd:'1px solid #2a2a2a',head:'#fff',link:'#c4b8be',rad:10,cv:'#2a2a2a'}),
mk('m-mint','Mint Clean',['minimal','light','fresh'],{bg:'#effaf5',txt:'#17382c',card:'#fff',bd:'1px solid #cdeedd',head:'#1f9d6b',link:'#1f9d6b',rad:16,cv:'linear-gradient(120deg,#7fe0b4,#c9f3de)'}),
mk('m-lav','Lavender Light',['minimal','light','cute'],{bg:'#f4effd',txt:'#2e2347',card:'#fff',bd:'1px solid #e1d6f7',head:'#7a4fd6',link:'#7a4fd6',rad:18,cv:'linear-gradient(120deg,#b79cf2,#e5dbfb)'}),
/* aesthetic */
mk('a-midnight','Midnight Blue',['dark','glass','blue'],{bg:'linear-gradient(180deg,#0a1230,#05081a)',txt:'#dfe8ff',card:'rgba(255,255,255,.06)',bd:'1px solid rgba(120,150,255,.25)',head:'#8fb0ff',link:'#8fb0ff',rad:18,sh:'0 8px 30px rgba(0,0,40,.5)',cv:'linear-gradient(120deg,#3b5bdb,#0a1230)',alt:'#05081a'}),
mk('a-forest','Forest Night',['dark','green','calm'],{bg:'linear-gradient(#0e1f17,#08110c)',txt:'#dff3e6',card:'rgba(255,255,255,.05)',bd:'1px solid rgba(110,200,140,.25)',head:'#7be0a0',link:'#7be0a0',rad:16,cv:'linear-gradient(120deg,#2e8f5a,#0e1f17)',alt:'#08110c'}),
mk('a-sunset','Sunset Gradient',['glass','warm','gradient'],{bg:'linear-gradient(160deg,#ff9a5a,#d6457a 55%,#4b2a8a)',txt:'#fff',card:'rgba(255,255,255,.18)',bd:'1px solid rgba(255,255,255,.35)',head:'#fff',link:'#ffe9a8',rad:22,cv:'linear-gradient(120deg,#ffd36b,#ff6f91)',alt:'#7a1d3d',x:'.c,.profile-info{-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}'}),
mk('a-ocean','Ocean Glass',['glass','blue','fresh'],{bg:'linear-gradient(160deg,#0b5d8f,#07213f)',txt:'#eaf7ff',card:'rgba(255,255,255,.12)',bd:'1px solid rgba(255,255,255,.28)',head:'#9fe6ff',link:'#9fe6ff',rad:22,cv:'linear-gradient(120deg,#35c4f0,#0b5d8f)',alt:'#07213f',x:'.c,.profile-info{-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px)}'}),
mk('a-rose','Rose Quartz',['light','cute','pink'],{bg:'linear-gradient(160deg,#ffe3ec,#f7c6d8)',txt:'#5a2a3c',card:'rgba(255,255,255,.65)',bd:'1px solid #f1b4c8',head:'#c2467a',link:'#c2467a',rad:22,cv:'linear-gradient(120deg,#ff9ec0,#ffd3e2)'}),
mk('a-cherry','Cherry Soda',['dark','red','pop'],{bg:'#2a0a12',txt:'#ffe6ea',card:'#3b1018',bd:'2px solid #ff3d5a',head:'#ff7088',link:'#ff7088',rad:14,sh:'0 0 20px rgba(255,61,90,.27)',cv:'linear-gradient(120deg,#ff3d5a,#7a1030)',alt:'#2a0a12'}),
mk('a-lime','Cyber Lime',['dark','neon','mono'],{bg:'#0a0a0a',txt:'#eaffd0',card:'#121212',bd:'1px solid #b6ff2e',head:'#b6ff2e',link:'#b6ff2e',rad:4,font:'ui-monospace,Menlo,Consolas,monospace',sh:'0 0 14px rgba(182,255,46,.2)',cv:'linear-gradient(90deg,#b6ff2e,#0a0a0a)',alt:'#0a0a0a'}),
mk('a-vapor','Vaporwave',['retro','neon','gradient'],{bg:'linear-gradient(180deg,#2b0a4d,#ff4fa3 70%,#ffd36b)',txt:'#fff',card:'rgba(20,0,50,.55)',bd:'2px solid #7df9ff',head:'#7df9ff',link:'#ffd36b',rad:0,font:"'Trebuchet MS',sans-serif",sh:'6px 6px 0 #ff4fa3',cv:'linear-gradient(90deg,#7df9ff,#ff4fa3)',alt:'#2b0a4d'}),
mk('a-synth','Synthwave',['retro','neon','dark'],{bg:'linear-gradient(#10002b,#240046 60%,#3c096c)',txt:'#f3e8ff',card:'rgba(10,0,30,.7)',bd:'1px solid #ff2e97',head:'#ff2e97',link:'#00e5ff',rad:8,sh:'0 0 18px rgba(255,46,151,.4)',cv:'linear-gradient(90deg,#ff2e97,#00e5ff)',alt:'#10002b'}),
mk('a-matcha','Matcha',['light','calm','green'],{bg:'#e9efdd',txt:'#33402a',card:'#f6f9ee',bd:'1px solid #c7d4ad',head:'#5e7a3a',link:'#5e7a3a',rad:20,cv:'linear-gradient(120deg,#a8c47a,#dfe9c7)'}),
mk('a-coffee','Coffee',['dark','warm','serif'],{bg:'#2b1d14',txt:'#f3e4d3',card:'#3a281c',bd:'1px solid #5a4030',head:'#e0a96d',link:'#e0a96d',rad:14,font:'Georgia,serif',cv:'linear-gradient(120deg,#8a5a35,#3a281c)',alt:'#2b1d14'}),
/* funny / retro */
mk('f-term','Terminal Green',['funny','retro','mono','dark'],{bg:'repeating-linear-gradient(0deg,rgba(0,255,70,.06) 0 2px,transparent 2px 4px),#000',txt:'#33ff66',card:'#001a06',bd:'1px solid #33ff66',head:'#33ff66',link:'#9dffb5',rad:0,font:'ui-monospace,Menlo,Consolas,monospace',cv:'linear-gradient(90deg,#001a06,#33ff66)',alt:'#000',x:'.heading::before,h2::before{content:"> "}'}),
mk('f-win98','Windows 98',['funny','retro','2000s'],{bg:'#008080',txt:'#000',card:'#c0c0c0',bd:'2px outset #fff',head:'#fff',link:'#0000ee',rad:0,font:'Tahoma,Verdana,sans-serif',cv:'linear-gradient(90deg,#000080,#1084d0)',btn:['#c0c0c0','#000'],hx:'background:linear-gradient(90deg,#000080,#1084d0);padding:3px 8px;font-size:14px',x:'button,.b{border:2px outset #fff!important}'}),
mk('f-comic','Comic Pop',['funny','pop','light'],{bg:'radial-gradient(#ffe14d 20%,transparent 21%) 0 0/16px 16px,#ffcf1f',txt:'#111',card:'#fff',bd:'3px solid #111',head:'#e8173a',link:'#e8173a',rad:14,font:"'Comic Sans MS','Chalkboard SE',cursive",sh:'5px 5px 0 #111',cv:'#e8173a',alt:'#fff',pic:'border-radius:50%!important;border:3px solid #111'}),
mk('f-bubble','Bubblegum',['funny','cute','pink'],{bg:'linear-gradient(160deg,#ffd1ec,#c9b6ff)',txt:'#5a2a6a',card:'rgba(255,255,255,.7)',bd:'3px dotted #ff7ac6',head:'#ff4fa3',link:'#8a4bff',rad:28,font:"'Comic Sans MS',cursive",cv:'linear-gradient(120deg,#ff7ac6,#b79cf2)'}),
mk('f-pizza','Pizza Party',['funny','warm','light'],{bg:'repeating-linear-gradient(45deg,#fff3d6 0 14px,#ffe2a8 14px 28px)',txt:'#5a1f0e',card:'#fff',bd:'3px dashed #d2342a',head:'#d2342a',link:'#2e7d32',rad:16,cv:'linear-gradient(90deg,#d2342a,#f2a33a)',x:'.heading::before,h2::before{content:"🍕 "}'}),
mk('f-cat','Cat Mode',['funny','cute','dark'],{bg:'#1c1824',txt:'#f2ecff',card:'#2a2336',bd:'2px solid #b59cff',head:'#d9c9ff',link:'#ffb3d9',rad:24,cv:'linear-gradient(120deg,#b59cff,#ffb3d9)',alt:'#1c1824',x:'.heading::before,h2::before{content:"🐾 "}'}),
mk('f-banana','Banana',['funny','light','yellow'],{bg:'#fff3a8',txt:'#4a3b00',card:'#fffbe0',bd:'3px solid #f2c200',head:'#b38600',link:'#b38600',rad:30,cv:'linear-gradient(120deg,#f2c200,#fff3a8)',x:'.heading::before,h2::before{content:"🍌 "}'}),
mk('f-ghost','Ghost Mode',['funny','dark','spooky'],{bg:'#0b0e14',txt:'#cfd8e8',card:'rgba(255,255,255,.04)',bd:'1px dashed #77717b',head:'#c3b8c1',link:'#c3b8c1',rad:20,cv:'linear-gradient(120deg,#39343f,#0b0e14)',alt:'#0b0e14',pic:'border-radius:50%!important;opacity:.85;filter:grayscale(1) blur(.4px)',x:'.heading::after,h2::after{content:" 👻"}'}),
mk('f-drama','Drama Queen',['funny','dark','serif'],{bg:'linear-gradient(#3a0010,#120005)',txt:'#fff0e0',card:'rgba(0,0,0,.45)',bd:'2px double #ffcc66',head:'#ffcc66',link:'#ffcc66',rad:6,font:'Georgia,serif',cv:'linear-gradient(90deg,#ffcc66,#7a1030)',alt:'#120005',hx:'font-style:italic;text-transform:uppercase;letter-spacing:.2em'})
];
function tileCss(svg,w,h,dur,id,sel){return (sel||'body::before')+'{content:"";position:fixed;inset:0;pointer-events:none;background-image:url("data:image/svg+xml;utf8,'+svg+'");background-size:'+w+'px '+h+'px;animation:'+id+' '+dur+'s linear infinite}@keyframes '+id+'{to{background-position:0 '+h+'px}}'}
var STAR="M10 1l2.6 5.6 6.1.7-4.5 4.2 1.2 6L10 14.5 4.6 17.5l1.2-6L1.3 7.3l6.1-.7z";
function stars(cols){return "<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>"+[[20,30,1.1],[130,10,.8],[190,90,1.3],[60,120,.9],[150,170,1],[15,200,.7],[100,70,.6]].map(function(s,i){return "<path d='"+STAR+"' transform='translate("+s[0]+","+s[1]+") scale("+s[2]+")' fill='"+cols[i%cols.length]+"' opacity='.75'/>"}).join('')+"</svg>"}
function dotTile(col,n){var o="<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'>";for(var i=0;i<n;i++){o+="<circle cx='"+((i*97)%300)+"' cy='"+((i*61)%300)+"' r='"+(1.5+(i%3))+"' fill='"+col+"' opacity='"+(.5+(i%4)*.12)+"'/>"}return o+"</svg>"}
var BUBS="url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><defs><radialGradient id='g' cx='35%25' cy='30%25' r='70%25'><stop offset='0%25' stop-color='rgba(255,255,255,0.95)'/><stop offset='20%25' stop-color='rgba(255,255,255,0.05)'/><stop offset='70%25' stop-color='rgba(180,230,255,0.1)'/><stop offset='100%25' stop-color='rgba(120,200,255,0.8)'/></radialGradient></defs><circle cx='50' cy='50' r='48' fill='url(%23g)' stroke='rgba(255,255,255,0.85)' stroke-width='0.7'/><ellipse cx='34' cy='28' rx='9' ry='5' fill='white' opacity='0.9' transform='rotate(-25 34 28)'/></svg>\")";
var WINBTN="url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 96 22'><defs><linearGradient id='b' x1='0' y1='0' x2='0' y2='1'><stop offset='0%25' stop-color='%23f9fcff'/><stop offset='50%25' stop-color='%23b9d6ec'/><stop offset='100%25' stop-color='%23e2f0fa'/></linearGradient><linearGradient id='c' x1='0' y1='0' x2='0' y2='1'><stop offset='0%25' stop-color='%23fcd4d4'/><stop offset='50%25' stop-color='%23ce2b2b'/><stop offset='100%25' stop-color='%23eb6e6e'/></linearGradient></defs><rect x='1' y='1' width='26' height='20' rx='4' fill='url(%23b)' stroke='%2384b0d0'/><rect x='9' y='14' width='10' height='2' fill='white'/><rect x='33' y='1' width='26' height='20' rx='4' fill='url(%23b)' stroke='%2384b0d0'/><rect x='40' y='7' width='12' height='9' fill='none' stroke='white' stroke-width='1.5'/><rect x='65' y='1' width='30' height='20' rx='4' fill='url(%23c)' stroke='%23a32a2a'/><path d='M73 7L83 17M83 7L73 17' stroke='white' stroke-width='2' stroke-linecap='round'/></svg>\")";
var HEART="M30 54C-8 24 14-6 30 14 46-6 68 24 30 54Z";
var NEW_BUILT=[
{id:'x-aero',title:'Frutiger Aero (Win7 windows)',tags:['retro','2000s','glass','blue'],css:`:root{--deep:#0a3b52;--win7:#7eb4d6}
body{background:linear-gradient(180deg,#dff4ff 0%,#9fdcf5 40%,#4aa9cf 70%,#1d6f92 100%);color:var(--deep);font-family:Tahoma,Verdana,sans-serif;padding:14px}
body::after{content:"";position:fixed;left:0;right:0;top:100%;height:100%;pointer-events:none;background-image:${BUBS},${BUBS},${BUBS},${BUBS},${BUBS},${BUBS};background-position:10% 15%,28% 55%,45% 30%,62% 75%,78% 40%,92% 85%;background-size:40px 40px,56px 56px,30px 30px,50px 50px,44px 44px,60px 60px;background-repeat:no-repeat;animation:faBub 24s linear infinite}
@keyframes faBub{to{transform:translateY(-200%)}}
main{background:linear-gradient(180deg,rgba(255,255,255,.55),rgba(255,255,255,.28));border:1px solid rgba(255,255,255,.85);border-radius:18px;padding:12px;box-shadow:inset 0 1px 0 rgba(255,255,255,.95),0 14px 30px rgba(0,60,90,.28);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.c,.profile-info{background:linear-gradient(180deg,rgba(255,255,255,.78),rgba(255,255,255,.45))!important;border:1px solid var(--win7)!important;border-radius:12px!important;color:var(--deep)!important;box-shadow:inset 0 1px 0 #fff,0 6px 16px rgba(0,60,90,.2)!important}
h3.heading{background:linear-gradient(180deg,#eafcff 0%,#a9e6ff 45%,#3aa8d1 100%)!important;color:#073a4f!important;border:1px solid var(--win7);border-radius:10px 10px 0 0;margin:-14px -16px 10px!important;padding:6px 84px 6px 12px!important;position:relative;text-shadow:0 1px 0 rgba(255,255,255,.8);font-size:14px}
h3.heading::after{content:"";position:absolute;right:6px;top:50%;transform:translateY(-50%);width:62px;height:15px;background:${WINBTN} no-repeat center/contain}
h2{color:#073a4f!important;text-shadow:0 1px 0 #fff}
a{color:#005a8a!important;font-weight:bold;text-decoration:underline}
a:hover{color:#ff6600!important;text-decoration:none}
.profile-pic img{border-radius:50%!important;border:3px solid #fff;box-shadow:0 0 0 7px rgba(190,230,255,.55),0 10px 22px rgba(0,60,90,.35);animation:faFloat 3.5s ease-in-out infinite}
@keyframes faFloat{50%{transform:translateY(-6px) rotate(-2deg)}}
.cv{background:linear-gradient(180deg,#cdeeff 0%,#79c7e6 55%,#2f93bb 100%)!important}
td:first-child,th{background:linear-gradient(180deg,rgba(255,255,255,.7),rgba(190,235,255,.5));color:#073a4f!important;font-weight:bold}
button,.b{background:linear-gradient(180deg,#eaffff 0%,#9fe4ff 45%,#3fb6e0 55%,#1f8db8 100%)!important;color:#053a4d!important;border:1px solid rgba(255,255,255,.9)!important;border-radius:999px!important;box-shadow:inset 0 1px 0 #fff,0 5px 12px rgba(0,90,130,.28)!important;font-weight:bold}`},
{id:'x-adidas',title:'Adidas Black (3 stripes)',tags:['dark','sport','mono','retro'],css:`body{background:#050505 linear-gradient(90deg,transparent 0 72%,#fff 72% 73.2%,transparent 73.2% 74.4%,#fff 74.4% 75.6%,transparent 75.6% 76.8%,#fff 76.8% 78%,transparent 78% 100%);color:#fff;font-family:Tahoma,Verdana,Arial,sans-serif;padding:14px}
body::before{content:"";position:fixed;left:6px;top:6px;width:90px;height:76px;opacity:.85;filter:drop-shadow(0 0 9px rgba(255,255,255,.65));background:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 90 76'><path fill='white' d='M14 70L28 70L34 44L20 44ZM36 70L50 70L62 28L48 28ZM58 70L72 70L90 4L76 4Z'/></svg>") no-repeat center/contain;animation:dvdX 12s linear infinite alternate,dvdY 9.2s linear infinite alternate}
@keyframes dvdX{to{left:calc(100% - 96px)}}
@keyframes dvdY{to{top:calc(100% - 86px)}}
.c,.profile-info{position:relative;background:linear-gradient(180deg,rgba(48,48,48,.9) 0%,rgba(16,16,16,.93) 48%,rgba(4,4,4,.96) 52%,rgba(22,22,22,.93) 100%)!important;border:1px solid rgba(255,255,255,.34)!important;border-radius:10px!important;color:#fff!important;box-shadow:0 0 12px rgba(255,255,255,.25),inset 0 1px 1px rgba(255,255,255,.6),inset 0 -3px 6px rgba(0,0,0,.95)!important;text-shadow:0 1px 3px rgba(0,0,0,.95)}
.c::after{content:"///ADIDAS///";position:absolute;top:8px;right:11px;font:800 9px 'Arial Black',Tahoma,sans-serif;letter-spacing:1px;color:rgba(255,255,255,.72);pointer-events:none}
.heading,h2,h3{color:#fff!important;letter-spacing:.06em}
h3.heading{background:linear-gradient(180deg,#424242 0%,#1d1d1d 50%,#070707 51%,#1b1b1b 100%);border:1px solid rgba(255,255,255,.28);border-radius:7px;padding:6px 10px;box-shadow:0 0 8px rgba(255,255,255,.22),inset 0 1px 0 rgba(255,255,255,.65)}
a{color:#fff!important}a:hover{color:#e5e5e5!important;text-decoration:underline;text-shadow:0 0 8px rgba(255,255,255,.85)}
.profile-pic img{border-radius:50%!important;aspect-ratio:1/1;object-fit:cover;border:2px solid rgba(255,255,255,.9)!important;box-shadow:0 0 16px rgba(255,255,255,.5);animation:spinAvatar 16s linear infinite}
@keyframes spinAvatar{to{transform:rotate(360deg)}}
.cv{background:linear-gradient(180deg,#343434,#040404 52%,#1c1c1c)!important;border-bottom:1px solid rgba(255,255,255,.4)}
td{background:rgba(12,12,12,.72);border:1px solid rgba(255,255,255,.14);border-radius:5px}
button,.b,input{background:linear-gradient(180deg,#303030,#0d0d0d)!important;color:#fff!important;border:1px solid rgba(255,255,255,.4)!important;border-radius:6px!important;box-shadow:0 0 8px rgba(255,255,255,.2)!important}`},
{id:'x-hack',title:'Hacker Red Glitch',tags:['dark','red','retro','mono','glitch'],css:`body{background:#070707;color:#c9b8a8;font-family:"Courier New","Lucida Console",monospace;font-size:13px;letter-spacing:.5px;padding:14px}
body::before{content:"";position:fixed;inset:0;pointer-events:none;opacity:.2;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/></filter><rect width='200' height='200' filter='url(%23n)'/></svg>")}
body::after{content:"";position:fixed;inset:0;pointer-events:none;background:repeating-linear-gradient(0deg,rgba(0,0,0,.35) 0,rgba(0,0,0,.35) 1px,transparent 1px,transparent 3px)}
.c,.profile-info{background:#0a0a0a repeating-linear-gradient(0deg,rgba(0,0,0,.35) 0 1px,transparent 1px 3px)!important;border:1px solid #5a0a0a!important;border-radius:0!important;box-shadow:none!important;color:#c9b8a8!important}
.heading,h2,h3{background:#1a0000!important;color:#d10000!important;border-bottom:2px solid #7a0000!important;text-transform:lowercase;letter-spacing:3px;padding:4px 8px!important;text-shadow:2px 0 #440000,-2px 0 #330000}
h2{animation:glitch 3s infinite steps(1)}
h2::after{content:"_";color:#d10000;animation:blink 1s infinite steps(1)}
a{color:#ff2a2a!important;text-decoration:none}
a:hover{color:#0d0d0d!important;background:#d10000;animation:glitch .4s infinite steps(1)}
.profile-pic img{filter:grayscale(.85) contrast(1.3) brightness(.8) sepia(.25);image-rendering:pixelated;border:1px solid #5a0a0a!important;border-radius:0!important}
.profile-pic img:hover{filter:grayscale(0) contrast(1.4) saturate(2) hue-rotate(-20deg)}
.cv{background:linear-gradient(180deg,#b30000 0%,#5a0000 55%,#2a0000 100%)!important;border-bottom:1px solid #ff2a2a}
td:first-child,th{background:#130000;color:#a08c7c!important}
button,.b,input,textarea{background:#2a0000!important;color:#d10000!important;border:1px solid #7a0000!important;border-radius:0!important;font-family:inherit}
button:hover,.b:hover{background:#d10000!important;color:#000!important}
::selection{background:#d10000;color:#000}
@keyframes glitch{0%,92%{transform:translate(0)}94%{transform:translate(-2px,1px);text-shadow:3px 0 #f00,-3px 0 #0ff}96%{transform:translate(2px,-1px)}98%{transform:translate(-1px,0);text-shadow:-3px 0 #f00}100%{transform:translate(0)}}
@keyframes blink{50%{opacity:0}}`},
{id:'p-mist',title:'Pastel Mist Stars',tags:['light','cute','stars','animated','glass'],css:`body{background:linear-gradient(180deg,#f8f0f3,#eadfe8 60%,#d8c9d7);color:#3c3038;font-family:Arial,Helvetica,sans-serif;padding:14px}
${tileCss(stars(['%23f7a8d8','%23d8a8c0','%23c8f7a8','%23f7d8a8','%23c8a8f7']),240,240,26,'starsFall')}
.c,.profile-info{background:rgba(255,255,255,.5)!important;border:2px solid #fff!important;border-radius:14px!important;color:#3c3038!important;box-shadow:0 6px 18px rgba(92,40,62,.16)!important;-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);text-shadow:0 1px 0 rgba(255,255,255,.9)}
h3.heading{background:#8f7d89;color:#fff!important;text-align:center;border-radius:12px 12px 0 0;margin:-14px -16px 10px!important;padding:5px!important;text-shadow:0 1px 2px rgba(0,0,0,.4)}
h2{color:#3c3038!important;text-shadow:0 1px 0 #fff}
a{color:#8f2947!important;font-weight:bold}
.profile-pic img{border-radius:50%!important;border:3px solid #fff;box-shadow:0 4px 12px rgba(92,40,62,.22)}
.tgfa img,.tgfa svg{clip-path:path('${HEART}');width:60px!important;height:60px!important;border-radius:0!important;margin:0 auto}
.cv{background:linear-gradient(120deg,#f7a8d8,#c8a8d8)!important}
button,.b{background:#8f7d89!important;color:#fff!important;border:0!important;border-radius:14px!important}`},
{id:'p-starry',title:'Starry Night',tags:['dark','stars','animated','calm'],css:`body{background:linear-gradient(180deg,#05071a,#0d1b4a 70%,#1b2d6b);color:#e6ecff;padding:14px}
${tileCss(stars(['%23ffffff','%23ffe9a8','%23b8c8ff']),240,240,40,'twinkFall')}
.c,.profile-info{background:rgba(10,18,50,.6)!important;border:1px solid rgba(150,170,255,.3)!important;border-radius:18px!important;color:#e6ecff!important;box-shadow:0 8px 30px rgba(0,0,30,.5)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.heading,h2,h3{color:#ffe9a8!important}a{color:#9fb6ff!important}
.profile-pic img{border-radius:50%!important;box-shadow:0 0 0 3px #ffe9a8,0 0 24px rgba(255,233,168,.6)}
.cv{background:linear-gradient(120deg,#1b2d6b,#05071a)!important}`},
{id:'p-snow',title:'Snowfall',tags:['dark','animated','calm','winter'],css:`body{background:linear-gradient(180deg,#0b1b33,#1c3a63);color:#eaf4ff;padding:14px}
${tileCss(dotTile('white',26),300,300,14,'snowFall')}
.c,.profile-info{background:rgba(255,255,255,.1)!important;border:1px solid rgba(255,255,255,.3)!important;border-radius:20px!important;color:#eaf4ff!important;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px)}
.heading,h2,h3{color:#bfe3ff!important}a{color:#8fd0ff!important}
.profile-pic img{border-radius:50%!important;border:3px solid #fff;box-shadow:0 0 20px rgba(160,210,255,.7)}
.cv{background:linear-gradient(120deg,#5fa8e8,#1c3a63)!important}`},
{id:'p-sakura',title:'Sakura Petals',tags:['light','cute','pink','animated'],css:`body{background:linear-gradient(180deg,#fff0f5,#ffd6e5);color:#5a2a3c;padding:14px}
${tileCss("<svg xmlns='http://www.w3.org/2000/svg' width='260' height='260'>"+[[30,40,-20],[150,20,30],[220,120,10],[80,150,-40],[170,210,50]].map(function(s){return "<ellipse cx='"+s[0]+"' cy='"+s[1]+"' rx='7' ry='4' fill='%23ff9ec0' opacity='.7' transform='rotate("+s[2]+" "+s[0]+" "+s[1]+")'/>"}).join('')+"</svg>",260,260,16,'sakuraFall')}
.c,.profile-info{background:rgba(255,255,255,.7)!important;border:1px solid #ffb6cf!important;border-radius:22px!important;color:#5a2a3c!important;box-shadow:0 8px 20px rgba(220,100,150,.2)!important}
.heading,h2,h3{color:#d6457a!important}a{color:#c2467a!important}
.profile-pic img{border-radius:50%!important;border:4px solid #fff;box-shadow:0 0 0 3px #ffb6cf}
.cv{background:linear-gradient(120deg,#ff9ec0,#ffd6e5)!important}`},
{id:'p-bubbles',title:'Aqua Bubbles',tags:['light','fresh','animated','blue'],css:`body{background:linear-gradient(180deg,#bdf0ff,#4fb3e0 70%,#1e7fb0);color:#07344a;padding:14px}
body::after{content:"";position:fixed;left:0;right:0;top:100%;height:100%;pointer-events:none;background-image:${BUBS},${BUBS},${BUBS},${BUBS},${BUBS};background-position:8% 20%,30% 60%,52% 35%,74% 80%,92% 45%;background-size:46px 46px,64px 64px,34px 34px,54px 54px,40px 40px;background-repeat:no-repeat;animation:bubRise 18s linear infinite}
@keyframes bubRise{to{transform:translateY(-200%)}}
.c,.profile-info{background:rgba(255,255,255,.55)!important;border:1px solid rgba(255,255,255,.9)!important;border-radius:22px!important;color:#07344a!important;box-shadow:inset 0 1px 0 #fff,0 10px 26px rgba(0,70,110,.25)!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.heading,h2,h3{color:#0a5f80!important}a{color:#0a5f80!important;font-weight:bold}
.profile-pic img{border-radius:50%!important;border:3px solid #fff;box-shadow:0 0 0 8px rgba(255,255,255,.4)}
.cv{background:linear-gradient(120deg,#35c4f0,#bdf0ff)!important}`},
{id:'p-hearts',title:'Falling Hearts',tags:['dark','cute','pink','animated'],css:`body{background:linear-gradient(180deg,#2a0a1c,#5a1636);color:#ffe6f0;padding:14px}
${tileCss("<svg xmlns='http://www.w3.org/2000/svg' width='240' height='240'>"+[[30,30,.7],[150,60,1],[90,150,.6],[200,190,.8],[40,200,.9]].map(function(s){return "<path d='M10 18C-4 8 3-2 10 4 17-2 24 8 10 18Z' transform='translate("+s[0]+","+s[1]+") scale("+s[2]+")' fill='%23ff6fa5' opacity='.6'/>"}).join('')+"</svg>",240,240,18,'heartFall')}
.c,.profile-info{background:rgba(255,255,255,.08)!important;border:1px solid rgba(255,140,180,.4)!important;border-radius:22px!important;color:#ffe6f0!important;-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px)}
.heading,h2,h3{color:#ff8fb8!important}a{color:#ffb3d0!important}
.profile-pic img{border-radius:50%!important;border:3px solid #ff6fa5;box-shadow:0 0 22px rgba(255,111,165,.6)}
.cv{background:linear-gradient(120deg,#ff6fa5,#5a1636)!important}`}
];
BUILT=BUILT.concat(NEW_BUILT);
window.ABTG_BUILTIN_LAYOUTS=Object.freeze(BUILT.slice());
})();
