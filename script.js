// ── Storage keys ──
const KEY_CLASSES      = 'cw_classes';
const KEY_ACTIVE_CLASS = 'cw_active_class';
const KEY_LOG          = 'cw_session_log';

function keyAll(id)    { return `cw_all_${id}`; }
function keyActive(id) { return `cw_active_${id}`; }
function keyMonth(id)  { return `cw_month_${id}`; }

const PALETTE = [
  '#6c63ff','#f43f5e','#f59e0b','#10b981','#3b82f6',
  '#8b5cf6','#ec4899','#14b8a6','#f97316','#06b6d4',
  '#84cc16','#a855f7','#ef4444','#22d3ee','#fb923c',
];

// ── Class state ──
let classes        = [];   // [{id, name}]
let activeClassId  = null;
let allStudents    = [];
let activeStudents = [];
let spinning       = false;
let currentWinner  = null;
let angle          = 0;

// ── Init ──
(function init() {
  classes = load(KEY_CLASSES, []);

  // First-time: create a default class
  if (classes.length === 0) {
    const id = uid();
    classes = [{ id, name: 'Class 1' }];
    save(KEY_CLASSES, classes);
  }

  activeClassId = localStorage.getItem(KEY_ACTIVE_CLASS) || classes[0].id;
  // Guard: make sure the saved ID still exists
  if (!classes.find(c => c.id === activeClassId)) {
    activeClassId = classes[0].id;
  }
  localStorage.setItem(KEY_ACTIVE_CLASS, activeClassId);

  loadClass(activeClassId);
  renderClassDropdown();
  renderAll();
  drawWheel();
})();

// ── Load a class into state ──
function loadClass(id) {
  activeClassId = id;
  localStorage.setItem(KEY_ACTIVE_CLASS, id);
  checkMonthlyReset(id);
  allStudents    = load(keyAll(id), []);
  activeStudents = load(keyActive(id), null) ?? [...allStudents];
  save(keyActive(id), activeStudents);
  angle = 0;
}

function saveClass() {
  save(keyAll(activeClassId),    allStudents);
  save(keyActive(activeClassId), activeStudents);
}

// ── Class dropdown ──
function renderClassDropdown() {
  const sel = document.getElementById('classSelect');
  sel.innerHTML = '';
  classes.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = c.name;
    if (c.id === activeClassId) opt.selected = true;
    sel.appendChild(opt);
  });
}

document.getElementById('classSelect').addEventListener('change', e => {
  loadClass(e.target.value);
  renderAll();
  drawWheel();
});

// ── Class management (Edit tab) ──
function renderClassManager() {
  const ul = document.getElementById('classList');
  ul.innerHTML = '';
  classes.forEach(c => {
    const li = document.createElement('li');
    li.innerHTML = `
      <input class="edit-name-input class-name-input" type="text" value="${c.name}" data-id="${c.id}">
      <button class="toggle-btn ${c.id === activeClassId ? 'on' : 'off'} switch-class-btn" data-id="${c.id}">
        ${c.id === activeClassId ? 'Active' : 'Switch'}
      </button>
      <button class="del-full-btn delete-class-btn" data-id="${c.id}" title="Delete class">✕</button>
    `;
    ul.appendChild(li);
  });

  ul.querySelectorAll('.switch-class-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      loadClass(btn.dataset.id);
      renderClassDropdown();
      renderAll();
      drawWheel();
      renderClassManager();
    });
  });

  ul.querySelectorAll('.delete-class-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      if (classes.length === 1) { alert("You need at least one class."); return; }
      if (!confirm('Delete this class and all its students?')) return;
      const id = btn.dataset.id;
      classes = classes.filter(c => c.id !== id);
      localStorage.removeItem(keyAll(id));
      localStorage.removeItem(keyActive(id));
      localStorage.removeItem(keyMonth(id));
      save(KEY_CLASSES, classes);
      if (activeClassId === id) loadClass(classes[0].id);
      renderClassDropdown();
      renderAll();
      drawWheel();
      renderClassManager();
    });
  });
}

document.getElementById('saveClassNamesBtn').addEventListener('click', () => {
  document.querySelectorAll('.class-name-input').forEach(input => {
    const id  = input.dataset.id;
    const cls = classes.find(c => c.id === id);
    if (cls) cls.name = input.value.trim() || cls.name;
  });
  save(KEY_CLASSES, classes);
  renderClassDropdown();
  renderClassManager();
  showNotice('Class names saved!');
});

document.getElementById('addClassBtn').addEventListener('click', () => {
  const name = document.getElementById('newClassName').value.trim() || `Class ${classes.length + 1}`;
  const id   = uid();
  classes.push({ id, name });
  save(KEY_CLASSES, classes);
  document.getElementById('newClassName').value = '';
  renderClassDropdown();
  renderClassManager();
  showNotice(`"${name}" added!`);
});

// ── Monthly reset ──
function checkMonthlyReset(id) {
  const now   = new Date();
  const month = `${now.getFullYear()}-${now.getMonth()}`;
  const saved = localStorage.getItem(keyMonth(id));
  if (saved !== month) {
    const all = load(keyAll(id), []);
    save(keyActive(id), [...all]);
    localStorage.setItem(keyMonth(id), month);
    if (saved) showNotice('🎉 New month! All students restored.');
  }
}

// ── Wheel drawing ──
function drawWheel() {
  const canvas = document.getElementById('wheel');
  const ctx    = canvas.getContext('2d');
  const cx = canvas.width / 2;
  const cy = canvas.height / 2;
  const r  = cx - 4;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (activeStudents.length === 0) {
    ctx.fillStyle = '#1c1f2e';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#6b7280';
    ctx.font = '600 16px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Add students to spin!', cx, cy + 6);
    return;
  }

  const n   = activeStudents.length;
  const arc = (Math.PI * 2) / n;

  activeStudents.forEach((name, i) => {
    const start = angle + arc * i - Math.PI / 2;
    const end   = start + arc;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, start, end);
    ctx.closePath();
    ctx.fillStyle = PALETTE[i % PALETTE.length];
    ctx.fill();
    ctx.strokeStyle = '#0f1117';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(start + arc / 2);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    const fontSize = Math.max(9, Math.min(15, 210 / n));
    ctx.font = `700 ${fontSize}px Inter, sans-serif`;
    ctx.shadowColor = '#0008';
    ctx.shadowBlur  = 4;
    const label = name.length > 13 ? name.slice(0, 12) + '…' : name;
    ctx.fillText(label, r - 14, fontSize / 3);
    ctx.restore();
  });

  // Centre pin
  ctx.beginPath();
  ctx.arc(cx, cy, 36, 0, Math.PI * 2);
  ctx.fillStyle = '#0f1117';
  ctx.fill();
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Centre label
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '700 11px Inter, sans-serif';
  ctx.shadowColor = 'transparent';
  ctx.fillText('Lock-in', cx, cy);
  ctx.restore();
}

// ── Spin ──
document.getElementById('spinBtn').addEventListener('click', spin);

function spin() {
  if (spinning || activeStudents.length === 0) return;
  spinning = true;
  document.getElementById('spinBtn').disabled = true;
  playSpinSound();

  const n    = activeStudents.length;
  const arc  = (Math.PI * 2) / n;
  const extra = Math.random() * arc;
  const targetI = Math.floor(Math.random() * n);
  const spins   = 5 + Math.random() * 4;
  const targetAngle = spins * Math.PI * 2 + (Math.PI * 2 - arc * targetI - extra);
  const duration    = 4000 + Math.random() * 1500;
  const startTime   = performance.now();
  const startAngle  = angle;

  function easeOut(t) { return 1 - Math.pow(1 - t, 4); }

  function frame(now) {
    const t = Math.min((now - startTime) / duration, 1);
    angle = startAngle + targetAngle * easeOut(t);
    drawWheel();

    if (t < 1) {
      requestAnimationFrame(frame);
    } else {
      spinning = false;
      document.getElementById('spinBtn').disabled = false;
      const ptr = (Math.PI / 2 - angle % (Math.PI * 2) + Math.PI * 20) % (Math.PI * 2);
      const winnerIndex = Math.floor(ptr / arc) % n;
      currentWinner = activeStudents[winnerIndex];
      showWinner(currentWinner);
      addLog(currentWinner);
    }
  }

  requestAnimationFrame(frame);
}

// ── Winner overlay ──
function showWinner(name) {
  document.getElementById('winnerName').textContent = name;
  document.getElementById('winnerOverlay').classList.add('show');
}

document.getElementById('keepBtn').addEventListener('click', () => {
  document.getElementById('winnerOverlay').classList.remove('show');
  currentWinner = null;
});

document.getElementById('removeBtn').addEventListener('click', () => {
  if (currentWinner) removeFromWheel(currentWinner);
  document.getElementById('winnerOverlay').classList.remove('show');
  currentWinner = null;
});

// ── Student management ──
document.getElementById('addBtn').addEventListener('click', addStudent);
document.getElementById('nameInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') addStudent();
});

function addStudent() {
  const input = document.getElementById('nameInput');
  const name  = input.value.trim();
  if (!name || allStudents.includes(name)) { input.value = ''; return; }
  allStudents.push(name);
  activeStudents.push(name);
  saveClass();
  input.value = '';
  renderAll();
  drawWheel();
}

function removeFromWheel(name) {
  activeStudents = activeStudents.filter(s => s !== name);
  saveClass();
  renderAll();
  drawWheel();
}

function deletePermanently(name) {
  allStudents    = allStudents.filter(s => s !== name);
  activeStudents = activeStudents.filter(s => s !== name);
  saveClass();
  renderAll();
  drawWheel();
}

document.getElementById('resetBtn').addEventListener('click', () => {
  activeStudents = [...allStudents];
  saveClass();
  renderAll();
  drawWheel();
  showNotice('All students restored to the wheel!');
});

function renderStudentList() {
  const ul = document.getElementById('studentList');
  ul.innerHTML = '';

  if (allStudents.length === 0) {
    ul.innerHTML = '<li class="empty-msg">No students yet</li>';
  } else {
    allStudents.forEach((name, i) => {
      const onWheel = activeStudents.includes(name);
      const li = document.createElement('li');
      if (!onWheel) li.classList.add('removed');
      li.innerHTML = `
        <span class="student-dot" style="background:${PALETTE[i % PALETTE.length]}"></span>
        <span class="student-name">${name}</span>
        ${!onWheel ? '<span class="student-status">called</span>' : ''}
        <button class="del-btn" data-name="${name}" title="Remove permanently">✕</button>
      `;
      ul.appendChild(li);
    });
  }

  ul.querySelectorAll('.del-btn').forEach(btn => {
    btn.addEventListener('click', () => deletePermanently(btn.dataset.name));
  });

  const active = activeStudents.length;
  const total  = allStudents.length;
  document.getElementById('countBadge').textContent = `${active} / ${total}`;
}

// ── Edit view ──
function renderAll() {
  renderStudentList();
  renderFullList();
  renderLog();
}

function renderFullList() {
  const ul = document.getElementById('fullStudentList');
  ul.innerHTML = '';

  if (allStudents.length === 0) {
    ul.innerHTML = '<li class="empty-msg">No students yet — add some above</li>';
    return;
  }

  allStudents.forEach((name, i) => {
    const onWheel = activeStudents.includes(name);
    const li = document.createElement('li');
    li.innerHTML = `
      <span class="student-dot" style="background:${PALETTE[i % PALETTE.length]};flex-shrink:0"></span>
      <input class="edit-name-input" type="text" value="${name}" data-original="${name}">
      <button class="toggle-btn ${onWheel ? 'on' : 'off'}" data-name="${name}">
        ${onWheel ? 'On wheel' : 'Off wheel'}
      </button>
      <button class="del-full-btn" data-name="${name}" title="Delete">✕</button>
    `;
    ul.appendChild(li);
  });

  ul.querySelectorAll('.toggle-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const name = btn.dataset.name;
      if (activeStudents.includes(name)) {
        activeStudents = activeStudents.filter(s => s !== name);
        btn.textContent = 'Off wheel';
        btn.classList.replace('on', 'off');
      } else {
        activeStudents.push(name);
        btn.textContent = 'On wheel';
        btn.classList.replace('off', 'on');
      }
      saveClass();
      renderStudentList();
      drawWheel();
    });
  });

  ul.querySelectorAll('.del-full-btn').forEach(btn => {
    btn.addEventListener('click', () => deletePermanently(btn.dataset.name));
  });
}

document.getElementById('saveNamesBtn').addEventListener('click', () => {
  document.querySelectorAll('#fullStudentList .edit-name-input').forEach(input => {
    const original = input.dataset.original;
    const updated  = input.value.trim();
    if (updated && updated !== original) {
      const ai = allStudents.indexOf(original);
      if (ai !== -1) allStudents[ai] = updated;
      const wi = activeStudents.indexOf(original);
      if (wi !== -1) activeStudents[wi] = updated;
    }
  });
  saveClass();
  renderAll();
  drawWheel();
  showNotice('Changes saved!');
});

document.getElementById('restoreAllBtn').addEventListener('click', () => {
  activeStudents = [...allStudents];
  saveClass();
  renderAll();
  drawWheel();
  showNotice('All students restored!');
});

document.getElementById('clearAllBtn').addEventListener('click', () => {
  if (!confirm('Delete ALL students from this class? This cannot be undone.')) return;
  allStudents = [];
  activeStudents = [];
  saveClass();
  renderAll();
  drawWheel();
});

document.getElementById('bulkAddBtn').addEventListener('click', () => {
  const lines = document.getElementById('bulkInput').value
    .split('\n').map(l => l.trim()).filter(l => l && !allStudents.includes(l));
  allStudents.push(...lines);
  activeStudents.push(...lines);
  saveClass();
  document.getElementById('bulkInput').value = '';
  renderAll();
  drawWheel();
  showNotice(`Added ${lines.length} student${lines.length !== 1 ? 's' : ''}!`);
});

document.getElementById('bulkReplaceBtn').addEventListener('click', () => {
  const lines = document.getElementById('bulkInput').value
    .split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length === 0) return;
  if (!confirm(`Replace the entire list with ${lines.length} new names?`)) return;
  allStudents    = lines;
  activeStudents = [...lines];
  saveClass();
  document.getElementById('bulkInput').value = '';
  renderAll();
  drawWheel();
  showNotice(`List replaced with ${lines.length} students!`);
});

// Tab switching — refresh edit view when opened
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab).classList.add('active');
    if (btn.dataset.tab === 'editView') {
      renderFullList();
      renderClassManager();
    }
  });
});

// ── Log ──
function addLog(name) {
  const cls  = classes.find(c => c.id === activeClassId);
  const log  = load(KEY_LOG, []);
  const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  log.unshift({ name, className: cls?.name || '', time });
  save(KEY_LOG, log);
  renderLog();
}

function renderLog() {
  const log = load(KEY_LOG, []);
  const ul  = document.getElementById('logList');
  ul.innerHTML = '';
  if (log.length === 0) {
    ul.innerHTML = '<li class="empty-msg">No picks yet</li>';
  } else {
    log.forEach(e => {
      const li = document.createElement('li');
      li.innerHTML = `
        <span>${e.name}</span>
        <span class="log-meta">
          ${e.className ? `<span class="log-class">${e.className}</span>` : ''}
          <span class="log-time">${e.time}</span>
        </span>
      `;
      ul.appendChild(li);
    });
  }
}

document.getElementById('clearLogBtn').addEventListener('click', () => {
  save(KEY_LOG, []);
  renderLog();
});

// ── Helpers ──
function load(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function save(key, val) { localStorage.setItem(key, JSON.stringify(val)); }
function uid() { return Math.random().toString(36).slice(2, 10); }

function showNotice(msg) {
  const el = document.getElementById('resetNotice');
  el.textContent = msg;
  el.style.display = 'block';
  setTimeout(() => el.style.display = 'none', 3500);
}

// ── Sound ──
let audioCtx;
function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  return audioCtx;
}

function playSpinSound() {
  try {
    const ctx = getAudioCtx();
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.connect(gain); gain.connect(ctx.destination);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(300, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(60, ctx.currentTime + 4.5);
    gain.gain.setValueAtTime(0.12, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 4.5);
    osc.start(); osc.stop(ctx.currentTime + 4.5);
    setTimeout(() => {
      try {
        const c = getAudioCtx(), o = c.createOscillator(), g = c.createGain();
        o.connect(g); g.connect(c.destination);
        o.frequency.value = 880;
        g.gain.setValueAtTime(0.25, c.currentTime);
        g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 1.2);
        o.start(); o.stop(c.currentTime + 1.2);
      } catch {}
    }, 4200);
  } catch {}
}
