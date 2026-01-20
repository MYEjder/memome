// MemoMe Application Logic

// ==========================================
// 1. Localization / Translations
// ==========================================
const translations = {
    tr: {
        taskLabel: "Yapılacak İş",
        dateLabel: "Tarih ve Saat",
        addBtn: "Hatırlatıcı Ekle",
        listTitle: "Hatırlatıcılar",
        emptyList: "Henüz hatırlatıcı yok.",
        alertEmpty: "Lütfen bir görev ve tarih giriniz!",
        alertPast: "Lütfen ileri bir tarih seçiniz!",
        notifyTitle: "Hatırlatma Zamanı! 🔔",
        notifyBody: "{task}",
        deleteTitle: "Sil"
    },
    en: {
        taskLabel: "Task",
        dateLabel: "Date & Time",
        addBtn: "Add Reminder",
        listTitle: "Reminders",
        emptyList: "No reminders yet.",
        alertEmpty: "Please enter a task and date!",
        alertPast: "Please select a future date!",
        notifyTitle: "Reminder Time! 🔔",
        notifyBody: "{task}",
        deleteTitle: "Delete"
    },
    zh: {
        taskLabel: "任务",
        dateLabel: "日期和时间",
        addBtn: "添加提醒",
        listTitle: "提醒列表",
        emptyList: "暂无提醒。",
        alertEmpty: "请输入任务和日期！",
        alertPast: "请选择未来的日期！",
        notifyTitle: "提醒时间！🔔",
        notifyBody: "{task}",
        deleteTitle: "删除"
    },
    es: {
        taskLabel: "Tarea",
        dateLabel: "Fecha y Hora",
        addBtn: "Añadir Recordatorio",
        listTitle: "Recordatorios",
        emptyList: "No hay recordatorios.",
        alertEmpty: "¡Por favor ingrese una tarea y fecha!",
        alertPast: "¡Por favor seleccione una fecha futura!",
        notifyTitle: "¡Hora del Recordatorio! 🔔",
        notifyBody: "{task}",
        deleteTitle: "Eliminar"
    },
    fr: {
        taskLabel: "Tâche",
        dateLabel: "Date et Heure",
        addBtn: "Ajouter un Rappel",
        listTitle: "Rappels",
        emptyList: "Aucun rappel pour le moment.",
        alertEmpty: "Veuillez entrer une tâche et une date !",
        alertPast: "Veuillez sélectionner une date future !",
        notifyTitle: "Heure de Rappel ! 🔔",
        notifyBody: "{task}",
        deleteTitle: "Supprimer"
    },
    ru: {
        taskLabel: "Задача",
        dateLabel: "Дата и Время",
        addBtn: "Добавить напоминание",
        listTitle: "Напоминания",
        emptyList: "Напоминаний пока нет.",
        alertEmpty: "Пожалуйста, введите задачу и дату!",
        alertPast: "Пожалуйста, выберите будущую дату!",
        notifyTitle: "Время напоминания! 🔔",
        notifyBody: "{task}",
        deleteTitle: "Удалить"
    }
};

let currentLang = 'tr';

// ==========================================
// 2. State & Storage
// ==========================================
let tasks = [];

function loadTasks() {
    const stored = localStorage.getItem('memoMeTasks');
    if (stored) {
        tasks = JSON.parse(stored);
    }
}

function saveTasks() {
    localStorage.setItem('memoMeTasks', JSON.stringify(tasks));
}

// ==========================================
// 3. Audio / Sound
// ==========================================
// Simple Oscillator based bell sound to avoid external MP3 dependencies
function playNotificationSound() {
    try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        
        const ctx = new AudioContext();
        
        // Create oscillator
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        
        osc.connect(gain);
        gain.connect(ctx.destination);
        
        // Bell sound parameters
        osc.type = 'sine';
        osc.frequency.setValueAtTime(500, ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(1000, ctx.currentTime + 0.1);
        
        // Envelope
        gain.gain.setValueAtTime(0.01, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(1, ctx.currentTime + 0.1);
        gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 1.5); // 1.5s decay
        
        osc.start(ctx.currentTime);
        osc.stop(ctx.currentTime + 1.5);
    } catch (e) {
        console.error("Audio play failed", e);
    }
}

// ==========================================
// 4. Notifications
// ==========================================
async function requestNotificationPermission() {
    if (!("Notification" in window)) {
        console.log("This browser does not support desktop notification");
        return;
    }
    
    if (Notification.permission !== "granted") {
        await Notification.requestPermission();
    }
}

function sendNotification(taskTitle) {
    if (Notification.permission === "granted") {
        const title = translations[currentLang].notifyTitle;
        const body = translations[currentLang].notifyBody.replace("{task}", taskTitle);
        
        new Notification(title, {
            body: body,
            icon: "data:image/svg+xml,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 100 100%22><text y=%22.9em%22 font-size=%2290%22>🔔</text></svg>"
        });
    }
    // Always play sound regardless of visual notification
    playNotificationSound();
}

// ==========================================
// 5. DOM Manipulation & App Logic
// ==========================================
const els = {
    langSelect: document.getElementById('languageSelect'),
    taskInput: document.getElementById('taskInput'),
    dateInput: document.getElementById('dateInput'),
    addBtn: document.getElementById('addBtn'),
    taskList: document.getElementById('taskList'),
    emptyState: document.getElementById('emptyState')
};

function updateLanguage(lang) {
    currentLang = lang;
    document.querySelectorAll('[data-i18n]').forEach(el => {
        const key = el.getAttribute('data-i18n');
        if (translations[lang][key]) {
            if (el.tagName === 'INPUT') {
                el.placeholder = translations[lang][key]; // For potential placeholders
            } else {
                el.textContent = translations[lang][key];
            }
        }
    });
    // Labels might need manual update if structure is complex, but here simplistic approach works
    renderTasks();
}

els.langSelect.addEventListener('change', (e) => {
    updateLanguage(e.target.value);
});

function renderTasks() {
    els.taskList.innerHTML = '';
    
    // Filter out old tasks that are essentially "done" but keep them for now, 
    // or maybe we just want to show pending tasks? 
    // Let's sort by time.
    
    tasks.sort((a, b) => new Date(a.time) - new Date(b.time));
    
    if (tasks.length === 0) {
        els.emptyState.style.display = 'block';
    } else {
        els.emptyState.style.display = 'none';
        tasks.forEach((task, index) => {
            const li = document.createElement('li');
            li.className = 'task-item';
            
            const dateObj = new Date(task.time);
            // Format date nicely
            const dateStr = dateObj.toLocaleString(currentLang, { 
                weekday: 'short', month: 'short', day: 'numeric', 
                hour: '2-digit', minute: '2-digit' 
            });

            li.innerHTML = `
                <div class="task-info">
                    <span class="task-title">${escapeHtml(task.title)}</span>
                    <span class="task-time">${dateStr}</span>
                </div>
                <button class="delete-btn" onclick="deleteTask(${index})" title="${translations[currentLang].deleteTitle}">
                    🗑️
                </button>
            `;
            els.taskList.appendChild(li);
        });
    }
}

function addTask() {
    const title = els.taskInput.value.trim();
    const timeVal = els.dateInput.value;
    
    if (!title || !timeVal) {
        alert(translations[currentLang].alertEmpty);
        return;
    }
    
    const taskTime = new Date(timeVal).getTime();
    if (taskTime <= Date.now()) {
        alert(translations[currentLang].alertPast);
        return;
    }
    
    tasks.push({
        id: Date.now(), // unique id
        title: title,
        time: taskTime,
        notified: false
    });
    
    saveTasks();
    renderTasks();
    els.taskInput.value = '';
    els.dateInput.value = '';
    
    // Ask for permission if not granted yet
    requestNotificationPermission();
}

window.deleteTask = function(index) {
    tasks.splice(index, 1);
    saveTasks();
    renderTasks();
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

els.addBtn.addEventListener('click', addTask);

// Background Timer to check for due tasks
setInterval(() => {
    const now = Date.now();
    let changed = false;
    
    tasks.forEach(task => {
        if (!task.notified && task.time <= now) {
            sendNotification(task.title);
            task.notified = true;
            changed = true;
        }
    });
    
    if (changed) {
        saveTasks();
        // Optional: Remove notified tasks? Or keep them marked? 
        // User requirements say "make people do the work", implies just notifying.
        // We will keep them in the list but maybe mark them visualy? 
        // For now, simple notification is enough.
    }
}, 1000); // Check every second

// Init
window.addEventListener('load', () => {
    loadTasks();
    updateLanguage('tr'); // Default TR
    requestNotificationPermission();
});
