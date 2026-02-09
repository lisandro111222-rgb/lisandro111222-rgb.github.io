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

let tasks = JSON.parse(localStorage.getItem("tasks")) || [];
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
  if (!currentUser) return alert("Debes iniciar sesión primero.");

  const tarea = {
    title: form.title.value,
    subject: form.subject.value,
    date: form.date.value,
    priority: form.priority.value,
    completed: false
  };

  // Guardar en Firebase
  const taskId = Date.now().toString();
  await setDoc(doc(db, "users", currentUser.uid, "tasks", taskId), tarea);

  // Guardar local como respaldo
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
  renderCalendarHeader?.(currentDate); // ← FIX aplicado aquí y seguro si no existe
  renderCalendar();
  renderHistory();
  updateStats(tasks);
}

render();

/* =========================
   PWA
========================= */
if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("./service-worker.js");
}

/* =========================
   PARTÍCULAS COMPLETAR
========================= */
function launchParticles() {
  const container = document.body;
  const count = 18;

  for (let i = 0; i < count; i++) {
    const p = document.createElement("div");
    p.className = "particle";

    const size = Math.random() * 6 + 4;
    p.style.width = `${size}px`;
    p.style.height = `${size}px`;

    p.style.left = `${window.innerWidth / 2}px`;
    p.style.top = `${window.innerHeight / 2}px`;

    p.style.setProperty("--x", `${(Math.random() - 0.5) * 200}px`);
    p.style.setProperty("--y", `${(Math.random() - 0.5) * 200}px`);

    container.appendChild(p);
    setTimeout(() => p.remove(), 700);
  }
}
/* =========================================
   NAVEGACIÓN MESES CALENDARIO
========================================= */

const prevBtn = document.getElementById("prevMonth");
const nextBtn = document.getElementById("nextMonth");

function updateCalendar() {
  renderCalendarHeader(currentDate);
  renderCalendar();
}

if (prevBtn && nextBtn) {
  prevBtn.addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    updateCalendar();
  });

  nextBtn.addEventListener("click", () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    updateCalendar();
  });
}

/* render inicial correcto */
updateCalendar();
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
   IA — SAFE MODE (ESTABLE)
   NO ROMPE LA APP
========================= */

const askAI = document.getElementById("askAI");
const aiQuestion = document.getElementById("aiQuestion");
const aiResponse = document.getElementById("aiResponse");

if (askAI && aiQuestion && aiResponse) {
  askAI.addEventListener("click", () => {
    const question = aiQuestion.value.trim();

    if (!question) {
      aiResponse.innerHTML = "<p>Escribe una pregunta.</p>";
      return;
    }

    aiResponse.innerHTML = `<div class="ai-loading">Pensando...</div>`;

    setTimeout(() => {
      aiResponse.innerHTML = `
        <div class="ai-answer">
          <strong>IA:</strong><br>
          ${generateAIResponse(question)}
        </div>
      `;
    }, 700);
  });
}

function generateAIResponse(q) {
  q = q.toLowerCase();

  if (q.includes("estudiar"))
    return "Te recomiendo estudiar en bloques de 45 minutos con descansos cortos.";

  if (q.includes("organizar"))
    return "Usa el calendario para fechas importantes y el horario para rutinas.";

  if (q.includes("estrés") || q.includes("estres"))
    return "Dormir bien, planificar y no sobrecargarte ayuda mucho.";

  if (q.includes("tarea"))
    return "Divide las tareas grandes en partes pequeñas y manejables.";

  return "Buena pregunta. La constancia y el orden hacen la diferencia.";
}
function updateStats(tasks) {
  const total = tasks.length;
  const done = tasks.filter(t => t.completed).length;
  const pending = total - done;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statDone").textContent = done;
  document.getElementById("statPending").textContent = pending;

  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  document.getElementById("statPercent").textContent = percent + "%";
  document.getElementById("statsCircle").style.setProperty("--done", percent);

  document.getElementById("statsMessage").textContent =
    percent >= 70
      ? "🔥 Vas muy bien, sigue así"
      : percent >= 40
      ? "💪 Buen progreso, puedes mejorar"
      : "⏳ Aún hay mucho por hacer";

  document.getElementById("highCount").textContent =
    tasks.filter(t => t.priority === "high").length;

  document.getElementById("mediumCount").textContent =
    tasks.filter(t => t.priority === "medium").length;

  document.getElementById("lowCount").textContent =
    tasks.filter(t => t.priority === "low").length;
}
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

let notes = JSON.parse(localStorage.getItem("notes")) || [];

function renderNotes() {
  if (!notesList) return; // ← evita errores si notesList no está definido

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
document.getElementById("loginGoogle")?.addEventListener("click", async () => {
  try {
    const result = await signInWithPopup(auth, provider);
    currentUser = result.user;

    await setDoc(doc(db, "users", currentUser.uid), {
      name: currentUser.displayName,
      email: currentUser.email,
      createdAt: new Date()
    }, { merge: true });

    alert(`Bienvenido ${currentUser.displayName}`);
    document.getElementById("loginGoogle").style.display = "none";

    await cargarTareasFirebase();

  } catch (err) {
    console.error("Login error:", err);
    alert("Error al iniciar sesión. Revisa la consola.");
  }
});


