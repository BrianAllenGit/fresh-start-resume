// Checks that ?lang=es and ?lang=en pick the starting UI language and nothing is stored.
// Run (Docker only): see the "Verification" section of the PR, or:
//   docker run --rm --ipc=host --user "$(id -u):$(id -g)" -e HOME=/tmp -v "$PWD":/site -w /tmp mcr.microsoft.com/playwright:v1.49.1-noble \
//     sh -c 'npm i --silent --no-save --prefix /tmp/pw playwright-core@1.49.1 && NODE_PATH=/tmp/pw/node_modules node /site/tests/lang-param.mjs'
import { createRequire } from 'node:module'; import fs from 'node:fs'; import http from 'node:http'; import path from 'node:path';
const require = createRequire(import.meta.url); const { chromium } = require('playwright-core');
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..'); const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', webmanifest: 'application/manifest+json' };
const server = http.createServer((q, r) => { const p = new URL(q.url, 'http://x').pathname; const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': types[f.split('.').pop()] || 'text/plain' }); fs.createReadStream(f).pipe(r); }).listen(0);
const port = server.address().port; const exe = '/ms-playwright/' + fs.readdirSync('/ms-playwright').find(d => d.startsWith('chromium-')) + '/chrome-linux/chrome';
const b = await chromium.launch({ executablePath: exe, args: ['--no-sandbox'] }); let fail = 0;
const cases = [['', 'en'], ['?lang=en', 'en'], ['?lang=es', 'es'], ['?lang=ES', 'es'], ['?lang=fr', 'en'], ['?x=1&lang=es', 'es']];
for (const [qs, want] of cases) {
  const p = await b.newPage(); await p.goto(`http://localhost:${port}/${qs}`); await p.waitForTimeout(150);
  const got = await p.evaluate(() => ({ lang: document.documentElement.lang, pressed: document.getElementById('lang-es').getAttribute('aria-pressed'), ls: localStorage.length, ss: sessionStorage.length, ck: document.cookie }));
  const ok = got.lang === want && (got.pressed === 'true') === (want === 'es') && got.ls === 0 && got.ss === 0 && got.ck === '';
  if (!ok) fail++; console.log((ok ? 'PASS ' : 'FAIL ') + `?${qs.slice(1)} -> html lang=${got.lang}, nothing stored`); await p.close();
}
await b.close(); server.close(); console.log(fail ? `${fail} FAILED` : 'all passed'); process.exit(fail ? 1 : 0);
