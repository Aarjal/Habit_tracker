/* ═══════════════════════════════════════════════════════════════
   DISCIPLINE — Core Application Logic
   Personal discipline operating system
   ═══════════════════════════════════════════════════════════════ */

(function () {
  'use strict';

  // ─── Constants ─────────────────────────────────────────────
  const STORAGE_KEY = 'discipline_data';
  const STREAK_THRESHOLD = 70; // % needed to count as a "good" day
  const START_DATE = '2026-06-09'; // tracking begins on this date

  const TASKS = [
    {
      id: 'morning-activation',
      label: 'Morning Activation',
      time: '6:00 – 6:15',
      desc: 'Wake, water, hang, wash, prepare for class',
      category: 'routine',
      hours: [6, 6.25],
    },
    {
      id: 'live-classes',
      label: 'Live Classes',
      time: '6:15 – 11:00',
      desc: 'Attend scheduled live classes',
      category: 'study',
      hours: [6.25, 11],
    },
    {
      id: 'rest-recovery',
      label: 'Rest + Food + Recovery',
      time: '11:00 – 1:00',
      desc: 'Rest, eat, and recover energy',
      category: 'health',
      hours: [11, 13],
    },
    {
      id: 'entrance-study',
      label: 'Entrance Study',
      time: '1:00 – 3:00',
      desc: 'Revision + problem solving',
      category: 'study',
      hours: [13, 15],
    },
    {
      id: 'fitness-block',
      label: 'Fitness Block',
      time: '3:00 – 5:00',
      desc: 'Strength training OR running + shower + meal',
      category: 'fitness',
      hours: [15, 17],
    },
    {
      id: 'coding-building',
      label: 'Coding / Building',
      time: '5:00 – 7:00',
      desc: 'Code, build projects, learn new tech',
      category: 'tech',
      hours: [17, 19],
    },
    {
      id: 'free-time',
      label: 'Free Time',
      time: 'Evening',
      desc: 'Relax, socialize, personal interests',
      category: 'personal',
      hours: [19, 23.99],
    },
  ];

  const CATEGORY_COLORS = {
    routine: '#94a3b8',
    study: '#60a5fa',
    health: '#4ade80',
    fitness: '#fb923c',
    tech: '#a78bfa',
    personal: '#67e8f9',
  };

  const MONTHS = [
    'January','February','March','April','May','June',
    'July','August','September','October','November','December',
  ];
  const DAYS_SHORT = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  // ─── State ─────────────────────────────────────────────────
  let data = {};       // { "YYYY-MM-DD": { taskId: bool, ... }, ... }
  let today = '';       // "YYYY-MM-DD"
  let calMonth, calYear;

  // ─── DOM Refs ──────────────────────────────────────────────
  const $ = (s) => document.querySelector(s);
  const headerDate     = $('#headerDate');
  const statsGrid      = $('#statsGrid');
  const taskList       = $('#taskList');
  const progressFill   = $('#progressRingFill');
  const progressLabel  = $('#progressRingLabel');
  const completionSum  = $('#completionSummary');
  const calendarTitle  = $('#calendarTitle');
  const calendarGrid   = $('#calendarGrid');
  const recentList     = $('#recentList');
  const modalOverlay   = $('#modalOverlay');
  const modalBody      = $('#dayDetailModal');

  // ─── Helpers ───────────────────────────────────────────────

  function getToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function isBeforeStart() {
    return today < START_DATE;
  }

  function parseDate(str) {
    const [y, m, d] = str.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  function formatDateLong(str) {
    const d = parseDate(str);
    return `${DAYS_SHORT[d.getDay()]}, ${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function formatDateShort(str) {
    const d = parseDate(str);
    return `${MONTHS[d.getMonth()].slice(0, 3)} ${d.getDate()}`;
  }

  function relativeDay(str) {
    if (str === today) return 'Today';
    const diff = (parseDate(today) - parseDate(str)) / 86400000;
    if (diff === 1) return 'Yesterday';
    if (diff <= 6) return `${diff} days ago`;
    return formatDateShort(str);
  }

  function pct(dayData) {
    if (!dayData) return 0;
    const done = TASKS.filter(t => dayData[t.id]).length;
    return Math.round((done / TASKS.length) * 100);
  }

  function pctClass(p) {
    if (p >= 70) return 'high';
    if (p >= 40) return 'mid';
    return 'low';
  }

  function pctColor(p) {
    if (p >= 70) return 'var(--green)';
    if (p >= 40) return 'var(--amber)';
    return 'var(--red)';
  }

  function currentHourDecimal() {
    const n = new Date();
    return n.getHours() + n.getMinutes() / 60;
  }

  // ─── Persistence ───────────────────────────────────────────

  function load() {
    try {
      data = JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch { data = {}; }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }

  function ensureToday() {
    if (isBeforeStart()) return; // don't create entries before start date
    if (!data[today]) {
      data[today] = {};
      TASKS.forEach(t => (data[today][t.id] = false));
      save();
    }
  }

  // ─── Streak Logic ─────────────────────────────────────────

  function streaks() {
    const sorted = Object.keys(data).sort().reverse();
    let current = 0, best = 0, counting = true, run = 0;

    for (const day of sorted) {
      const p = pct(data[day]);
      if (p >= STREAK_THRESHOLD) {
        run++;
        if (counting) current = run;
      } else {
        best = Math.max(best, run);
        run = 0;
        if (counting) counting = false;
      }
    }
    best = Math.max(best, run);
    return { current, best };
  }

  function weekAvg() {
    const sorted = Object.keys(data).sort().reverse().slice(0, 7);
    if (!sorted.length) return 0;
    return Math.round(sorted.reduce((s, d) => s + pct(data[d]), 0) / sorted.length);
  }

  // ─── Renderers ─────────────────────────────────────────────

  function renderHeader() {
    headerDate.textContent = formatDateLong(today);
  }

  function renderStats() {
    const dayData = data[today] || {};
    const done = TASKS.filter(t => dayData[t.id]).length;
    const { current, best } = streaks();
    const avg = weekAvg();

    statsGrid.innerHTML = `
      <div class="stat-card" id="stat-completed">
        <div class="stat-label">Completed</div>
        <div class="stat-value">${done}<span class="stat-unit">/ ${TASKS.length}</span></div>
      </div>
      <div class="stat-card" id="stat-streak">
        <div class="stat-label">Current Streak</div>
        <div class="stat-value">${current}<span class="stat-unit">${current === 1 ? 'day' : 'days'}</span></div>
      </div>
      <div class="stat-card" id="stat-best">
        <div class="stat-label">Best Streak</div>
        <div class="stat-value">${best}<span class="stat-unit">${best === 1 ? 'day' : 'days'}</span></div>
      </div>
      <div class="stat-card" id="stat-avg">
        <div class="stat-label">7-Day Average</div>
        <div class="stat-value">${avg}<span class="stat-unit">%</span></div>
      </div>
    `;
  }

  function renderProgress() {
    const p = pct(data[today]);
    const done = TASKS.filter(t => (data[today] || {})[t.id]).length;
    const circumference = 2 * Math.PI * 48;
    const offset = circumference * (1 - p / 100);

    progressFill.style.strokeDashoffset = offset;
    progressFill.style.stroke = p === 0 ? 'var(--bg-elevated)' : pctColor(p);
    progressLabel.textContent = `${p}%`;
    completionSum.textContent = `${done} of ${TASKS.length} completed`;
  }

  function renderChecklist() {
    const dayData = data[today] || {};
    const hour = currentHourDecimal();

    taskList.innerHTML = TASKS.map(t => {
      const checked = dayData[t.id] ? 'checked' : '';
      const active = (hour >= t.hours[0] && hour < t.hours[1]) ? 'is-active' : '';
      const completed = dayData[t.id] ? 'is-completed' : '';

      return `
        <li class="task-item ${active} ${completed}" data-task="${t.id}">
          <input type="checkbox" class="task-checkbox" id="chk-${t.id}" ${checked} aria-label="${t.label}" />
          <div class="task-content">
            <div class="task-time">${t.time}</div>
            <div class="task-name">${t.label}</div>
            <div class="task-desc">${t.desc}</div>
          </div>
          <span class="task-cat" style="background:${CATEGORY_COLORS[t.category]}" title="${t.category}"></span>
        </li>`;
    }).join('');

    // Bind events
    taskList.querySelectorAll('.task-checkbox').forEach(cb => {
      cb.addEventListener('change', (e) => {
        const id = e.target.id.replace('chk-', '');
        data[today][id] = e.target.checked;
        save();
        renderProgress();
        renderStats();
        renderCalendar();
        renderRecent();
        // Update completed class
        e.target.closest('.task-item').classList.toggle('is-completed', e.target.checked);
      });
    });
  }

  function renderCalendar() {
    calendarTitle.textContent = `${MONTHS[calMonth]} ${calYear}`;

    const firstDay = new Date(calYear, calMonth, 1).getDay();
    const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
    const todayObj = parseDate(today);
    let html = '';

    // Empty cells for offset
    for (let i = 0; i < firstDay; i++) {
      html += '<div class="cal-day empty"></div>';
    }

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${calYear}-${String(calMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const hasData = !!data[dateStr];
      const isToday = dateStr === today;
      const isFuture = parseDate(dateStr) > todayObj;
      const p = hasData ? pct(data[dateStr]) : -1;

      let classes = 'cal-day';
      if (isToday) classes += ' is-today';
      else if (isFuture) classes += ' is-future';
      if (hasData) classes += ' has-data';

      let dot = '';
      if (hasData && !isFuture) {
        dot = `<span class="cal-dot ${pctClass(p)}"></span>`;
      }

      html += `<div class="${classes}" data-date="${dateStr}" title="${hasData ? p + '%' : ''}">${d}${dot}</div>`;
    }

    calendarGrid.innerHTML = html;

    // Bind clicks
    calendarGrid.querySelectorAll('.cal-day.has-data').forEach(el => {
      el.addEventListener('click', () => openDayDetail(el.dataset.date));
    });
  }

  function renderRecent() {
    const sorted = Object.keys(data).sort().reverse().slice(0, 7);
    if (!sorted.length) {
      recentList.innerHTML = '<p style="color:var(--text-dim);font-size:0.8125rem;padding:8px 0;">No history yet. Complete today\'s tasks to start tracking.</p>';
      return;
    }

    recentList.innerHTML = sorted.map(dateStr => {
      const p = pct(data[dateStr]);
      return `
        <div class="recent-item" data-date="${dateStr}">
          <span class="recent-date">${relativeDay(dateStr)}</span>
          <div class="recent-bar-track">
            <div class="recent-bar-fill" style="width:${p}%;background:${pctColor(p)}"></div>
          </div>
          <span class="recent-pct" style="color:${pctColor(p)}">${p}%</span>
        </div>`;
    }).join('');

    recentList.querySelectorAll('.recent-item').forEach(el => {
      el.addEventListener('click', () => openDayDetail(el.dataset.date));
    });
  }

  // ─── Day Detail Modal ─────────────────────────────────────

  function openDayDetail(dateStr) {
    const dayData = data[dateStr];
    if (!dayData) return;

    const p = pct(dayData);
    const done = TASKS.filter(t => dayData[t.id]).length;

    modalBody.innerHTML = `
      <div class="modal-top">
        <div>
          <div class="modal-date">${formatDateLong(dateStr)}</div>
          <div style="margin-top:4px;font-size:0.8125rem;color:var(--text-muted)">${done} of ${TASKS.length} tasks completed</div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;">
          <span class="modal-score ${pctClass(p)}">${p}%</span>
          <button class="modal-close" id="modalClose" aria-label="Close">✕</button>
        </div>
      </div>
      <div class="modal-task-list">
        ${TASKS.map(t => {
          const isDone = dayData[t.id];
          return `
            <div class="modal-task">
              <div class="modal-task-icon ${isDone ? 'done' : 'missed'}">${isDone ? '✓' : '✕'}</div>
              <span class="modal-task-name ${isDone ? '' : 'missed-text'}">${t.label}</span>
              <span class="modal-task-time">${t.time}</span>
            </div>`;
        }).join('')}
      </div>
    `;

    modalOverlay.removeAttribute('hidden');
    // Trigger reflow for animation
    void modalOverlay.offsetWidth;
    modalOverlay.classList.add('is-open');

    $('#modalClose').addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', (e) => {
      if (e.target === modalOverlay) closeModal();
    });
  }

  function closeModal() {
    modalOverlay.classList.remove('is-open');
    setTimeout(() => modalOverlay.setAttribute('hidden', ''), 350);
  }

  // ─── Reset Day ─────────────────────────────────────────────

  function resetDay() {
    if (isBeforeStart()) return;
    data[today] = {};
    TASKS.forEach(t => (data[today][t.id] = false));
    save();
    renderAll();
  }

  // ─── Date Change Detection ────────────────────────────────

  function checkDateChange() {
    const now = getToday();
    if (now !== today) {
      today = now;
      calMonth = parseDate(today).getMonth();
      calYear = parseDate(today).getFullYear();
      ensureToday();
      renderAll();
    }
  }

  // ─── Pre-Launch Screen ─────────────────────────────────────

  function renderPreLaunch() {
    renderHeader();

    const startObj = parseDate(START_DATE);
    const diff = Math.ceil((startObj - new Date()) / 86400000);
    const startLabel = formatDateLong(START_DATE);

    statsGrid.innerHTML = '';

    // Replace checklist area with countdown message
    const panel = document.querySelector('.checklist-panel');
    panel.innerHTML = `
      <div class="prelaunch">
        <div class="prelaunch-icon">◆</div>
        <h2 class="prelaunch-title">Tracking begins ${diff === 1 ? 'tomorrow' : `in ${diff} days`}</h2>
        <p class="prelaunch-date">${startLabel}</p>
        <p class="prelaunch-msg">Your discipline system is ready. When the day arrives, your checklist will appear here automatically.</p>
      </div>
    `;

    renderCalendar();

    recentList.innerHTML = '<p style="color:var(--text-dim);font-size:0.8125rem;padding:8px 0;">History will appear once tracking starts.</p>';
  }

  // ─── Master Render ─────────────────────────────────────────

  function renderAll() {
    if (isBeforeStart()) {
      renderPreLaunch();
      return;
    }
    renderHeader();
    renderStats();
    renderProgress();
    renderChecklist();
    renderCalendar();
    renderRecent();
  }

  // ─── Init ──────────────────────────────────────────────────

  function init() {
    today = getToday();
    calMonth = parseDate(today).getMonth();
    calYear = parseDate(today).getFullYear();

    load();
    ensureToday();
    renderAll();

    // Reset day button
    $('#resetDayBtn').addEventListener('click', () => {
      if (confirm('Reset all tasks for today?')) resetDay();
    });

    // Calendar navigation
    $('#prevMonth').addEventListener('click', () => {
      calMonth--;
      if (calMonth < 0) { calMonth = 11; calYear--; }
      renderCalendar();
    });
    $('#nextMonth').addEventListener('click', () => {
      calMonth++;
      if (calMonth > 11) { calMonth = 0; calYear++; }
      renderCalendar();
    });

    // ESC to close modal
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    // Check for date change every 30 seconds
    setInterval(checkDateChange, 30000);

    // Refresh active block indicator every minute
    setInterval(() => {
      const hour = currentHourDecimal();
      document.querySelectorAll('.task-item').forEach(el => {
        const task = TASKS.find(t => t.id === el.dataset.task);
        if (task) {
          el.classList.toggle('is-active', hour >= task.hours[0] && hour < task.hours[1]);
        }
      });
    }, 60000);
  }

  // ─── Start ─────────────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
