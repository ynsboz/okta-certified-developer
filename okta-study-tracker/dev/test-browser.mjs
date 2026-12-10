// End-to-end test of okta-study-tracker.html in headless Chrome, opened from disk.
//   node dev/test-browser.mjs        (run dev/build.mjs first)
//
// The native file pickers can't be automated, so the test replaces them with a
// fake file handle that stores its bytes in localStorage. Everything after the
// picker (SQLite, saving, rendering, moving, export, reopening) is the real code.

import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { launchChrome } from './cdp.mjs';

const DEV = path.dirname(fileURLToPath(import.meta.url));
const HTML = pathToFileURL(path.join(DEV, '..', 'okta-study-tracker.html')).href;
const SHOTS = path.join(DEV, 'screenshots');

const FAKE_PICKER = `(() => {
  const KEY = '__fake_progress_file';
  const toB64 = (u8) => {
    let s = '';
    for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
    return btoa(s);
  };
  const fromB64 = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  window.__fakeFile = {
    writes: 0,
    get bytes() { const v = localStorage.getItem(KEY); return v ? fromB64(v) : null; },
  };
  const handle = {
    kind: 'file',
    name: 'test-progress.sqlite',
    async getFile() { const b = window.__fakeFile.bytes; return new Blob(b ? [b] : []); },
    async createWritable() {
      const chunks = [];
      return {
        async write(data) { chunks.push(data instanceof Uint8Array ? data.slice() : new Uint8Array(data)); },
        async close() {
          const out = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0));
          let offset = 0;
          for (const c of chunks) { out.set(c, offset); offset += c.length; }
          localStorage.setItem(KEY, toB64(out));
          window.__fakeFile.writes += 1;
        },
      };
    },
    async queryPermission() { return 'granted'; },
    async requestPermission() { return 'granted'; },
  };
  window.showSaveFilePicker = async () => handle;
  window.showOpenFilePicker = async () => [handle];
})();`;

const isoDaysAgo = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const problems = [];
const chrome = await launchChrome({ width: 1280, height: 900 });
const { send, evaluate, waitFor } = chrome;
const step = (name) => console.log(`- ${name}`);

async function screenshot(name) {
  const { data } = await send('Page.captureScreenshot', { format: 'png' });
  await fs.writeFile(path.join(SHOTS, `${name}.png`), Buffer.from(data, 'base64'));
}

const click = (selector) => evaluate(`(() => {
  const el = document.querySelector(${JSON.stringify(selector)});
  if (!el) throw new Error('No element ${selector.replace(/'/g, '')}');
  el.focus();
  el.click();
  return true;
})()`);

const waitSaved = () => waitFor(`(() => {
  const text = document.getElementById('save-status').textContent;
  return text.startsWith('Saved') || text === 'All changes saved';
})()`);

const weekCodes = (week) => evaluate(`[...document.querySelectorAll('#week-${week} .session')].map((el) => el.dataset.code)`);

try {
  await fs.mkdir(SHOTS, { recursive: true });
  chrome.on((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') {
      problems.push(`exception: ${msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text}`);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      problems.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description).join(' ')}`);
    }
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 900, deviceScaleFactor: 1, mobile: false });

  // 1. A browser without the file pickers gets the "use Chrome or Edge" page.
  step('unsupported browsers see the Chrome or Edge message');
  const { identifier: blockPickers } = await send('Page.addScriptToEvaluateOnNewDocument', {
    source: "Object.defineProperty(window, 'showOpenFilePicker', { value: undefined, configurable: true });",
  });
  await send('Page.navigate', { url: HTML });
  await waitFor('document.readyState === "complete"');
  await waitFor('!document.getElementById("unsupported").hidden');
  await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: blockPickers });

  // 2. Start screen, then create a new progress file.
  step('create a new progress file');
  await send('Page.addScriptToEvaluateOnNewDocument', { source: FAKE_PICKER });
  await send('Page.navigate', { url: HTML });
  await waitFor('document.body && document.body.dataset.ready === "true"');
  assert.equal(await evaluate('location.protocol'), 'file:');
  assert.equal(await evaluate('document.getElementById("start").hidden'), false);
  await screenshot('1-start');
  await click('#start-create');
  await waitFor('!document.getElementById("app").hidden');
  await waitSaved();
  assert.equal(await evaluate('window.__fakeFile.writes'), 1, 'the new file is written once');
  assert.equal(await evaluate('document.querySelectorAll("#weeks section.week").length'), 26);
  assert.equal(await evaluate('document.getElementById("summary-week").textContent'), 'Week 1 of 25');
  assert.equal(await evaluate('document.getElementById("summary-hours").textContent'), '0 of 150 hours done');
  assert.deepEqual(await weekCodes(1), ['H001', 'H002', 'H003', 'H004', 'H005', 'H006']);
  assert.equal(await evaluate('document.querySelectorAll("#week-3 .session").length'), 0, 'week 3 starts collapsed');

  // 3. Tick sessions off and move the unfinished ones on.
  step('tick sessions and move unfinished ones to next week');
  await click('#done-1');
  await click('#done-2');
  await click('#done-3');
  assert.equal(await evaluate('document.getElementById("summary-hours").textContent'), '3 of 150 hours done');
  assert.equal(await evaluate('document.activeElement.id'), 'done-3', 'focus stays on the checkbox after redraw');
  await click('#push-1');
  assert.deepEqual(await weekCodes(1), ['H001', 'H002', 'H003']);
  assert.deepEqual((await weekCodes(2)).slice(0, 3), ['H004', 'H005', 'H006']);
  assert.match(await evaluate('document.getElementById("toast").textContent'),
    /^Moved H004–H006 to week 2\. 3 sessions moved together/);

  // 4. Pull the next session back in, as when you're ahead.
  step('pull the next session into this week');
  await click('#pull-1');
  assert.deepEqual(await weekCodes(1), ['H001', 'H002', 'H003', 'H004']);
  assert.match(await evaluate('document.getElementById("toast").textContent'), /^Moved H004 to week 1\.$/);
  assert.equal(await evaluate('document.querySelector("#session-4 .tag.moved")'), null, 'H004 is back in its planned week');
  assert.equal(await evaluate('document.querySelector("#session-5 .tag.moved").textContent'), 'Planned for week 1');

  // 5. Drag and drop, and the per-session buttons.
  step('drag a session onto another week and use the move buttons');
  await click('#expand-all');
  assert.equal(await evaluate('document.querySelectorAll(".session").length'), 148);
  await evaluate(`(() => {
    const dt = new DataTransfer();
    const grip = document.querySelector('#session-12 .grip');
    const target = document.getElementById('week-3');
    grip.dispatchEvent(new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: dt }));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
    grip.dispatchEvent(new DragEvent('dragend', { bubbles: true, dataTransfer: dt }));
  })()`);
  assert.equal((await weekCodes(3))[0], 'H012');
  await click('#earlier-19');
  assert.equal((await weekCodes(3)).at(-1), 'H019');
  await click('#later-148'); // H150 is row 148, since H139–H141 is one row
  assert.deepEqual(await weekCodes(26), ['H150']);
  assert.equal(await evaluate('document.querySelectorAll("#weeks section.week").length'), 27, 'a new empty week appears after the overflow');

  // 6. Weekly review stays in its week.
  step('weekly review');
  await click('#review-1');
  assert.equal(await evaluate('document.getElementById("review-1").checked'), true);
  assert.ok(await evaluate('Boolean(document.querySelector("#week-1 .badge.review"))'));

  // 7. A start date in the past makes earlier weeks overdue.
  step('overdue sessions after setting an earlier start date');
  await evaluate(`(() => {
    const input = document.getElementById('set-start');
    input.value = ${JSON.stringify(isoDaysAgo(21))};
    input.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  assert.equal(await evaluate('document.getElementById("summary-week").textContent'), 'Week 4 of 25');
  assert.equal(await evaluate('document.getElementById("overdue").hidden'), false);
  assert.match(await evaluate('document.getElementById("summary-status").textContent'), /hours behind plan/);
  await screenshot('2-plan-overdue');
  await click('#overdue-move');
  assert.equal(await evaluate('document.getElementById("overdue").hidden'), true);
  // H004 was the first unfinished session, so it and everything up to week 3 moved into week 4.
  assert.equal((await weekCodes(4))[0], 'H004');
  assert.deepEqual(await weekCodes(1), ['H001', 'H002', 'H003']);

  // 8. Topic ratings, logs, and checklists.
  step('topic ratings, logs, and checklists');
  await click('#tabbtn-topics');
  await click('#rate-1-2');
  assert.equal(await evaluate('document.getElementById("rate-1-2").getAttribute("aria-pressed")'), 'true');
  assert.match(await evaluate('document.getElementById("topic-counts").textContent'), /Rated 2: 1\./);
  await screenshot('3-topics');
  await click('#tabbtn-logs');
  await click('#log-debug-add');
  await evaluate(`(() => {
    const box = document.getElementById('log-debug-1-error');
    box.value = 'invalid_client from /token';
    box.dispatchEvent(new Event('change', { bubbles: true }));
  })()`);
  await click('#tabbtn-checklists');
  await click('#check-1');
  assert.equal(await evaluate('document.getElementById("check-1").checked'), true);
  await click('#tabbtn-help');
  assert.match(await evaluate('document.getElementById("help-routine").innerHTML'), /^<ol><li>10 minutes/);
  await click('#tabbtn-plan');

  // 9. Markdown export.
  step('Markdown export');
  const markdown = await evaluate(`(async () => {
    const original = HTMLAnchorElement.prototype.click;
    let captured = null;
    HTMLAnchorElement.prototype.click = function () { captured = { href: this.href, name: this.download }; };
    try {
      document.getElementById('export-md').click();
    } finally {
      HTMLAnchorElement.prototype.click = original;
    }
    const text = await (await fetch(captured.href)).text();
    return { name: captured.name, text };
  })()`);
  assert.match(markdown.name, /^okta-study-progress-\d{4}-\d{2}-\d{2}\.md$/);
  assert.match(markdown.text, /- \[x\] \*\*H001\*\* Setup\./);
  assert.match(markdown.text, /- \[x\] Weekly review hour/);
  assert.match(markdown.text, /invalid_client from \/token/);

  // 10. What landed in the file.
  step('check the saved SQLite file');
  await waitSaved();
  const saved = await evaluate(`(async () => {
    const base64 = document.getElementById('sqljs-wasm').textContent.trim();
    const SQL = await initSqlJs({ wasmBinary: Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)) });
    const db = new SQL.Database(window.__fakeFile.bytes);
    const value = (sql) => { const r = db.exec(sql); return r.length ? r[0].values[0][0] : null; };
    return {
      done: db.exec("SELECT code FROM sessions WHERE done_at IS NOT NULL ORDER BY seq")[0].values.map((r) => r[0]),
      weekH004: value("SELECT week FROM sessions WHERE code = 'H004'"),
      weekH150: value("SELECT week FROM sessions WHERE code = 'H150'"),
      review1: value("SELECT count(*) FROM weekly_reviews WHERE week = 1"),
      rating1: value("SELECT rating FROM topics WHERE id = 1"),
      debugError: value("SELECT error FROM debug_log WHERE id = 1"),
      check1: value("SELECT done_at IS NOT NULL FROM checklist_items WHERE id = 1"),
      start: value("SELECT value FROM meta WHERE key = 'start_date'"),
      outOfOrder: value("SELECT count(*) FROM sessions a JOIN sessions b ON b.seq = a.seq + 1 WHERE b.week < a.week"),
    };
  })()`);
  assert.deepEqual(saved.done, ['H001', 'H002', 'H003']);
  assert.equal(saved.weekH004, 4);
  assert.equal(saved.weekH150, 26);
  assert.equal(saved.review1, 1);
  assert.equal(saved.rating1, 2);
  assert.equal(saved.debugError, 'invalid_client from /token');
  assert.equal(saved.check1, 1);
  assert.equal(saved.start, isoDaysAgo(21));
  assert.equal(saved.outOfOrder, 0);

  // 11. Reload and reopen the same file: everything is still there.
  step('reload and reopen the file');
  await evaluate('document.body.dataset.ready = "reloading"');
  await send('Page.reload', { ignoreCache: true });
  await waitFor('document.body && document.body.dataset.ready === "true"');
  await click('#start-open');
  await waitFor('!document.getElementById("app").hidden');
  assert.equal(await evaluate('document.getElementById("summary-hours").textContent'), '3 of 150 hours done');
  assert.equal(await evaluate('document.getElementById("set-start").value'), isoDaysAgo(21));
  assert.equal(await evaluate('document.getElementById("review-1") === null || document.getElementById("review-1").checked'), true);
  assert.equal(await evaluate('document.getElementById("save-status").textContent'), 'All changes saved');
  await evaluate('window.scrollTo(0, 0)');
  await screenshot('4-reopened');
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await screenshot('5-dark');
  await send('Emulation.setEmulatedMedia', { features: [] });

  // 12. A file saved with an older checklist's wording gets the current
  //     wording when it's opened, and keeps its progress.
  step('refresh the wording in a file from an older checklist');
  await evaluate(`(async () => {
    const base64 = document.getElementById('sqljs-wasm').textContent.trim();
    const SQL = await initSqlJs({ wasmBinary: Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)) });
    const db = new SQL.Database(window.__fakeFile.bytes);
    db.run("UPDATE sessions SET body = 'Old wording.' WHERE code = 'H001'");
    db.run("UPDATE topics SET session_refs = 'H999' WHERE id = 1");
    const out = db.export();
    let s = '';
    for (let i = 0; i < out.length; i += 0x8000) s += String.fromCharCode.apply(null, out.subarray(i, i + 0x8000));
    localStorage.setItem('__fake_progress_file', btoa(s));
    return true;
  })()`);
  await click('#switch-file');
  await waitFor('!document.getElementById("start").hidden');
  await click('#start-open');
  await waitFor('document.getElementById("toast").textContent.startsWith("Updated the wording")');
  assert.equal(await evaluate('document.getElementById("toast").textContent'),
    'Updated the wording of 2 plan items to match the latest checklist. Your progress is unchanged.');
  await waitSaved();
  await click('#expand-all');
  const h001Text = await evaluate('document.querySelector("#session-1 .session-body").textContent');
  assert.ok(h001Text.startsWith('Setup.') && !h001Text.includes('Old wording.'), `H001 shows: ${h001Text}`);
  assert.equal(await evaluate('document.getElementById("summary-hours").textContent'), '3 of 150 hours done');
  const refreshed = await evaluate(`(async () => {
    const base64 = document.getElementById('sqljs-wasm').textContent.trim();
    const SQL = await initSqlJs({ wasmBinary: Uint8Array.from(atob(base64), (c) => c.charCodeAt(0)) });
    const db = new SQL.Database(window.__fakeFile.bytes);
    const value = (sql) => { const r = db.exec(sql); return r.length ? r[0].values[0][0] : null; };
    const seed = JSON.parse(document.getElementById('seed-data').textContent);
    return {
      bodyMatches: value("SELECT body FROM sessions WHERE code = 'H001'") === seed.sessions[0].body,
      refsMatch: value('SELECT session_refs FROM topics WHERE id = 1') === seed.topics[0].sessionRefs,
      done: db.exec("SELECT code FROM sessions WHERE done_at IS NOT NULL ORDER BY seq")[0].values.map((r) => r[0]),
      rating1: value('SELECT rating FROM topics WHERE id = 1'),
      weekH004: value("SELECT week FROM sessions WHERE code = 'H004'"),
    };
  })()`);
  assert.deepEqual(refreshed, { bodyMatches: true, refsMatch: true, done: ['H001', 'H002', 'H003'], rating1: 2, weekH004: 4 });

  // 13. Opening something that isn't a tracker file shows a clear error.
  step('reject a file that is not a tracker database');
  await evaluate(`localStorage.setItem('__fake_progress_file', btoa('not a database at all, just text'))`);
  await click('#switch-file');
  await waitFor('!document.getElementById("start").hidden');
  await click('#start-open');
  await waitFor('!document.getElementById("start-error").hidden');
  assert.match(await evaluate('document.getElementById("start-error").textContent'), /couldn't be read as a SQLite database/);

  assert.deepEqual(problems, [], 'no page errors');
  console.log('Browser test passed.');
} catch (err) {
  console.error(err);
  if (problems.length) console.error('Page problems:', problems);
  process.exitCode = 1;
} finally {
  await chrome.close();
}
