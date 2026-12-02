'use strict';

const assert = require('node:assert/strict');
const { execFile, spawn, spawnSync } = require('node:child_process');
const { cpSync, existsSync, lstatSync, mkdtempSync, rmSync } = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { promisify } = require('node:util');
const { setTimeout: delay } = require('node:timers/promises');

const HOST = '127.0.0.1';
const EMPTY = 'tests/leaderboard.public.test.mjs';
const POPULATED = 'tests/leaderboard.populated.test.mjs';
const OMIT = new Set(['node_modules', '.next', '.git', '.vercel', '.turbo', 'coverage']);
const FILMS = [
  { id: 'apex-fixture-1', title: 'Apex Fixture First Drop', creator_name: 'Fixture Creator One', upvotes: 24 },
  { id: 'apex-fixture-2', title: 'Apex Fixture Second Drop', creator_name: 'Fixture Creator Two', upvotes: 7 },
];
const execTest = promisify(execFile);

function listen(server) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, HOST, () => resolve(server.address().port));
  });
}

function close(server) {
  if (!server?.listening) return;
  return new Promise((resolve, reject) => {
    server.close(error => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

function localSupabase(getFilms) {
  return http.createServer((request, response) => {
    const origin = request.headers.origin;
    if (origin) response.setHeader('Access-Control-Allow-Origin', origin);
    response.setHeader('Access-Control-Allow-Headers', '*');
    response.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, OPTIONS');
    if (request.method === 'OPTIONS') {
      response.writeHead(204).end();
      return;
    }
    const url = new URL(request.url, `http://${HOST}`);
    const { pathname } = url;
    const restRead = pathname.startsWith('/rest/v1/') && ['GET', 'HEAD'].includes(request.method);
    response.writeHead(restRead ? 200 : 401, { 'Content-Type': 'application/json' });
    const rows = pathname === '/rest/v1/films' ? getFilms(url.searchParams.get('order')) : [];
    response.end(JSON.stringify(restRead ? rows : { message: 'No authenticated session' }));
  });
}

async function waitForNext(baseUrl, app) {
  const deadline = Date.now() + 105_000;
  while (Date.now() < deadline) {
    if (app.exitCode !== null || app.signalCode || !app.pid) throw new Error('Next.js exited before the test server was ready.');
    try {
      const response = await fetch(`${baseUrl}/leaderboard`, { redirect: 'manual', signal: AbortSignal.timeout(5_000) });
      await response.text();
      return;
    } catch {
      await delay(500);
    }
  }
  throw new Error('Next.js did not respond to /leaderboard within 105 seconds.');
}


async function runTest(project, file, env, expectedFailure) {
  let output;
  try {
    output = await execTest(process.execPath, ['--test', '--test-reporter=tap', file], {
      cwd: project, env, timeout: 65_000,
    });
  } catch (error) {
    const stdout = error.stdout || '';
    if (expectedFailure && error.code === 1 && /^# fail [1-9][0-9]*$/m.test(stdout) &&
        /ERR_ASSERTION/.test(stdout)) {
      console.log(`${expectedFailure}=PASS`);
      return;
    }
    process.stdout.write(stdout);
    process.stderr.write(error.stderr || '');
    throw error;
  }
  if (expectedFailure) throw new Error(`${file} did not reject the intentional failure fixture (${expectedFailure}).`);
  process.stdout.write(output.stdout);
}

async function stopNext(app) {
  if (!app?.pid || app.exitCode !== null || app.signalCode) return;
  const ended = new Promise(resolve => app.once('exit', resolve));
  if (process.platform === 'win32') {
    const killer = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'taskkill.exe');
    spawnSync(killer, ['/pid', String(app.pid), '/T', '/F'], { stdio: 'ignore', timeout: 10_000 });
    if (app.exitCode === null && !app.signalCode) app.kill();
  } else {
    try { process.kill(-app.pid, 'SIGTERM'); } catch (error) { if (error.code !== 'ESRCH') throw error; }
  }
  await Promise.race([ended, delay(5_000, undefined, { ref: false })]);
}

async function verify(source) {
  for (const file of ['package-lock.json', EMPTY, POPULATED]) {
    assert.ok(existsSync(path.join(source, file)), `Missing ${file} in Project Apex`);
  }
  const npm = process.env.npm_execpath;
  assert.ok(npm, 'Run this through npm run test:leaderboard.');

  const project = mkdtempSync(path.join(os.tmpdir(), 'apex-leaderboard-'));
  let fixture, redirect, app;
  try {
    cpSync(source, project, {
      recursive: true,
      filter: file => file === source || (
        !OMIT.has(path.basename(file)) && !/^\.env(?:\.|$)/i.test(path.basename(file)) &&
        !lstatSync(file).isSymbolicLink()
      ),
    });
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/supabase|stripe/i.test(key)));
    env.NEXT_TELEMETRY_DISABLED = '1';

    const install = spawnSync(process.execPath, [npm, 'ci', '--no-audit', '--no-fund'], {
      cwd: project, env, stdio: 'inherit', timeout: 240_000,
    });
    if (install.error) throw install.error;
    assert.equal(install.status, 0, 'npm ci failed in the Apex test copy');

    env.APEX_PLAYWRIGHT_URL = pathToFileURL(path.join(project, 'node_modules', 'playwright', 'index.mjs')).href;
    assert.ok(existsSync(path.join(project, 'node_modules', 'playwright', 'index.mjs')),
      'Install the Playwright development dependency before running the leaderboard suite.');

    let films = [];
    let reversed = false;
    fixture = localSupabase(order => (
      !reversed && order === 'upvotes.desc' ? films : [...films].reverse()
    ));
    env.NEXT_PUBLIC_SUPABASE_URL = `http://${HOST}:${await listen(fixture)}`;
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'apex-local-browser-test-key';
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    const probe = http.createServer();
    const port = await listen(probe);
    await close(probe);
    env.APEX_BASE_URL = `http://${HOST}:${port}`;
    app = spawn(process.execPath, [
      path.join(project, 'node_modules', 'next', 'dist', 'bin', 'next'),
      'dev', '--hostname', HOST, '--port', String(port),
    ], { cwd: project, env, stdio: 'inherit', detached: process.platform !== 'win32' });
    app.on('error', error => console.error(error.message));
    await waitForNext(env.APEX_BASE_URL, app);

    await runTest(project, EMPTY, env);
    films = FILMS;
    await runTest(project, POPULATED, env);

    redirect = http.createServer((request, response) => {
      if (request.url === '/leaderboard') {
        response.writeHead(302, { Location: '/login' }).end();
        return;
      }
      response.writeHead(200, { 'Content-Type': 'text/html' });
      response.end('<h1>TOP 50 MEDIA DROPS</h1><p>No media drops found on the leaderboard yet.</p>');
    });
    const redirectUrl = `http://${HOST}:${await listen(redirect)}`;
    await runTest(project, EMPTY, { ...env, APEX_BASE_URL: redirectUrl }, 'APEX_REGRESSION_REJECTS_REDIRECT');

    reversed = true;
    await runTest(project, POPULATED, env, 'APEX_REGRESSION_REJECTS_REVERSED_ORDER');
  } finally {
    await stopNext(app);
    await Promise.all([close(redirect), close(fixture)]);
    rmSync(project, { recursive: true, force: true, maxRetries: 8, retryDelay: 250 });
  }
}

verify(process.cwd()).then(() => {
  console.log('APEX_LEADERBOARD_SUITE=PASS');
}, error => {
  console.error(error.stack || error);
  console.error('APEX_LEADERBOARD_SUITE=BLOCKED');
  process.exitCode = 1;
});
