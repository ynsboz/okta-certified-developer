/*
 * Okta study tracker UI. TrackerCore does the data work; this file draws the
 * page and saves the SQLite database to a file the user picks, through
 * Chrome's File System Access API.
 */
(function () {
  'use strict';

  const Core = window.TrackerCore;
  const seed = JSON.parse(document.getElementById('seed-data').textContent);
  const SQLITE_TYPES = [{
    description: 'SQLite database',
    accept: { 'application/x-sqlite3': ['.sqlite', '.sqlite3', '.db'] },
  }];
  const SAVE_DELAY_MS = 300;
  const DRAG_TYPE = 'application/x-okta-session';
  const IDB = { name: 'okta-study-tracker', store: 'handles', key: 'progress-file' };
  const RATING_LABELS = { 1: "1: can't explain it", 2: '2: can explain it', 3: '3: can explain it and do it' };
  const LOG_FIELDS = {
    practice: [
      { col: 'logged_on', type: 'date' },
      { col: 'exam', type: 'text', list: 'exam-names' },
      { col: 'part1', type: 'text' },
      { col: 'part2', type: 'text' },
      { col: 'weakest', type: 'textarea' },
      { col: 'next_steps', type: 'textarea' },
    ],
    debug: [
      { col: 'logged_on', type: 'date' },
      { col: 'doing', type: 'textarea' },
      { col: 'error', type: 'textarea' },
      { col: 'cause', type: 'textarea' },
      { col: 'fix', type: 'textarea' },
    ],
  };
  const SETTINGS = [
    ['set-start', 'start_date'],
    ['set-target', 'target_exam_date'],
    ['set-booked', 'exam_booked_on'],
    ['set-result', 'result'],
  ];

  const $ = (selector) => document.querySelector(selector);

  const state = {
    SQL: null,
    db: null,
    handle: null,
    tab: 'plan',
    weekOpen: new Map(),
    changeId: 0,
    savedId: 0,
    saving: false,
    saveQueued: false,
    saveTimer: null,
    hourToSeq: new Map(),
    maxWeekShown: Core.PLAN_WEEKS,
  };

  // ---------- DOM helpers ----------

  // `html` is only ever given output from Core.renderInline or
  // Core.renderBlocks, which escape their input first.
  function h(tag, props, ...children) {
    const el = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value == null || value === false) continue;
      if (key === 'class') el.className = value;
      else if (key === 'text') el.textContent = value;
      else if (key === 'html') el.innerHTML = value;
      else if (key === 'dataset') Object.assign(el.dataset, value);
      else if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2), value);
      else if (value === true) el.setAttribute(key, '');
      else el.setAttribute(key, String(value));
    }
    for (const child of children.flat(Infinity)) {
      if (child == null || child === false) continue;
      el.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return el;
  }

  function show(id) {
    for (const view of ['unsupported', 'start', 'app']) document.getElementById(view).hidden = view !== id;
  }

  function formatDate(iso, withYear = false) {
    if (!Core.isIsoDate(iso)) return iso || '';
    const [y, m, d] = iso.split('-').map(Number);
    const options = withYear ? { year: 'numeric', month: 'short', day: 'numeric' } : { month: 'short', day: 'numeric' };
    return new Date(y, m - 1, d).toLocaleDateString(undefined, options);
  }

  function weekDatesLabel(start, week) {
    const range = Core.weekRange(start, week);
    return `${formatDate(range.from)} – ${formatDate(range.to)}`;
  }

  function plainText(md) {
    return String(md).replace(/[`*]/g, '').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  }

  let toastTimer = null;
  function toast(message, kind = 'info') {
    const el = $('#toast');
    el.textContent = message;
    el.className = `toast ${kind}`;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, kind === 'error' ? 9000 : 6000);
  }

  function download(filename, blob) {
    const url = URL.createObjectURL(blob);
    const a = h('a', { href: url, download: filename });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  // ---------- remembering the file between visits (IndexedDB) ----------

  function idbOpen() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(IDB.name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(IDB.store);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function idbRequest(mode, fn) {
    const db = await idbOpen();
    try {
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(IDB.store, mode);
        const req = fn(tx.objectStore(IDB.store));
        tx.oncomplete = () => resolve(req.result);
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    } finally {
      db.close();
    }
  }

  async function rememberHandle(handle) {
    try {
      await idbRequest('readwrite', (store) => store.put(handle, IDB.key));
    } catch (err) {
      console.warn("Couldn't remember the progress file for next time:", err);
    }
  }

  async function loadRememberedHandle() {
    try {
      const handle = await idbRequest('readonly', (store) => store.get(IDB.key));
      return handle && typeof handle.getFile === 'function' ? handle : null;
    } catch {
      return null;
    }
  }

  // ---------- start screen ----------

  function showStartError(message) {
    const el = $('#start-error');
    el.textContent = message;
    el.hidden = !message;
  }

  async function renderStart() {
    const remembered = await loadRememberedHandle();
    const actions = $('#start-actions');
    actions.replaceChildren();
    if (remembered) {
      actions.append(
        h('button', { type: 'button', class: 'primary', id: 'start-continue', onclick: () => continueWith(remembered) },
          `Continue with ${remembered.name}`),
        h('button', { type: 'button', id: 'start-open', onclick: openExisting }, 'Open a different file'),
        h('button', { type: 'button', id: 'start-create', onclick: createNew }, 'Create a new progress file'));
    } else {
      actions.append(
        h('button', { type: 'button', class: 'primary', id: 'start-create', onclick: createNew }, 'Create a new progress file'),
        h('button', { type: 'button', id: 'start-open', onclick: openExisting }, 'Open an existing progress file'));
    }
  }

  async function createNew() {
    showStartError('');
    let handle;
    try {
      handle = await window.showSaveFilePicker({ suggestedName: 'okta-study-progress.sqlite', types: SQLITE_TYPES });
    } catch (err) {
      if (err.name !== 'AbortError') showStartError(`Couldn't create the file: ${err.message}`);
      return;
    }
    const db = Core.createDatabase(state.SQL, seed, { today: Core.todayIso() });
    await connect(handle, db, { isNew: true });
    await saveNow();
  }

  async function openExisting() {
    showStartError('');
    let handle;
    try {
      [handle] = await window.showOpenFilePicker({ types: SQLITE_TYPES, multiple: false });
    } catch (err) {
      if (err.name !== 'AbortError') showStartError(`Couldn't open the file: ${err.message}`);
      return;
    }
    await openHandle(handle);
  }

  async function continueWith(handle) {
    showStartError('');
    try {
      const permission = await handle.requestPermission({ mode: 'readwrite' });
      if (permission !== 'granted') {
        showStartError('Chrome needs permission to edit the file. Click Continue again and choose Allow.');
        return;
      }
    } catch (err) {
      showStartError(`Couldn't reopen ${handle.name} (${err.message}). Use "Open a different file" to pick it again.`);
      return;
    }
    await openHandle(handle);
  }

  async function openHandle(handle) {
    let db;
    try {
      const file = await handle.getFile();
      db = Core.openDatabase(state.SQL, new Uint8Array(await file.arrayBuffer()));
    } catch (err) {
      showStartError(err instanceof Core.TrackerError ? err.message : `Couldn't read ${handle.name}: ${err.message}`);
      return;
    }
    // A file made from an older checklist gets the current wording; its
    // progress stays as it is.
    let refreshed = 0;
    try {
      refreshed = Core.refreshPlanText(db, seed);
    } catch (err) {
      console.warn("Couldn't update the plan wording in this file:", err);
    }
    await connect(handle, db, { isNew: false, unsaved: refreshed > 0 });
    await checkWritePermission();
    if (refreshed) {
      toast(`Updated the wording of ${refreshed} plan ${refreshed === 1 ? 'item' : 'items'} to match the latest checklist. Your progress is unchanged.`);
      await saveNow();
    }
  }

  async function connect(handle, db, { isNew, unsaved = false }) {
    if (state.db) state.db.close();
    state.db = db;
    state.handle = handle;
    state.changeId = isNew || unsaved ? 1 : 0;
    state.savedId = 0;
    state.weekOpen = new Map();
    buildHourIndex();
    $('#file-name').textContent = handle.name;
    loadSettingsInputs();
    hidePermissionBanner();
    $('#order-banner').hidden = Core.findOrderProblems(db) === 0;
    await rememberHandle(handle);
    show('app');
    selectTab('plan');
    setSaveStatus(isNew || unsaved ? 'pending' : 'opened');
    render();
  }

  async function waitForSave(timeoutMs = 5000) {
    const started = Date.now();
    while (state.saving && Date.now() - started < timeoutMs) {
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
  }

  async function switchFile() {
    await waitForSave();
    if (isDirty()) await saveNow();
    await waitForSave();
    if (isDirty() && !window.confirm('Your latest changes have not been saved to the file. Switch anyway?')) return;
    if (state.db) state.db.close();
    state.db = null;
    state.handle = null;
    await renderStart();
    show('start');
  }

  // ---------- saving ----------

  function isDirty() {
    return Boolean(state.db) && (state.saving || state.savedId !== state.changeId);
  }

  function setSaveStatus(kind) {
    const el = $('#save-status');
    const time = new Date().toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    const text = {
      opened: 'All changes saved',
      pending: 'Unsaved changes',
      saving: 'Saving…',
      saved: `Saved at ${time}`,
      error: 'Not saved',
    }[kind];
    el.textContent = text;
    el.className = `save-status ${kind === 'saved' || kind === 'opened' ? 'saved' : ''} ${kind === 'error' ? 'error' : ''}`;
  }

  function scheduleSave() {
    setSaveStatus('pending');
    clearTimeout(state.saveTimer);
    state.saveTimer = setTimeout(saveNow, SAVE_DELAY_MS);
  }

  async function saveNow() {
    clearTimeout(state.saveTimer);
    if (!state.db || !state.handle) return;
    if (state.saving) {
      state.saveQueued = true;
      return;
    }
    state.saving = true;
    const id = state.changeId;
    let ok = false;
    setSaveStatus('saving');
    try {
      const bytes = state.db.export();
      const writable = await state.handle.createWritable();
      await writable.write(bytes);
      await writable.close();
      state.savedId = id;
      ok = true;
      hidePermissionBanner();
      setSaveStatus(state.savedId === state.changeId ? 'saved' : 'pending');
    } catch (err) {
      console.error('Save failed:', err);
      setSaveStatus('error');
      showPermissionBanner(err);
    } finally {
      state.saving = false;
      const queued = state.saveQueued;
      state.saveQueued = false;
      if (ok && (queued || state.savedId !== state.changeId)) saveNow();
    }
  }

  function showPermissionBanner(err) {
    let reason;
    if (err && err.name === 'NotAllowedError') reason = 'Chrome needs your permission to edit the file.';
    else if (err && err.name === 'NotFoundError') reason = 'The file was moved or deleted. Download a database copy so nothing is lost, then use Switch file.';
    else reason = err && err.message ? err.message : 'Chrome needs your permission to edit the file.';
    $('#permission-text').textContent = `Changes aren't being saved to ${state.handle ? state.handle.name : 'the file'}. ${reason}`;
    $('#permission-banner').hidden = false;
  }

  function hidePermissionBanner() {
    $('#permission-banner').hidden = true;
  }

  async function checkWritePermission() {
    try {
      const permission = await state.handle.queryPermission({ mode: 'readwrite' });
      if (permission !== 'granted') showPermissionBanner({ name: 'NotAllowedError' });
    } catch {
      // Some handles can't report permission; the first save will tell us.
    }
  }

  async function allowSaving() {
    try {
      const permission = await state.handle.requestPermission({ mode: 'readwrite' });
      if (permission !== 'granted') {
        toast('Chrome still has no permission to edit the file.', 'error');
        return;
      }
      hidePermissionBanner();
      if (isDirty()) await saveNow();
    } catch (err) {
      toast(`Couldn't get permission: ${err.message}`, 'error');
    }
  }

  // Every edit goes through here: run it, save soon, redraw.
  function change(fn, { rerender = true } = {}) {
    let result;
    try {
      result = fn();
    } catch (err) {
      console.error(err);
      toast(err instanceof Core.TrackerError ? err.message : `That didn't work: ${err.message}`, 'error');
      if (rerender) render();
      return undefined;
    }
    state.changeId += 1;
    scheduleSave();
    if (rerender) render();
    return result;
  }

  // ---------- moving sessions ----------

  function buildHourIndex() {
    state.hourToSeq = new Map();
    for (const s of Core.getSessions(state.db)) {
      for (let i = 0; i < s.hours; i += 1) state.hourToSeq.set(s.first_hour + i, s.seq);
    }
  }

  function moveWithToast(fn, targetWeek) {
    state.weekOpen.set(targetWeek, true);
    const moved = change(fn);
    if (!moved || !moved.length) {
      if (moved) toast('Nothing to move.');
      return;
    }
    const label = Core.codeRangeLabel(moved);
    const together = moved.length > 1
      ? ` ${moved.length} sessions moved together so they stay in number order.`
      : '';
    toast(`Moved ${label} to week ${targetWeek}.${together}`);
  }

  function addDropTarget(section, week) {
    section.addEventListener('dragover', (event) => {
      if (!event.dataTransfer || !event.dataTransfer.types.includes(DRAG_TYPE)) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
      section.classList.add('drop-target');
    });
    section.addEventListener('dragleave', (event) => {
      if (!section.contains(event.relatedTarget)) section.classList.remove('drop-target');
    });
    section.addEventListener('drop', (event) => {
      section.classList.remove('drop-target');
      const seq = Number(event.dataTransfer && event.dataTransfer.getData(DRAG_TYPE));
      if (!seq) return;
      event.preventDefault();
      moveWithToast(() => Core.moveSession(state.db, seq, week), week);
    });
  }

  function jumpTo(seq) {
    const session = Core.getSessions(state.db).find((s) => s.seq === seq);
    if (!session) return;
    state.weekOpen.set(session.week, true);
    selectTab('plan');
    render();
    const el = document.getElementById(`session-${seq}`);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
  }

  // ---------- rendering ----------

  function render() {
    if (!state.db) return;
    const focusedId = document.activeElement && document.activeElement.id;
    const today = Core.todayIso();
    const model = {
      today,
      sessions: Core.getSessions(state.db),
      reviews: Core.getReviews(state.db),
      pace: Core.computePace(state.db, today),
      topics: Core.getTopics(state.db),
    };
    renderSummary(model);
    renderPlan(model);
    renderTopics(model);
    renderChecklists();
    if (state.tab === 'logs') renderLogs();
    if (focusedId) {
      const el = document.getElementById(focusedId);
      if (el && el !== document.activeElement) el.focus({ preventScroll: true });
    }
  }

  function statusSentence(pace) {
    switch (pace.status) {
      case 'complete':
        return 'Plan complete. Book the exam once the "Ready to book?" checklist is done.';
      case 'no-start':
        return 'Set a start date to see whether you are ahead or behind.';
      case 'ahead':
        return `${Core.hoursLabel(pace.amount)} ahead of plan.`;
      case 'behind':
        return `${Core.hoursLabel(pace.amount)} behind plan. The target for the end of last week was to finish ${pace.targetPrevCode}.`;
      default:
        return pace.startsInFuture
          ? `The plan starts on ${formatDate(pace.start, true)}.`
          : `On track. This week's target is to finish ${pace.targetCode}.`;
    }
  }

  function renderSummary({ pace }) {
    const box = $('#summary');
    box.replaceChildren();
    let weekLine;
    if (!pace.hasStart) weekLine = 'No start date set';
    else if (pace.startsInFuture) weekLine = `Starts ${formatDate(pace.start, true)}`;
    else if (pace.currentWeek <= Core.PLAN_WEEKS) weekLine = `Week ${pace.currentWeek} of ${Core.PLAN_WEEKS}`;
    else weekLine = `Week ${pace.currentWeek}, past the ${Core.PLAN_WEEKS}-week plan`;

    box.append(
      h('div', { class: 'summary-main' },
        h('div', { class: 'summary-week', id: 'summary-week', text: weekLine }),
        h('div', { class: 'summary-hours', id: 'summary-hours' },
          h('strong', { text: `${pace.doneHours} of ${pace.totalHours} hours done` })),
        h('progress', { max: pace.totalHours, value: pace.doneHours, 'aria-label': 'Hours done' })),
      h('p', { class: `summary-status status-${pace.status}`, id: 'summary-status', text: statusSentence(pace) }),
      pace.next
        ? h('p', { class: 'summary-next' }, 'Next session: ',
          h('button', { type: 'button', class: 'link', id: 'summary-next', onclick: () => jumpTo(pace.next.seq) }, pace.next.code),
          ` in week ${pace.next.week}.`)
        : null);

    if (pace.history.length) {
      const rows = pace.history.map((row) => {
        const diffText = row.diff > 0 ? `+${row.diff}` : String(row.diff);
        return h('tr', {},
          h('td', { text: String(row.week) }),
          h('td', { text: `${formatDate(row.from)} – ${formatDate(row.to)}` }),
          h('td', { text: row.targetCode }),
          h('td', { text: `${row.doneByEnd}${row.inProgress ? ' so far' : ''}` }),
          h('td', { class: row.diff > 0 ? 'plus' : row.diff < 0 ? 'minus' : '', text: diffText }));
      });
      box.append(h('details', { id: 'pace-history' },
        h('summary', { text: 'Pace by week' }),
        h('div', { class: 'table-wrap' },
          h('table', {},
            h('thead', {}, h('tr', {},
              ['Week', 'Dates', 'Target: finish', 'Hours done by end of week', 'Ahead (+) or behind (-)']
                .map((label) => h('th', { text: label })))),
            h('tbody', {}, rows)))));
    }

    const banner = $('#overdue');
    banner.replaceChildren();
    banner.hidden = pace.overdueCount === 0;
    if (pace.overdueCount) {
      const n = pace.overdueCount;
      banner.append(
        h('span', { text: `${n} unfinished ${n === 1 ? 'session is' : 'sessions are'} still in past weeks.` }),
        h('button', {
          type: 'button',
          id: 'overdue-move',
          onclick: () => moveWithToast(() => Core.bringOverdue(state.db, pace.currentWeek), pace.currentWeek),
        }, `Move ${n === 1 ? 'it' : 'them'} into week ${pace.currentWeek}`));
    }
  }

  function renderPlan(model) {
    const { sessions, pace } = model;
    const byWeek = new Map();
    for (const s of sessions) {
      if (!byWeek.has(s.week)) byWeek.set(s.week, []);
      byWeek.get(s.week).push(s);
    }
    const lastUsed = Math.max(Core.PLAN_WEEKS, pace.currentWeek, ...sessions.map((s) => s.week));
    state.maxWeekShown = lastUsed + 1; // one empty week to drop overflow into
    const container = $('#weeks');
    container.replaceChildren();
    for (let w = 1; w <= state.maxWeekShown; w += 1) {
      container.append(renderWeek(w, byWeek.get(w) || [], model));
    }
  }

  function isWeekOpen(week, unfinishedCount, pace) {
    if (state.weekOpen.has(week)) return state.weekOpen.get(week);
    const current = pace.currentWeek;
    if (week < current) return unfinishedCount > 0;
    return week <= current + 1;
  }

  function renderWeek(week, list, model) {
    const { pace, reviews } = model;
    const unfinished = list.filter((s) => !s.done_at);
    const hoursTotal = list.reduce((sum, s) => sum + s.hours, 0);
    const hoursDone = list.reduce((sum, s) => sum + (s.done_at ? s.hours : 0), 0);
    const isCurrent = week === pace.currentWeek;
    const isPast = pace.hasStart && !pace.startsInFuture && week < pace.currentWeek;
    const open = isWeekOpen(week, unfinished.length, pace);

    const section = h('section', {
      class: `week${isCurrent ? ' current' : ''}${isPast ? ' past' : ''}`,
      id: `week-${week}`,
      'aria-label': `Week ${week}`,
    });
    const toggle = h('button', {
      type: 'button',
      class: 'week-toggle',
      id: `week-toggle-${week}`,
      'aria-expanded': String(open),
      'aria-controls': `week-${week}-body`,
      onclick: () => {
        state.weekOpen.set(week, !open);
        render();
      },
    },
    h('span', { class: 'chevron', 'aria-hidden': 'true', text: open ? '▾' : '▸' }),
    h('span', { class: 'week-title', text: `Week ${week}` }),
    pace.hasStart ? h('span', { class: 'week-dates', text: weekDatesLabel(pace.start, week) }) : null);

    const badges = h('div', { class: 'week-badges' },
      isCurrent ? h('span', { class: 'badge current', text: pace.hasStart ? 'This week' : 'Next up' }) : null,
      isPast && unfinished.length ? h('span', { class: 'badge overdue', text: `${unfinished.length} unfinished` }) : null,
      reviews.has(week) ? h('span', { class: 'badge review', text: 'Review done' }) : null,
      h('span', { class: 'week-progress', text: hoursTotal ? `${hoursDone}/${hoursTotal} hours` : 'No sessions' }));

    section.append(h('header', { class: 'week-head' }, toggle, badges));
    if (open) section.append(renderWeekBody(week, list, unfinished, model));
    addDropTarget(section, week);
    return section;
  }

  function renderWeekBody(week, list, unfinished, model) {
    const { pace, reviews, sessions } = model;
    const body = h('div', { class: 'week-body', id: `week-${week}-body` });
    const reviewId = `review-${week}`;
    body.append(h('div', { class: 'review-row' },
      h('input', {
        type: 'checkbox',
        id: reviewId,
        checked: reviews.has(week),
        onchange: (event) => change(() => Core.setReviewDone(state.db, week, event.target.checked, Core.nowStamp())),
      }),
      h('label', { for: reviewId },
        h('strong', { text: 'Weekly review hour' }),
        h('span', { class: 'muted', text: ': flashcards, topic ratings, and a look at your pace. It stays in this week.' }))));

    if (!list.length) {
      body.append(h('p', { class: 'empty', text: 'No sessions in this week. Drag one here, or use the buttons on the weeks around it.' }));
    } else {
      body.append(h('div', { class: 'cards' }, list.map((s) => renderSession(s))));
    }

    const actions = h('div', { class: 'week-actions' });
    if (unfinished.length) {
      actions.append(h('button', {
        type: 'button',
        id: `push-${week}`,
        title: 'Moves the first unfinished session in this week, and everything after it in this week, to the next week',
        onclick: () => moveWithToast(() => Core.pushUnfinished(state.db, week), week + 1),
      }, `Move unfinished to week ${week + 1}`));
    }
    const laterUnfinished = sessions.some((s) => s.week > week && !s.done_at);
    if (week === pace.currentWeek && laterUnfinished) {
      actions.append(h('button', {
        type: 'button',
        id: `pull-${week}`,
        title: 'Brings the next unfinished session from a later week into this week',
        onclick: () => moveWithToast(() => Core.pullNext(state.db, week), week),
      }, 'Pull in the next session'));
    }
    if (actions.childNodes.length) body.append(actions);
    return body;
  }

  function renderSession(s) {
    const card = h('article', {
      class: `session${s.done_at ? ' done' : ''}${s.is_deliverable ? ' deliverable' : ''}`,
      id: `session-${s.seq}`,
      dataset: { seq: String(s.seq), code: s.code },
    });
    const grip = h('span', {
      class: 'grip',
      draggable: 'true',
      title: `Drag ${s.code} to another week`,
      'aria-hidden': 'true',
      text: '⠿',
    });
    grip.addEventListener('dragstart', (event) => {
      event.dataTransfer.setData(DRAG_TYPE, String(s.seq));
      event.dataTransfer.setData('text/plain', s.code);
      event.dataTransfer.effectAllowed = 'move';
      if (event.dataTransfer.setDragImage) event.dataTransfer.setDragImage(card, 16, 16);
      card.classList.add('dragging');
      document.body.classList.add('is-dragging');
    });
    grip.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      document.body.classList.remove('is-dragging');
      for (const el of document.querySelectorAll('.drop-target')) el.classList.remove('drop-target');
    });

    const tags = h('div', { class: 'session-tags' },
      h('span', { class: 'code', text: s.code }),
      h('span', { class: 'tag', text: `Phase ${s.phase_id}: ${s.phase_name}` }),
      s.hours > 1 ? h('span', { class: 'tag long', text: `${s.hours} hours in one sitting` }) : null,
      s.week !== s.planned_week ? h('span', { class: 'tag moved', text: `Planned for week ${s.planned_week}` }) : null,
      s.done_at ? h('span', { class: 'tag done-on', text: `Done ${formatDate(s.done_at.slice(0, 10))}` }) : null);

    card.append(
      grip,
      h('input', {
        type: 'checkbox',
        class: 'session-check',
        id: `done-${s.seq}`,
        checked: Boolean(s.done_at),
        'aria-label': `Mark ${s.code} as done`,
        onchange: (event) => change(() => Core.setSessionDone(state.db, s.seq, event.target.checked, Core.nowStamp())),
      }),
      h('div', { class: 'session-main' },
        tags,
        h('div', { class: 'session-body', html: Core.renderInline(s.body) })),
      h('div', { class: 'session-moves' },
        h('button', {
          type: 'button',
          class: 'small',
          id: `earlier-${s.seq}`,
          disabled: s.week <= 1,
          title: `Move ${s.code} to week ${s.week - 1}`,
          onclick: () => moveWithToast(() => Core.moveSession(state.db, s.seq, s.week - 1), s.week - 1),
        }, '↑ Earlier week'),
        h('button', {
          type: 'button',
          class: 'small',
          id: `later-${s.seq}`,
          title: `Move ${s.code} to week ${s.week + 1}`,
          onclick: () => moveWithToast(() => Core.moveSession(state.db, s.seq, s.week + 1), s.week + 1),
        }, '↓ Later week')));
    return card;
  }

  function renderRefs(refs) {
    return String(refs).split(/,\s*/).filter(Boolean).map((token) => {
      const match = /^H(\d{3})/.exec(token);
      const seq = match ? state.hourToSeq.get(Number(match[1])) : null;
      return seq
        ? h('button', { type: 'button', class: 'link', onclick: () => jumpTo(seq) }, token)
        : h('span', { text: token });
    });
  }

  function renderTopics({ topics }) {
    const box = $('#topics');
    box.replaceChildren();
    const counts = { 1: 0, 2: 0, 3: 0, none: 0 };
    for (const t of topics) counts[t.rating == null ? 'none' : t.rating] += 1;
    box.append(h('p', {
      class: 'muted',
      id: 'topic-counts',
      text: `Rated 3: ${counts[3]}. Rated 2: ${counts[2]}. Rated 1: ${counts[1]}. Not rated yet: ${counts.none}.`,
    }));
    let group = '';
    let list = null;
    for (const t of topics) {
      const key = `${t.part}|${t.domain}`;
      if (key !== group) {
        group = key;
        box.append(h('h3', { text: t.part === 'Part II' ? 'Part II: hands-on use cases' : `Part I: ${t.domain} (${t.weight})` }));
        list = h('div', { class: 'topic-list' });
        box.append(list);
      }
      list.append(h('div', { class: 'topic-row' },
        h('div', { class: 'topic-text' },
          h('span', { html: Core.renderInline(t.topic) }),
          t.part === 'Part II' ? h('span', { class: 'tag', text: t.weight }) : null),
        h('div', { class: 'topic-refs' }, renderRefs(t.session_refs)),
        h('div', { class: 'rating', role: 'group', 'aria-label': `Rating for ${plainText(t.topic)}` },
          [1, 2, 3].map((n) => h('button', {
            type: 'button',
            class: 'rate',
            id: `rate-${t.id}-${n}`,
            'aria-pressed': String(t.rating === n),
            title: RATING_LABELS[n],
            onclick: () => change(() => Core.setTopicRating(state.db, t.id, t.rating === n ? null : n)),
          }, String(n))))));
    }
  }

  function renderChecklists() {
    const box = $('#checklists');
    box.replaceChildren();
    for (const [list, title] of Object.entries(Core.CHECKLIST_TITLES)) {
      box.append(h('h3', { text: title }));
      box.append(h('ul', { class: 'checklist' }, Core.getChecklist(state.db, list).map((item) => {
        const id = `check-${item.id}`;
        return h('li', {},
          h('input', {
            type: 'checkbox',
            id,
            checked: Boolean(item.done_at),
            onchange: (event) => change(() => Core.setChecklistDone(state.db, item.id, event.target.checked, Core.nowStamp())),
          }),
          h('label', { for: id, html: Core.renderInline(item.label) }),
          item.done_at ? h('span', { class: 'muted', text: `(done ${formatDate(item.done_at.slice(0, 10))})` }) : null);
      })));
    }
  }

  function renderLogs() {
    const box = $('#logs');
    box.replaceChildren();
    const examNames = ['Free practice exam'];
    for (let n = 1; n <= 7; n += 1) examNames.push(`Premier Practice, attempt ${n}`);
    examNames.push('Okta Certified Developer exam');
    box.append(h('datalist', { id: 'exam-names' }, examNames.map((value) => h('option', { value }))));

    for (const [kind, config] of Object.entries(Core.LOGS)) {
      const rows = Core.getLog(state.db, kind);
      box.append(h('h3', { text: config.title }));
      const tbody = h('tbody', {});
      if (!rows.length) {
        tbody.append(h('tr', {}, h('td', { class: 'empty', colspan: config.headers.length + 1, text: 'No rows yet.' })));
      }
      for (const row of rows) {
        const tr = h('tr', { dataset: { id: String(row.id) } });
        LOG_FIELDS[kind].forEach((field, i) => {
          const id = `log-${kind}-${row.id}-${field.col}`;
          const input = field.type === 'textarea'
            ? h('textarea', { id, rows: 2, 'aria-label': config.headers[i] })
            : h('input', { id, type: field.type, list: field.list, 'aria-label': config.headers[i] });
          input.value = row[field.col] ?? '';
          input.addEventListener('change', () => change(
            () => Core.updateLogCell(state.db, kind, row.id, field.col, input.value), { rerender: false }));
          tr.append(h('td', {}, input));
        });
        tr.append(h('td', {}, h('button', {
          type: 'button',
          class: 'small danger',
          id: `log-${kind}-${row.id}-delete`,
          onclick: () => {
            if (!window.confirm('Delete this row?')) return;
            change(() => Core.deleteLogRow(state.db, kind, row.id), { rerender: false });
            renderLogs();
          },
        }, 'Delete')));
        tbody.append(tr);
      }
      box.append(h('div', { class: 'table-wrap' },
        h('table', { class: 'log', id: `log-${kind}` },
          h('thead', {}, h('tr', {},
            config.headers.map((label) => h('th', { text: label })),
            h('th', {}, h('span', { class: 'sr-only', text: 'Actions' })))),
          tbody)));
      box.append(h('div', { class: 'button-row' }, h('button', {
        type: 'button',
        id: `log-${kind}-add`,
        onclick: () => {
          const id = change(() => Core.addLogRow(state.db, kind, Core.todayIso()), { rerender: false });
          renderLogs();
          const first = document.getElementById(`log-${kind}-${id}-${LOG_FIELDS[kind][1].col}`);
          if (first) first.focus();
        },
      }, `Add a row to the ${config.title.toLowerCase()}`)));
    }
  }

  function renderHelp() {
    $('#help-routine').innerHTML = Core.renderBlocks(seed.help.routine);
    $('#help-conventions').innerHTML = Core.renderBlocks(seed.help.conventions);
    $('#help-exam').innerHTML = Core.renderBlocks(seed.help.examFacts);
    $('#help-resources').replaceChildren(...seed.phases.map((p) => h('div', {},
      h('h4', { text: `Phase ${p.id}: ${p.name} (${p.rangeLabel})` }),
      h('div', { html: p.intro ? Core.renderBlocks(p.intro) : '<p class="muted">No extra resources for this phase.</p>' }))));
  }

  // ---------- tabs, settings, header buttons ----------

  function selectTab(tab) {
    state.tab = tab;
    for (const button of document.querySelectorAll('[role="tab"]')) {
      button.setAttribute('aria-selected', String(button.dataset.tab === tab));
    }
    for (const panel of document.querySelectorAll('[role="tabpanel"]')) {
      panel.hidden = panel.id !== `tab-${tab}`;
    }
    if (tab === 'logs' && state.db) renderLogs();
  }

  function loadSettingsInputs() {
    const meta = Core.getAllMeta(state.db);
    for (const [id, key] of SETTINGS) document.getElementById(id).value = meta[key] || '';
  }

  function bindStatic() {
    for (const button of document.querySelectorAll('[role="tab"]')) {
      button.addEventListener('click', () => selectTab(button.dataset.tab));
    }
    for (const [id, key] of SETTINGS) {
      const input = document.getElementById(id);
      input.addEventListener('change', () => {
        change(() => Core.setMeta(state.db, key, input.value));
        loadSettingsInputs();
      });
    }
    $('#export-md').addEventListener('click', () => {
      const today = Core.todayIso();
      const markdown = Core.exportMarkdown(state.db, today);
      download(`okta-study-progress-${today}.md`, new Blob([markdown], { type: 'text/markdown' }));
    });
    const downloadCopy = () => {
      const bytes = state.db.export();
      download(`okta-study-progress-copy-${Core.todayIso()}.sqlite`, new Blob([bytes], { type: 'application/x-sqlite3' }));
    };
    $('#download-db').addEventListener('click', downloadCopy);
    $('#permission-download').addEventListener('click', downloadCopy);
    $('#permission-allow').addEventListener('click', allowSaving);
    $('#switch-file').addEventListener('click', switchFile);
    $('#order-fix').addEventListener('click', () => {
      const fixed = change(() => Core.repairOrder(state.db));
      $('#order-banner').hidden = true;
      if (fixed) toast(`Moved ${fixed} ${fixed === 1 ? 'session' : 'sessions'} so the plan is in number order again.`);
    });
    $('#expand-all').addEventListener('click', () => {
      for (let w = 1; w <= state.maxWeekShown; w += 1) state.weekOpen.set(w, true);
      render();
    });
    $('#collapse-all').addEventListener('click', () => {
      for (let w = 1; w <= state.maxWeekShown; w += 1) state.weekOpen.set(w, false);
      render();
    });
    window.addEventListener('beforeunload', (event) => {
      if (isDirty()) {
        event.preventDefault();
        event.returnValue = '';
      }
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden' && state.db && state.savedId !== state.changeId) saveNow();
    });
  }

  // ---------- start up ----------

  async function loadSqlJs() {
    const base64 = document.getElementById('sqljs-wasm').textContent.trim();
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return window.initSqlJs({ wasmBinary: bytes });
  }

  async function init() {
    if (typeof window.showOpenFilePicker !== 'function' || typeof window.showSaveFilePicker !== 'function') {
      show('unsupported');
      return;
    }
    bindStatic();
    renderHelp();
    try {
      state.SQL = await loadSqlJs();
    } catch (err) {
      show('start');
      showStartError(`SQLite couldn't start in this browser: ${err.message}`);
      return;
    }
    await renderStart();
    show('start');
    document.body.dataset.ready = 'true';
  }

  init();
}());
