// State Management
let tasks = [];
let currentFilter = 'all';
let editTaskId = null;

// Audio Context and Alarms
let audioCtx = null;
let alarmInterval = null;
let activeAlarmTaskId = null;

// DOM Elements
const taskForm = document.getElementById('task-form');
const editTaskIdInput = document.getElementById('edit-task-id');
const taskTitleInput = document.getElementById('task-title');
const taskDescInput = document.getElementById('task-desc');
const taskDatetimeInput = document.getElementById('task-datetime');
const taskAlarmInput = document.getElementById('task-alarm');
const taskPriorityInput = document.getElementById('task-priority');
const submitBtn = document.getElementById('submit-btn');
const cancelEditBtn = document.getElementById('cancel-edit-btn');

const liveTimeEl = document.getElementById('live-time');
const liveDateEl = document.getElementById('live-date');
const todaySummaryEl = document.getElementById('today-summary');
const enableNotificationsBtn = document.getElementById('enable-notifications-btn');

const timelineContainer = document.getElementById('timeline-container');
const tasksGrid = document.getElementById('tasks-grid');
const filterTabs = document.querySelectorAll('.filter-tab');

const alarmOverlay = document.getElementById('alarm-overlay');
const alarmTaskTitleEl = document.getElementById('alarm-task-title');
const alarmTaskDescEl = document.getElementById('alarm-task-desc');
const alarmTaskTimeEl = document.getElementById('alarm-task-time');
const alarmCompleteBtn = document.getElementById('alarm-complete-btn');
const alarmDismissBtn = document.getElementById('alarm-dismiss-btn');
const audioInitBanner = document.getElementById('audio-init-banner');

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    initClock();
    setupEventListeners();
    setDefaultDateTime();
    checkNotificationPermission();
    render();
});

// Setup Clock
function initClock() {
    const updateClock = () => {
        const now = new Date();
        
        // Time
        const hrs = String(now.getHours()).padStart(2, '0');
        const mins = String(now.getMinutes()).padStart(2, '0');
        const secs = String(now.getSeconds()).padStart(2, '0');
        liveTimeEl.textContent = `${hrs}:${mins}:${secs}`;
        
        // Date
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        const weekDays = ['日', '月', '火', '水', '木', '金', '土'];
        const dayOfWeek = weekDays[now.getDay()];
        liveDateEl.textContent = `${year}年${month}月${day}日 (${dayOfWeek})`;
        
        // Check Alarms
        checkAlarms(now);
    };
    
    updateClock();
    setInterval(updateClock, 1000);
}

// Set default datetime to current time + 1 hour (rounded to minutes)
function setDefaultDateTime() {
    const now = new Date();
    now.setHours(now.getHours() + 1);
    now.setSeconds(0);
    now.setMilliseconds(0);
    
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const hours = String(now.getHours()).padStart(2, '0');
    const minutes = String(now.getMinutes()).padStart(2, '0');
    
    taskDatetimeInput.value = `${year}-${month}-${day}T${hours}:${minutes}`;
}

// Event Listeners
function setupEventListeners() {
    // Form Submit
    taskForm.addEventListener('submit', handleFormSubmit);
    
    // Cancel Edit
    cancelEditBtn.addEventListener('click', resetForm);
    
    // Filter Tabs
    filterTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            filterTabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            currentFilter = tab.getAttribute('data-filter');
            render();
        });
    });
    
    // Audio Unlock
    document.addEventListener('click', unlockAudio, { once: true });
    audioInitBanner.addEventListener('click', unlockAudio);
    
    // Alarm Buttons
    alarmCompleteBtn.addEventListener('click', () => {
        if (activeAlarmTaskId) {
            completeTask(activeAlarmTaskId);
            closeAlarmModal();
        }
    });
    
    alarmDismissBtn.addEventListener('click', closeAlarmModal);
    
    // Notifications Button
    enableNotificationsBtn.addEventListener('click', requestNotificationPermission);
}

// Audio Initialization
function unlockAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    audioInitBanner.classList.add('hide');
}

// Setup and Play Alarm Sound
function playAlarm() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    
    stopAlarm(); // Stop any currently playing alarm
    
    const playNote = (freq, duration, startTime) => {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gainNode = audioCtx.createGain();
        
        osc.type = 'triangle'; // Soft bell-like tone
        osc.frequency.setValueAtTime(freq, startTime);
        
        gainNode.gain.setValueAtTime(0.15, startTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration - 0.05);
        
        osc.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        
        osc.start(startTime);
        osc.stop(startTime + duration);
    };

    const triggerSequence = () => {
        const now = audioCtx.currentTime;
        // Delightful 3-tone ascending notification melody
        playNote(523.25, 0.25, now);       // C5
        playNote(659.25, 0.25, now + 0.2); // E5
        playNote(783.99, 0.4, now + 0.4);  // G5
    };
    
    triggerSequence();
    alarmInterval = setInterval(triggerSequence, 1500);
}

function stopAlarm() {
    if (alarmInterval) {
        clearInterval(alarmInterval);
        alarmInterval = null;
    }
}

// Notification System
function checkNotificationPermission() {
    if (!("Notification" in window)) {
        enableNotificationsBtn.style.display = 'none';
        return;
    }
    
    if (Notification.permission === 'granted' || Notification.permission === 'denied') {
        enableNotificationsBtn.style.display = 'none';
    }
}

function requestNotificationPermission() {
    if (!("Notification" in window)) return;
    
    Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
            enableNotificationsBtn.style.display = 'none';
            new Notification("通知が有効になりました！", {
                body: "タスクのアラーム時間になると、デスクトップ通知が送信されます。",
                icon: "favicon.ico"
            });
        }
    });
}

// Alarm Checking Loop (Called every second)
function checkAlarms(now) {
    const currentYear = now.getFullYear();
    const currentMonth = String(now.getMonth() + 1).padStart(2, '0');
    const currentDay = String(now.getDate()).padStart(2, '0');
    const currentHours = String(now.getHours()).padStart(2, '0');
    const currentMinutes = String(now.getMinutes()).padStart(2, '0');
    const currentTimeStr = `${currentYear}-${currentMonth}-${currentDay}T${currentHours}:${currentMinutes}`;
    
    tasks.forEach(task => {
        if (task.alarm && !task.completed && !task.alarmTriggered) {
            // Check if the scheduled time is past or equal to current time
            if (task.datetime <= currentTimeStr) {
                triggerAlarm(task);
            }
        }
    });
}

function triggerAlarm(task) {
    task.alarmTriggered = true;
    saveTasks();
    render();
    
    activeAlarmTaskId = task.id;
    
    // Populate Modal
    alarmTaskTitleEl.textContent = task.title;
    alarmTaskDescEl.textContent = task.desc ? `メモ: ${task.desc}` : 'メモなし';
    
    const taskDate = new Date(task.datetime);
    const timeStr = `${String(taskDate.getHours()).padStart(2, '0')}:${String(taskDate.getMinutes()).padStart(2, '0')}`;
    alarmTaskTimeEl.textContent = timeStr;
    
    // Show Modal
    alarmOverlay.classList.add('show');
    
    // Play Sound
    playAlarm();
    
    // Show Desktop Notification
    if ("Notification" in window && Notification.permission === "granted") {
        new Notification(`予定の時間です: ${task.title}`, {
            body: task.desc || '時間になりました。タスクを確認してください。',
            requireInteraction: true
        });
    }
}

function closeAlarmModal() {
    alarmOverlay.classList.remove('show');
    stopAlarm();
    activeAlarmTaskId = null;
}

// Task CRUD Operations
function loadTasks() {
    const stored = localStorage.getItem('soratodo_tasks');
    if (stored) {
        try {
            tasks = JSON.parse(stored);
        } catch (e) {
            tasks = [];
        }
    }
}

function saveTasks() {
    localStorage.setItem('soratodo_tasks', JSON.stringify(tasks));
}

function handleFormSubmit(e) {
    e.preventDefault();
    
    const title = taskTitleInput.value.trim();
    const desc = taskDescInput.value.trim();
    const datetime = taskDatetimeInput.value;
    const alarm = taskAlarmInput.checked;
    const priority = taskPriorityInput.checked;
    
    if (!title || !datetime) return;
    
    if (editTaskId) {
        // Edit Mode
        const taskIdx = tasks.findIndex(t => t.id === editTaskId);
        if (taskIdx > -1) {
            // Keep completed status, but reset alarm triggered if time changed
            const timeChanged = tasks[taskIdx].datetime !== datetime;
            tasks[taskIdx] = {
                ...tasks[taskIdx],
                title,
                desc,
                datetime,
                alarm,
                priority,
                alarmTriggered: timeChanged ? false : tasks[taskIdx].alarmTriggered
            };
        }
        editTaskId = null;
        submitBtn.innerHTML = '<i class="fa-solid fa-plus"></i> タスクを追加する';
        cancelEditBtn.style.display = 'none';
    } else {
        // Add Mode
        const newTask = {
            id: 'task_' + Date.now(),
            title,
            desc,
            datetime,
            alarm,
            priority,
            completed: false,
            alarmTriggered: false
        };
        tasks.push(newTask);
    }
    
    saveTasks();
    resetForm();
    render();
}

function resetForm() {
    taskForm.reset();
    editTaskId = null;
    editTaskIdInput.value = '';
    submitBtn.innerHTML = '<i class="fa-solid fa-plus"></i> タスクを追加する';
    cancelEditBtn.style.display = 'none';
    setDefaultDateTime();
}

function editTask(id) {
    const task = tasks.find(t => t.id === id);
    if (!task) return;
    
    editTaskId = id;
    editTaskIdInput.value = id;
    taskTitleInput.value = task.title;
    taskDescInput.value = task.desc;
    taskDatetimeInput.value = task.datetime;
    taskAlarmInput.checked = task.alarm;
    taskPriorityInput.checked = task.priority;
    
    submitBtn.innerHTML = '<i class="fa-solid fa-save"></i> 変更を保存する';
    cancelEditBtn.style.display = 'inline-block';
    
    // Scroll sidebar form into view on mobile
    if (window.innerWidth <= 992) {
        document.querySelector('.sidebar').scrollIntoView({ behavior: 'smooth' });
    }
}

function deleteTask(id) {
    if (confirm('このタスクを削除してもよろしいですか？')) {
        tasks = tasks.filter(t => t.id !== id);
        if (activeAlarmTaskId === id) {
            closeAlarmModal();
        }
        saveTasks();
        render();
    }
}

function toggleTaskComplete(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = !task.completed;
        if (task.completed && activeAlarmTaskId === id) {
            closeAlarmModal();
        }
        saveTasks();
        render();
    }
}

function completeTask(id) {
    const task = tasks.find(t => t.id === id);
    if (task) {
        task.completed = true;
        saveTasks();
        render();
    }
}

// Rendering Logic
function render() {
    // Sort tasks chronologically
    tasks.sort((a, b) => new Date(a.datetime) - new Date(b.datetime));
    
    renderTimeline();
    renderTasksList();
    updateSummary();
}

function updateSummary() {
    const today = new Date();
    const todayStr = getLocalDateString(today);
    
    const todayTasks = tasks.filter(t => {
        const tDateStr = t.datetime.substring(0, 10);
        return tDateStr === todayStr && !t.completed;
    });
    
    todaySummaryEl.textContent = `本日の未完了の予定は残り ${todayTasks.length} 件です`;
}

function getLocalDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

// Render Timeline (Only active today tasks)
function renderTimeline() {
    timelineContainer.innerHTML = '';
    
    const today = new Date();
    const todayStr = getLocalDateString(today);
    
    const todayTasks = tasks.filter(t => {
        const tDateStr = t.datetime.substring(0, 10);
        return tDateStr === todayStr;
    });
    
    if (todayTasks.length === 0) {
        timelineContainer.innerHTML = '<div class="timeline-empty">本日の予定はありません。</div>';
        return;
    }
    
    todayTasks.forEach(task => {
        const item = document.createElement('div');
        item.className = `timeline-item ${task.priority ? 'important' : ''} ${task.completed ? 'completed' : ''}`;
        
        const taskDate = new Date(task.datetime);
        const timeStr = `${String(taskDate.getHours()).padStart(2, '0')}:${String(taskDate.getMinutes()).padStart(2, '0')}`;
        
        item.innerHTML = `
            <div class="timeline-time">
                <i class="fa-regular fa-clock"></i> ${timeStr}
                ${task.priority ? '<i class="fa-solid fa-star text-warning" style="font-size: 12px;"></i>' : ''}
            </div>
            <div class="timeline-title">${escapeHTML(task.title)}</div>
        `;
        
        // Quick complete on click
        item.title = "クリックして完了/未完了を切り替え";
        item.addEventListener('click', () => toggleTaskComplete(task.id));
        
        timelineContainer.appendChild(item);
    });
}

// Render Main Task Grid
function renderTasksList() {
    tasksGrid.innerHTML = '';
    
    const todayStr = getLocalDateString(new Date());
    
    let filteredTasks = tasks;
    
    if (currentFilter === 'important') {
        filteredTasks = tasks.filter(t => t.priority);
    } else if (currentFilter === 'today') {
        filteredTasks = tasks.filter(t => t.datetime.substring(0, 10) === todayStr);
    } else if (currentFilter === 'completed') {
        filteredTasks = tasks.filter(t => t.completed);
    }
    
    if (filteredTasks.length === 0) {
        let emptyMessage = 'タスクが登録されていません。';
        if (currentFilter === 'important') emptyMessage = '重要なタスクはありません。';
        if (currentFilter === 'today') emptyMessage = '今日の予定はありません。';
        if (currentFilter === 'completed') emptyMessage = '完了したタスクはありません。';
        
        tasksGrid.innerHTML = `
            <div class="tasks-empty">
                <i class="fa-solid fa-clipboard-list"></i>
                <p>${emptyMessage}</p>
            </div>
        `;
        return;
    }
    
    filteredTasks.forEach(task => {
        const card = document.createElement('div');
        card.className = `task-card ${task.priority ? 'important' : ''} ${task.completed ? 'completed' : ''}`;
        
        const taskDate = new Date(task.datetime);
        const dateFormatted = `${taskDate.getFullYear()}/${String(taskDate.getMonth() + 1).padStart(2, '0')}/${String(taskDate.getDate()).padStart(2, '0')} ${String(taskDate.getHours()).padStart(2, '0')}:${String(taskDate.getMinutes()).padStart(2, '0')}`;
        
        // Badges HTML
        let badgesHTML = '';
        if (task.priority) {
            badgesHTML += '<span class="badge badge-important"><i class="fa-solid fa-star"></i> 重要</span>';
        }
        if (task.alarm) {
            badgesHTML += '<span class="badge badge-alarm"><i class="fa-solid fa-bell"></i> アラーム</span>';
        }
        
        card.innerHTML = `
            <div class="task-card-header">
                <button class="btn-check-task" onclick="toggleTaskComplete('${task.id}')" title="ステータス変更">
                    <i class="${task.completed ? 'fa-solid fa-circle-check' : 'fa-regular fa-circle'}"></i>
                </button>
                <div class="task-card-title">${escapeHTML(task.title)}</div>
                <div class="card-badges">${badgesHTML}</div>
            </div>
            
            <div class="task-card-desc">${task.desc ? escapeHTML(task.desc).replace(/\n/g, '<br>') : '<span class="text-muted" style="font-style: italic;">説明なし</span>'}</div>
            
            <div class="task-card-footer">
                <div class="task-datetime-badge">
                    <i class="fa-regular fa-calendar"></i> ${dateFormatted}
                </div>
                <div class="task-actions">
                    <button class="btn-action edit" onclick="editTask('${task.id}')" title="編集">
                        <i class="fa-solid fa-pencil"></i>
                    </button>
                    <button class="btn-action delete" onclick="deleteTask('${task.id}')" title="削除">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
        
        tasksGrid.appendChild(card);
    });
}

// Helpers
function escapeHTML(str) {
    return str.replace(/[&<>'"]/g, 
        tag => ({
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            "'": '&#39;',
            '"': '&quot;'
        }[tag] || tag)
    );
}
