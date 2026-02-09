/* =========================
   NAVEGACIÓN
   FUNCIONA SIN LOGIN
========================= */
document.querySelector("nav")?.addEventListener("click", e => {
  const btn = e.target.closest("button[data-section]");
  if (!btn) return;

  const sections = document.querySelectorAll(".section");
  const buttons = document.querySelectorAll("nav button");

  buttons.forEach(b => b.classList.remove("active"));
  sections.forEach(s => s.classList.remove("active"));

  btn.classList.add("active");
  const target = document.getElementById(btn.dataset.section);
  if (target) target.classList.add("active");
});

/* =========================
   DATA
========================= */
const form = document.getElementById("taskForm");
const history = document.getElementById("history");
const calendarEl = document.getElementById("calendar");
const notesList = document.getElementById("notesList");

let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
let notes = JSON.parse(localStorage.getItem("notes")) || [];
let filter = "all";
let currentUser = null; // Usuario logueado

/* =========================
   FIREBASE LOGIN
========================= */
import { getAuth, GoogleAuthProvider, signInWithPopup } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-auth.js";
import { getFirestore, doc, setDoc, collection, getDocs } from "https://www.gstatic.com/firebasejs/12.9.0/firebase-firestore.js";

const auth = getAuth();
const db = getFirestore();
const provider = new GoogleAuthProvider();

document.getElementById("loginGoogle")?.addEventListener("click", async () => {
  try {
    const result = await signInWithPopup(auth, provider);
    currentUser = result.user;

    // Guardar usuario en Firestore
    await setDoc(doc(db, "users", currentUser.uid), {
      name: currentUser.displayName,
      email: currentUser.email,
      createdAt: new Date()
    }, { merge: true });

    alert(`Bienvenido ${currentUser.displayName}`);
    document.getElementById("loginGoogle").style.display = "none";

    // Cargar tareas del usuario
    await cargarTareasFirebase();

  } catch (err) {
    console.error("Login error:", err);
  }
});

/* =========================
   GUARDAR TAREAS
========================= */
form?.addEventListener("submit", async e => {
  e.preventDefault();

  const tarea = {
    title: form.title.value,
    subject: form.subject.value,
    date: form.date.value,
    priority: form.priority.value,
    completed: false
  };

  if (currentUser) {
    // Guardar en Firebase
    const taskId = Date.now().toString();
    await setDoc(doc(db, "users", currentUser.uid, "tasks", taskId), tarea);
  }

  // Guardar local como respaldo y para funcionar sin login
  tasks.push(tarea);
  localStorage.setItem("tasks", JSON.stringify(tasks));

  form.reset();
  render();
});

/* =========================
   CARGAR TAREAS FIREBASE
========================= */
async function cargarTareasFirebase() {
  if (!currentUser) return;

  const snapshot = await getDocs(collection(db, "users", currentUser.uid, "tasks"));
  tasks = [];
  snapshot.forEach(docSnap => tasks.push(docSnap.data()));

  localStorage.setItem("tasks", JSON.stringify(tasks));
  render();
}

/* =========================
   CALENDARIO
========================= */
let currentDate = new Date();

function renderCalendar() {
  if (!calendarEl) return;

  calendarEl.innerHTML = "";

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  const today = new Date();

  const firstDay = new Date(year, month, 1).getDay() || 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  for (let i = 1; i < firstDay; i++) {
    calendarEl.appendChild(document.createElement("div"));
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const cell = document.createElement("div");
    cell.className = "calendar-day";

    if (
      day === today.getDate() &&
      month === today.getMonth() &&
      year === today.getFullYear()
    ) {
      cell.classList.add("today");
    }

    const header = document.createElement("header");
    header.textContent = day;
    cell.appendChild(header);

    const dateStr = `${year}-${String(month + 1).padStart(2,"0")}-${String(day).padStart(2,"0")}`;

    tasks.filter(t => t.date === dateStr).forEach(t => {
      const el = document.createElement("div");
      el.className = `calendar-task ${t.priority}`;
      el.textContent = t.title;
      cell.appendChild(el);
    });

    calendarEl.appendChild(cell);
  }
}

/* =========================
   HISTORIAL
========================= */
function renderHistory() {
  if (!history) return;

  history.innerHTML = "";

  if (tasks.length === 0) {
    history.innerHTML = `
      <div class="empty-state">
        <h2>Todo en orden</h2>
        <p>No tienes tareas registradas.</p>
        <span>Agrega una tarea para comenzar</span>
      </div>
    `;
    return;
  }

  const completed = tasks.filter(t => t.completed).length;
  const percent = Math.round((completed / tasks.length) * 100);
  const pendingPercent = 100 - percent;

  history.innerHTML += `
    <div class="progress-wrapper progress-flex">
      <div class="progress-circle"
           style="--done:${percent}; --pending:${pendingPercent}">
        <div class="circle-inner">
          <strong>${percent}%</strong>
          <span>completado</span>
        </div>
      </div>

      <div class="progress-info">
        <strong>${completed} de ${tasks.length} tareas</strong>
        <span>${percent}% completadas</span>

        <div class="progress-bar">
          <div class="progress-fill" style="width:${percent}%"></div>
        </div>
      </div>
    </div>
  `;

  const grouped = {};
  const todayStr = new Date().toISOString().slice(0,10);
  const weekLimit = new Date();
  weekLimit.setDate(weekLimit.getDate() - 7);
  let shown = {};

  function getLabel(date) {
    if (date === todayStr && !shown.today) {
      shown.today = true;
      return "Hoy";
    }
    if (new Date(date) >= weekLimit && !shown.week) {
      shown.week = true;
      return "Esta semana";
    }
    if (!shown.old) {
      shown.old = true;
      return "Anteriores";
    }
    return null;
  }

  tasks.forEach(t => {
    if (!grouped[t.subject]) grouped[t.subject] = [];
    grouped[t.subject].push(t);
  });

  Object.keys(grouped).forEach(subject => {
    const total = grouped[subject].length;
    const done = grouped[subject].filter(t => t.completed).length;

    history.innerHTML += `
      <h3 class="subject-title">
        ${subject}
        <span class="subject-count">${done} / ${total}</span>
      </h3>
    `;

    grouped[subject].forEach(task => {
      const label = getLabel(task.date);
      if (label) history.innerHTML += `<div class="time-label">${label}</div>`;

      history.innerHTML += `
        <div class="task-row ${task.completed ? "done" : ""}">
          <div class="task-main">
            <h4>${task.title}</h4>
            <span>${task.date}</span>
          </div>
          <div class="task-actions">
            <button onclick="toggleComplete(${tasks.indexOf(task)})">✔</button>
            <button onclick="editTask(${tasks.indexOf(task)})">✎</button>
            <button onclick="deleteTask(${tasks.indexOf(task)})">🗑</button>
          </div>
        </div>
      `;
    });
  });
}

window.setFilter = f => { filter = f; renderHistory(); };

window.toggleComplete = i => {
  tasks[i].completed = !tasks[i].completed;
  if (tasks[i].completed) launchParticles();
  save();
};

window.deleteTask = i => { tasks.splice(i,1); save(); };

window.editTask = i => {
  const n = prompt("Editar tarea", tasks[i].title);
  if (n) { tasks[i].title = n; save(); }
};

function save() {
  localStorage.setItem("tasks", JSON.stringify(tasks));
  render();
}

/* =========================
   RENDER GLOBAL
========================= */
function render() {
  renderCalendarHeader?.(currentDate);
  renderCalendar();
  renderHistory();
  renderNotes();
  renderSchedule();
  updateStats(tasks);
}

render();

/* =========================
   HORARIO SEMANAL
========================= */
const scheduleGrid = document.getElementById("scheduleGrid");
const days = ["Hora","Lunes","Martes","Miércoles","Jueves","Viernes","Sábado","Domingo"];
const BLOCK_MINUTES = 45;

let schedule = JSON.parse(localStorage.getItem("schedule")) || {};

function generateTimes() {
  const times = [];
  let minutes = 0;

  while (minutes < 24 * 60) {
    const h = String(Math.floor(minutes / 60)).padStart(2,"0");
    const m = String(minutes % 60).padStart(2,"0");
    times.push(`${h}:${m}`);
    minutes += BLOCK_MINUTES;
  }
  return times;
}

function getColor(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i++) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }
  return `hsl(${hash % 360},70%,45%)`;
}

function renderSchedule() {
  if (!scheduleGrid) return;

  scheduleGrid.innerHTML = "";

  days.forEach(d => {
    const div = document.createElement("div");
    div.className = "schedule-header";
    div.textContent = d;
    scheduleGrid.appendChild(div);
  });

  const times = generateTimes();

  times.forEach(time => {
    const t = document.createElement("div");
    t.className = "schedule-time";
    t.textContent = time;
    scheduleGrid.appendChild(t);

    for (let d = 1; d < days.length; d++) {
      const key = `${days[d]}-${time}`;
      const cell = document.createElement("div");
      cell.className = "schedule-cell";

      if (schedule[key]) {
        cell.style.background = getColor(schedule[key]);
        cell.innerHTML = `<span>${schedule[key]}</span>`;
      }

      cell.addEventListener("click", () => {
        const value = prompt("¿Qué harás en este horario?", schedule[key] || "");
        if (value === null) return;

        if (value.trim() === "") {
          delete schedule[key];
          cell.style.background = "";
          cell.innerHTML = "";
        } else {
          schedule[key] = value;
          cell.style.background = getColor(value);
          cell.innerHTML = `<span>${value}</span>`;
        }

        localStorage.setItem("schedule", JSON.stringify(schedule));
      });

      scheduleGrid.appendChild(cell);
    }
  });
}

renderSchedule();

/* =========================
   NOTAS AVANZADAS
========================= */
const pastelColors = [
  "pastel-yellow",
  "pastel-pink",
  "pastel-blue",
  "pastel-green",
  "pastel-purple"
];

function renderNotes() {
  if (!notesList) return;

  notesList.innerHTML = "";

  const ordered = [
    ...notes.filter(n => n.pinned),
    ...notes.filter(n => !n.pinned)
  ];

  if (ordered.length === 0) {
    notesList.innerHTML = `
      <div class="empty-state">
        <h2>Sin notas</h2>
        <span>Tu cuaderno está vacío 📖</span>
      </div>
    `;
    return;
  }

  ordered.forEach((note, i) => {
    notesList.innerHTML += `
      <div class="note ${note.color} ${note.pinned ? "pinned" : ""}"
           style="--rot:${note.rot}deg">
        <strong>${note.title}</strong>
        <small>${note.date}</small>
        <p>${note.content}</p>

        <div class="note-actions">
          <button onclick="togglePin(${note.id})">
            ${note.pinned ? "⭐" : "☆"}
          </button>
          <button onclick="editNote(${note.id})">✎</button>
          <button onclick="deleteNote(${note.id})">🗑</button>
        </div>
      </div>
    `;
  });
}

noteForm?.addEventListener("submit", e => {
  e.preventDefault();

  notes.unshift({
    id: Date.now(),
    title: noteTitle.value,
    content: noteContent.value,
    date: new Date().toLocaleDateString(),
    color: pastelColors[Math.floor(Math.random() * pastelColors.length)],
    pinned: false,
    rot: (Math.random() * 6 - 3).toFixed(1)
  });

  localStorage.setItem("notes", JSON.stringify(notes));
  noteForm.reset();
  renderNotes();
});

window.deleteNote = id => {
  notes = notes.filter(n => n.id !== id);
  localStorage.setItem("notes", JSON.stringify(notes));
  renderNotes();
};

window.togglePin = id => {
  const note = notes.find(n => n.id === id);
  note.pinned = !note.pinned;
  localStorage.setItem("notes", JSON.stringify(notes));
  renderNotes();
};

window.editNote = id => {
  const note = notes.find(n => n.id === id);
  const t = prompt("Editar título", note.title);
  const c = prompt("Editar contenido", note.content);

  if (t && c) {
    note.title = t;
    note.content = c;
    localStorage.setItem("notes", JSON.stringify(notes));
    renderNotes();
  }
};

renderNotes();
