"use strict";

const STORAGE_KEY = "focus.todos.v1";
const THEME_KEY = "focus.theme.v1";

const SAMPLE_TODOS = [
  { text: "阅读 30 分钟", done: true },
  { text: "整理本周的会议笔记", done: false },
  { text: "给植物浇水", done: false },
];

const els = {
  form: document.getElementById("composer"),
  input: document.getElementById("newTodo"),
  list: document.getElementById("todoList"),
  empty: document.getElementById("emptyState"),
  emptyTitle: document.getElementById("emptyTitle"),
  emptyText: document.getElementById("emptyText"),
  filters: document.getElementById("filters"),
  search: document.getElementById("search"),
  ring: document.getElementById("ring"),
  ringValue: document.getElementById("ringValue"),
  hint: document.getElementById("hint"),
  statTotal: document.getElementById("statTotal"),
  statActive: document.getElementById("statActive"),
  statDone: document.getElementById("statDone"),
  footerCount: document.getElementById("footerCount"),
  clearDone: document.getElementById("clearDone"),
  themeToggle: document.getElementById("themeToggle"),
  date: document.getElementById("today"),
  live: document.getElementById("live"),
};

let todos = loadTodos();
let filter = "all";
let query = "";
let draggingId = null;

const FILTERS = {
  all: () => true,
  active: (todo) => !todo.done,
  done: (todo) => todo.done,
};

/* ---------- storage ---------- */

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadTodos() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return [];
  }

  if (raw === null) {
    return SAMPLE_TODOS.map((todo) => ({ ...todo, id: uid(), createdAt: Date.now() }));
  }

  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((todo) => todo && typeof todo.text === "string" && todo.text.trim())
      .map((todo) => ({
        id: typeof todo.id === "string" ? todo.id : uid(),
        text: todo.text.trim(),
        done: Boolean(todo.done),
        createdAt: Number(todo.createdAt) || Date.now(),
      }));
  } catch {
    return [];
  }
}

function saveTodos() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch {
    /* 存储不可用时保持内存中的状态 */
  }
}

/* ---------- helpers ---------- */

function announce(message) {
  els.live.textContent = "";
  window.setTimeout(() => {
    els.live.textContent = message;
  }, 30);
}

function canReorder() {
  return filter === "all" && !query.trim() && !els.list.querySelector(".task__edit");
}

function getTodo(id) {
  return todos.find((todo) => todo.id === id);
}

function matches(todo) {
  if (!FILTERS[filter](todo)) return false;
  const keyword = query.trim().toLowerCase();
  if (!keyword) return true;
  return todo.text.toLowerCase().includes(keyword);
}

/* ---------- actions ---------- */

function addTodo(text) {
  todos.unshift({ id: uid(), text, done: false, createdAt: Date.now() });
  filter = "all";
  query = "";
  els.search.value = "";
  syncFilterUI();
  saveTodos();
  render();
  announce(`已添加任务：${text}`);
}

function toggleTodo(id) {
  const todo = getTodo(id);
  if (!todo) return;
  todo.done = !todo.done;
  saveTodos();
  render();
  announce(todo.done ? `已完成：${todo.text}` : `重新打开：${todo.text}`);
}

function removeTodo(id, element) {
  const todo = getTodo(id);
  if (!todo) return;
  const finish = () => {
    todos = todos.filter((item) => item.id !== id);
    saveTodos();
    render();
  };

  if (element) {
    element.classList.add("is-removing");
    window.setTimeout(finish, 180);
  } else {
    finish();
  }
  announce(`已删除：${todo.text}`);
}

function clearCompleted() {
  const count = todos.filter((todo) => todo.done).length;
  if (!count) return;
  todos = todos.filter((todo) => !todo.done);
  saveTodos();
  render();
  announce(`已清除 ${count} 项已完成任务`);
}

function updateTodo(id, text) {
  const todo = getTodo(id);
  if (!todo) return;
  todo.text = text;
  saveTodos();
  render();
}

/* ---------- rendering ---------- */

function createTaskEl(todo) {
  const li = document.createElement("li");
  li.className = "task" + (todo.done ? " is-done" : "");
  li.dataset.id = todo.id;
  li.draggable = canReorder();

  li.innerHTML = `
    <span class="task__handle" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="currentColor">
        <circle cx="6" cy="3" r="1.3" /><circle cx="10" cy="3" r="1.3" />
        <circle cx="6" cy="8" r="1.3" /><circle cx="10" cy="8" r="1.3" />
        <circle cx="6" cy="13" r="1.3" /><circle cx="10" cy="13" r="1.3" />
      </svg>
    </span>
    <label class="task__check">
      <input type="checkbox" ${todo.done ? "checked" : ""} aria-label="标记任务完成状态" />
      <span class="task__box"></span>
    </label>
    <span class="task__text"></span>
    <button class="task__delete" type="button" aria-label="删除任务">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
        <path d="M4 7h16M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M6 7l1 13h10l1-13M10 11v6M14 11v6" />
      </svg>
    </button>
  `;

  li.querySelector(".task__text").textContent = todo.text;
  return li;
}

function render() {
  const visible = todos.filter(matches);
  els.list.replaceChildren(...visible.map(createTaskEl));

  const total = todos.length;
  const doneCount = todos.filter((todo) => todo.done).length;
  const activeCount = total - doneCount;
  const percent = total ? Math.round((doneCount / total) * 100) : 0;

  els.ring.style.setProperty("--p", String(percent));
  els.ringValue.textContent = `${percent}%`;
  els.ring.setAttribute("aria-label", `完成进度 ${percent}%`);

  els.statTotal.textContent = String(total);
  els.statActive.textContent = String(activeCount);
  els.statDone.textContent = String(doneCount);

  document.querySelector('[data-count="all"]').textContent = String(total);
  document.querySelector('[data-count="active"]').textContent = String(activeCount);
  document.querySelector('[data-count="done"]').textContent = String(doneCount);

  if (!total) {
    els.hint.textContent = "还没有任务，先添加一个吧。";
  } else if (activeCount === 0) {
    els.hint.textContent = "全部完成，给自己一点掌声。";
  } else {
    els.hint.textContent = `还剩 ${activeCount} 项待完成，继续保持。`;
  }

  els.footerCount.textContent = `共 ${total} 项 · 已完成 ${doneCount} 项`;
  els.clearDone.disabled = doneCount === 0;

  const isEmpty = visible.length === 0;
  els.empty.hidden = !isEmpty;
  if (isEmpty) {
    if (total === 0) {
      els.emptyTitle.textContent = "清单还是空的";
      els.emptyText.textContent = "在上方输入框写下第一件事吧。";
    } else if (query.trim()) {
      els.emptyTitle.textContent = "没有找到匹配的任务";
      els.emptyText.textContent = `试试换一个关键词，或清空搜索“${query.trim()}”。`;
    } else if (filter === "active") {
      els.emptyTitle.textContent = "没有进行中的任务";
      els.emptyText.textContent = "所有任务都完成了，去休息一下吧。";
    } else {
      els.emptyTitle.textContent = "还没有已完成的任务";
      els.emptyText.textContent = "勾选任务左侧的方框即可标记完成。";
    }
  }
}

function syncFilterUI() {
  els.filters.querySelectorAll(".chip").forEach((chip) => {
    const isActive = chip.dataset.filter === filter;
    chip.classList.toggle("is-active", isActive);
    chip.setAttribute("aria-selected", String(isActive));
  });
}

/* ---------- inline editing ---------- */

function startEdit(id) {
  const li = els.list.querySelector(`[data-id="${CSS.escape(id)}"]`);
  const todo = getTodo(id);
  if (!li || !todo) return;

  const textEl = li.querySelector(".task__text");
  if (!textEl) return;

  const input = document.createElement("input");
  input.className = "task__edit";
  input.type = "text";
  input.maxLength = 160;
  input.value = todo.text;
  input.setAttribute("aria-label", "编辑任务内容");

  textEl.replaceWith(input);
  li.draggable = false;
  input.focus();
  input.setSelectionRange(input.value.length, input.value.length);

  let finished = false;
  const finish = (commit) => {
    if (finished) return;
    finished = true;

    if (!commit) {
      render();
      return;
    }

    const value = input.value.trim();
    if (!value) {
      removeTodo(id, li);
      return;
    }
    if (value !== todo.text) {
      updateTodo(id, value);
      announce(`已更新为：${value}`);
    } else {
      render();
    }
  };

  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      finish(true);
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
    }
  });

  input.addEventListener("blur", () => finish(true));
}

/* ---------- drag & drop ---------- */

function getDragAfterElement(y) {
  const items = [...els.list.querySelectorAll(".task:not(.is-dragging)")];
  return items.reduce(
    (closest, item) => {
      const box = item.getBoundingClientRect();
      const offset = y - box.top - box.height / 2;
      if (offset < 0 && offset > closest.offset) {
        return { offset, element: item };
      }
      return closest;
    },
    { offset: Number.NEGATIVE_INFINITY, element: null }
  ).element;
}

/* ---------- events ---------- */

els.form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = els.input.value.trim();

  if (!text) {
    els.form.classList.add("is-invalid");
    window.setTimeout(() => els.form.classList.remove("is-invalid"), 400);
    els.input.focus();
    return;
  }

  els.input.value = "";
  addTodo(text);
  els.input.focus();
});

els.list.addEventListener("change", (event) => {
  const checkbox = event.target.closest(".task__check input");
  if (!checkbox) return;
  const li = checkbox.closest(".task");
  if (li) toggleTodo(li.dataset.id);
});

els.list.addEventListener("click", (event) => {
  const deleteBtn = event.target.closest(".task__delete");
  if (!deleteBtn) return;
  const li = deleteBtn.closest(".task");
  if (li) removeTodo(li.dataset.id, li);
});

els.list.addEventListener("dblclick", (event) => {
  const textEl = event.target.closest(".task__text");
  if (!textEl) return;
  const li = textEl.closest(".task");
  if (li) startEdit(li.dataset.id);
});

els.list.addEventListener("dragstart", (event) => {
  const li = event.target.closest(".task");
  if (!li || !canReorder()) {
    event.preventDefault();
    return;
  }
  draggingId = li.dataset.id;
  li.classList.add("is-dragging");
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", draggingId);
});

els.list.addEventListener("dragover", (event) => {
  if (!draggingId) return;
  event.preventDefault();
  const dragged = els.list.querySelector(".is-dragging");
  if (!dragged) return;
  const after = getDragAfterElement(event.clientY);
  if (!after) {
    els.list.appendChild(dragged);
  } else if (after !== dragged) {
    els.list.insertBefore(dragged, after);
  }
});

els.list.addEventListener("drop", (event) => {
  if (draggingId) event.preventDefault();
});

els.list.addEventListener("dragend", () => {
  const dragged = els.list.querySelector(".is-dragging");
  if (dragged) dragged.classList.remove("is-dragging");
  if (!draggingId) return;

  const order = [...els.list.querySelectorAll(".task")].map((li) => li.dataset.id);
  todos.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  draggingId = null;
  saveTodos();
  render();
});

els.filters.addEventListener("click", (event) => {
  const chip = event.target.closest(".chip");
  if (!chip) return;
  filter = chip.dataset.filter;
  syncFilterUI();
  render();
});

els.search.addEventListener("input", () => {
  query = els.search.value;
  render();
});

els.search.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    els.search.value = "";
    query = "";
    render();
  }
});

els.clearDone.addEventListener("click", clearCompleted);

/* ---------- theme ---------- */

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  els.themeToggle.setAttribute(
    "aria-label",
    theme === "dark" ? "切换到浅色模式" : "切换到深色模式"
  );
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* 忽略无法持久化的情况 */
  }
}

function initTheme() {
  let stored = null;
  try {
    stored = localStorage.getItem(THEME_KEY);
  } catch {
    stored = null;
  }
  const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
  applyTheme(stored === "dark" || stored === "light" ? stored : prefersDark ? "dark" : "light");
}

els.themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(next);
});

/* ---------- init ---------- */

function initDate() {
  const now = new Date();
  els.date.textContent = new Intl.DateTimeFormat("zh-CN", {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(now);
}

initTheme();
initDate();
syncFilterUI();
render();
els.input.focus();
