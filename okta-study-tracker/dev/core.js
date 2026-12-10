/*
 * Okta study tracker core: database schema, seeding, moves between weeks,
 * pace, and Markdown export. This file runs inside the tracker HTML page and
 * in the Node tests, so it must not touch the DOM.
 */
(function (root) {
  'use strict';

  const SCHEMA_VERSION = 1;
  const HOURS_PER_WEEK = 6;
  const PLAN_WEEKS = 25;

  class TrackerError extends Error {}

  const SCHEMA_SQL = `
    CREATE TABLE meta (
      key TEXT PRIMARY KEY,
      value TEXT
    );
    CREATE TABLE phases (
      id INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      range_label TEXT NOT NULL,
      intro TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE sessions (
      seq INTEGER PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      first_hour INTEGER NOT NULL,
      hours INTEGER NOT NULL DEFAULT 1,
      phase_id INTEGER NOT NULL REFERENCES phases(id),
      planned_week INTEGER NOT NULL,
      week INTEGER NOT NULL CHECK (week >= 1),
      is_deliverable INTEGER NOT NULL DEFAULT 0,
      body TEXT NOT NULL,
      done_at TEXT
    );
    CREATE INDEX sessions_by_week ON sessions(week, seq);
    CREATE TABLE weekly_reviews (
      week INTEGER PRIMARY KEY,
      done_at TEXT NOT NULL
    );
    CREATE TABLE topics (
      id INTEGER PRIMARY KEY,
      part TEXT NOT NULL,
      domain TEXT NOT NULL,
      weight TEXT NOT NULL,
      topic TEXT NOT NULL,
      session_refs TEXT NOT NULL,
      rating INTEGER CHECK (rating BETWEEN 1 AND 3)
    );
    CREATE TABLE checklist_items (
      id INTEGER PRIMARY KEY,
      list TEXT NOT NULL,
      position INTEGER NOT NULL,
      label TEXT NOT NULL,
      done_at TEXT
    );
    CREATE TABLE practice_log (
      id INTEGER PRIMARY KEY,
      logged_on TEXT,
      exam TEXT,
      part1 TEXT,
      part2 TEXT,
      weakest TEXT,
      next_steps TEXT
    );
    CREATE TABLE debug_log (
      id INTEGER PRIMARY KEY,
      logged_on TEXT,
      doing TEXT,
      error TEXT,
      cause TEXT,
      fix TEXT
    );
  `;

  const LOGS = {
    practice: {
      table: 'practice_log',
      columns: ['logged_on', 'exam', 'part1', 'part2', 'weakest', 'next_steps'],
      headers: ['Date', 'Exam', 'Part I', 'Part II', 'Weakest areas', 'Next steps'],
      title: 'Practice exam log',
    },
    debug: {
      table: 'debug_log',
      columns: ['logged_on', 'doing', 'error', 'cause', 'fix'],
      headers: ['Date', 'What I was doing', 'Error', 'Cause', 'Fix'],
      title: 'Debug log',
    },
  };

  const CHECKLIST_TITLES = { ready: 'Ready to book?', examday: 'Exam day' };
  const EDITABLE_META = ['start_date', 'target_exam_date', 'exam_booked_on', 'result'];

  // ---------- SQL helpers ----------

  function all(db, sql, params) {
    const stmt = db.prepare(sql);
    try {
      if (params) stmt.bind(params);
      const rows = [];
      while (stmt.step()) rows.push(stmt.getAsObject());
      return rows;
    } finally {
      stmt.free();
    }
  }

  function one(db, sql, params) {
    return all(db, sql, params)[0] || null;
  }

  function run(db, sql, params) {
    db.run(sql, params || []);
  }

  function transaction(db, fn) {
    db.exec('BEGIN');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  // ---------- dates (all local calendar dates as YYYY-MM-DD) ----------

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function todayIso(now = new Date()) {
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  function nowStamp(now = new Date()) {
    return `${todayIso(now)} ${pad(now.getHours())}:${pad(now.getMinutes())}`;
  }

  function dayNumber(iso) {
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  }

  function isoFromDayNumber(n) {
    const d = new Date(n * 86400000);
    return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  }

  function isIsoDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    return isoFromDayNumber(dayNumber(value)) === value;
  }

  // Week 1 starts on the start date. Dates before it are week 0.
  function weekOfDate(startIso, iso) {
    const diff = dayNumber(iso) - dayNumber(startIso);
    return diff < 0 ? 0 : Math.floor(diff / 7) + 1;
  }

  function weekRange(startIso, week) {
    const first = dayNumber(startIso) + (week - 1) * 7;
    return { from: isoFromDayNumber(first), to: isoFromDayNumber(first + 6) };
  }

  // ---------- create and open ----------

  function createDatabase(SQL, seed, { today }) {
    const db = new SQL.Database();
    try {
      db.exec(SCHEMA_SQL);
      transaction(db, () => {
        const meta = {
          schema_version: String(SCHEMA_VERSION),
          created_on: today,
          start_date: today,
          target_exam_date: '',
          exam_booked_on: '',
          result: '',
          plan_source: seed.source || '',
        };
        for (const [key, value] of Object.entries(meta)) {
          run(db, 'INSERT INTO meta (key, value) VALUES (?, ?)', [key, value]);
        }
        for (const p of seed.phases) {
          run(db, 'INSERT INTO phases (id, name, range_label, intro) VALUES (?, ?, ?, ?)',
            [p.id, p.name, p.rangeLabel, p.intro || '']);
        }
        seed.sessions.forEach((s, i) => {
          run(db, `INSERT INTO sessions
              (seq, code, first_hour, hours, phase_id, planned_week, week, is_deliverable, body)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [i + 1, s.code, s.firstHour, s.hours, s.phaseId, s.plannedWeek, s.plannedWeek,
            s.isDeliverable ? 1 : 0, s.body]);
        });
        seed.topics.forEach((t, i) => {
          run(db, `INSERT INTO topics (id, part, domain, weight, topic, session_refs)
              VALUES (?, ?, ?, ?, ?, ?)`,
          [i + 1, t.part, t.domain, t.weight, t.topic, t.sessionRefs]);
        });
        let id = 0;
        for (const [list, labels] of Object.entries(seed.checklists)) {
          labels.forEach((label, i) => {
            id += 1;
            run(db, 'INSERT INTO checklist_items (id, list, position, label) VALUES (?, ?, ?, ?)',
              [id, list, i + 1, label]);
          });
        }
      });
      return db;
    } catch (err) {
      db.close();
      throw err;
    }
  }

  function openDatabase(SQL, bytes) {
    let db = null;
    try {
      db = new SQL.Database(bytes);
      const hasMeta = one(db, "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'meta'");
      if (!hasMeta) {
        throw new TrackerError("This SQLite file wasn't created by the study tracker.");
      }
      const version = getMeta(db, 'schema_version');
      if (Number(version) !== SCHEMA_VERSION) {
        throw new TrackerError(
          `This progress file uses format version ${version}, but this tracker reads version ${SCHEMA_VERSION}.`);
      }
      return db;
    } catch (err) {
      if (db) db.close();
      if (err instanceof TrackerError) throw err;
      throw new TrackerError(`That file couldn't be read as a SQLite database (${err.message}).`);
    }
  }

  // A progress file keeps its own copy of the plan's wording from the day it
  // was created. After the checklist is edited and the tracker rebuilt, this
  // copies the current wording into an opened file: phase names and intros,
  // session text, topic rows, and checklist labels. Rows are matched by phase
  // id, session code, and topic or checklist position; a topic row is only
  // updated while its part and domain still match. Nothing that records
  // progress (done dates, weeks, reviews, ratings, logs) changes. Returns how
  // many rows changed.
  function refreshPlanText(db, seed) {
    return transaction(db, () => {
      let changed = 0;
      const update = (sql, params) => {
        run(db, sql, params);
        changed += db.getRowsModified();
      };
      for (const p of seed.phases) {
        const intro = p.intro || '';
        update(`UPDATE phases SET name = ?, range_label = ?, intro = ?
            WHERE id = ? AND (name <> ? OR range_label <> ? OR intro <> ?)`,
        [p.name, p.rangeLabel, intro, p.id, p.name, p.rangeLabel, intro]);
      }
      for (const s of seed.sessions) {
        const deliverable = s.isDeliverable ? 1 : 0;
        update(`UPDATE sessions SET body = ?, is_deliverable = ?
            WHERE code = ? AND (body <> ? OR is_deliverable <> ?)`,
        [s.body, deliverable, s.code, s.body, deliverable]);
      }
      seed.topics.forEach((t, i) => {
        update(`UPDATE topics SET weight = ?, topic = ?, session_refs = ?
            WHERE id = ? AND part = ? AND domain = ?
              AND (weight <> ? OR topic <> ? OR session_refs <> ?)`,
        [t.weight, t.topic, t.sessionRefs, i + 1, t.part, t.domain, t.weight, t.topic, t.sessionRefs]);
      });
      for (const [list, labels] of Object.entries(seed.checklists)) {
        labels.forEach((label, i) => {
          update('UPDATE checklist_items SET label = ? WHERE list = ? AND position = ? AND label <> ?',
            [label, list, i + 1, label]);
        });
      }
      return changed;
    });
  }

  // ---------- meta ----------

  function getMeta(db, key) {
    const row = one(db, 'SELECT value FROM meta WHERE key = ?', [key]);
    return row ? row.value : null;
  }

  function getAllMeta(db) {
    return Object.fromEntries(all(db, 'SELECT key, value FROM meta').map((r) => [r.key, r.value]));
  }

  function setMeta(db, key, value) {
    if (!EDITABLE_META.includes(key)) throw new TrackerError(`Unknown setting: ${key}`);
    const text = String(value ?? '').trim();
    if (key !== 'result' && text && !isIsoDate(text)) throw new TrackerError('Dates must look like 2026-12-31.');
    run(db, `INSERT INTO meta (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value`, [key, text]);
  }

  // ---------- sessions and moves ----------

  function getSessions(db) {
    return all(db, `SELECT s.seq, s.code, s.first_hour, s.hours, s.phase_id, p.name AS phase_name,
        s.planned_week, s.week, s.is_deliverable, s.body, s.done_at
      FROM sessions s JOIN phases p ON p.id = s.phase_id
      ORDER BY s.seq`);
  }

  function setSessionDone(db, seq, done, stamp) {
    run(db, 'UPDATE sessions SET done_at = ? WHERE seq = ?', [done ? stamp : null, seq]);
  }

  // Sessions always stay in number order: a session's week is never earlier
  // than the week of the session before it. Moving a session later therefore
  // also moves the sessions after it that would end up in an earlier week, and
  // moving a session earlier also moves the sessions before it that would end
  // up in a later week. Returns the codes of every session that moved.
  function moveSession(db, seq, targetWeek) {
    const target = Math.max(1, Math.floor(Number(targetWeek)));
    const s = one(db, 'SELECT seq, week FROM sessions WHERE seq = ?', [seq]);
    if (!s || !Number.isFinite(target) || s.week === target) return [];
    return transaction(db, () => {
      let moved;
      if (target > s.week) {
        moved = all(db, 'SELECT code FROM sessions WHERE seq >= ? AND week < ? ORDER BY seq', [seq, target]);
        run(db, 'UPDATE sessions SET week = ? WHERE seq >= ? AND week < ?', [target, seq, target]);
      } else {
        moved = all(db, 'SELECT code FROM sessions WHERE seq <= ? AND week > ? ORDER BY seq', [seq, target]);
        run(db, 'UPDATE sessions SET week = ? WHERE seq <= ? AND week > ?', [target, seq, target]);
      }
      return moved.map((r) => r.code);
    });
  }

  // Behind: move this week's first unfinished session, and everything after it
  // in this week, to the next week.
  function pushUnfinished(db, week) {
    const s = one(db, 'SELECT seq FROM sessions WHERE week = ? AND done_at IS NULL ORDER BY seq LIMIT 1', [week]);
    return s ? moveSession(db, s.seq, week + 1) : [];
  }

  // Ahead: bring the next unfinished session from a later week into this week.
  function pullNext(db, week) {
    const s = one(db, 'SELECT seq FROM sessions WHERE week > ? AND done_at IS NULL ORDER BY seq LIMIT 1', [week]);
    return s ? moveSession(db, s.seq, week) : [];
  }

  // Bring every unfinished session from past weeks into the current week.
  function bringOverdue(db, currentWeek) {
    const s = one(db, 'SELECT seq FROM sessions WHERE week < ? AND done_at IS NULL ORDER BY seq LIMIT 1', [currentWeek]);
    return s ? moveSession(db, s.seq, currentWeek) : [];
  }

  function findOrderProblems(db) {
    let max = 0;
    let problems = 0;
    for (const r of all(db, 'SELECT week FROM sessions ORDER BY seq')) {
      if (r.week < max) problems += 1;
      else max = r.week;
    }
    return problems;
  }

  function repairOrder(db) {
    return transaction(db, () => {
      let max = 0;
      let fixed = 0;
      for (const r of all(db, 'SELECT seq, week FROM sessions ORDER BY seq')) {
        if (r.week < max) {
          run(db, 'UPDATE sessions SET week = ? WHERE seq = ?', [max, r.seq]);
          fixed += 1;
        } else {
          max = r.week;
        }
      }
      return fixed;
    });
  }

  // "H016" and "H139–H141" become one label such as "H016–H018".
  function codeRangeLabel(codes) {
    if (!codes.length) return '';
    const first = codes[0].split('–')[0];
    const last = codes[codes.length - 1].split('–').pop();
    return first === last ? first : `${first}–${last}`;
  }

  // ---------- weekly reviews ----------

  function getReviews(db) {
    return new Map(all(db, 'SELECT week, done_at FROM weekly_reviews').map((r) => [r.week, r.done_at]));
  }

  function setReviewDone(db, week, done, stamp) {
    if (done) {
      run(db, `INSERT INTO weekly_reviews (week, done_at) VALUES (?, ?)
          ON CONFLICT(week) DO UPDATE SET done_at = excluded.done_at`, [week, stamp]);
    } else {
      run(db, 'DELETE FROM weekly_reviews WHERE week = ?', [week]);
    }
  }

  // ---------- topics, checklists, logs ----------

  function getTopics(db) {
    return all(db, 'SELECT id, part, domain, weight, topic, session_refs, rating FROM topics ORDER BY id');
  }

  function setTopicRating(db, id, rating) {
    const value = rating == null ? null : Number(rating);
    if (value !== null && ![1, 2, 3].includes(value)) throw new TrackerError('Ratings go from 1 to 3.');
    run(db, 'UPDATE topics SET rating = ? WHERE id = ?', [value, id]);
  }

  function getChecklist(db, list) {
    return all(db, 'SELECT id, label, done_at FROM checklist_items WHERE list = ? ORDER BY position', [list]);
  }

  function setChecklistDone(db, id, done, stamp) {
    run(db, 'UPDATE checklist_items SET done_at = ? WHERE id = ?', [done ? stamp : null, id]);
  }

  function logConfig(kind) {
    const config = LOGS[kind];
    if (!config) throw new TrackerError(`Unknown log: ${kind}`);
    return config;
  }

  function getLog(db, kind) {
    const { table, columns } = logConfig(kind);
    return all(db, `SELECT id, ${columns.join(', ')} FROM ${table} ORDER BY id`);
  }

  function addLogRow(db, kind, today) {
    const { table } = logConfig(kind);
    run(db, `INSERT INTO ${table} (logged_on) VALUES (?)`, [today]);
    return one(db, 'SELECT last_insert_rowid() AS id').id;
  }

  function updateLogCell(db, kind, id, column, value) {
    const { table, columns } = logConfig(kind);
    if (!columns.includes(column)) throw new TrackerError(`Unknown column: ${column}`);
    run(db, `UPDATE ${table} SET ${column} = ? WHERE id = ?`, [String(value ?? ''), id]);
  }

  function deleteLogRow(db, kind, id) {
    const { table } = logConfig(kind);
    run(db, `DELETE FROM ${table} WHERE id = ?`, [id]);
  }

  // ---------- pace ----------

  // The session whose planned (number-order) total first reaches `hours`.
  function planTargetCode(sessions, hours) {
    let total = 0;
    for (const s of sessions) {
      total += s.hours;
      if (total >= hours) return s.code.split('–').pop();
    }
    return sessions.length ? sessions[sessions.length - 1].code.split('–').pop() : '';
  }

  function computePace(db, today) {
    const sessions = getSessions(db);
    const start = getMeta(db, 'start_date');
    const hasStart = isIsoDate(start);
    const totalHours = sessions.reduce((sum, s) => sum + s.hours, 0);
    const doneHours = sessions.reduce((sum, s) => sum + (s.done_at ? s.hours : 0), 0);
    const next = sessions.find((s) => !s.done_at) || null;

    let currentWeek;
    let startsInFuture = false;
    if (hasStart) {
      const w = weekOfDate(start, today);
      startsInFuture = w === 0;
      currentWeek = Math.max(1, w);
    } else {
      currentWeek = next ? next.week : (sessions.length ? sessions[sessions.length - 1].week : 1);
    }

    const targetEnd = Math.min(totalHours, HOURS_PER_WEEK * currentWeek);
    const targetPrev = Math.min(totalHours, HOURS_PER_WEEK * (currentWeek - 1));
    let status;
    let amount = 0;
    if (totalHours > 0 && doneHours >= totalHours) status = 'complete';
    else if (!hasStart) status = 'no-start';
    else if (doneHours > targetEnd) {
      status = 'ahead';
      amount = doneHours - targetEnd;
    } else if (doneHours < targetPrev) {
      status = 'behind';
      amount = targetPrev - doneHours;
    } else status = 'on-track';

    const overdueCount = hasStart
      ? sessions.filter((s) => !s.done_at && s.week < currentWeek).length
      : 0;

    const history = [];
    if (hasStart && !startsInFuture) {
      for (let w = 1; w <= currentWeek; w += 1) {
        const range = weekRange(start, w);
        const target = Math.min(totalHours, HOURS_PER_WEEK * w);
        const doneByEnd = sessions
          .filter((s) => s.done_at && s.done_at.slice(0, 10) <= range.to)
          .reduce((sum, s) => sum + s.hours, 0);
        history.push({
          week: w,
          from: range.from,
          to: range.to,
          target,
          targetCode: planTargetCode(sessions, target),
          doneByEnd,
          diff: doneByEnd - target,
          inProgress: w === currentWeek,
        });
      }
    }

    return {
      hasStart,
      start: hasStart ? start : '',
      startsInFuture,
      currentWeek,
      totalHours,
      doneHours,
      targetEnd,
      targetCode: planTargetCode(sessions, targetEnd),
      targetPrevCode: targetPrev > 0 ? planTargetCode(sessions, targetPrev) : '',
      status,
      amount,
      next,
      overdueCount,
      history,
    };
  }

  function hoursLabel(n) {
    return `${n} ${n === 1 ? 'hour' : 'hours'}`;
  }

  function statusText(pace) {
    switch (pace.status) {
      case 'complete': return 'plan complete';
      case 'no-start': return 'no start date set';
      case 'ahead': return `${hoursLabel(pace.amount)} ahead of plan`;
      case 'behind': return `${hoursLabel(pace.amount)} behind plan`;
      default: return 'on track';
    }
  }

  // ---------- inline Markdown rendering (escapes everything first) ----------

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function renderEmphasis(escaped) {
    return escaped
      .replace(/\*\*(?=\S)([^*]+?)(?<=\S)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^\w*])\*(?=\S)([^*]+?)(?<=\S)\*(?![\w*])/g, '$1<em>$2</em>');
  }

  function renderCodeAndEmphasis(md) {
    return md.split(/(`[^`]*`)/).map((part) => {
      if (part.length >= 2 && part.startsWith('`') && part.endsWith('`')) {
        return `<code>${escapeHtml(part.slice(1, -1))}</code>`;
      }
      return renderEmphasis(escapeHtml(part));
    }).join('');
  }

  // Links to http(s) URLs become <a> tags. Any other link target (such as an
  // in-page "#anchor") is dropped and only the link text is kept.
  function renderInline(md) {
    const links = [];
    const withTokens = String(md).replace(
      /\[((?:[^\]`]|`[^`]*`)+)\]\(([^\s)]+)\)/g,
      (match, text, url) => {
        links.push(/^https?:\/\//.test(url)
          ? `<a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${renderCodeAndEmphasis(text)}</a>`
          : renderCodeAndEmphasis(text));
        return `\u0000${links.length - 1}\u0000`;
      });
    return renderCodeAndEmphasis(withTokens).replace(/\u0000(\d+)\u0000/g, (m, i) => links[Number(i)]);
  }

  // Paragraphs, "- " bullet lists, and "1. " numbered lists, for the help text.
  function renderBlocks(md) {
    const out = [];
    let items = null;
    let tag = '';
    const flush = () => {
      if (items) out.push(`<${tag}>${items.join('')}</${tag}>`);
      items = null;
    };
    for (const raw of String(md).split('\n')) {
      const line = raw.trim();
      const bullet = /^-\s+(.*)$/.exec(line);
      const numbered = /^\d+\.\s+(.*)$/.exec(line);
      const item = bullet || numbered;
      if (item) {
        const itemTag = bullet ? 'ul' : 'ol';
        if (items && itemTag !== tag) flush();
        if (!items) {
          items = [];
          tag = itemTag;
        }
        items.push(`<li>${renderInline(item[1])}</li>`);
        continue;
      }
      flush();
      if (line) out.push(`<p>${renderInline(line)}</p>`);
    }
    flush();
    return out.join('');
  }

  // ---------- Markdown export ----------

  function cell(value) {
    return String(value ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
  }

  function exportMarkdown(db, today) {
    const meta = getAllMeta(db);
    const sessions = getSessions(db);
    const reviews = getReviews(db);
    const pace = computePace(db, today);
    const out = [];

    out.push('# Okta Certified Developer (OKDEV1) study progress', '');
    out.push(`Exported from the study tracker on ${today}.`, '');
    out.push(`- Start date: ${meta.start_date || ''}`);
    out.push(`- Target exam date: ${meta.target_exam_date || ''}`);
    out.push(`- Exam booked on: ${meta.exam_booked_on || ''}`);
    out.push(`- Result: ${meta.result || ''}`);
    out.push(`- Done: ${pace.doneHours} of ${pace.totalHours} hours (${statusText(pace)})`);
    out.push(`- Next session: ${pace.next ? pace.next.code : 'none, the plan is complete'}`, '');

    out.push('## Plan', '');
    const lastWeek = Math.max(PLAN_WEEKS, pace.currentWeek, ...sessions.map((s) => s.week));
    for (let w = 1; w <= lastWeek; w += 1) {
      const inWeek = sessions.filter((s) => s.week === w);
      if (w > PLAN_WEEKS && !inWeek.length && !reviews.has(w)) continue;
      const range = pace.hasStart ? weekRange(pace.start, w) : null;
      out.push(`### Week ${w}${range ? ` (${range.from} to ${range.to})` : ''}`, '');
      out.push(`- [${reviews.has(w) ? 'x' : ' '}] Weekly review hour`, '');
      if (!inWeek.length) out.push('No sessions in this week.');
      for (const s of inWeek) {
        const done = s.done_at ? ` (done ${s.done_at.slice(0, 10)})` : '';
        out.push(`- [${s.done_at ? 'x' : ' '}] **${s.code}** ${s.body}${done}`);
      }
      out.push('');
    }

    if (pace.history.length) {
      out.push('## Pace by week', '');
      out.push('| Week | Dates | Target: done through | Hours done by end of week | Ahead (+) or behind (-) |');
      out.push('|---|---|---|---|---|');
      for (const h of pace.history) {
        const diff = h.diff > 0 ? `+${h.diff}` : String(h.diff);
        out.push(`| ${h.week} | ${h.from} to ${h.to} | ${h.targetCode} | ${h.doneByEnd}${h.inProgress ? ' (so far)' : ''} | ${diff} |`);
      }
      out.push('');
    }

    out.push('## Topic tracker', '');
    out.push('Ratings: 1 = can\'t explain it, 2 = can explain it, 3 = can explain it and do it in your org.', '');
    const topics = getTopics(db);
    let lastGroup = '';
    for (const t of topics) {
      const group = `${t.part}|${t.domain}`;
      const partTwo = t.part === 'Part II';
      if (group !== lastGroup) {
        if (lastGroup) out.push('');
        out.push(partTwo ? `**${t.part}: ${t.domain}**` : `**${t.part}: ${t.domain} (${t.weight})**`, '');
        out.push(partTwo ? '| Use case | Weight | Sessions | Rating |' : '| Topic | Sessions | Rating |');
        out.push(partTwo ? '|---|---|---|---|' : '|---|---|---|');
        lastGroup = group;
      }
      const rating = t.rating == null ? '' : String(t.rating);
      out.push(partTwo
        ? `| ${cell(t.topic)} | ${cell(t.weight)} | ${cell(t.session_refs)} | ${rating} |`
        : `| ${cell(t.topic)} | ${cell(t.session_refs)} | ${rating} |`);
    }
    out.push('');

    for (const [list, title] of Object.entries(CHECKLIST_TITLES)) {
      out.push(`## ${title}`, '');
      for (const item of getChecklist(db, list)) out.push(`- [${item.done_at ? 'x' : ' '}] ${item.label}`);
      out.push('');
    }

    for (const kind of Object.keys(LOGS)) {
      const { title, headers, columns } = LOGS[kind];
      out.push(`## ${title}`, '');
      out.push(`| ${headers.join(' | ')} |`);
      out.push(`|${headers.map(() => '---').join('|')}|`);
      const rows = getLog(db, kind);
      if (!rows.length) out.push(`|${headers.map(() => ' ').join('|')}|`);
      for (const r of rows) out.push(`| ${columns.map((c) => cell(r[c])).join(' | ')} |`);
      out.push('');
    }

    return out.join('\n');
  }

  root.TrackerCore = {
    SCHEMA_VERSION,
    HOURS_PER_WEEK,
    PLAN_WEEKS,
    LOGS,
    CHECKLIST_TITLES,
    TrackerError,
    todayIso,
    nowStamp,
    isIsoDate,
    weekOfDate,
    weekRange,
    createDatabase,
    openDatabase,
    refreshPlanText,
    getMeta,
    getAllMeta,
    setMeta,
    getSessions,
    setSessionDone,
    moveSession,
    pushUnfinished,
    pullNext,
    bringOverdue,
    findOrderProblems,
    repairOrder,
    codeRangeLabel,
    getReviews,
    setReviewDone,
    getTopics,
    setTopicRating,
    getChecklist,
    setChecklistDone,
    getLog,
    addLogRow,
    updateLogCell,
    deleteLogRow,
    computePace,
    statusText,
    hoursLabel,
    escapeHtml,
    renderInline,
    renderBlocks,
    exportMarkdown,
  };
}(typeof window !== 'undefined' ? window : globalThis));
