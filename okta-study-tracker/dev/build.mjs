// Builds okta-study-tracker.html from the Markdown checklist.
//
//   node dev/build.mjs
//
// 1. Parses ../../okta-developer-study-checklist.md into seed data (phases,
//    sessions, topics, checklists, help text) and checks the counts.
// 2. Inlines the CSS, sql.js (JavaScript and WebAssembly), the tracker code,
//    and the seed data into one HTML file that works offline from disk.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DEV = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DEV, '..');
const CHECKLIST = path.resolve(ROOT, '..', 'okta-developer-study-checklist.md');
const OUTPUT = path.join(ROOT, 'okta-study-tracker.html');
const SEED_OUT = path.join(DEV, 'seed.json');
const SQLJS_VERSION = '1.17.0';

function fail(message) {
  console.error(`Build failed: ${message}`);
  process.exit(1);
}

function check(condition, message) {
  if (!condition) fail(message);
}

// ---------- parse the checklist ----------

function sectionLines(lines, heading) {
  const start = lines.findIndex((l) => l === heading);
  check(start >= 0, `missing section "${heading}"`);
  const out = [];
  for (let i = start + 1; i < lines.length; i += 1) {
    if (lines[i].startsWith('## ') || lines[i] === '---') break;
    out.push(lines[i]);
  }
  return out;
}

function blockAfterLabel(lines, label) {
  const start = lines.findIndex((l) => l === label);
  check(start >= 0, `missing "${label}"`);
  const out = [];
  let started = false;
  for (let i = start + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (!line.trim()) {
      if (started) break;
      continue;
    }
    if (line.startsWith('#') || /^\*\*.+\*\*$/.test(line)) break;
    started = true;
    out.push(line);
  }
  return out.join('\n');
}

function parseChecklist(markdown) {
  const lines = markdown.split('\n');
  const phases = [];
  const sessions = [];
  let phase = null;
  let week = null;
  let inPhaseIntro = false;

  for (const line of lines) {
    const phaseMatch = /^## Phase (\d+): (.+) \((H\d{3}–H\d{3})\)$/.exec(line);
    if (phaseMatch) {
      phase = { id: Number(phaseMatch[1]), name: phaseMatch[2], rangeLabel: phaseMatch[3], intro: '' };
      phases.push(phase);
      week = null;
      inPhaseIntro = true;
      continue;
    }
    if (line.startsWith('## ')) {
      phase = null;
      week = null;
      inPhaseIntro = false;
      continue;
    }
    const weekMatch = /^### Week (\d+)$/.exec(line);
    if (weekMatch) {
      week = Number(weekMatch[1]);
      inPhaseIntro = false;
      continue;
    }
    if (line.startsWith('### ')) {
      week = null;
      inPhaseIntro = false;
      continue;
    }
    if (inPhaseIntro && phase && line.trim()) {
      phase.intro = phase.intro ? `${phase.intro}\n${line.trim()}` : line.trim();
      continue;
    }
    const sessionMatch = /^- \[ \] \*\*(H(\d{3})(?:–H(\d{3}))?)\*\* (.+)$/.exec(line);
    if (sessionMatch) {
      check(phase && week, `session outside a phase or week: ${line.slice(0, 40)}`);
      const first = Number(sessionMatch[2]);
      const last = sessionMatch[3] ? Number(sessionMatch[3]) : first;
      const body = sessionMatch[4].trim();
      sessions.push({
        code: sessionMatch[1],
        firstHour: first,
        hours: last - first + 1,
        phaseId: phase.id,
        plannedWeek: week,
        isDeliverable: body.startsWith('**Deliverable'),
        body,
      });
    }
  }

  // Topic tracker tables
  const topics = [];
  const trackerStart = lines.findIndex((l) => l === '## Topic tracker');
  check(trackerStart >= 0, 'missing topic tracker');
  let part = null;
  let domain = null;
  let weight = null;
  for (let i = trackerStart + 1; i < lines.length; i += 1) {
    const line = lines[i];
    if (line.startsWith('## ')) break;
    if (line === '### Part I') { part = 'Part I'; continue; }
    if (line === '### Part II') { part = 'Part II'; domain = 'Hands-on use cases'; weight = null; continue; }
    const domainMatch = /^\*\*(.+) \((\d+%)\)\*\*$/.exec(line);
    if (domainMatch) { domain = domainMatch[1]; weight = domainMatch[2]; continue; }
    if (!line.startsWith('| ') || line.startsWith('| Topic ') || line.startsWith('| Use case ')) continue;
    const cells = line.split('|').slice(1, -1).map((c) => c.trim());
    if (part === 'Part I') {
      check(cells.length === 3 && domain, `bad Part I row: ${line}`);
      topics.push({ part, domain, weight, topic: cells[0], sessionRefs: cells[1] });
    } else if (part === 'Part II') {
      check(cells.length === 4, `bad Part II row: ${line}`);
      topics.push({ part, domain, weight: cells[1], topic: cells[0], sessionRefs: cells[2] });
    }
  }

  const checklistItems = (heading) => sectionLines(lines, heading)
    .filter((l) => l.startsWith('- [ ] '))
    .map((l) => l.slice(6).trim());

  const checklists = {
    ready: checklistItems('## Ready to book?'),
    examday: checklistItems('## Exam day'),
  };

  const help = {
    examFacts: sectionLines(lines, '## Exam facts').filter((l) => l.trim()).join('\n'),
    routine: blockAfterLabel(lines, '**Each session (one hour)**'),
    conventions: blockAfterLabel(lines, '**Other conventions**'),
  };

  return { phases, sessions, topics, checklists, help };
}

// ---------- validate ----------

function validate(seed) {
  const { phases, sessions, topics, checklists } = seed;
  check(phases.length === 6 && phases.every((p, i) => p.id === i), `expected phases 0-5, got ${phases.length}`);
  check(sessions.length === 148, `expected 148 session rows, got ${sessions.length}`);
  let expectedHour = 1;
  for (const s of sessions) {
    check(s.firstHour === expectedHour, `sessions out of sequence at ${s.code}`);
    expectedHour += s.hours;
  }
  check(expectedHour - 1 === 150, `expected 150 hours, got ${expectedHour - 1}`);
  for (let w = 1; w <= 25; w += 1) {
    const hours = sessions.filter((s) => s.plannedWeek === w).reduce((sum, s) => sum + s.hours, 0);
    check(hours === 6, `week ${w} has ${hours} hours, expected 6`);
  }
  check(topics.length === 51, `expected 51 topics, got ${topics.length}`);
  check(checklists.ready.length === 4, `expected 4 "Ready to book?" items, got ${checklists.ready.length}`);
  check(checklists.examday.length === 9, `expected 9 exam day items, got ${checklists.examday.length}`);
  check(seed.help.examFacts && seed.help.routine && seed.help.conventions, 'help text missing');
}

// ---------- assemble the HTML ----------

function assertInlineSafe(name, text) {
  check(!/<\/script/i.test(text), `${name} contains "</script"`);
  check(!/<!--/.test(text), `${name} contains "<!--"`);
  check(!/<script/i.test(text), `${name} contains "<script"`);
}

function fill(template, values) {
  let out = template;
  for (const [token, value] of Object.entries(values)) {
    check(out.includes(token), `template is missing ${token}`);
    out = out.split(token).join(value);
  }
  return out;
}

const markdown = fs.readFileSync(CHECKLIST, 'utf8');
const parsed = parseChecklist(markdown);
const seed = {
  source: 'okta-developer-study-checklist.md',
  ...parsed,
};
validate(seed);
fs.writeFileSync(SEED_OUT, `${JSON.stringify(seed, null, 2)}\n`);

const read = (file) => fs.readFileSync(path.join(DEV, file), 'utf8');
const css = read('app.css');
const core = read('core.js');
const app = read('app.js');
const sqljs = read('vendor/sql-wasm.js');
const sqljsLicense = read('vendor/LICENSE');
const wasm = fs.readFileSync(path.join(DEV, 'vendor/sql-wasm.wasm')).toString('base64');
const seedJson = JSON.stringify(seed).replace(/</g, '\\u003c');

for (const [name, text] of [['app.css', css], ['core.js', core], ['app.js', app], ['sql-wasm.js', sqljs]]) {
  assertInlineSafe(name, text);
}
check(!sqljsLicense.includes('*/'), 'sql.js license text contains "*/"');

const html = fill(read('template.html'), {
  '/*__CSS__*/': css,
  '__SQLJS_LICENSE__': sqljsLicense.trim(),
  '/*__SQLJS__*/': sqljs,
  '/*__CORE__*/': core,
  '/*__APP__*/': app,
  '__SEED_JSON__': seedJson,
  '__SQLJS_WASM_BASE64__': wasm,
  '__BUILD_INFO__': `Built ${new Date().toISOString().slice(0, 10)} from ${seed.source} with sql.js ${SQLJS_VERSION}`,
});

fs.writeFileSync(OUTPUT, html);
const kb = Math.round(fs.statSync(OUTPUT).size / 1024);
console.log(`Wrote ${path.relative(process.cwd(), OUTPUT)} (${kb} KB): ${seed.sessions.length} sessions, ${seed.topics.length} topics`);
