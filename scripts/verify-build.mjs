import { readFile, access, readdir } from 'node:fs/promises';
import { join, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = new URL('../', import.meta.url).pathname;
const dist = join(root, 'dist');
const html = await readFile(join(dist, 'index.html'), 'utf8');
const sw = await readFile(join(dist, 'sw.js'), 'utf8');
const missing = [];
for (const [, attr] of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
  const raw = attr.split(/[?#]/)[0];
  if (!raw || /^(?:[a-z]+:|\/\/|#|data:)/i.test(raw)) continue;
  const target = join(dist, decodeURIComponent(raw.replace(/^\.\//, '')));
  try { await access(target); } catch { missing.push(raw); }
}
const coreMatch = sw.match(/const CORE=\[(.*?)\];/s);
if (!coreMatch) throw new Error('Service Worker CORE precache was not found.');
const precache = [...coreMatch[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
for (const asset of precache) {
  const target = join(dist, asset.replace(/^\.\//, ''));
  try { await access(target); } catch { missing.push('SW precache: ' + asset); }
}
if (!precache.includes('./applebook-tg-builtin-layouts.js')) missing.push('SW precache: ./applebook-tg-builtin-layouts.js');
if (precache.includes('./applebook-tg-layouts.js')) throw new Error('The large optional layout catalogue should load on demand, not in the initial precache.');
const tgCore = (await readFile(join(dist, 'applebook-tg.js'), 'utf8')) + (await readFile(join(root,'applebook-tg-layouts-ui.js'),'utf8'));
if (!tgCore.includes('ensureLayoutCatalogue') || !tgCore.includes('applebook-tg-layouts.js')) throw new Error('Lazy layout loader reference is missing.');
await access(join(dist, 'applebook-tg-layouts.js'));
if (!sw.includes('applebook-shell-v45')) throw new Error('Service Worker cache version is not v45.');
const composer = await readFile(join(dist, 'applebook-chat-polish.js'), 'utf8');
if (composer.includes('id=\"ab-e2ee-btn\"') || composer.includes('id=\"ab-push-btn\"')) throw new Error('The retired lock/push buttons must not return to the chat composer.');
if (!composer.includes('window.ABChatSettings=Object.freeze({configureE2EE,toggleBrowserPush})')) throw new Error('Moved privacy controls are missing.');
if (!tgCore.includes('rememberChatScroll') || !tgCore.includes('lastPostRouteKey')) throw new Error('Chat scroll preservation/route animation guard is missing.');
if (tgCore.includes('setTimeout(function(){mb.scrollTop=mb.scrollHeight},30)')) throw new Error('The unconditional delayed chat scroll reset has returned.');
if (html.includes('if(mb)mb.scrollTop=mb.scrollHeight')) throw new Error('The unconditional core chat scroll reset has returned.');
const virtualList = await readFile(join(dist, 'applebook-virtual-list.js'), 'utf8');
if (!virtualList.includes('viewportOffset') || !virtualList.includes('this.pendingAnchor')) throw new Error('Variable-height virtual-list anchoring is missing.');
if (missing.length) throw new Error('Missing build assets:\n' + [...new Set(missing)].join('\n'));
const files = await readdir(dist);
if (files.some(f => /^(?:SECURITY|CHANGELOG|DEPLOYMENT|IMPLEMENTATION|AUDIT)/i.test(f))) throw new Error('Internal documentation leaked into the publish directory.');
console.log(`Build verification passed: ${precache.length} precache entries, local document references resolved, ${files.length} top-level publish entries.`);
