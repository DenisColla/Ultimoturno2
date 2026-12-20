#!/usr/bin/env node
/* Start the Cloudflare relay on workerd (wrangler dev) on loopback, like
 * `python3 -u relay/server.py`: prints "Relay pronto sulla porta N" once
 * /healthz answers, forwards SIGTERM/SIGINT and stops the whole tree.
 *   PORT=0              free port (default 0)
 *   RELAY_TIME_SCALE    multiplies every relay timeout (0.001-1, tests only)
 *   RELAY_SOFT_LIMIT    daily request threshold for new rooms (tests only)
 *   RELAY_FORCE_QUOTA=1 the Worker answers every upgrade with the quota error
 *   RELAY_TEST_HOOKS=1  /__stats and X-Test-Peer (tests only, never deployed)
 *   RELAY_COPY=1        run from a temporary copy of src/ (prints its path), so
 *                       a test can edit it and make wrangler restart the object
 * Every start uses a fresh, temporary Durable Object storage. */
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const net = require('node:net');
const path = require('node:path');
const { spawn } = require('node:child_process');

const dir = path.resolve(__dirname, '..');
const cli = path.join(dir, 'node_modules', 'wrangler', 'bin', 'wrangler.js');
if (!fs.existsSync(cli)) {
  process.stderr.write('Esegui npm ci in relay-cf (manca relay-cf/node_modules).\n');
  process.exit(1);
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once('error', reject);
    s.listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

let child = null, state = null, stopping = false;
function cleanup() {
  if (child && child.exitCode === null && child.signalCode === null) {
    try { process.kill(-child.pid, 'SIGTERM'); } catch (_) { try { child.kill('SIGTERM'); } catch (_) {} }
    const pid = child.pid;
    setTimeout(() => { try { process.kill(-pid, 'SIGKILL'); } catch (_) {} }, 3000).unref();
  }
  if (state) {
    try { fs.rmSync(state, { recursive: true, force: true }); } catch (_) {}
    state = null;
  }
}
function stop(code) {
  if (stopping) return;
  stopping = true;
  cleanup();
  setTimeout(() => process.exit(code), 300).unref();
}
process.on('SIGTERM', () => stop(0));
process.on('SIGINT', () => stop(0));
process.on('exit', cleanup);

async function main() {
  const wanted = Number(process.env.PORT || 0);
  const port = Number.isInteger(wanted) && wanted > 0 ? wanted : await freePort();
  state = fs.mkdtempSync(path.join(os.tmpdir(), 'ut-relay-cf-'));
  let cwd = dir;
  if (process.env.RELAY_COPY === '1') {
    cwd = path.join(state, 'app');
    fs.cpSync(path.join(dir, 'src'), path.join(cwd, 'src'), { recursive: true });
    fs.copyFileSync(path.join(dir, 'wrangler.jsonc'), path.join(cwd, 'wrangler.jsonc'));
    process.stdout.write('Copia in ' + cwd + '\n');
  }
  const args = [cli, 'dev', '--ip', '127.0.0.1', '--port', String(port), '--inspector-port', '0',
    '--persist-to', path.join(state, 'storage'), '--log-level', 'error', '--show-interactive-dev-session=false'];
  const vars = [];
  const scale = Number(process.env.RELAY_TIME_SCALE);
  if (scale > 0) vars.push('TIME_SCALE:' + Math.min(1, Math.max(0.001, scale)));
  if (Number(process.env.RELAY_SOFT_LIMIT) > 0) vars.push('SOFT_DAILY_LIMIT:' + Number(process.env.RELAY_SOFT_LIMIT));
  if (process.env.RELAY_FORCE_QUOTA === '1') vars.push('TEST_FORCE_QUOTA:1');
  if (process.env.RELAY_TEST_HOOKS === '1') vars.push('TEST_HOOKS:1');
  for (const v of vars) args.push('--var', v);
  child = spawn(process.execPath, args, {
    cwd, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, WRANGLER_SEND_METRICS: 'false', CI: '1', NO_COLOR: '1', FORCE_COLOR: '0' },
  });
  let log = '';
  const keep = d => { log = (log + d).slice(-4000); };
  child.stdout.on('data', keep);
  child.stderr.on('data', d => {
    keep(d);
    // Real errors only: version and telemetry checks may be blocked offline.
    const s = String(d);
    if (/error/i.test(s) && !/workers\.cloudflare\.com|fetch failed|undici|Request\.cf|cancelled/i.test(s)) process.stderr.write(s);
  });
  child.on('exit', (code, signal) => {
    if (!stopping) {
      process.stderr.write('wrangler dev terminato (' + (signal || code) + ')\n' + log.slice(-1500) + '\n');
      stop(code || 1);
    }
  });
  const deadline = Date.now() + 60000;
  for (;;) {
    if (stopping) return;
    try {
      const res = await fetch('http://127.0.0.1:' + port + '/healthz', { signal: AbortSignal.timeout(1000) });
      if (res.ok && (await res.text()) === 'ok\n') break;
    } catch (_) {}
    if (Date.now() > deadline) {
      process.stderr.write('wrangler dev non risponde su /healthz\n' + log.slice(-1500) + '\n');
      return stop(1);
    }
    await new Promise(r => setTimeout(r, 100));
  }
  process.stdout.write('Relay pronto sulla porta ' + port + '\n');
  // If the parent test dies without signalling, do not leave workerd behind.
  const parent = process.ppid;
  setInterval(() => { if (process.ppid !== parent) stop(0); }, 1000);
}
main().catch(e => {
  process.stderr.write(String((e && e.stack) || e) + '\n');
  stop(1);
});
