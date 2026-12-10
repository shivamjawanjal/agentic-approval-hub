// Captures screenshots of the running console with headless Chrome over CDP.
// Usage: node scripts/capture-screenshots.mjs [baseUrl]
// Requires the API/console to be running (npm start) and Chrome or Edge installed.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const baseUrl = process.argv.slice(2).find((arg) => !arg.startsWith('--')) || process.env.BASE_URL || 'http://localhost:4000';
const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
].filter(Boolean);

const chromePath = chromeCandidates.find((candidate) => fs.existsSync(candidate));
if (!chromePath) {
  console.error('Chrome/Edge not found. Set CHROME_PATH.');
  process.exit(1);
}

const outDir = path.resolve(import.meta.dirname, '../docs/screenshots');
fs.mkdirSync(outDir, { recursive: true });

const port = 9333;
const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'approval-hub-chrome-'));
const chrome = spawn(
  chromePath,
  [
    '--headless=new',
    '--disable-gpu',
    '--hide-scrollbars',
    '--no-first-run',
    '--no-default-browser-check',
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    'about:blank',
  ],
  { stdio: 'ignore' },
);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForDevtools() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (response.ok) return;
    } catch {
      /* not ready */
    }
    await sleep(250);
  }
  throw new Error('Chrome DevTools endpoint did not start');
}

await waitForDevtools();

const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
const pageTarget = targets.find((target) => target.type === 'page');
if (!pageTarget) throw new Error('No page target');

const socket = new WebSocket(pageTarget.webSocketDebuggerUrl);
await new Promise((resolve, reject) => {
  socket.addEventListener('open', resolve, { once: true });
  socket.addEventListener('error', reject, { once: true });
});

let nextId = 1;
const pending = new Map();
const consoleErrors = [];
const pageErrors = [];

socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
    return;
  }
  if (message.method === 'Runtime.consoleAPICalled' && message.params.type === 'error') {
    consoleErrors.push(message.params.args.map((arg) => arg.value ?? arg.description ?? '').join(' '));
  }
  if (message.method === 'Runtime.exceptionThrown') {
    pageErrors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
  }
  if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
    consoleErrors.push(message.params.entry.text);
  }
});

const send = (method, params = {}) =>
  new Promise((resolve, reject) => {
    const id = nextId;
    nextId += 1;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
  });

await send('Page.enable');
await send('Runtime.enable');
await send('Log.enable');

async function setViewport(width, height, mobile) {
  await send('Emulation.setDeviceMetricsOverride', {
    width,
    height,
    deviceScaleFactor: 1,
    mobile,
    screenWidth: width,
    screenHeight: height,
  });
}

async function open(url, { width = 1440, height = 1100, mobile = false } = {}) {
  await setViewport(width, height, mobile);
  await send('Page.navigate', { url });
  await sleep(3500);
  const evaluation = await send('Runtime.evaluate', {
    expression: `(() => {
      const h1 = document.querySelector('h1');
      const bodyText = document.body.innerText;
      const cta = document.querySelector('a[href="#quickstart"]');
      const hashLinks = [...document.querySelectorAll('a[href^="#"]')]
        .map((a) => a.getAttribute('href'))
        .filter((href) => href && href !== '#/' && !href.startsWith('#/'));
      const missingAnchors = hashLinks.filter((href) => !document.getElementById(href.slice(1)));
      return {
        title: document.title,
        text: bodyText.slice(0, 4000),
        cards: document.querySelectorAll('article').length,
        mainLength: (document.querySelector('main')?.innerText || '').length,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
        h1Font: h1 ? getComputedStyle(h1).fontFamily : null,
        h1Size: h1 ? getComputedStyle(h1).fontSize : null,
        emDash: (bodyText.match(/—/g) || []).length,
        ctaRadius: cta ? getComputedStyle(cta).borderRadius : null,
        missingAnchors: [...new Set(missingAnchors)],
        legalLinks: [...document.querySelectorAll('footer a')].map((a) => a.getAttribute('href')).slice(0, 6),
        scheme: getComputedStyle(document.documentElement).colorScheme,
        bodyBg: getComputedStyle(document.body).backgroundColor,
      };
    })()`,
    returnByValue: true,
  });
  return evaluation.result.value;
}

async function screenshot(name, { full = false } = {}) {
  const params = { format: 'png' };
  if (full) {
    const metrics = await send('Page.getLayoutMetrics');
    const size = metrics.cssContentSize || metrics.contentSize;
    params.clip = { x: 0, y: 0, width: Math.ceil(size.width), height: Math.ceil(size.height), scale: 1 };
    params.captureBeyondViewport = true;
  }
  const { data } = await send('Page.captureScreenshot', params);
  const file = path.join(outDir, name);
  fs.writeFileSync(file, Buffer.from(data, 'base64'));
  return file;
}

const tasks = await (await fetch(`${baseUrl}/api/tasks?limit=1&status=pending`)).json();
const taskId = tasks?.data?.[0]?.id;

if (process.argv.includes('--audit')) {
  for (const width of [320, 360, 390, 768, 1024, 1440]) {
    await open(`${baseUrl}/`, { width, height: 900 });
    const probe = await send('Runtime.evaluate', {
      expression: `(() => {
        const clipped = (el) => {
          for (let node = el.parentElement; node; node = node.parentElement) {
            if (getComputedStyle(node).overflowX !== 'visible') return true;
          }
          return false;
        };
        const out = [];
        for (const el of document.querySelectorAll('body *')) {
          const rect = el.getBoundingClientRect();
          if (getComputedStyle(el).position === 'fixed' || rect.width === 0) continue;
          if (rect.right > window.innerWidth + 1 && !clipped(el)) {
            out.push({
              tag: el.tagName.toLowerCase(),
              cls: String(el.className).slice(0, 70),
              right: Math.round(rect.right),
            });
          }
        }
        return { innerWidth: window.innerWidth, scrollWidth: document.documentElement.scrollWidth, out: out.slice(0, 10) };
      })()`,
      returnByValue: true,
    });
    const value = probe.result.value;
    console.log(`\n[audit ${width}px] inner=${value.innerWidth} scroll=${value.scrollWidth} offenders=${value.out.length}`);
    for (const item of value.out) {
      console.log(`  ${item.tag}.${item.cls} | right=${item.right}`);
    }
  }
  socket.close();
  chrome.kill();
  await sleep(600);
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  } catch {
    /* disposable temp dir */
  }
  process.exit(0);
}

const results = [];
try {
  const landing = await open(`${baseUrl}/`, { height: 1000 });
  results.push({ name: 'landing', ...landing, file: await screenshot('landing-desktop.png', { full: true }) });

  const dashboard = await open(`${baseUrl}/#/queue`);
  results.push({ name: 'dashboard', ...dashboard, file: await screenshot('dashboard-desktop.png') });

  const audit = await open(`${baseUrl}/#/audit`);
  results.push({ name: 'audit', ...audit, file: await screenshot('audit-desktop.png') });

  if (taskId) {
    const detail = await open(`${baseUrl}/#/tasks/${taskId}`);
    results.push({ name: 'task-detail', ...detail, file: await screenshot('task-detail-desktop.png') });
  }

  const landingMobile = await open(`${baseUrl}/`, { width: 390, height: 844, mobile: true });
  results.push({ name: 'landing-mobile', ...landingMobile, file: await screenshot('landing-mobile.png', { full: true }) });

  const mobile = await open(`${baseUrl}/#/queue`, { width: 390, height: 844, mobile: true });
  results.push({ name: 'dashboard-mobile', ...mobile, file: await screenshot('dashboard-mobile.png') });
} finally {
  for (const result of results) {
    console.log(`\n[${result.name}] ${result.title} | cards=${result.cards} | main=${result.mainLength} chars`);
    console.log(result.text.replace(/\n+/g, ' | ').slice(0, 700));
    console.log(`layout: ${result.innerWidth}px viewport, ${result.scrollWidth}px content, h1 ${result.h1Font || 'n/a'} ${result.h1Size || ''}`);
    console.log(
      `checks: em-dashes=${result.emDash} | cta-radius=${result.ctaRadius || 'n/a'} | missing-anchors=${result.missingAnchors?.length ? result.missingAnchors.join(',') : 'none'} | legal=${(result.legalLinks || []).join(',') || 'none'} | scheme=${result.scheme} | bg=${result.bodyBg}`
    );
    console.log(`saved ${result.file}`);
  }
  if (consoleErrors.length) {
    console.log(`\nConsole errors (${consoleErrors.length}):`);
    consoleErrors.forEach((error) => console.log(' -', error.slice(0, 300)));
  } else {
    console.log('\nNo console errors.');
  }
  if (pageErrors.length) {
    console.log(`Page exceptions (${pageErrors.length}):`);
    pageErrors.forEach((error) => console.log(' -', String(error).slice(0, 300)));
  }
  socket.close();
  chrome.kill();
  await sleep(800);
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  } catch {
    /* Chrome may still hold a crashpad file; the temp dir is disposable. */
  }
}
