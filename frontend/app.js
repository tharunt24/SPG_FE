// --- CONFIGURATION & CONSTANTS ---
let EXAM_PRESETS = {
  'samacheer-10': ['Tamil', 'English', 'Maths', 'Science', 'Social Science'],
  'samacheer-12': ['Physics', 'Chemistry', 'Maths', 'Biology / Comp Sci'],
  'cbse-10': ['Science', 'Maths', 'Social Science', 'English', 'Hindi/IT'],
  'cbse-12-sci': ['Physics', 'Chemistry', 'Maths', 'English', 'Computer Science'],
  'cbse-12-bio': ['Physics', 'Chemistry', 'Biology', 'English', 'Physical Education'],
  'jee-main': ['Physics', 'Chemistry', 'Maths'],
  'neet': ['Physics', 'Chemistry', 'Biology'],
  'cuet': ['Language', 'Domain Subject 1', 'Domain Subject 2', 'General Test']
};

const COLOR_PALETTE = [
  { bg: '#3b82f6', color: '#fff', border: '#2563eb' }, 
  { bg: '#ef4444', color: '#fff', border: '#dc2626' }, 
  { bg: '#10b981', color: '#fff', border: '#059669' }, 
  { bg: '#8b5cf6', color: '#fff', border: '#7c3aed' }, 
  { bg: '#f59e0b', color: '#fff', border: '#d97706' }, 
  { bg: '#ec4899', color: '#fff', border: '#db2777' }, 
  { bg: '#6366f1', color: '#fff', border: '#4f46e5' }, 
  { bg: '#14b8a6', color: '#fff', border: '#0d9488' }  
];

const QUOTES = [
  "“The secret of getting ahead is getting started.”",
  "“It always seems impossible until it’s done.”",
  "“Don’t watch the clock; do what it does. Keep going.”",
  "“Success is no accident. It is hard work, perseverance, and learning.”",
  "“The future depends on what you do today.”"
];

// --- STATE ---
let myChart = null;
let pomodoroTimer = null;
let pomoTimeLeft = 25 * 60; // default 25 mins initially, but we can sync it with session size later
let isPomoRunning = false;

// --- DOM ELEMENTS ---
const dailyHoursInput = document.getElementById('daily-hours');
const sessionLengthInput = document.getElementById('session-length');
const breakLengthInput = document.getElementById('break-length');
const dailyHoursDisplay = document.getElementById('daily-hours-display');
const subjectsContainer = document.getElementById('subjects-container');
const allocatedHoursDisplay = document.getElementById('allocated-hours');
const availableHoursDisplay = document.getElementById('available-hours');
const generateBtn = document.getElementById('generate-btn');

// --- EVENT LISTENERS ---

// Presets Logic
function renderPresetPills() {
  const container = document.getElementById('exam-selector');
  container.innerHTML = '';
  Object.keys(EXAM_PRESETS).forEach(key => {
    const pill = document.createElement('div');
    pill.className = 'pill';
    // Format name nicely
    let niceName = key.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
    pill.innerHTML = `<span>${niceName}</span> <span class="preset-del" data-key="${key}">×</span>`;
    
    // Select behavior
    pill.addEventListener('click', (e) => {
      if(e.target.classList.contains('preset-del')) {
        delete EXAM_PRESETS[key];
        renderPresetPills();
        return;
      }
      document.querySelectorAll('#exam-selector .pill').forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      loadPreset(key);
    });
    
    container.appendChild(pill);
  });
}

document.getElementById('add-preset-btn').addEventListener('click', () => {
  const name = prompt("Enter new Preset Name:");
  if(name) {
    const key = name.toLowerCase().replace(/\\s+/g, '-');
    EXAM_PRESETS[key] = ['Subject 1', 'Subject 2'];
    renderPresetPills();
  }
});

// Slider updates
dailyHoursInput.addEventListener('input', (e) => {
  dailyHoursDisplay.textContent = e.target.value + 'h';
  updateHourTracking();
});

// Add subject
document.getElementById('add-subject-btn').addEventListener('click', () => {
  addSubjectRow('', 5, 8);
  updateHourTracking();
});

// Generate Plan
generateBtn.addEventListener('click', generatePlan);

// Back Button
document.getElementById('back-btn').addEventListener('click', () => {
  document.getElementById('dashboard').classList.add('hidden');
  document.getElementById('form-view').classList.remove('hidden');
});

// Export Controls
document.getElementById('reset-checklist-btn').addEventListener('click', () => {
  if(confirm("Are you sure you want to clear all completed ticks?")) {
    const blocks = document.querySelectorAll('.study-block');
    blocks.forEach(b => {
      if(b.id) localStorage.setItem(b.id, 'false');
      b.classList.remove('done');
      b.style.backgroundColor = b.dataset.bg;
      b.style.color = b.dataset.color;
    });
    updateHeatmapNode(true);
  }
});

document.getElementById('export-pdf-btn').addEventListener('click', () => {
  const element = document.getElementById('pdf-target');
  const opt = {
    margin:       0.5,
    filename:     'my-study-plan.pdf',
    image:        { type: 'jpeg', quality: 0.98 },
    html2canvas:  { scale: 2, useCORS: true },
    jsPDF:        { unit: 'in', format: 'letter', orientation: 'landscape' }
  };
  html2pdf().set(opt).from(element).save();
});

// Pomodoro Controls
document.getElementById('pomodoro-toggle-btn').addEventListener('click', () => {
  document.getElementById('pomodoro').classList.remove('hidden');
});
document.getElementById('close-pomodoro').addEventListener('click', () => {
  document.getElementById('pomodoro').classList.add('hidden');
});
document.getElementById('pomo-start').addEventListener('click', startPomodoro);
document.getElementById('pomo-pause').addEventListener('click', pausePomodoro);
document.getElementById('pomo-reset').addEventListener('click', resetPomodoro);

// --- STARTUP LOGIC ---
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('daily-quote').textContent = QUOTES[Math.floor(Math.random() * QUOTES.length)];
  renderHeatmap();
  
  const defaultDate = new Date();
  defaultDate.setDate(defaultDate.getDate() + 90);
  document.getElementById('exam-date').value = defaultDate.toISOString().split('T')[0];
  
  renderPresetPills();
  // Select first preset
  const firstPill = document.querySelector('#exam-selector .pill');
  if(firstPill) firstPill.click();
});

// --- FUNCTIONS ---

function loadPreset(examId) {
  subjectsContainer.innerHTML = '';
  const subjects = EXAM_PRESETS[examId] || [];
  const defaultHours = Math.floor((parseInt(dailyHoursInput.value) * 7) / Math.max(subjects.length, 1)) || 4;
  
  subjects.forEach(sub => {
    addSubjectRow(sub, 5, defaultHours);
  });
  updateHourTracking();
}

function addSubjectRow(name = '', imp = 5, hours = "") {
  const row = document.createElement('div');
  row.className = 'subject-row';
  row.innerHTML = `
    <input type="text" placeholder="Topic Name" value="${name}" class="sub-name" required>
    <input type="number" min="1" max="10" placeholder="1-10" value="${imp}" class="sub-prof" title="Importance Weight" required>
    <input type="number" min="1" max="100" placeholder="Hrs" value="${hours}" class="sub-hours" required>
    <button type="button" class="btn-delete" title="Remove">×</button>
  `;
  
  row.querySelector('.sub-hours').addEventListener('input', updateHourTracking);
  row.querySelector('.btn-delete').addEventListener('click', () => {
    row.remove();
    updateHourTracking();
  });
  
  subjectsContainer.appendChild(row);
}

function updateHourTracking() {
  const available = parseInt(dailyHoursInput.value) * 7;
  let allocated = 0;
  document.querySelectorAll('.sub-hours').forEach(input => {
    allocated += parseInt(input.value || 0);
  });

  availableHoursDisplay.textContent = available;
  allocatedHoursDisplay.textContent = allocated;
}

function calculateUrgency(examDateStr) {
  if (!examDateStr) return { days: 0, text: "No exam date set" };
  const target = new Date(examDateStr);
  const diffDays = Math.ceil((target - new Date()) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return { days: 0, text: "Exam Day!" };
  return { days: diffDays, text: `${diffDays} days left` };
}

// EDTECH KNAPSACK ALGORITHM
function executeKnapsackOptimization(weeklyCapacityHrs) {
  let validTopics = [];
  document.querySelectorAll('.subject-row').forEach((row, i) => {
    const name = row.querySelector('.sub-name').value;
    const imp = parseInt(row.querySelector('.sub-prof').value) || 1;
    const hrs = parseInt(row.querySelector('.sub-hours').value) || 0;
    if(name && hrs > 0) {
      validTopics.push({ name, hrs, imp, density: imp / hrs, id: i });
    }
  });

  // Sort Greedy by Density
  validTopics.sort((a, b) => b.density - a.density);

  let optimizedPlan = [];
  let currentCap = weeklyCapacityHrs;

  for (const topic of validTopics) {
    if (currentCap <= 0) break;
    const allocateHours = Math.min(topic.hrs, currentCap);
    
    optimizedPlan.push({
      name: topic.name,
      hours: allocateHours,
      color: COLOR_PALETTE[topic.id % COLOR_PALETTE.length],
      id: topic.id
    });
    currentCap -= allocateHours;
  }

  return { plan: optimizedPlan, capacityUsed: weeklyCapacityHrs - currentCap };
}

function generatePlan() {
  const examDate = document.getElementById('exam-date').value;
  if (!examDate) return alert("Select an exam date.");
  
  const dailyHours = parseInt(dailyHoursInput.value);
  const sessionMins = parseInt(sessionLengthInput.value) || 60;
  const breakMins = parseInt(breakLengthInput.value) || 15;
  
  const blockedDaysNodes = document.querySelectorAll('#blocked-days input:checked');
  const blockedDays = Array.from(blockedDaysNodes).map(n => parseInt(n.value));
  
  const urgency = calculateUrgency(examDate);
  document.getElementById('days-remaining').textContent = urgency.text;

  // Run Algorithm based on available days
  const availableDays = 7 - blockedDays.length;
  if(availableDays === 0) return alert("You cannot block all 7 days!");
  const result = executeKnapsackOptimization(dailyHours * availableDays);
  if(result.plan.length === 0) return alert("Add valid topics/hours to plan.");

  // Stats
  document.getElementById('stat-subjects-count').textContent = result.plan.length;
  document.getElementById('stat-total-hrs').textContent = result.capacityUsed + 'h';

  // Set Pomodoro time to match session length setting
  pomoTimeLeft = sessionMins * 60;
  updatePomoDisplay();

  buildInterleavedTimetable(result.plan, dailyHours, sessionMins, breakMins, blockedDays);
  renderChart(result.plan);
  
  document.getElementById('form-view').classList.add('hidden');
  document.getElementById('dashboard').classList.remove('hidden');
}

function buildInterleavedTimetable(topics, dailyHours, sessionMins, breakMins, blockedDays) {
  const tBody = document.getElementById('timetable-body');
  tBody.innerHTML = '';
  
  // Convert topic allocated hours into minutes pool
  let activePool = topics.map(t => ({
    ...t,
    minsLeft: t.hours * 60
  }));

  let lastSubjectId = null;
  let requireEasySubject = false; // Toggle for pendulum pacing

  for (let d = 0; d < 7; d++) {
    const col = document.createElement('div');
    col.className = 'day-col';
    
    if (blockedDays.includes(d)) {
      col.innerHTML = `<div class="study-block block-light" style="padding: 1rem; text-align:center;">Blocked / Away</div>`;
      tBody.appendChild(col);
      continue;
    }
    
    let dailyMinsLeft = dailyHours * 60;

    // Fill the day while there's time and subjects exist
    while (dailyMinsLeft > 0 && activePool.length > 0) {
      
      // Sort pool descending by minsLeft to ensure balanced distribution
      activePool.sort((a,b) => b.minsLeft - a.minsLeft);
      
      let taskIndex = 0;
      
      // Dynamic Subject Alternator (Pendulum matching)
      if (activePool.length > 1) {
        if (requireEasySubject) {
          // Hunt for the lowest importance subject available
          let easiestIdx = 0;
          let minImp = 100;
          activePool.forEach((task, idx) => {
             if (task.id !== lastSubjectId && task.imp < minImp) { minImp = task.imp; easiestIdx = idx; }
          });
          taskIndex = easiestIdx;
          requireEasySubject = false;
        } else {
          // Hunt for the highest importance subject available
          let hardestIdx = 0;
          let maxImp = -1;
          activePool.forEach((task, idx) => {
             if (task.id !== lastSubjectId && task.imp > maxImp) { maxImp = task.imp; hardestIdx = idx; }
          });
          taskIndex = hardestIdx;
          
          // If we picked a very high importance task, force the next one to be easy to prevent fatigue
          if (activePool[taskIndex].imp >= 7) {
            requireEasySubject = true;
          }
        }
      }
      
      let task = activePool[taskIndex];
      let chunkMins = Math.min(sessionMins, task.minsLeft, dailyMinsLeft);
      
      // Render Study Block
      const blockId = `block-${d}-${task.id}-${Math.floor(Math.random()*1000)}`;
      const isDone = localStorage.getItem(blockId) === 'true';

      const block = document.createElement('div');
      block.className = `study-block ${isDone?'done':''}`;
      block.style.backgroundColor = task.color.bg;
      block.style.color = task.color.color;
      block.style.borderColor = task.color.border;
      block.style.borderWidth = '1px';
      block.style.borderStyle = 'solid';
      
      // Store original colors for toggle
      block.dataset.bg = task.color.bg;
      block.dataset.color = task.color.color;
      block.id = blockId;
      
      const timeStr = chunkMins >= 60 ? `${(chunkMins/60).toFixed(1)} h` : `${chunkMins} m`;
      block.innerHTML = `<strong>${task.name}</strong><span class="duration">${timeStr}</span>`;
      
      block.addEventListener('click', () => {
        const currentlyDone = block.classList.contains('done');
        if(currentlyDone) {
          block.classList.remove('done');
          block.style.backgroundColor = task.color.bg;
          block.style.color = task.color.color;
          localStorage.setItem(blockId, 'false');
        } else {
          block.classList.add('done');
          block.style.backgroundColor = 'rgba(0,0,0,0.5)';
          block.style.color = '#94a3b8';
          localStorage.setItem(blockId, 'true');
        }
        updateHeatmapNode();
      });

      col.appendChild(block);
      
      task.minsLeft -= chunkMins;
      dailyMinsLeft -= chunkMins;
      lastSubjectId = task.id;

      if(task.minsLeft <= 0) {
        activePool.splice(taskIndex, 1);
      }

      // Add break if there's still study time left in the day
      if (dailyMinsLeft > 0 && activePool.length > 0) {
        let actualBreak = Math.min(breakMins, dailyMinsLeft);
        if(actualBreak > 0) {
          col.innerHTML += `<div class="study-block block-light" style="padding: 0.5rem; text-align:center;">Break (${actualBreak}m)</div>`;
          dailyMinsLeft -= actualBreak;
        }
      }
    }
    
    if(col.children.length === 0) {
       col.innerHTML = `<div class="study-block block-light" style="padding: 1rem; text-align:center;">Free Day</div>`;
    }

    tBody.appendChild(col);
  }
}

// --- EDTECH FEATURES & ANALYTICS ---

function updateHeatmapNode(resetAll = false) {
  const idx = new Date().getDay();
  if (resetAll) {
    for(let i=0; i<7; i++) localStorage.setItem(`hm_${i}`, '0');
  } else {
    let val = parseInt(localStorage.getItem(`hm_${idx}`) || '0');
    val = Math.min(val + 1, 4); // Max intense class is 4
    localStorage.setItem(`hm_${idx}`, val);
  }
  renderHeatmap();
}

function renderHeatmap() {
  const container = document.getElementById('heatmap');
  container.innerHTML = '';
  for(let i=0; i<7; i++) {
    const val = localStorage.getItem(`hm_${i}`) || '0';
    const box = document.createElement('div');
    box.className = `heatmap-day heatmap-${val}`;
    box.title = `Activity level: ${val}`;
    container.appendChild(box);
  }
}

function renderChart(subjects) {
  const ctx = document.getElementById('subjectChart').getContext('2d');
  if (myChart) myChart.destroy();
  
  // Calculate total hours exactly
  const totalHours = subjects.reduce((sum, s) => sum + s.hours, 0);

  myChart = new Chart(ctx, {
    type: 'pie', // Changed to pie chart
    data: {
      labels: subjects.map(s => s.name),
      datasets: [{
        data: subjects.map(s => s.hours),
        backgroundColor: subjects.map(s => s.color.bg),
        borderColor: subjects.map(s => s.color.border),
        borderWidth: 1
      }]
    },
    options: { 
      responsive: true, 
      maintainAspectRatio: false, 
      plugins: { 
        legend: { position: 'right', labels: { color: '#f8fafc' } },
        datalabels: {
          color: '#fff',
          font: { weight: 'bold' },
          formatter: (value) => {
            let percentage = ((value / totalHours) * 100).toFixed(0) + '%';
            return percentage;
          }
        }
      } 
    },
    plugins: [ChartDataLabels]
  });
}

// Pomodoro Logic
function updatePomoDisplay() {
  const m = Math.floor(pomoTimeLeft / 60).toString().padStart(2, '0');
  const s = (pomoTimeLeft % 60).toString().padStart(2, '0');
  document.getElementById('pomo-time').textContent = `${m}:${s}`;
}
function startPomodoro() {
  if(isPomoRunning) return;
  isPomoRunning = true;
  document.body.classList.add('focus-mode-active');
  try { document.documentElement.requestFullscreen(); } catch(e) { console.log("Fullscreen blocked:", e) }
  
  document.getElementById('pomo-status').textContent = "Focusing (Distraction Locked)...";
  document.getElementById('pomo-status').style.color = '#10b981';
  pomodoroTimer = setInterval(() => {
    if(pomoTimeLeft > 0) {
      pomoTimeLeft--;
      updatePomoDisplay();
    } else {
      clearInterval(pomodoroTimer);
      isPomoRunning = false;
      document.body.classList.remove('focus-mode-active');
      try { document.exitFullscreen(); } catch(e){}
      document.getElementById('pomo-status').textContent = "Time's UP!";
      alert("Session Complete! Take a break.");
    }
  }, 1000);
}
function pausePomodoro() {
  clearInterval(pomodoroTimer);
  isPomoRunning = false;
  document.body.classList.remove('focus-mode-active');
  try { document.exitFullscreen(); } catch(e){}
  document.getElementById('pomo-status').textContent = "Paused";
  document.getElementById('pomo-status').style.color = '#f59e0b';
}
function resetPomodoro() {
  clearInterval(pomodoroTimer);
  isPomoRunning = false;
  document.body.classList.remove('focus-mode-active');
  try { document.exitFullscreen(); } catch(e){}
  const sessionMins = parseInt(sessionLengthInput.value) || 25;
  pomoTimeLeft = sessionMins * 60;
  updatePomoDisplay();
  document.getElementById('pomo-status').textContent = "Ready Focus Session";
  document.getElementById('pomo-status').style.color = '#cbd5e1';
}
