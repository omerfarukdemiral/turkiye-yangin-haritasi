// Öz sınamaları sırayla çalıştırır: node araclar/sina.mjs 'hareket|1600|900' 'duzen&dokun|390|844' ...
// Her sınama için araclar/cek.mjs tek Chrome açar; sonuç satırları konsoldan okunur.
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const kok = join(dirname(fileURLToPath(import.meta.url)), '..');
const bitti = '(async()=>{const b=Date.now();while(!window.sinamaBitti&&Date.now()-b<110000)await new Promise(r=>setTimeout(r,300));return window.sinamaBitti?"bitti":"SÜRE DOLDU"})()';
for (const a of process.argv.slice(2)) {
  const [ad, en = 1600, boy = 900] = a.split('|');
  const c = spawnSync('node', ['araclar/cek.mjs', `-|sinama=${ad}|${en}|${boy}|1|${bitti}`], { cwd: kok, encoding: 'utf8', maxBuffer: 1 << 26 });
  console.log(`#### ${ad} ${en}x${boy}\n${c.stdout.split('\n').map(s => s.slice(0, 1200)).join('\n')}${c.stderr.slice(0, 600)}`);
}
