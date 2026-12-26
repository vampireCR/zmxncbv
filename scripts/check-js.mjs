import { readdir, readFile, writeFile, rm } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
const root = new URL('../', import.meta.url).pathname;
const skip = new Set(['node_modules','.git','.netlify','dist']);
const files=[];
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){if(skip.has(e.name))continue;const p=join(dir,e.name);if(e.isDirectory())await walk(p);else if(['.js','.mjs'].includes(extname(e.name)))files.push(p)}}
await walk(root);
for(const file of files) execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
const html=await readFile(join(root,'index.html'),'utf8');
const matches=[...html.matchAll(/<script\b(?![^>]*\bsrc\s*=)[^>]*>([\s\S]*?)<\/script\s*>/gi)];
const temps=[];
try {
  for(let i=0;i<matches.length;i++){
    const file=join(tmpdir(),`applebook-inline-${process.pid}-${i}.js`);temps.push(file);
    await writeFile(file,matches[i][1]);execFileSync(process.execPath,['--check',file],{stdio:'inherit'});
  }
} finally { await Promise.all(temps.map(f=>rm(f,{force:true}))); }
console.log(`Syntax check passed: ${files.length} JS modules + ${matches.length} inline script blocks.`);
