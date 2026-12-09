// Minimal Chrome DevTools Protocol driver for the tracker's browser tests.
// It starts the installed Google Chrome headless with a throwaway profile inside
// this folder, opens one page, and lets a test evaluate JavaScript in it.
// No npm dependencies: it uses Node's built-in fetch and WebSocket.

import { spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const DEV_DIR = path.dirname(fileURLToPath(import.meta.url));

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launchChrome({ width = 1280, height = 900 } = {}) {
  const profile = path.join(DEV_DIR, '.chrome-profile');
  await fs.rm(profile, { recursive: true, force: true });
  await fs.mkdir(profile, { recursive: true });

  const proc = spawn(CHROME, [
    '--headless=new',
    '--disable-gpu',
    '--no-first-run',
    '--no-default-browser-check',
    `--user-data-dir=${profile}`,
    '--remote-debugging-port=0',
    `--window-size=${width},${height}`,
    'about:blank',
  ], { stdio: 'ignore' });
  const exited = new Promise((resolve) => proc.once('exit', resolve));

  let port = 0;
  for (let i = 0; i < 150 && !port; i += 1) {
    try {
      const text = await fs.readFile(path.join(profile, 'DevToolsActivePort'), 'utf8');
      port = Number(text.split('\n')[0]);
    } catch {
      await sleep(100);
    }
  }
  if (!port) {
    proc.kill('SIGKILL');
    throw new Error('Chrome did not start a DevTools endpoint');
  }

  let page;
  for (let i = 0; i < 50 && !page; i += 1) {
    const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    page = targets.find((t) => t.type === 'page');
    if (!page) await sleep(100);
  }
  if (!page) throw new Error('No page target found');

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('Could not connect to Chrome'));
  });

  let nextId = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) reject(new Error(msg.error.message));
      else resolve(msg.result);
    } else if (msg.method) {
      for (const listener of listeners) listener(msg);
    }
  };

  const send = (method, params = {}) => new Promise((resolve, reject) => {
    nextId += 1;
    pending.set(nextId, { resolve, reject });
    ws.send(JSON.stringify({ id: nextId, method, params }));
  });

  const evaluate = async (expression) => {
    const result = await send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result.exceptionDetails) {
      const details = result.exceptionDetails;
      throw new Error(`Page error: ${details.exception?.description || details.text}`);
    }
    return result.result.value;
  };

  const waitFor = async (expression, { timeout = 15000, interval = 100 } = {}) => {
    const start = Date.now();
    for (;;) {
      const value = await evaluate(expression);
      if (value) return value;
      if (Date.now() - start > timeout) throw new Error(`Timed out waiting for: ${expression}`);
      await sleep(interval);
    }
  };

  const close = async () => {
    try { ws.close(); } catch { /* already closed */ }
    proc.kill('SIGTERM');
    await Promise.race([exited, sleep(5000)]);
    await fs.rm(profile, { recursive: true, force: true });
  };

  return { send, evaluate, waitFor, on: (fn) => listeners.push(fn), close };
}
