import { mkdir, readdir, copyFile, cp, rm } from 'node:fs/promises';
import { join } from 'node:path';
const root = new URL('../', import.meta.url).pathname;
const out = join(root, 'dist');
const files = [
  'index.html','styles.css','chronicle.css','manifest.webmanifest','sw.js','_headers',
  'cloud.js','applebook-chronicle.js','applebook-tg.js','applebook-tg-panels.js','applebook-tg-layouts-ui.js','applebook-tg-social.js','applebook-tg-shell.js','applebook-tg-css-scope.js','applebook-tg-icons.js','applebook-tg-layouts.js','applebook-tg-builtin-layouts.js','applebook-tg-blogs.js','applebook-tg-profile.js','applebook-tg-power.js','applebook-tg.css',
  'applebook-xss-guard.js','applebook-refinement.js','applebook-theme.js','applebook-upgrade.js',
  'applebook-delight.js','applebook-chat-polish.js','applebook-tools.js','applebook-winter.js','applebook-snow.js',
  'applebook-polish.js','applebook-polish.css','applebook-e2ee.js','applebook-virtual-list.js',
  'applebook-virtual-integration.js','applebook-push.js'
];
await rm(out,{recursive:true,force:true});
await mkdir(out,{recursive:true});
for (const file of files) await copyFile(join(root,file),join(out,file));
await cp(join(root,'assets'),join(out,'assets'),{recursive:true});
console.log(`Built ${files.length} static files and assets into dist/; backend, migrations and internal docs are excluded.`);
