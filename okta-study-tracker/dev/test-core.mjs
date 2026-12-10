// Tests for core.js against the real sql.js build.
//   node --test dev/test-core.mjs      (run dev/build.mjs first)

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const dev = new URL('./', import.meta.url);
const initSqlJs = require('./vendor/sql-wasm.js');
const SQL = await initSqlJs({ wasmBinary: fs.readFileSync(new URL('vendor/sql-wasm.wasm', dev)) });
vm.runInThisContext(fs.readFileSync(new URL('core.js', dev), 'utf8'), { filename: 'core.js' });
const Core = globalThis.TrackerCore;
const seed = JSON.parse(fs.readFileSync(new URL('seed.json', dev), 'utf8'));

const START = '2026-12-01';
const fresh = () => Core.createDatabase(SQL, seed, { today: START });
const bySeq = (db) => new Map(Core.getSessions(db).map((s) => [s.seq, s]));
const seqOf = (db, code) => Core.getSessions(db).find((s) => s.code === code).seq;
const weekOf = (db, code) => Core.getSessions(db).find((s) => s.code === code).week;
const codesIn = (db, week) => Core.getSessions(db).filter((s) => s.week === week).map((s) => s.code);
const markDone = (db, ...codes) => codes.forEach((c) => Core.setSessionDone(db, seqOf(db, c), true, `${START} 10:00`));

function assertInOrder(db) {
  let previous = 0;
  for (const s of Core.getSessions(db)) {
    assert.ok(s.week >= 1, `${s.code} has week ${s.week}`);
    assert.ok(s.week >= previous, `${s.code} (week ${s.week}) is before the previous session's week ${previous}`);
    previous = s.week;
  }
}

test('a new database holds the whole plan', () => {
  const db = fresh();
  const sessions = Core.getSessions(db);
  assert.equal(sessions.length, 148);
  assert.equal(sessions.reduce((sum, s) => sum + s.hours, 0), 150);
  assert.equal(sessions[0].code, 'H001');
  assert.equal(sessions.at(-1).code, 'H150');
  for (let w = 1; w <= 25; w += 1) {
    assert.equal(sessions.filter((s) => s.week === w).reduce((sum, s) => sum + s.hours, 0), 6, `week ${w}`);
  }
  assert.equal(Core.getTopics(db).length, 51);
  assert.equal(Core.getChecklist(db, 'ready').length, 4);
  assert.equal(Core.getChecklist(db, 'examday').length, 9);
  assert.equal(Core.getMeta(db, 'start_date'), START);
  assert.equal(Core.getMeta(db, 'schema_version'), String(Core.SCHEMA_VERSION));
  assert.equal(Core.findOrderProblems(db), 0);
});

test('the database survives an export and reopen', () => {
  const db = fresh();
  markDone(db, 'H001', 'H002');
  Core.moveSession(db, seqOf(db, 'H006'), 2);
  Core.setTopicRating(db, 1, 3);
  const id = Core.addLogRow(db, 'debug', START);
  Core.updateLogCell(db, 'debug', id, 'error', 'CORS | blocked');
  const reopened = Core.openDatabase(SQL, db.export());
  assert.deepEqual(Core.getSessions(reopened), Core.getSessions(db));
  assert.equal(Core.getTopics(reopened)[0].rating, 3);
  assert.equal(Core.getLog(reopened, 'debug')[0].error, 'CORS | blocked');
});

test('opening rejects files the tracker did not create', () => {
  assert.throws(() => Core.openDatabase(SQL, new Uint8Array([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])), Core.TrackerError);
  const other = new SQL.Database();
  other.run('CREATE TABLE x (a)');
  assert.throws(() => Core.openDatabase(SQL, other.export()), /wasn't created by the study tracker/);
  const wrongVersion = fresh();
  wrongVersion.run("UPDATE meta SET value = '99' WHERE key = 'schema_version'");
  assert.throws(() => Core.openDatabase(SQL, wrongVersion.export()), /format version 99/);
  assert.throws(() => Core.openDatabase(SQL, new Uint8Array()), /wasn't created/);
});

test('refreshing the plan text updates the wording and keeps progress', () => {
  const db = fresh();
  markDone(db, 'H001', 'H002');
  Core.moveSession(db, seqOf(db, 'H006'), 2);
  Core.setReviewDone(db, 1, true, `${START} 19:00`);
  Core.setTopicRating(db, 1, 3);
  Core.setChecklistDone(db, Core.getChecklist(db, 'ready')[0].id, true, `${START} 09:00`);
  const progress = () => Core.getSessions(db).map((s) => [s.code, s.week, s.done_at]);
  const before = progress();
  assert.equal(Core.refreshPlanText(db, seed), 0, 'a file made from the same checklist is already current');

  const edited = structuredClone(seed);
  edited.phases[1].intro = 'A new Phase 1 intro.';
  edited.sessions[0].body = 'Setup, reworded.';
  edited.sessions[5].body = 'No longer a deliverable.';
  edited.sessions[5].isDeliverable = false; // build.mjs derives this from the body
  edited.topics[0].sessionRefs = 'H091, H092, H095';
  edited.checklists.ready[0] = 'A reworded first item.';
  assert.equal(Core.refreshPlanText(db, edited), 5);

  const sessions = Core.getSessions(db);
  assert.equal(sessions[0].body, 'Setup, reworded.');
  assert.equal(sessions[5].code, 'H006');
  assert.equal(sessions[5].body, 'No longer a deliverable.');
  assert.equal(sessions[5].is_deliverable, 0);
  assert.deepEqual(progress(), before, 'done dates and weeks are unchanged');
  assert.equal(Core.getReviews(db).get(1), `${START} 19:00`);
  const topic = Core.getTopics(db)[0];
  assert.equal(topic.session_refs, 'H091, H092, H095');
  assert.equal(topic.rating, 3);
  const ready = Core.getChecklist(db, 'ready')[0];
  assert.equal(ready.label, 'A reworded first item.');
  assert.equal(ready.done_at, `${START} 09:00`);
  assert.equal(db.exec('SELECT intro FROM phases WHERE id = 1')[0].values[0][0], 'A new Phase 1 intro.');
  assert.equal(Core.refreshPlanText(db, edited), 0, 'a second refresh has nothing to do');

  const shifted = structuredClone(edited);
  shifted.topics[0] = { ...shifted.topics[0], domain: 'Some other domain', topic: 'Not this row' };
  assert.equal(Core.refreshPlanText(db, shifted), 0, 'a topic row from a different domain is left alone');
  assert.equal(Core.getTopics(db)[0].topic, seed.topics[0].topic);
});

test('moving a session later brings the rest of its week along', () => {
  const db = fresh();
  const moved = Core.moveSession(db, seqOf(db, 'H016'), 4);
  assert.deepEqual(moved, ['H016', 'H017', 'H018']);
  assert.deepEqual(codesIn(db, 3), ['H013', 'H014', 'H015']);
  assert.deepEqual(codesIn(db, 4).slice(0, 4), ['H016', 'H017', 'H018', 'H019']);
  assertInOrder(db);
});

test('moving a session earlier brings the sessions before it along', () => {
  const db = fresh();
  const moved = Core.moveSession(db, seqOf(db, 'H020'), 3);
  assert.deepEqual(moved, ['H019', 'H020']);
  assert.equal(weekOf(db, 'H020'), 3);
  assert.equal(weekOf(db, 'H021'), 4);
  assertInOrder(db);
});

test('moving several weeks later or earlier keeps the order', () => {
  const db = fresh();
  assert.deepEqual(Core.moveSession(db, seqOf(db, 'H010'), 5), [
    'H010', 'H011', 'H012', 'H013', 'H014', 'H015', 'H016', 'H017', 'H018',
    'H019', 'H020', 'H021', 'H022', 'H023', 'H024']);
  assertInOrder(db);
  const back = Core.moveSession(db, seqOf(db, 'H030'), 1);
  assert.equal(back.length, 24, 'H007–H030 all move back to week 1');
  assert.equal(back[0], 'H007');
  assertInOrder(db);
  assert.deepEqual(Core.moveSession(db, seqOf(db, 'H001'), 0), [], 'week 0 is clamped to week 1');
});

test('pushing unfinished sessions moves only what is left of the week', () => {
  const db = fresh();
  markDone(db, 'H013', 'H014', 'H015');
  assert.deepEqual(Core.pushUnfinished(db, 3), ['H016', 'H017', 'H018']);
  assert.deepEqual(codesIn(db, 3), ['H013', 'H014', 'H015']);
  assert.deepEqual(Core.pushUnfinished(db, 3), [], 'nothing left to push');
  assertInOrder(db);
});

test('pulling in the next session takes the first unfinished one', () => {
  const db = fresh();
  assert.deepEqual(Core.pullNext(db, 3), ['H019']);
  assert.deepEqual(codesIn(db, 3).at(-1), 'H019');
  // If the next session was already ticked off, it comes along with the one after it.
  markDone(db, 'H020');
  assert.deepEqual(Core.pullNext(db, 3), ['H020', 'H021']);
  assertInOrder(db);
});

test('bringing overdue sessions into this week', () => {
  const db = fresh();
  markDone(db, 'H001', 'H002', 'H003', 'H004', 'H005', 'H006', 'H007', 'H008', 'H009', 'H010', 'H011', 'H012', 'H014');
  // H013 is unfinished in week 3; everything after it up to week 4 moves to week 5.
  const moved = Core.bringOverdue(db, 5);
  assert.equal(moved[0], 'H013');
  assert.equal(moved.at(-1), 'H024');
  assert.equal(weekOf(db, 'H014'), 5, 'a done session after an unfinished one moves too');
  assert.equal(Core.computePace(db, '2026-12-29').overdueCount, 0);
  assertInOrder(db);
});

test('random moves never break the order or lose sessions', () => {
  const db = fresh();
  let seed32 = 12345;
  const rand = (n) => {
    seed32 = (seed32 * 1103515245 + 12345) % 2147483648;
    return seed32 % n;
  };
  for (let i = 0; i < 1500; i += 1) {
    const op = rand(5);
    const seq = rand(148) + 1;
    const week = rand(32) + 1;
    if (op === 0) Core.moveSession(db, seq, week);
    else if (op === 1) Core.pushUnfinished(db, week);
    else if (op === 2) Core.pullNext(db, week);
    else if (op === 3) Core.bringOverdue(db, week);
    else Core.setSessionDone(db, seq, rand(2) === 1, `${START} 09:00`);
    assertInOrder(db);
  }
  assert.equal(Core.getSessions(db).length, 148);
});

test('repairOrder fixes files edited outside the tracker', () => {
  const db = fresh();
  db.run("UPDATE sessions SET week = 1 WHERE code = 'H040'");
  db.run("UPDATE sessions SET week = 9 WHERE code = 'H020'");
  assert.equal(Core.findOrderProblems(db) > 0, true);
  assert.ok(Core.repairOrder(db) > 0);
  assert.equal(Core.findOrderProblems(db), 0);
  assertInOrder(db);
});

test('pace compares hours done with 6 hours a week', () => {
  const db = fresh();
  const today = '2026-12-15'; // day 15 is the first day of week 3
  let pace = Core.computePace(db, today);
  assert.equal(pace.currentWeek, 3);
  assert.equal(pace.targetCode, 'H018');
  assert.equal(pace.status, 'behind');
  assert.equal(pace.amount, 12);
  assert.equal(pace.targetPrevCode, 'H012');

  const codes = Core.getSessions(db).map((s) => s.code);
  markDone(db, ...codes.slice(0, 12));
  pace = Core.computePace(db, today);
  assert.equal(pace.status, 'on-track');
  assert.equal(pace.next.code, 'H013');

  markDone(db, ...codes.slice(12, 20));
  pace = Core.computePace(db, today);
  assert.equal(pace.status, 'ahead');
  assert.equal(pace.amount, 2);
  assert.equal(Core.statusText(pace), '2 hours ahead of plan');
});

test('pace edge cases: before the start, no start date, long plans, finished plans', () => {
  const db = fresh();
  let pace = Core.computePace(db, '2026-11-20');
  assert.equal(pace.startsInFuture, true);
  assert.equal(pace.currentWeek, 1);
  assert.equal(pace.status, 'on-track');
  assert.deepEqual(pace.history, []);

  Core.setMeta(db, 'start_date', '');
  pace = Core.computePace(db, '2026-12-15');
  assert.equal(pace.status, 'no-start');
  assert.equal(pace.currentWeek, 1, 'falls back to the week of the next session');

  Core.setMeta(db, 'start_date', '2026-01-01');
  pace = Core.computePace(db, '2026-12-15');
  assert.ok(pace.currentWeek > 25);
  assert.equal(pace.targetCode, 'H150');
  assert.equal(pace.status, 'behind');
  assert.equal(pace.amount, 150);

  db.run("UPDATE sessions SET done_at = '2026-06-01 10:00'");
  pace = Core.computePace(db, '2026-12-15');
  assert.equal(pace.status, 'complete');
  assert.equal(pace.next, null);
});

test('pace history counts hours by the date they were ticked off', () => {
  const db = fresh();
  const codes = Core.getSessions(db).map((s) => s.code);
  codes.slice(0, 4).forEach((c) => Core.setSessionDone(db, seqOf(db, c), true, '2026-12-03 20:00'));
  codes.slice(4, 10).forEach((c) => Core.setSessionDone(db, seqOf(db, c), true, '2026-12-09 20:00'));
  const pace = Core.computePace(db, '2026-12-10');
  assert.equal(pace.history.length, 2);
  assert.deepEqual(pace.history.map((h) => [h.week, h.doneByEnd, h.diff]), [[1, 4, -2], [2, 10, -2]]);
  assert.equal(pace.history[1].inProgress, true);
});

test('settings are validated', () => {
  const db = fresh();
  Core.setMeta(db, 'target_exam_date', '2027-06-30');
  assert.equal(Core.getMeta(db, 'target_exam_date'), '2027-06-30');
  assert.throws(() => Core.setMeta(db, 'start_date', '2027-02-30'), /Dates must look like/);
  assert.throws(() => Core.setMeta(db, 'schema_version', '2'), /Unknown setting/);
  Core.setMeta(db, 'result', 'Pass');
  assert.equal(Core.getMeta(db, 'result'), 'Pass');
});

test('reviews, ratings, checklists, and logs', () => {
  const db = fresh();
  Core.setReviewDone(db, 2, true, '2026-12-13 18:00');
  assert.equal(Core.getReviews(db).get(2), '2026-12-13 18:00');
  Core.setReviewDone(db, 2, false);
  assert.equal(Core.getReviews(db).has(2), false);

  Core.setTopicRating(db, 5, 2);
  assert.equal(Core.getTopics(db)[4].rating, 2);
  Core.setTopicRating(db, 5, null);
  assert.equal(Core.getTopics(db)[4].rating, null);
  assert.throws(() => Core.setTopicRating(db, 5, 4), /1 to 3/);

  const item = Core.getChecklist(db, 'examday')[0];
  Core.setChecklistDone(db, item.id, true, '2027-05-01 08:00');
  assert.equal(Core.getChecklist(db, 'examday')[0].done_at, '2027-05-01 08:00');

  const id = Core.addLogRow(db, 'practice', '2027-04-01');
  Core.updateLogCell(db, 'practice', id, 'exam', 'Free practice exam');
  assert.equal(Core.getLog(db, 'practice')[0].exam, 'Free practice exam');
  assert.throws(() => Core.updateLogCell(db, 'practice', id, 'id; DROP TABLE topics', 'x'), /Unknown column/);
  assert.throws(() => Core.getLog(db, 'nope'), /Unknown log/);
  Core.deleteLogRow(db, 'practice', id);
  assert.equal(Core.getLog(db, 'practice').length, 0);
});

test('codeRangeLabel joins moved sessions into one range', () => {
  assert.equal(Core.codeRangeLabel(['H016', 'H017', 'H018']), 'H016–H018');
  assert.equal(Core.codeRangeLabel(['H139–H141', 'H142']), 'H139–H142');
  assert.equal(Core.codeRangeLabel(['H019']), 'H019');
  assert.equal(Core.codeRangeLabel([]), '');
});

test('renderInline escapes HTML and only links http(s) URLs', () => {
  assert.equal(Core.renderInline('<img src=x onerror=alert(1)>'), '&lt;img src=x onerror=alert(1)&gt;');
  assert.equal(Core.renderInline('[x](javascript:alert(1))'), 'x)', 'non-http links keep only their text and never become <a> tags');
  assert.equal(Core.renderInline('see [Week 26+](#week-26-overflow)'), 'see Week 26+');
  assert.equal(Core.renderInline('[MDN](https://developer.mozilla.org/"onmouseover=x)'),
    '<a href="https://developer.mozilla.org/&quot;onmouseover=x" target="_blank" rel="noopener noreferrer">MDN</a>');
  assert.equal(Core.renderInline('`<script>` and **bold** and *italic*'),
    '<code>&lt;script&gt;</code> and <strong>bold</strong> and <em>italic</em>');
  assert.equal(Core.renderInline('"Searching: getElement*, querySelector*"'),
    '&quot;Searching: getElement*, querySelector*&quot;');
  assert.equal(Core.renderInline('Install [`@okta/okta-sdk-nodejs`](https://github.com/okta/okta-sdk-nodejs), then'),
    'Install <a href="https://github.com/okta/okta-sdk-nodejs" target="_blank" rel="noopener noreferrer"><code>@okta/okta-sdk-nodejs</code></a>, then');
  assert.equal(Core.renderInline('`X-Rate-Limit-*` headers'), '<code>X-Rate-Limit-*</code> headers');
});

test('every session, topic, and help text renders without leftover Markdown', () => {
  const texts = [
    ...seed.sessions.map((s) => s.body),
    ...seed.topics.map((t) => t.topic),
    ...seed.checklists.ready,
    ...seed.checklists.examday,
  ];
  for (const text of texts) {
    const html = Core.renderInline(text);
    const outsideCode = html.replace(/<code>.*?<\/code>/g, '').replace(/<a [^>]*>/g, '');
    assert.ok(!outsideCode.includes('**'), `leftover ** in: ${text.slice(0, 50)}`);
    assert.ok(!outsideCode.includes(']('), `leftover link in: ${text.slice(0, 50)}`);
    assert.ok(!outsideCode.includes('`'), `leftover backtick in: ${text.slice(0, 50)}`);
  }
  for (const block of [seed.help.routine, seed.help.conventions, seed.help.examFacts, ...seed.phases.map((p) => p.intro)]) {
    const html = Core.renderBlocks(block);
    assert.ok(!html.replace(/<code>.*?<\/code>/g, '').includes('**'));
  }
  assert.match(Core.renderBlocks(seed.help.routine), /^<ol><li>/);
});

test('Markdown export reflects the current state', () => {
  const db = fresh();
  markDone(db, 'H001');
  Core.pushUnfinished(db, 1);
  Core.setReviewDone(db, 1, true, `${START} 19:00`);
  Core.setTopicRating(db, 1, 2);
  const id = Core.addLogRow(db, 'debug', START);
  Core.updateLogCell(db, 'debug', id, 'error', 'a | b\nsecond line');
  const md = Core.exportMarkdown(db, '2026-12-05');
  assert.match(md, /^# Okta Certified Developer \(OKDEV1\) study progress/);
  assert.match(md, /- Done: 1 of 150 hours/);
  assert.match(md, /### Week 1 \(2026-12-01 to 2026-12-07\)\n\n- \[x\] Weekly review hour\n\n- \[x\] \*\*H001\*\* Setup\./);
  assert.match(md, /### Week 2 \(2026-12-08 to 2026-12-14\)\n\n- \[ \] Weekly review hour\n\n- \[ \] \*\*H002\*\*/);
  assert.match(md, /\| Authentication API transaction model \| H091, H092 \| 2 \|/);
  assert.match(md, /\| 2026-12-01 \|  \| a \\\| b<br>second line \|  \|  \|/);
  assert.match(md, /## Ready to book\?\n\n- \[ \] I can explain every topic/);
  assert.ok(!md.includes('### Week 27'), 'empty overflow weeks are left out');
});
