"use strict";

/* ===== STORAGE MODULE ===== */
// Safe storage wrappers for tld_tasks, tld_links, tld_theme, tld_name.
// Every Local Storage read and write in the app goes through these helpers;
// no other module calls localStorage directly.
//
// Storage keys and documented defaults:
//   tld_tasks -> []            (task list [{ id, title, done }])
//   tld_links -> []            (quick links [{ id, name, url }])
//   tld_theme -> "light"       ("light" or "dark")
//   tld_name  -> ""            (display name; empty means no name)

function readJSON(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === undefined) {
      return fallback;
    }
    return JSON.parse(raw);
  } catch (error) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Intentionally ignored (quota exceeded, storage disabled, etc.).
  }
}

function readText(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null || raw === undefined) {
      return fallback;
    }
    return raw;
  } catch (error) {
    return fallback;
  }
}

function writeText(key, value) {
  try {
    window.localStorage.setItem(key, String(value));
  } catch (error) {
    // Intentionally ignored (quota exceeded, storage disabled, etc.).
  }
}

function makeId() {
  if (window.crypto && typeof window.crypto.randomUUID === "function") {
    try {
      return window.crypto.randomUUID();
    } catch (error) {
      // Fall through to the manual generator below.
    }
  }
  return "t-" + Date.now() + "-" + Math.random().toString(16).slice(2);
}

/* ===== CLOCK MODULE ===== */
let clockTimerId = null;

let clockEl = null;
let dateEl = null;
let greetingEl = null;

let displayName = "";

let nameInputEl = null;
let nameSaveEl = null;
let nameClearEl = null;

function greetingFor(hour) {
  if (hour >= 5 && hour <= 11) {
    return "Good Morning";
  }
  if (hour >= 12 && hour <= 17) {
    return "Good Afternoon";
  }
  if (hour >= 18 && hour <= 20) {
    return "Good Evening";
  }
  return "Good Night";
}

function renderGreeting() {
  if (!greetingEl) {
    return;
  }
  const greeting = greetingFor(new Date().getHours());
  const trimmedName = displayName.trim();
  if (trimmedName === "") {
    greetingEl.textContent = greeting;
  } else {
    greetingEl.textContent = greeting + ", " + trimmedName;
  }
}

function loadName() {
  const stored = readText("tld_name", "");
  displayName = typeof stored === "string" ? stored.trim() : "";
}

function saveName() {
  const raw = nameInputEl ? nameInputEl.value : "";
  displayName = typeof raw === "string" ? raw.trim() : "";
  writeText("tld_name", displayName);
  if (nameInputEl) {
    nameInputEl.value = displayName;
  }
  renderGreeting();
}

function clearName() {
  displayName = "";
  writeText("tld_name", "");
  if (nameInputEl) {
    nameInputEl.value = "";
  }
  renderGreeting();
}

function tickClock() {
  const now = new Date();
  const hours = String(now.getHours()).padStart(2, "0");
  const minutes = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  if (clockEl) {
    clockEl.textContent = hours + ":" + minutes + ":" + seconds;
  }
  if (dateEl) {
    dateEl.textContent = now.toLocaleDateString(undefined, {
      weekday: "long",
      month: "long",
      day: "numeric",
      year: "numeric"
    });
  }
  if (greetingEl) {
    renderGreeting();
  }
}

function startClock() {
  if (clockTimerId !== null) {
    clearInterval(clockTimerId);
  }
  tickClock();
  clockTimerId = setInterval(tickClock, 1000);
}

/* ===== TIMER MODULE ===== */
let remainingSeconds = 1500;
let timerId = null;
let isRunning = false;

let timerCardEl = null;
let timerDisplayEl = null;
let timerNoticeEl = null;

function renderTimer() {
  if (!timerDisplayEl) {
    return;
  }
  const minutes = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const seconds = String(remainingSeconds % 60).padStart(2, "0");
  timerDisplayEl.textContent = minutes + ":" + seconds;
}

function tickTimer() {
  if (remainingSeconds > 0) {
    remainingSeconds -= 1;
  }
  renderTimer();
  if (remainingSeconds === 0) {
    stopTimer();
    showTimerNotice("Focus session complete — nice work!");
  }
}

function startTimer() {
  if (isRunning || remainingSeconds <= 0) {
    return;
  }
  clearTimerNotice();
  isRunning = true;
  timerId = setInterval(tickTimer, 1000);
}

function stopTimer() {
  if (timerId !== null) {
    clearInterval(timerId);
    timerId = null;
  }
  isRunning = false;
}

function resetTimer() {
  stopTimer();
  remainingSeconds = 1500;
  renderTimer();
  clearTimerNotice();
}

function showTimerNotice(text) {
  if (timerNoticeEl) {
    timerNoticeEl.textContent = text;
  }
}

function clearTimerNotice() {
  if (timerNoticeEl) {
    timerNoticeEl.textContent = "";
  }
}

/* ===== TODO MODULE ===== */
let tasks = [];

let todoCardEl = null;
let todoFormEl = null;
let taskListEl = null;
let todoFeedbackEl = null;
let taskInputEl = null;
let taskAddEl = null;

function loadTasks() {
  const stored = readJSON("tld_tasks", []);
  tasks = Array.isArray(stored) ? stored : [];
}

function saveTasks() {
  writeJSON("tld_tasks", tasks);
}

function renderTasks() {
  if (!taskListEl) {
    return;
  }
  while (taskListEl.firstChild) {
    taskListEl.removeChild(taskListEl.firstChild);
  }
  tasks.forEach(function (task) {
    const rowEl = document.createElement("li");
    rowEl.className = "task-row";
    rowEl.dataset.id = task.id;

    const checkEl = document.createElement("input");
    checkEl.type = "checkbox";
    checkEl.checked = task.done === true;
    checkEl.dataset.action = "task-toggle";
    checkEl.dataset.id = task.id;
    checkEl.setAttribute("aria-label", "Mark task done");
    rowEl.appendChild(checkEl);

    const titleEl = document.createElement("span");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;
    titleEl.classList.toggle("task-done", task.done === true);
    rowEl.appendChild(titleEl);

    const actionsEl = document.createElement("div");
    actionsEl.className = "task-actions";

    const editEl = document.createElement("button");
    editEl.type = "button";
    editEl.className = "secondary";
    editEl.textContent = "Edit";
    editEl.dataset.action = "task-edit";
    editEl.dataset.id = task.id;
    actionsEl.appendChild(editEl);

    const deleteEl = document.createElement("button");
    deleteEl.type = "button";
    deleteEl.className = "danger";
    deleteEl.textContent = "Delete";
    deleteEl.dataset.action = "task-delete";
    deleteEl.dataset.id = task.id;
    actionsEl.appendChild(deleteEl);

    rowEl.appendChild(actionsEl);
    taskListEl.appendChild(rowEl);
  });
}

function showTodoFeedback(text) {
  if (todoFeedbackEl) {
    todoFeedbackEl.textContent = text;
    todoFeedbackEl.classList.add("error");
  }
}

function clearTodoFeedback() {
  if (todoFeedbackEl) {
    todoFeedbackEl.textContent = "";
    todoFeedbackEl.classList.remove("error");
  }
}

function isDuplicateTitle(rawTitle, ownId) {
  const candidate = String(rawTitle).trim().toLowerCase();
  if (candidate === "") {
    return false;
  }
  return tasks.some(function (task) {
    return task.id !== ownId && String(task.title).trim().toLowerCase() === candidate;
  });
}

function addTask(rawTitle) {
  const title = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (title === "") {
    showTodoFeedback("Task cannot be empty");
    return;
  }
  if (isDuplicateTitle(title, null)) {
    showTodoFeedback("That task already exists");
    return;
  }
  tasks.push({ id: makeId(), title: title, done: false });
  saveTasks();
  renderTasks();
  if (taskInputEl) {
    taskInputEl.value = "";
  }
  clearTodoFeedback();
}

function toggleTaskDone(id) {
  const task = tasks.find(function (item) {
    return item.id === id;
  });
  if (!task) {
    return;
  }
  task.done = task.done === true ? false : true;
  saveTasks();
  renderTasks();
}

function deleteTask(id) {
  tasks = tasks.filter(function (item) {
    return item.id !== id;
  });
  saveTasks();
  renderTasks();
}

function findTaskRow(id) {
  if (!taskListEl) {
    return null;
  }
  const rows = taskListEl.children;
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].dataset && rows[i].dataset.id === id) {
      return rows[i];
    }
  }
  return null;
}

function beginEdit(id) {
  const task = tasks.find(function (item) {
    return item.id === id;
  });
  const rowEl = findTaskRow(id);
  if (!task || !rowEl) {
    return;
  }
  while (rowEl.firstChild) {
    rowEl.removeChild(rowEl.firstChild);
  }
  const editRowEl = document.createElement("div");
  editRowEl.className = "edit-row";

  const editInputEl = document.createElement("input");
  editInputEl.type = "text";
  editInputEl.className = "edit-input";
  editInputEl.value = task.title;
  editInputEl.setAttribute("aria-label", "Edit task title");
  editInputEl.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      event.preventDefault();
      commitEdit(id, editInputEl.value);
    } else if (event.key === "Escape") {
      cancelEdit(id);
    }
  });
  editRowEl.appendChild(editInputEl);

  const saveEl = document.createElement("button");
  saveEl.type = "button";
  saveEl.className = "secondary";
  saveEl.textContent = "Save";
  saveEl.dataset.action = "task-edit-save";
  saveEl.dataset.id = id;
  editRowEl.appendChild(saveEl);

  const cancelEl = document.createElement("button");
  cancelEl.type = "button";
  cancelEl.className = "danger";
  cancelEl.textContent = "Cancel";
  cancelEl.dataset.action = "task-edit-cancel";
  cancelEl.dataset.id = id;
  editRowEl.appendChild(cancelEl);

  rowEl.appendChild(editRowEl);
  editInputEl.focus();
}

function commitEdit(id, newValue) {
  const task = tasks.find(function (item) {
    return item.id === id;
  });
  if (!task) {
    return;
  }
  const title = typeof newValue === "string" ? newValue.trim() : "";
  if (title === "") {
    showTodoFeedback("Task cannot be empty");
    return;
  }
  if (isDuplicateTitle(title, id)) {
    showTodoFeedback("That task already exists");
    return;
  }
  task.title = title;
  saveTasks();
  renderTasks();
  clearTodoFeedback();
}

function cancelEdit(id) {
  renderTasks();
  clearTodoFeedback();
}

/* ===== LINKS MODULE ===== */
let links = [];

let linksCardEl = null;
let linksFormEl = null;
let linksListEl = null;
let linksFeedbackEl = null;
let linkNameInputEl = null;
let linkUrlInputEl = null;

function loadLinks() {
  const stored = readJSON("tld_links", []);
  links = Array.isArray(stored) ? stored : [];
}

function saveLinks() {
  writeJSON("tld_links", links);
}

function normalizeUrl(raw) {
  let candidate = String(raw).trim();
  if (candidate === "") {
    return null;
  }
  if (/^(javascript|data|vbscript|mailto|file):/i.test(candidate)) {
    return null;
  }
  if (candidate.indexOf("://") === -1) {
    candidate = "https://" + candidate;
  }
  let url = null;
  try {
    url = new URL(candidate);
  } catch (error) {
    return null;
  }
  if (url.protocol === "http:" || url.protocol === "https:") {
    return url;
  }
  return null;
}

function addLink(rawName, rawUrl) {
  const name = typeof rawName === "string" ? rawName.trim() : "";
  if (name === "") {
    showLinksFeedback("Enter a link name");
    return;
  }
  const url = normalizeUrl(rawUrl);
  if (!url) {
    showLinksFeedback("Enter a valid http(s) URL");
    return;
  }
  links.push({ id: makeId(), name: name, url: url.href });
  saveLinks();
  renderLinks();
  if (linkNameInputEl) {
    linkNameInputEl.value = "";
  }
  if (linkUrlInputEl) {
    linkUrlInputEl.value = "";
  }
  clearLinksFeedback();
}

function deleteLink(id) {
  links = links.filter(function (item) {
    return item.id !== id;
  });
  saveLinks();
  renderLinks();
}

function renderLinks() {
  if (!linksListEl) {
    return;
  }
  while (linksListEl.firstChild) {
    linksListEl.removeChild(linksListEl.firstChild);
  }
  links.forEach(function (link) {
    const anchorEl = document.createElement("a");
    anchorEl.className = "link-shortcut";
    anchorEl.href = link.url;
    anchorEl.target = "_blank";
    anchorEl.rel = "noopener noreferrer";
    anchorEl.textContent = link.name;

    const deleteEl = document.createElement("button");
    deleteEl.type = "button";
    deleteEl.className = "link-delete";
    deleteEl.textContent = "×";
    deleteEl.setAttribute("aria-label", "Delete link");
    deleteEl.dataset.action = "link-delete";
    deleteEl.dataset.id = link.id;
    anchorEl.appendChild(deleteEl);

    linksListEl.appendChild(anchorEl);
  });
}

function showLinksFeedback(text) {
  if (linksFeedbackEl) {
    linksFeedbackEl.textContent = text;
    linksFeedbackEl.classList.add("error");
  }
}

function clearLinksFeedback() {
  if (linksFeedbackEl) {
    linksFeedbackEl.textContent = "";
    linksFeedbackEl.classList.remove("error");
  }
}

/* ===== THEME MODULE ===== */
let theme = "light";

let themeToggleEl = null;

function loadTheme() {
  const stored = readText("tld_theme", "light");
  theme = stored === "dark" ? "dark" : "light";
}

function applyTheme() {
  document.body.dataset.theme = theme;
  if (themeToggleEl) {
    const isDark = theme === "dark";
    themeToggleEl.textContent = isDark ? "☀️" : "🌙";
    themeToggleEl.setAttribute(
      "aria-label",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
    themeToggleEl.setAttribute(
      "title",
      isDark ? "Switch to light mode" : "Switch to dark mode"
    );
  }
}

function toggleTheme() {
  theme = theme === "dark" ? "light" : "dark";
  writeText("tld_theme", theme);
  applyTheme();
}

/* ===== INIT ===== */
document.addEventListener("DOMContentLoaded", function () {
  // (1) Resolve element references once.
  themeToggleEl = document.getElementById("theme-toggle");

  clockEl = document.getElementById("clock");
  dateEl = document.getElementById("date");
  greetingEl = document.getElementById("greeting");

  nameInputEl = document.getElementById("name-input");
  nameSaveEl = document.getElementById("name-save");
  nameClearEl = document.getElementById("name-clear");

  timerCardEl = document.querySelector(".timer-card");
  timerDisplayEl = document.getElementById("timer-display");
  timerNoticeEl = document.getElementById("timer-notice");

  todoCardEl = document.querySelector(".todo-card");
  todoFormEl = document.getElementById("todo-form");
  taskListEl = document.getElementById("task-list");
  todoFeedbackEl = document.getElementById("todo-feedback");
  taskInputEl = document.getElementById("task-input");
  taskAddEl = document.getElementById("task-add");

  linksCardEl = document.querySelector(".links-card");
  linksFormEl = document.getElementById("links-form");
  linksListEl = document.getElementById("links-list");
  linksFeedbackEl = document.getElementById("links-feedback");
  linkNameInputEl = document.getElementById("link-name");
  linkUrlInputEl = document.getElementById("link-url");

  // (2) Load persisted state through STORAGE MODULE wrappers.
  loadTheme();
  loadName();
  loadTasks();
  loadLinks();

  // (3) Apply persisted theme immediately on load.
  applyTheme();

  // (4) Prefill and apply persisted display name.
  if (nameInputEl) {
    nameInputEl.value = displayName;
  }
  renderGreeting();

  // (5) Render persisted quick links and tasks.
  renderLinks();
  renderTasks();

  // (6) Paint initial timer display (25:00).
  renderTimer();

  // (7) Start live clock (immediate tick, then every 1000 ms).
  startClock();

  // (8) Bind event listeners once.
  if (themeToggleEl) {
    themeToggleEl.addEventListener("click", toggleTheme);
  }

  if (nameSaveEl) {
    nameSaveEl.addEventListener("click", saveName);
  }
  if (nameClearEl) {
    nameClearEl.addEventListener("click", clearName);
  }
  if (nameInputEl) {
    nameInputEl.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        saveName();
      }
    });
  }

  if (timerCardEl) {
    timerCardEl.addEventListener("click", function (event) {
      const actionEl = event.target.closest("[data-action]");
      if (!actionEl || !timerCardEl.contains(actionEl)) {
        return;
      }
      const action = actionEl.dataset.action;
      if (action === "timer-start") {
        startTimer();
      } else if (action === "timer-stop") {
        stopTimer();
      } else if (action === "timer-reset") {
        resetTimer();
      }
    });
  }

  if (todoFormEl) {
    todoFormEl.addEventListener("submit", function (event) {
      event.preventDefault();
    });
  }

  if (taskInputEl) {
    taskInputEl.addEventListener("keydown", function (event) {
      if (event.key === "Enter") {
        event.preventDefault();
        addTask(taskInputEl.value);
      }
    });
  }

  if (todoCardEl) {
    todoCardEl.addEventListener("click", function (event) {
      const actionEl = event.target.closest("[data-action]");
      if (!actionEl || !todoCardEl.contains(actionEl)) {
        return;
      }
      const action = actionEl.dataset.action;
      const id = actionEl.dataset.id;
      if (action === "task-add") {
        addTask(taskInputEl ? taskInputEl.value : "");
      } else if (action === "task-edit") {
        beginEdit(id);
      } else if (action === "task-delete") {
        deleteTask(id);
      } else if (action === "task-edit-save") {
        const rowEl = findTaskRow(id);
        const editInput = rowEl ? rowEl.querySelector(".edit-input") : null;
        commitEdit(id, editInput ? editInput.value : "");
      } else if (action === "task-edit-cancel") {
        cancelEdit(id);
      }
    });

    todoCardEl.addEventListener("change", function (event) {
      const target = event.target;
      if (
        target &&
        target.dataset &&
        target.dataset.action === "task-toggle"
      ) {
        toggleTaskDone(target.dataset.id);
      }
    });
  }

  if (linksFormEl) {
    linksFormEl.addEventListener("submit", function (event) {
      event.preventDefault();
    });
  }

  function handleLinkKeydown(event) {
    if (event.key === "Enter") {
      event.preventDefault();
      addLink(
        linkNameInputEl ? linkNameInputEl.value : "",
        linkUrlInputEl ? linkUrlInputEl.value : ""
      );
    }
  }

  if (linkNameInputEl) {
    linkNameInputEl.addEventListener("keydown", handleLinkKeydown);
  }
  if (linkUrlInputEl) {
    linkUrlInputEl.addEventListener("keydown", handleLinkKeydown);
  }

  if (linksCardEl) {
    linksCardEl.addEventListener("click", function (event) {
      const actionEl = event.target.closest("[data-action]");
      if (!actionEl || !linksCardEl.contains(actionEl)) {
        return;
      }
      const action = actionEl.dataset.action;
      if (action === "link-add") {
        addLink(
          linkNameInputEl ? linkNameInputEl.value : "",
          linkUrlInputEl ? linkUrlInputEl.value : ""
        );
      } else if (action === "link-delete") {
        event.preventDefault();
        event.stopPropagation();
        deleteLink(actionEl.dataset.id);
      }
    });
  }
});