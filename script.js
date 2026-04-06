/**
 * HabitOS – A Customizable Habit Tracker
 * Unified Designer - Static Grid Edition
 */

// --- State Management ---
let state = {
    habits: [],
    settings: {
        theme: 'elite',
        uxMode: 'fun', // Kept for legacy state compat
    },
    history: {}, // Map of Date -> HabitID[]
    selectedIds: new Set(),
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
const deleteHabitBtn = document.getElementById('delete-habit-btn');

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
const dashboardToggle = document.getElementById('dashboard-toggle');
const dashboardPanel = document.getElementById('dashboard-panel');
const closeDashboard = document.getElementById('close-dashboard');
const presetsBtn = document.getElementById('presets-btn');
const templatesModal = document.getElementById('templates-modal');
const closeTemplates = document.getElementById('close-templates');
const statsTotal = document.getElementById('stats-total');
const statsStreak = document.getElementById('stats-streak');

// --- Initialization ---
function init() {
    const saved = localStorage.getItem('habitos_elite_v3');
    if (saved) {
        state = JSON.parse(saved);
        if (!state.history) state.history = {};
    }

    setupGridSelection(symbolGrid, habitIconInput, 'symbol-btn');
    setupGridSelection(paletteGrid, habitColorInput, 'palette-btn');

    workspace.innerHTML = '';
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
        workspace.innerHTML = '';
        state.habits.forEach(habit => createHabitCard(habit));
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

function createHabitCard(habit) {
    const card = document.createElement('div');
    card.id = `habit-${habit.id}`;
    card.className = `habit-card glass-pane ${habit.completed ? 'completed' : ''} ${habit.streak > 5 ? 'glow' : ''}`;
    const accentColor = habit.color || 'var(--e-accent)';
    const icon = habit.icon || '🌿';
    
    card.innerHTML = `
        <div class="habit-header" onclick="openHabitDetail('${habit.id}')" style="cursor: pointer;">
            <span class="category-tag" style="background: ${accentColor}; font-size: 0.9rem;">${icon}</span>
            <div class="streak-counter" style="color: ${accentColor};">
                ${habit.streak} <span style="font-size: 0.7rem; color: var(--e-text-muted);">Streak</span>
            </div>
        </div>
        <div class="habit-name" onclick="openHabitDetail('${habit.id}')" style="cursor: pointer;">${habit.name}</div>
        <div class="habit-footer">
            <span class="habit-type">${habit.frequency || 'Daily'}</span>
            <div class="completion-toggle ${habit.completed ? 'completed' : ''}" onclick="event.stopPropagation(); toggleHabit('${habit.id}')">
                ${habit.completed ? '✓' : ''}
            </div>
        </div>
        <div class="card-actions">
            <button class="action-icon-btn" onclick="event.stopPropagation(); openEditModal('${habit.id}')" title="Edit">✎</button>
            <button class="action-icon-btn" onclick="event.stopPropagation(); deleteHabit('${habit.id}')" style="color: #ff3b30;" title="Delete">🗑</button>
        </div>
    `;
    workspace.appendChild(card);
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

window.deleteHabit = (id) => {
    if(!confirm("Are you sure you want to delete this record?")) return;
    state.habits = state.habits.filter(h => h.id !== id);
    saveState();
    
    const card = document.getElementById(`habit-${id}`);
    if (card) card.remove();
    
    updateGlobalProgress();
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
        location.reload(); // Quick refresh for syncing UI natively 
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
    
    // Show delete button
    deleteHabitBtn.classList.remove('hidden');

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

deleteHabitBtn.onclick = () => {
    const id = editHabitId.value;
    if (!id) return;
    
    state.habits = state.habits.filter(h => h.id !== id);
    saveState();
    
    const card = document.getElementById(`habit-${id}`);
    if (card) card.remove();
    
    updateGlobalProgress();
    modal.classList.add('hidden');
    addHabitForm.reset();
};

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

const templates = {
    monk: [
        { name: 'Morning Meditation', icon: '🧘', color: '#ffb800', question: 'Did you meditate?', frequency: 'everyday', difficulty: 3 },
        { name: 'Deep Work', icon: '💻', color: '#34c759', question: '2 hours of deep work?', frequency: 'everyday', difficulty: 5 },
        { name: 'Reading', icon: '📚', color: '#ff9500', question: 'Read 20 pages?', frequency: 'everyday', difficulty: 2 }
    ],
    athlete: [
        { name: '5km Run', icon: '🏃', color: '#ff3b30', question: 'Did you run?', frequency: 'everyday', difficulty: 5 },
        { name: 'Hydration', icon: '💧', color: '#007aff', question: 'Drink 1 gallon?', frequency: 'everyday', difficulty: 2 },
        { name: 'Stretching', icon: '🧘', color: '#af52de', question: '10 min stretch?', frequency: 'everyday', difficulty: 2 }
    ],
    creator: [
        { name: 'Journaling', icon: '✍️', color: '#ffb800', question: 'Write 500 words?', frequency: 'everyday', difficulty: 3 },
        { name: 'Design Session', icon: '🎨', color: '#ff2d55', question: 'Work on design?', frequency: 'everyday', difficulty: 4 },
        { name: 'Review', icon: '📚', color: '#5856d6', question: 'End of day review?', frequency: 'everyday', difficulty: 1 }
    ]
};

function loadTemplate(name) {
    const pack = templates[name];
    if (!pack) return;
    pack.forEach(t => {
        const h = { id: Date.now().toString() + Math.random().toString(36).substr(2, 9), ...t, completed: false, streak: 0, history: [] };
        state.habits.push(h);
        createHabitCard(h);
    });
    saveState();
    updateGlobalProgress();
    templatesModal.classList.add('hidden');
}

// Event Listeners
addHabitBtn.onclick = () => {
    modalTitle.innerText = 'Create habit';
    editHabitId.value = '';
    deleteHabitBtn.classList.add('hidden'); // Hide delete on create
    addHabitForm.reset();
    modal.classList.remove('hidden');
};
closeModal.onclick = () => modal.classList.add('hidden');
addHabitForm.onsubmit = addHabit;
closeDetail.onclick = () => detailModal.classList.add('hidden');

// Dashboard & Modal Toggles
dashboardToggle.onclick = () => dashboardPanel.classList.toggle('hidden');
closeDashboard.onclick = () => dashboardPanel.classList.add('hidden');

presetsBtn.onclick = () => templatesModal.classList.remove('hidden');
closeTemplates.onclick = () => templatesModal.classList.add('hidden');
document.querySelectorAll('.tpl-card').forEach(card => {
    card.onclick = () => loadTemplate(card.dataset.template);
});

init();
