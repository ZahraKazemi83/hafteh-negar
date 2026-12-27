"use strict";

// ترتیب ثابت آرایه‌ی checks: اندیس ۰ = شنبه تا اندیس ۶ = جمعه
const DAY_LABELS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const DAY_NAMES = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
const STORAGE_KEY = "hafteh-negar";

const form = document.getElementById("add-form");
const input = document.getElementById("habit-input");
const formError = document.getElementById("form-error");
const habitList = document.getElementById("habit-list");
const emptyState = document.getElementById("empty-state");
const resetButton = document.getElementById("reset-button");

// ---------- وضعیت برنامه ----------
let habits = [];            // { id, title, checks: [7 boolean] }
let weekStart = "";         // تاریخ شنبه‌ی هفته‌ای که تیک‌ها متعلق به آن است
let lastWeekPercent = null; // درصد کل هفته‌ی قبل (در صورت وجود)

// ---------- توابع تاریخ ----------
function getTodayIndex() {
  // getDay: یکشنبه = 0 و شنبه = 6
  return (new Date().getDay() + 1) % 7;
}

function getSaturday() {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() - getTodayIndex());
  return date;
}

function addDays(date, count) {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}

function formatWeekRange() {
  const start = getSaturday();
  const end = addDays(start, 6);
  const dayFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric" });
  const monthFormat = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { month: "long" });
  const startMonth = monthFormat.format(start);
  const endMonth = monthFormat.format(end);
  const startText = startMonth === endMonth
    ? dayFormat.format(start)
    : dayFormat.format(start) + " " + startMonth;

  return startText + " تا " + dayFormat.format(end) + " " + endMonth;
}

// ---------- توابع محاسباتی (خالص) ----------
function countDone(checks) {
  return checks.filter(Boolean).length;
}

function completion(checks) {
  return Math.round((countDone(checks) / checks.length) * 100);
}

// درصد کل = تیک‌های انجام‌شده ÷ (تعداد عادت‌ها × ۷)
function overallPercent(list) {
  if (list.length === 0) {
    return 0;
  }
  return completion(list.flatMap((habit) => habit.checks));
}

// قانون زنجیره: طولانی‌ترین تعداد روزهای پشت‌سرهمِ انجام‌شده در همین هفته
function longestStreak(checks) {
  let best = 0;
  let current = 0;

  checks.forEach((done) => {
    current = done ? current + 1 : 0;
    best = Math.max(best, current);
  });

  return best;
}

function toFa(number) {
  return number.toLocaleString("fa-IR", { useGrouping: false });
}

// ---------- ذخیره‌سازی ----------
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ habits, weekStart, lastWeekPercent }));
  } catch (error) {
    console.warn("ذخیره‌سازی در دسترس نیست:", error);
  }
}

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (data && Array.isArray(data.habits)) {
      habits = data.habits;
      weekStart = data.weekStart;
      lastWeekPercent = data.lastWeekPercent;
    }
  } catch (error) {
    console.warn("خواندن داده‌ها ممکن نشد:", error);
  }
}

// با شروع هفته‌ی جدید، نتیجه‌ی هفته‌ی قبل نگه داشته و تیک‌ها پاک می‌شوند
function updateWeek() {
  const saturday = getSaturday();
  const currentWeek = saturday.toDateString();

  if (weekStart === currentWeek) {
    return;
  }

  const previousWeek = addDays(saturday, -7).toDateString();
  lastWeekPercent = weekStart === previousWeek && habits.length > 0
    ? overallPercent(habits)
    : null;

  clearChecks();
  weekStart = currentWeek;
  save();
}

// ---------- تغییر وضعیت ----------
function addHabit(title) {
  habits.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2),
    title: title,
    checks: [false, false, false, false, false, false, false]
  });
}

function toggleDay(id, dayIndex) {
  const habit = habits.find((item) => item.id === id);
  habit.checks[dayIndex] = !habit.checks[dayIndex];
}

function deleteHabit(id) {
  habits = habits.filter((habit) => habit.id !== id);
}

function clearChecks() {
  habits.forEach((habit) => habit.checks.fill(false));
}

// ---------- نمایش ----------
function createElement(tag, className, text) {
  const element = document.createElement(tag);
  element.className = className;
  if (text !== undefined) {
    element.textContent = text;
  }
  return element;
}

function createDay(habit, dayIndex) {
  const day = createElement("div", "day");
  if (dayIndex === getTodayIndex()) {
    day.classList.add("today");
  }

  const stamp = createElement("button", "stamp");
  stamp.type = "button";
  stamp.dataset.id = habit.id;
  stamp.dataset.day = dayIndex;
  stamp.setAttribute("aria-pressed", habit.checks[dayIndex]);
  stamp.setAttribute("aria-label", habit.title + "، " + DAY_NAMES[dayIndex]);

  day.append(createElement("span", "day-label", DAY_LABELS[dayIndex]), stamp);
  return day;
}

function createHabitRow(habit) {
  const row = createElement("li", "habit");

  const info = createElement("div", "habit-info");
  info.append(
    createElement("h3", "habit-title", habit.title),
    createElement("p", "habit-meta", toFa(countDone(habit.checks)) + " از ۷ روز این هفته")
  );

  const deleteButton = createElement("button", "delete-button");
  deleteButton.type = "button";
  deleteButton.dataset.id = habit.id;
  deleteButton.setAttribute("aria-label", "حذف عادت " + habit.title);
  deleteButton.innerHTML = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>';

  const actions = createElement("div", "habit-actions");
  actions.append(
    createElement("span", "habit-percent", toFa(completion(habit.checks)) + "٪"),
    deleteButton
  );

  const head = createElement("div", "habit-head");
  head.append(info, actions);

  const days = createElement("div", "days");
  habit.checks.forEach((done, dayIndex) => days.append(createDay(habit, dayIndex)));

  row.append(head, days);
  return row;
}

function renderStats() {
  const percent = overallPercent(habits);
  const doneTicks = habits.reduce((sum, habit) => sum + countDone(habit.checks), 0);

  document.getElementById("overall-percent").textContent = toFa(percent) + "٪";
  document.getElementById("overall-ticks").textContent =
    toFa(doneTicks) + " از " + toFa(habits.length * 7) + " تیک";
  document.getElementById("track-fill").style.width = percent + "%";
  document.getElementById("track").setAttribute("aria-valuenow", percent);

  // مقایسه با هفته‌ی قبل
  const compare = document.getElementById("week-compare");
  compare.hidden = lastWeekPercent === null;
  if (lastWeekPercent !== null) {
    const difference = percent - lastWeekPercent;
    const sign = difference > 0 ? "+" : difference < 0 ? "−" : "";
    compare.textContent = sign + toFa(Math.abs(difference)) + "٪ نسبت به هفته قبل";
  }

  // بهترین زنجیره
  let bestStreak = 0;
  let bestTitle = "";
  habits.forEach((habit) => {
    const streak = longestStreak(habit.checks);
    if (streak > bestStreak) {
      bestStreak = streak;
      bestTitle = habit.title;
    }
  });
  document.getElementById("best-streak").textContent = toFa(bestStreak);
  document.getElementById("streak-note").textContent =
    bestStreak > 0 ? "روز پیاپی · " + bestTitle : "روز پیاپی";

  // تیک‌های امروز
  const todayIndex = getTodayIndex();
  const todayDone = habits.filter((habit) => habit.checks[todayIndex]).length;
  const remaining = habits.length - todayDone;
  let message = "همه انجام شد";

  if (habits.length === 0) {
    message = "بدون عادت";
  } else if (remaining === 1) {
    message = "یک عادت مانده";
  } else if (remaining > 1) {
    message = toFa(remaining) + " عادت مانده";
  }

  document.getElementById("today-score").textContent = toFa(todayDone) + " / " + toFa(habits.length);
  document.getElementById("today-note").textContent = DAY_NAMES[todayIndex] + " · " + message;
}

function render() {
  document.getElementById("week-range").textContent = formatWeekRange();
  habitList.replaceChildren(...habits.map(createHabitRow));
  emptyState.hidden = habits.length > 0;
  resetButton.disabled = habits.length === 0;
  renderStats();
}

function saveAndRender() {
  save();
  render();
}

// ---------- رویدادها ----------
form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = input.value.trim();

  if (title === "") {
    formError.textContent = "نام عادت نمی‌تواند خالی باشد.";
    input.setAttribute("aria-invalid", "true");
    input.focus();
    return;
  }

  updateWeek();
  addHabit(title);
  input.value = "";
  input.focus();
  saveAndRender();
});

input.addEventListener("input", () => {
  formError.textContent = "";
  input.removeAttribute("aria-invalid");
});

// یک شنونده برای همه‌ی دکمه‌های فهرست
habitList.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) {
    return;
  }

  updateWeek();
  const id = button.dataset.id;

  if (button.classList.contains("delete-button")) {
    deleteHabit(id);
    saveAndRender();
    return;
  }

  const dayIndex = Number(button.dataset.day);
  toggleDay(id, dayIndex);
  saveAndRender();

  // بعد از بازسازی فهرست، فوکوس صفحه‌کلید روی همان دکمه برمی‌گردد
  habitList.querySelector('[data-id="' + id + '"][data-day="' + dayIndex + '"]').focus();
});

resetButton.addEventListener("click", () => {
  if (confirm("همه‌ی تیک‌های این هفته پاک شوند؟")) {
    clearChecks();
    saveAndRender();
  }
});

// اگر صفحه باز بماند و روز عوض شود، نمایش به‌روز می‌شود
let shownDay = new Date().toDateString();
setInterval(() => {
  if (shownDay !== new Date().toDateString()) {
    shownDay = new Date().toDateString();
    updateWeek();
    render();
  }
}, 60000);

// ---------- شروع برنامه ----------
load();
updateWeek();
render();
