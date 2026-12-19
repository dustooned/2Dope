// Regression: a tab opened before a deployment must still load its lazy panel afterwards.
// Uses the real worker template, disposable browser storage and a tiny changing static site.
// Usage: node scripts/update-check.mjs (Chrome, or set CHROME).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const template = readFileSync(new URL('./sw-template.js', import.meta.url), 'utf8');
let version = 'A';
const server = createServer((req, res) => {
  const path = new URL(req.url, 'http://x').pathname;
  const files = ['./', 'index.html', `assets/panel-${version}.js`, `assets/dependency-${version}.js`];
  if (version === 'broken') files.push('assets/missing.js');
  let body;
  let type = 'text/javascript';
  if (path === '/sw.js') body = template.replace('__VERSION__', version).replace('__FILES__', JSON.stringify(files));
  else if (path === '/' || path === '/index.html') { body = `<!doctype html><title>Build ${version}</title><h1>Build ${version}</h1>`; type = 'text/html'; }
  else if (path === `/assets/panel-${version}.js`) body = `export { version } from './dependency-${version}.js';`;
  else if (path === `/assets/dependency-${version}.js`) body = `export const version = '${version}';`;
  else { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(body);
});
const sockets = new Set();
server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/`;
const chromePath = process.env.CHROME ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : process.platform === 'darwin' ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : 'google-chrome');
const profile = mkdtempSync(join(tmpdir(), '2dope-update-'));
const chrome = spawn(chromePath, ['--headless=new', '--disable-gpu', `--user-data-dir=${profile}`, '--remote-debugging-port=0', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const checks = [];
const check = (name, ok, detail = '') => { checks.push(ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` (${detail})` : ''}`); };
let ws;
try {
  let ready = false;
  let port;
  for (let i = 0; i < 100 && !ready; i++) {
    try {
      port = Number(readFileSync(join(profile, 'DevToolsActivePort'), 'utf8').split('\n')[0]);
      ready = (await fetch(`http://127.0.0.1:${port}/json/version`)).ok;
    } catch { await sleep(200); }
  }
  if (!ready) throw new Error('Chrome did not start; set CHROME to its path.');
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.addEventListener('open', r); ws.addEventListener('error', j); });
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); pending.get(d.id)?.(d); pending.delete(d.id); });
  const send = (method, params = {}) => new Promise((r) => { pending.set(++id, r); ws.send(JSON.stringify({ id, method, params })); });
  const value = async (expression) => {
    const answer = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (answer.result?.exceptionDetails) throw new Error(answer.result.exceptionDetails.exception?.description ?? answer.result.exceptionDetails.text);
    return answer.result?.result?.value;
  };
  const until = async (expression) => { for (let i = 0; i < 120; i++) { if (await value(expression)) return true; await sleep(250); } return false; };
  await send('Page.navigate', { url: base });
  check('version A page opens', await until(`document.querySelector('h1')?.textContent === 'Build A'`));
  await value(`navigator.serviceWorker.register('sw.js'); caches.open('unrelated-cache')`);
  check('first worker controls page', await until(`navigator.serviceWorker.controller?.state === 'activated'`));
  await value(`window.changes = 0; navigator.serviceWorker.addEventListener('controllerchange', () => window.changes++)`);
  version = 'broken';
  await value(`navigator.serviceWorker.getRegistration().then(r => {
    r.addEventListener('updatefound', () => {
      const worker = r.installing;
      worker.addEventListener('statechange', () => { if (worker.state === 'redundant') window.installFailed = true; });
    });
    return r.update();
  })`);
  check('incomplete update fails installation', await until(`window.installFailed === true`));
  check('failed update leaves working worker in control', await value(`window.changes === 0 && navigator.serviceWorker.controller.state === 'activated'`));
  check('failed update does not leave an incomplete cache', await value(`caches.keys().then(k => !k.includes('2dope-broken'))`));
  version = 'B';
  await value(`navigator.serviceWorker.getRegistration().then(r => r.update())`);
  check('new worker takes over without reloading tab', await until(`window.changes >= 1 && navigator.serviceWorker.controller?.state === 'activated'`));
  check('tab still contains version A', await value(`document.querySelector('h1').textContent === 'Build A'`));
  const oldPanel = await value(`import('./assets/panel-A.js').then(m => m.version, e => e.message)`);
  check('old tab loads its never-opened panel and dependency', oldPanel === 'A', oldPanel);
  check('new navigation gets current HTML', await value(`fetch('./').then(r => r.text()).then(t => t.includes('Build B'))`));
  version = 'C';
  await value(`navigator.serviceWorker.getRegistration().then(r => r.update())`);
  check('another update activates', await until(`window.changes >= 2 && navigator.serviceWorker.controller?.state === 'activated'`));
  const keys = await value(`caches.keys()`);
  check('keeps only current and previous app caches', keys.filter(k => k.startsWith('2dope-')).sort().join(',') === '2dope-B,2dope-C', keys.join(', '));
  check('leaves unrelated caches alone', keys.includes('unrelated-cache'));
  check('does not fall back to old non-hashed resources', await value(`fetch('index.html').then(r => r.text()).then(t => t.includes('Build C'))`));
  await new Promise((r) => { server.close(r); sockets.forEach(s => s.destroy()); });
  check('server is unreachable', await value(`fetch('/__probe__').then(() => false, () => true)`));
  await send('Page.navigate', { url: base });
  check('latest version opens offline', await until(`document.querySelector('h1')?.textContent === 'Build C'`));
  const previousPanel = await value(`import('./assets/panel-B.js').then(m => m.version, e => e.message)`);
  check('previous panel and dependency remain available offline', previousPanel === 'B', previousPanel);
} catch (e) { check('run completed', false, String(e.message ?? e)); }
finally {
  ws?.close();
  chrome.kill();
  server.close();
  sockets.forEach(s => s.destroy());
  await sleep(500);
  try { rmSync(profile, { recursive: true, force: true }); } catch { /* Chrome may still hold its temporary profile. */ }
}
const failed = checks.filter(c => !c).length;
console.log(failed ? `\n${failed} of ${checks.length} checks failed` : `\nAll ${checks.length} checks passed`);
process.exitCode = failed ? 1 : 0;
