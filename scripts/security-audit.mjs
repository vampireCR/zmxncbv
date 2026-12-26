import { readdir, readFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
const root = new URL('../', import.meta.url).pathname;
const skip = new Set(['node_modules','.git','.netlify','dist']);
const files=[];
async function walk(dir){for(const e of await readdir(dir,{withFileTypes:true})){if(skip.has(e.name))continue;const p=join(dir,e.name);if(e.isDirectory())await walk(p);else if(['.js','.mjs','.html'].includes(extname(e.name)))files.push(p)}}
await walk(root);
let inner=0,adjacent=0,outer=0,rangeFragments=0,docWrites=0,evals=0,serviceRoleClient=0,untrustedPropertySinks=0;
for(const file of files){const s=await readFile(file,'utf8');inner+=(s.match(/\.innerHTML\s*=/g)||[]).length;outer+=(s.match(/\.outerHTML\s*=/g)||[]).length;adjacent+=(s.match(/insertAdjacentHTML\s*\(/g)||[]).length;rangeFragments+=(s.match(/createContextualFragment\s*\(/g)||[]).length;docWrites+=(s.match(/document\.write(?:ln)?\s*\(/g)||[]).length;untrustedPropertySinks+=(s.match(/\.(?:href|src|action|formAction|poster|data)\s*=\s*[^'"`]/g)||[]).length;evals+=(s.match(/\beval\s*\(|new\s+Function\s*\(/g)||[]).length;if(!file.includes('/netlify/functions/')&&!file.endsWith('/scripts/security-audit.mjs')&&/SUPABASE_SERVICE_ROLE_KEY\s*=|service_role\s*[:=]/i.test(s))serviceRoleClient++;}
const functionMigration = await readFile(join(root,'supabase/migrations/202612260006_public_function_execute_allowlist.sql'),'utf8');
const functionAllowlistPresent = /revoke execute on all functions in schema public from public, anon, authenticated/i.test(functionMigration) && /grant execute on function %s to authenticated/i.test(functionMigration) && /grant execute on function %s to service_role/i.test(functionMigration);
console.log(JSON.stringify({scannedFiles:files.length,legacyInnerHTMLAssignments:inner,outerHTMLAssignments:outer,insertAdjacentHTMLCalls:adjacent,contextualFragmentCalls:rangeFragments,documentWriteCalls:docWrites,reflectedURLPropertyAssignments:untrustedPropertySinks,dynamicCodeExecutionSinks:evals,possibleServiceRoleReferencesOutsideServer:serviceRoleClient,publicFunctionAllowlistMigration:functionAllowlistPresent,mitigation:'applebook-xss-guard.js sanitizes HTML-string sinks and guards reflected URL properties/Attr APIs; source-level legacy templates remain and must be treated as trusted, escaped application templates.'},null,2));
if(evals||serviceRoleClient||!functionAllowlistPresent)process.exitCode=1;
