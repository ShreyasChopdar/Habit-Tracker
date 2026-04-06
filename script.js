/**
 * HabitOS – A Customizable Habit Tracker with Antigravity UI
 * Unified Designer - Advanced Analytics Edition
 */

const { Engine, Render, Runner, Bodies, Composite, Mouse, MouseConstraint, Events, Body, Vector } = Matter;

// --- State Management ---
let state = {
    habits: [],
    settings: {
        theme: 'elite',
        uxMode: 'fun',
        physics: {
            enabled: true,
            gravity: 1,
            bounce: 0.6,
            friction: 0.005
        }
    },
    history: {}, // Map of Date -> HabitID[]
    selectedIds: new Set(),
    constraints: []
};

// --- DOM Elements ---
const workspace = document.getElementById('workspace');
const addHabitBtn = document.getElementById('add-habit-btn');
const modal = document.getElementById('add-habit-modal');
const closeModal = document.getElementById('close-modal');
const addHabitForm = document.getElementById('add-habit-form');
const modalTitle = document.getElementById('modal-title');
const submitHabitBtn = document.getElementById('submit-habit-btn');
const editHabitId = document.getElementById('edit-habit-id');

const detailModal = document.getElementById('habit-detail-modal');
const closeDetail = document.getElementById('close-detail');
const detailName = document.getElementById('detail-name');
const detailDesc = document.getElementById('detail-desc');
const heatmapContainer = document.getElementById('heatmap-container');
const calendarContainer = document.getElementById('calendar-container');

const symbolGrid = document.getElementById('symbol-grid');
const paletteGrid = document.getElementById('palette-grid');
const habitIconInput = document.getElementById('habit-icon');
const habitColorInput = document.getElementById('habit-color');

const themeSelect = document.getElementById('theme-select');
const uxModeSelect = document.getElementById('ux-mode-select');
const antigravityToggle = document.getElementById('antigravity-toggle');
const gravitySlider = document.getElementById('gravity-slider');
const bounceSlider = document.getElementById('bounce-slider');
const dashboardToggle = document.getElementById('dashboard-toggle');
const dashboardPanel = document.getElementById('dashboard-panel');
const closeDashboard = document.getElementById('close-dashboard');
const groupBtn = document.getElementById('group-btn');
const clearGroupsBtn = document.getElementById('clear-groups-btn');
const presetsBtn = document.getElementById('presets-btn');
const templatesModal = document.getElementById('templates-modal');
const closeTemplates = document.getElementById('close-templates');
const trashZone = document.getElementById('trash-zone');
const statsTotal = document.getElementById('stats-total');
const statsStreak = document.getElementById('stats-streak');

// --- Physics Engine ---
let engine, runner, mouseConstraint;
const habitBodies = new Map(); // bodyId -> habitId

// --- Initialization ---
function init() {
    const saved = localStorage.getItem('habitos_elite_v3');
    if (saved) {
        state = JSON.parse(saved);
        if (!state.history) state.history = {};
    }

    initPhysics();
    setupGridSelection(symbolGrid, habitIconInput, 'symbol-btn');
    setupGridSelection(paletteGrid, habitColorInput, 'palette-btn');

    state.habits.forEach(habit => createHabitCard(habit));
    updateGlobalProgress();
    
    // Daily Reset Check
    const lastReset = localStorage.getItem('habitos_last_reset');
    const today = new Date().toDateString();
    if (lastReset !== today) {
        state.habits.forEach(h => {
            if (!h.completed) h.streak = 0;
            h.completed = false;
        });
        localStorage.setItem('habitos_last_reset', today);
        saveState();
    }
}

function setupGridSelection(grid, input, btnClass) {
    grid.addEventListener('click', (e) => {
        const btn = e.target.closest(`.${btnClass}`);
        if (!btn) return;
        grid.querySelectorAll(`.${btnClass}`).forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        input.value = btn.dataset.icon || btn.dataset.color;
    });
}

function saveState() {
    localStorage.setItem('habitos_elite_v3', JSON.stringify(state));
}

function initPhysics() {
    engine = Engine.create();
    engine.gravity.y = state.settings.physics.enabled ? state.settings.physics.gravity : 0;
    runner = Runner.create();
    Runner.run(runner, engine);

    const updateBoundaries = () => {
        Composite.clear(engine.world, false, true);
        const rect = workspace.getBoundingClientRect();
        const w = rect.width, h = rect.height, t = 100;
        const ground = Bodies.rectangle(w / 2, h + t / 2, w, t, { isStatic: true });
        const left = Bodies.rectangle(-t / 2, h / 2, t, h, { isStatic: true });
        const right = Bodies.rectangle(w + t / 2, h / 2, t, h, { isStatic: true });
        const top = Bodies.rectangle(w / 2, -t / 2, w, t, { isStatic: true });
        Composite.add(engine.world, [ground, left, right, top]);
    };
    updateBoundaries();
    window.addEventListener('resize', updateBoundaries);

    const mouse = Mouse.create(workspace);
    mouseConstraint = MouseConstraint.create(engine, {
        mouse: mouse,
        constraint: { stiffness: 0.15, damping: 0.1, render: { visible: false } }
    });
    Composite.add(engine.world, mouseConstraint);
    Events.on(mouseConstraint, 'mousedown', handleSelect);
    Events.on(mouseConstraint, 'mousemove', checkTrashZone);
    Events.on(mouseConstraint, 'mouseup', handleDragEnd);

    (function rerender() {
        state.habits.forEach(h => {
            const body = habitBodies.get(h.id);
            const el = document.getElementById(`habit-${h.id}`);
            if (body && el) {
                el.style.transform = `translate(${body.position.x - el.offsetWidth / 2}px, ${body.position.y - el.offsetHeight / 2}px) rotate(${body.angle}rad)`;
            }
        });
        requestAnimationFrame(rerender);
    })();
}

function createHabitCard(habit) {
    const card = document.createElement('div');
    card.id = `habit-${habit.id}`;
    card.className = `habit-card glass-pane ${habit.completed ? 'completed' : ''} ${habit.streak > 5 ? 'glow' : ''}`;
    const accentColor = habit.color || 'var(--e-accent)';
    const icon = habit.icon || '🌿';
    
    card.innerHTML = `
        <div class="habit-header" onclick="openHabitDetail('${habit.id}')">
            <span class="category-tag" style="background: ${accentColor}; font-size: 0.9rem;">${icon}</span>
            <div class="streak-counter" style="color: ${accentColor};">
                ${habit.streak} <span style="font-size: 0.7rem; color: var(--e-text-muted);">Streak</span>
            </div>
        </div>
        <div class="habit-name" onclick="openHabitDetail('${habit.id}')">${habit.name}</div>
        <div class="habit-footer">
            <span class="habit-type">${habit.frequency || 'Daily'}</span>
            <div class="completion-toggle ${habit.completed ? 'completed' : ''}" onclick="event.stopPropagation(); toggleHabit('${habit.id}')">
                ${habit.completed ? '✓' : ''}
            </div>
        </div>
        <div class="edit-btn" onclick="event.stopPropagation(); openEditModal('${habit.id}')">✎</div>
        <div class="resize-handle" data-id="${habit.id}"></div>
    `;
    workspace.appendChild(card);

    const density = 0.001 * (1 + (habit.difficulty || 1) * 0.15);
    const body = Bodies.rectangle(Math.random() * 400 + 100, Math.random() * 300 + 100, 260, 200, {
        chamfer: { radius: 32 },
        restitution: state.settings.physics.bounce,
        friction: state.settings.physics.friction,
        density: density
    });
    habitBodies.set(habit.id, body);
    Composite.add(engine.world, body);
}

function handleSelect(e) {
    const body = e.source.body;
    if (!body) return;
    const habitId = Array.from(habitBodies.entries()).find(([bid, hid]) => bid === body.id)?.[1];
    if (habitId && e.source.mouse.button === 0 && window.event.shiftKey) {
        if (state.selectedIds.has(habitId)) {
            state.selectedIds.delete(habitId);
            document.getElementById(`habit-${habitId}`).classList.remove('selected');
        } else {
            state.selectedIds.add(habitId);
            document.getElementById(`habit-${habitId}`).classList.add('selected');
        }
    }
}

function checkTrashZone() {
    const activeBody = mouseConstraint.body;
    if (!activeBody) { trashZone.classList.remove('active'); return; }
    const trashRect = trashZone.getBoundingClientRect();
    const wRect = workspace.getBoundingClientRect();
    const sx = activeBody.position.x + wRect.left, sy = activeBody.position.y + wRect.top;
    if (sx > trashRect.left && sx < trashRect.right && sy > trashRect.top && sy < trashRect.bottom) {
        trashZone.classList.add('active');
    } else {
        trashZone.classList.remove('active');
    }
}

function handleDragEnd() {
    const body = mouseConstraint.body;
    if (body && trashZone.classList.contains('active')) {
        const habitId = Array.from(habitBodies.entries()).find(([id, hid]) => id === body.id)?.[1];
        if (habitId) {
            state.habits = state.habits.filter(h => h.id !== habitId);
            Composite.remove(engine.world, body);
            habitBodies.delete(body.id);
            document.getElementById(`habit-${habitId}`).remove();
            trashZone.classList.remove('active');
            saveState();
            updateGlobalProgress();
        }
    }
}

window.toggleHabit = (id) => {
    const habit = state.habits.find(h => h.id === id);
    if (!habit) return;
    const today = new Date().toISOString().split('T')[0];
    habit.completed = !habit.completed;
    if (!habit.history) habit.history = [];
    if (habit.completed) {
        habit.streak += 1;
        if (!habit.history.includes(today)) habit.history.push(today);
    } else {
        habit.streak = Math.max(0, habit.streak - 1);
        habit.history = habit.history.filter(d => d !== today);
    }
    saveState();
    updateGlobalProgress();
    const card = document.getElementById(`habit-${id}`);
    card.classList.toggle('completed', habit.completed);
    card.classList.toggle('glow', habit.streak > 5);
    const toggle = card.querySelector('.completion-toggle');
    toggle.classList.toggle('completed', habit.completed);
    toggle.innerHTML = habit.completed ? '✓' : '';
    card.querySelector('.streak-counter').firstChild.textContent = habit.streak + ' ';
};

function addHabit(e) {
    e.preventDefault();
    const id = editHabitId.value;
    const name = document.getElementById('habit-name').value;
    const icon = habitIconInput.value, color = habitColorInput.value;
    const question = document.getElementById('habit-question').value;
    const freq = document.getElementById('habit-frequency').value;
    const diff = parseInt(document.getElementById('habit-difficulty').value);

    if (id) {
        const h = state.habits.find(hb => hb.id === id);
        Object.assign(h, { name, icon, color, question, frequency: freq, difficulty: diff });
        const body = habitBodies.get(id);
        if (body) Matter.Body.setDensity(body, 0.001 * (1 + diff * 0.15));
        location.reload(); // Quick refresh for unified UI sync
    } else {
        const h = { id: Date.now().toString(), name, icon, color, question, frequency: freq, difficulty: diff, completed: false, streak: 0, history: [] };
        state.habits.push(h);
        createHabitCard(h);
    }
    saveState();
    updateGlobalProgress();
    modal.classList.add('hidden');
    addHabitForm.reset();
}

function openEditModal(id) {
    const h = state.habits.find(hb => hb.id === id);
    if (!h) return;
    modalTitle.innerText = 'Modify Record';
    editHabitId.value = id;
    document.getElementById('habit-name').value = h.name;
    habitIconInput.value = h.icon || '🌿';
    habitColorInput.value = h.color || '#ffb800';
    symbolGrid.querySelectorAll('.symbol-btn').forEach(b => b.classList.toggle('selected', b.dataset.icon === habitIconInput.value));
    paletteGrid.querySelectorAll('.palette-btn').forEach(b => b.classList.toggle('selected', b.dataset.color === habitColorInput.value));
    document.getElementById('habit-question').value = h.question || '';
    document.getElementById('habit-frequency').value = h.frequency || 'everyday';
    document.getElementById('habit-difficulty').value = h.difficulty || 1;
    modal.classList.remove('hidden');
}

function openHabitDetail(id) {
    const h = state.habits.find(hb => hb.id === id);
    if (!h) return;
    detailName.innerText = h.name;
    detailDesc.innerText = h.question || 'Record consistency analysis';
    document.getElementById('detail-streak-badge').innerText = `Streak: ${h.streak}`;
    renderHeatmap(h);
    renderCalendar(h);
    detailModal.classList.remove('hidden');
}

function renderHeatmap(h) {
    heatmapContainer.innerHTML = '';
    const today = new Date(), color = h.color || '#ffb800';
    for (let i = 363; i >= 0; i--) {
        const d = new Date(); d.setDate(today.getDate() - i);
        const ds = d.toISOString().split('T')[0];
        const sq = document.createElement('div');
        sq.className = 'heatmap-sq';
        if (h.history?.includes(ds)) {
            sq.classList.add('level-4');
            sq.style.setProperty('--sq-color', color);
        }
        heatmapContainer.appendChild(sq);
    }
}

function renderCalendar(h) {
    calendarContainer.innerHTML = '';
    const now = new Date(), y = now.getFullYear(), m = now.getMonth();
    document.getElementById('current-month-name').innerText = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(now);
    const fd = new Date(y, m, 1).getDay(), dim = new Date(y, m + 1, 0).getDate();
    for (let i = 0; i < fd; i++) {
        const d = document.createElement('div'); d.className = 'calendar-day other-month';
        calendarContainer.appendChild(d);
    }
    for (let i = 1; i <= dim; i++) {
        const ds = `${y}-${String(m + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
        const d = document.createElement('div'); d.className = 'calendar-day';
        if (i === now.getDate()) d.classList.add('today');
        d.innerHTML = `<span>${i}</span>`;
        if (h.history?.includes(ds)) {
            const dot = document.createElement('div');
            dot.className = 'status-dot';
            dot.style.background = h.color || '#ffb800';
            d.appendChild(dot);
        }
        calendarContainer.appendChild(d);
    }
}

function updateGlobalProgress() {
    const total = state.habits.length;
    const done = state.habits.filter(h => h.completed).length;
    const pct = total === 0 ? 0 : Math.round((done / total) * 100);
    document.getElementById('daily-progress-percent').innerText = `${pct}%`;
    document.getElementById('daily-progress-fill').style.width = `${pct}%`;
    statsTotal.innerText = total;
    const avgStreak = total === 0 ? 0 : Math.round(state.habits.reduce((acc, h) => acc + h.streak, 0) / total);
    statsStreak.innerText = avgStreak;
}

// Event Listeners
addHabitBtn.onclick = () => {
    modalTitle.innerText = 'Create habit';
    editHabitId.value = '';
    addHabitForm.reset();
    modal.classList.remove('hidden');
};
closeModal.onclick = () => modal.classList.add('hidden');
addHabitForm.onsubmit = addHabit;
closeDetail.onclick = () => detailModal.classList.add('hidden');
dashboardToggle.onclick = () => dashboardPanel.classList.toggle('hidden');
closeDashboard.onclick = () => dashboardPanel.classList.add('hidden');
antigravityToggle.onchange = (e) => {
    state.settings.physics.enabled = e.target.checked;
    engine.gravity.y = state.settings.physics.enabled ? state.settings.physics.gravity : 0;
    saveState();
};
gravitySlider.oninput = (e) => {
    state.settings.physics.gravity = parseFloat(e.target.value);
    engine.gravity.y = state.settings.physics.gravity;
    saveState();
};
bounceSlider.oninput = (e) => {
    state.settings.physics.bounce = parseFloat(e.target.value);
    habitBodies.forEach(b => b.restitution = state.settings.physics.bounce);
    saveState();
};

init();
