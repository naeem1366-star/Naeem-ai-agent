/* EMA Junior — character age & growing up (10 → 15).
   First entry asks «چند سالته؟» once; after that the character grows
   with real activity: completed daily missions (city-quests.js storage
   `emaJunior.dailyQuest.v1`, field `totalStars`), extra local-credit
   earnings (wallet `emaJunior.localCredits.v1`, field `earned`) and
   distinct play days. Nothing is sent to any backend; guest and account
   players share the same local record.
   Public API: window.emaJuniorAge { get, age, scale, onChange, setAge,
   addProgress } + window CustomEvent "ema-junior-age" on every change.
   The integrator applies scale() to the player model in city and home
   (no confirmed player accessor exists on window.__emaJuniorCity yet —
   only scene() — but if player/avatar/character/model appears there,
   this module applies the scale itself). */
(() => {
  "use strict";
  if (window.__emaJuniorAgeInstalled) return;
  window.__emaJuniorAgeInstalled = true;

  const STORAGE_KEY = "ema.junior.age.v1";
  const QUEST_KEY = "emaJunior.dailyQuest.v1"; // city-quests.js
  const WALLET_KEY = "emaJunior.localCredits.v1"; // city-sims.js wallet
  const MIN_AGE = 10;
  const MAX_AGE = 15;
  /* Growth pace: one mission = 1/45 of a year, one new play day = 1/180.
     Doing all 3 daily missions every day: 3/45 + 1/180 ≈ 0.0722/day,
     so one birthday takes ~14 days of full daily activity. One mission
     a day: ~36 days per year. */
  const MISSION_PROGRESS = 1 / 45;
  const DAY_PROGRESS = 1 / 180;
  const QUEST_REWARD = 60; // local credits per mission (city-quests.js)
  const SCALES = { 10: 0.82, 11: 0.86, 12: 0.9, 13: 0.94, 14: 0.97, 15: 1 };
  const UNLOCKS = {
    11: "🏠 زمین و خانهٔ خودت در شهر",
    12: "🚲 دوچرخهٔ شهر باز می‌شود",
    13: "🏋️ باشگاه و کتابخانهٔ بزرگ‌تر باز می‌شود",
    14: "💼 شغل پاره‌وقت شهر باز می‌شود",
    15: "🏅 نشان «نوجوان شهر» را می‌گیری",
  };
  const AGE_EMOJI = { 10: "🌱", 11: "🌿", 12: "🚲", 13: "⭐", 14: "🚀", 15: "🏅" };

  const faNum = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const clampAge = (n) => Math.min(MAX_AGE, Math.max(MIN_AGE, Math.round(Number(n))));
  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const readJSON = (key) => {
    try { return JSON.parse(localStorage.getItem(key) || "null"); } catch { return null; }
  };

  /* ---------- state ---------- */
  let state = null; // null until the age is chosen / found in profile
  const listeners = new Set();

  function questTotal() {
    const q = readJSON(QUEST_KEY);
    return q && Number.isFinite(q.totalStars) ? q.totalStars : null;
  }
  function walletEarned() {
    const w = readJSON(WALLET_KEY);
    return w && Number.isFinite(w.earned) ? w.earned : null;
  }

  function freshState(startAge, source) {
    return {
      startAge,
      age: startAge,
      progress: startAge >= MAX_AGE ? 1 : 0,
      totalMissions: 0,
      birthdays: [],
      updatedAt: new Date().toISOString(),
      // internal bookkeeping for change detection (same storage key)
      source,
      lastQuestTotal: questTotal() ?? 0,
      lastWalletEarned: walletEarned() ?? 0,
      lastPlayDay: todayKey(),
      playDays: 1,
    };
  }

  function loadState() {
    const raw = readJSON(STORAGE_KEY);
    if (!raw || typeof raw !== "object" || !Number.isFinite(raw.age)) return null;
    const s = {
      startAge: clampAge(raw.startAge ?? raw.age),
      age: clampAge(raw.age),
      progress: Math.min(1, Math.max(0, Number(raw.progress) || 0)),
      totalMissions: Math.max(0, Number(raw.totalMissions) || 0),
      birthdays: Array.isArray(raw.birthdays) ? raw.birthdays : [],
      updatedAt: raw.updatedAt || new Date().toISOString(),
      source: raw.source || "picker",
      lastQuestTotal: Number.isFinite(raw.lastQuestTotal) ? raw.lastQuestTotal : (questTotal() ?? 0),
      lastWalletEarned: Number.isFinite(raw.lastWalletEarned) ? raw.lastWalletEarned : (walletEarned() ?? 0),
      lastPlayDay: raw.lastPlayDay || todayKey(),
      playDays: Math.max(1, Number(raw.playDays) || 1),
    };
    if (s.age >= MAX_AGE) s.progress = 1;
    return s;
  }

  function save() {
    if (!state) return;
    state.updatedAt = new Date().toISOString();
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* private mode: keep in memory */ }
  }

  /* If the account profile already knows the child's age (window global
     or a profile/identity entry in localStorage), adopt it silently and
     never ask. The age is never sent anywhere. */
  function profileAge() {
    const fromObject = (obj) => {
      if (!obj || typeof obj !== "object") return null;
      for (const cand of [obj.age, obj.profile?.age, obj.user?.age, obj.identity?.age]) {
        if (Number.isFinite(cand) && cand >= 4 && cand <= 18) return clampAge(cand);
      }
      return null;
    };
    for (const name of ["emaJuniorProfile", "__emaJuniorProfile", "emaProfile", "__emaProfile", "emaJuniorIdentity"]) {
      const found = fromObject(window[name]);
      if (found) return found;
    }
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || key === STORAGE_KEY) continue;
        if (!/profile|identity|account|user/i.test(key)) continue;
        const found = fromObject(readJSON(key));
        if (found) return found;
      }
    } catch { /* storage unavailable */ }
    return null;
  }

  /* ---------- snapshots, events, scale ---------- */
  function snapshot(reason) {
    if (!state) return null;
    return {
      startAge: state.startAge,
      age: state.age,
      progress: state.progress,
      totalMissions: state.totalMissions,
      birthdays: [...state.birthdays],
      scale: SCALES[state.age],
      isTeen: state.age >= MAX_AGE,
      reason: reason || "change",
    };
  }

  function emit(reason) {
    const snap = snapshot(reason);
    if (!snap) return;
    listeners.forEach((fn) => { try { fn(snap); } catch { /* listener error */ } });
    try { window.dispatchEvent(new CustomEvent("ema-junior-age", { detail: snap })); } catch { /* old browser */ }
    applyScaleToCity();
    renderBadge();
  }

  /* Best-effort: if the city ever exposes the player model, scale it
     here. Confirmed today: window.__emaJuniorCity only exposes scene(),
     so the integrator must apply scale() in city + home on the event. */
  function applyScaleToCity() {
    if (!state) return false;
    const city = window.__emaJuniorCity;
    if (!city) return false;
    for (const name of ["player", "avatar", "character", "model", "hero"]) {
      let obj = city[name];
      try { if (typeof obj === "function") obj = obj.call(city); } catch { obj = null; }
      if (!obj || typeof obj !== "object") continue;
      const s = SCALES[state.age];
      if (obj.scale && typeof obj.scale.setScalar === "function") { obj.scale.setScalar(s); return true; }
      if (obj.scale && typeof obj.scale === "object") { obj.scale.x = obj.scale.y = obj.scale.z = s; return true; }
      if (typeof obj.scale === "number") { obj.scale = s; return true; }
    }
    return false;
  }

  /* ---------- growing ---------- */
  function addProgress(amount, reason) {
    if (!state || !Number.isFinite(amount) || amount <= 0) return snapshot(reason);
    if (reason === "mission") state.totalMissions += 1;
    if (state.age < MAX_AGE) {
      state.progress += amount;
      const newBirthdays = [];
      while (state.progress >= 1 && state.age < MAX_AGE) {
        state.progress -= 1;
        state.age += 1;
        state.birthdays.push({ age: state.age, at: new Date().toISOString() });
        newBirthdays.push(state.age);
      }
      if (state.age >= MAX_AGE) state.progress = 1;
      save();
      emit(reason || "progress");
      if (newBirthdays.length) celebrate(newBirthdays[newBirthdays.length - 1]);
    } else {
      state.progress = 1;
      save();
      emit(reason || "progress");
    }
    return snapshot(reason);
  }

  function creditMissions(count, reason) {
    for (let i = 0; i < count; i++) {
      state.totalMissions += 1;
      if (state.age < MAX_AGE) state.progress += MISSION_PROGRESS;
    }
    const newBirthdays = [];
    while (state.progress >= 1 && state.age < MAX_AGE) {
      state.progress -= 1;
      state.age += 1;
      state.birthdays.push({ age: state.age, at: new Date().toISOString() });
      newBirthdays.push(state.age);
    }
    if (state.age >= MAX_AGE) state.progress = 1;
    save();
    emit(reason);
    if (newBirthdays.length) celebrate(newBirthdays[newBirthdays.length - 1]);
  }

  /* Watch the existing city sources: mission counter first, then any
     wallet earnings beyond the mission rewards (other real activity),
     then a new play day. Baselines live in our own storage record, so
     nothing is credited twice and past missions are not back-credited. */
  function checkSources() {
    if (!state) return;
    let missions = 0;
    let dirty = false;

    const qt = questTotal();
    if (qt !== null && qt !== state.lastQuestTotal) {
      if (qt > state.lastQuestTotal) missions += qt - state.lastQuestTotal;
      state.lastQuestTotal = qt; // a reset just re-baselines
      dirty = true;
    }

    const we = walletEarned();
    if (we !== null && we !== state.lastWalletEarned) {
      const excess = we - state.lastWalletEarned - missions * QUEST_REWARD;
      if (excess >= QUEST_REWARD) missions += Math.min(3, Math.floor(excess / QUEST_REWARD));
      state.lastWalletEarned = we;
      dirty = true;
    }

    const today = todayKey();
    let newDay = false;
    if (state.lastPlayDay !== today) {
      state.lastPlayDay = today;
      state.playDays += 1;
      newDay = true;
    }

    if (missions > 0) creditMissions(missions, "mission");
    if (newDay) addProgress(DAY_PROGRESS, "play-day");
    if (!missions && !newDay && dirty) save(); // keep baselines fresh
  }

  function setAge(n) {
    if (!Number.isFinite(n)) return snapshot("set-age");
    const age = clampAge(n);
    if (!state) {
      state = freshState(age, "set-age");
    } else {
      state.startAge = age;
      state.age = age;
      if (age >= MAX_AGE) state.progress = 1;
      else if (state.progress >= 1) state.progress = 0.99; // keep progress, avoid instant birthday
    }
    save();
    emit("set-age");
    return snapshot("set-age");
  }

  /* ---------- UI ---------- */
  let badge = null;
  let picker = null;
  let card = null;

  const host = () => document.getElementById("studio") || document.body;

  function renderBadge() {
    if (!badge || !state) return;
    const teen = state.age >= MAX_AGE;
    badge.querySelector(".emaAgeBadgeMain").textContent = teen
      ? `🏅 ${faNum(state.age)} ساله · نوجوان شهر`
      : `🎂 ${faNum(state.age)} ساله`;
    badge.querySelector(".emaAgeBadgeFill").style.width = `${Math.round(state.progress * 100)}%`;
    badge.querySelector(".emaAgeBadgeSub").textContent = teen
      ? "بزرگ شدی! 🎉"
      : `تا تولد ${faNum(state.age + 1)} سالگی`;
    badge.setAttribute("aria-label", `سن شخصیت: ${faNum(state.age)} ساله. برای دیدن کارت سن بزن.`);
  }

  function installBadge() {
    if (badge || !state || !document.body) return;
    badge = document.createElement("button");
    badge.id = "emaAgeBadge";
    badge.type = "button";
    badge.innerHTML = `
      <span class="emaAgeBadgeMain"></span>
      <span class="emaAgeBadgeBar" aria-hidden="true"><i class="emaAgeBadgeFill"></i></span>
      <span class="emaAgeBadgeSub"></span>`;
    badge.addEventListener("click", openCard);
    host().append(badge);
    renderBadge();
    // If the city shell arrives after us, move the badge inside it.
    if (!document.getElementById("studio")) {
      const move = setInterval(() => {
        const studio = document.getElementById("studio");
        if (studio && badge.parentElement !== studio) { studio.append(badge); clearInterval(move); }
      }, 1000);
      setTimeout(() => clearInterval(move), 60000);
    }
  }

  function ageButtons(onPick, current) {
    const wrap = document.createElement("div");
    wrap.className = "emaAgeChoices";
    for (let a = MIN_AGE; a <= MAX_AGE; a++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "emaAgeChoice" + (a === current ? " emaAgeChoiceCurrent" : "");
      btn.dataset.age = String(a);
      btn.innerHTML = `<span aria-hidden="true">${AGE_EMOJI[a]}</span><b>${faNum(a)} ساله</b>`;
      btn.addEventListener("click", () => onPick(a));
      wrap.append(btn);
    }
    return wrap;
  }

  function showPicker() {
    if (picker || state || !document.body) return;
    picker = document.createElement("div");
    picker.id = "emaAgePicker";
    picker.setAttribute("role", "dialog");
    picker.setAttribute("aria-modal", "true");
    picker.setAttribute("aria-label", "چند سالته؟");
    const box = document.createElement("div");
    box.className = "emaAgePickerCard";
    box.innerHTML = `
      <div class="emaAgePickerHero" aria-hidden="true">🎂🌈🏙️</div>
      <h2>به شهر ایما خوش اومدی!</h2>
      <p class="emaAgePickerQ">چند سالته؟</p>
      <p class="emaAgePickerHint">شخصیتت توی شهر با مأموریت‌های واقعی و بازی کردن، کم‌کم بزرگ می‌شه و قد می‌کشه؛ تا پانزده‌سالگی! 🌱</p>`;
    box.append(ageButtons((a) => {
      state = freshState(a, "picker");
      save();
      picker.remove();
      picker = null;
      installBadge();
      emit("picked");
      checkSources();
    }, null));
    picker.append(box);
    document.body.append(picker);
    picker.querySelector(".emaAgeChoice")?.focus();
  }

  function closeCard() {
    card?.remove();
    card = null;
  }

  function openCard() {
    if (!state || card) return;
    card = document.createElement("div");
    card.id = "emaAgeCard";
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-label", "کارت سن شخصیت");
    const teen = state.age >= MAX_AGE;
    const unlockRows = Object.entries(UNLOCKS).map(([a, text]) => {
      const got = state.age >= Number(a);
      return `<li class="${got ? "emaAgeGot" : "emaAgeLocked"}"><span aria-hidden="true">${got ? "✅" : "🔒"}</span> ${faNum(a)} سالگی: ${text}</li>`;
    }).join("");
    card.innerHTML = `
      <div class="emaAgeCardBox">
        <button type="button" class="emaAgeCardClose" aria-label="بستن کارت سن">✕</button>
        <div class="emaAgeCardHero" aria-hidden="true">${AGE_EMOJI[state.age]}</div>
        <h2>${teen ? `🏅 نوجوان شهر · ${faNum(state.age)} ساله` : `🎂 ${faNum(state.age)} ساله‌ای`}</h2>
        <div class="emaAgeCardBar" role="progressbar" aria-label="پیشرفت تا تولد بعدی" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(state.progress * 100)}"><i style="width:${Math.round(state.progress * 100)}%"></i></div>
        <p class="emaAgeCardSub">${teen
          ? "به پانزده‌سالگی رسیدی؛ رشد سنی تموم شد، ولی ماجراجویی ادامه داره! 🎉"
          : `تا تولد ${faNum(state.age + 1)} سالگی: ${faNum(Math.round(state.progress * 100))}٪ راه رو اومدی. مأموریت‌های واقعی انجام بده تا بزرگ‌تر بشی!`}</p>
        <p class="emaAgeCardStats">🎯 مأموریت انجام‌شده: ${faNum(state.totalMissions)} · 📅 روزهای بازی: ${faNum(state.playDays)}</p>
        <ul class="emaAgeUnlocks">${unlockRows}</ul>
        <p class="emaAgeFixTitle">سن شروع اشتباه انتخاب شده؟ اصلاحش کن (پیشرفتت حفظ می‌شه):</p>
        <div class="emaAgeFixSlot"></div>
        <div class="emaAgeConfirm" hidden>
          <p></p>
          <div class="emaAgeConfirmBtns">
            <button type="button" class="emaAgeConfirmYes">آره، درسته ✅</button>
            <button type="button" class="emaAgeConfirmNo">نه، برگرد</button>
          </div>
        </div>
      </div>`;
    const confirmBox = card.querySelector(".emaAgeConfirm");
    let pendingAge = null;
    card.querySelector(".emaAgeFixSlot").append(ageButtons((a) => {
      if (a === state.age) { confirmBox.hidden = true; return; }
      pendingAge = a;
      confirmBox.querySelector("p").textContent =
        `مطمئنی؟ سنت ${faNum(a)} ساله می‌شه و پیشرفتت تا تولد بعدی حفظ می‌شه.`;
      confirmBox.hidden = false;
    }, state.age));
    confirmBox.querySelector(".emaAgeConfirmYes").addEventListener("click", () => {
      if (pendingAge !== null) setAge(pendingAge);
      closeCard();
    });
    confirmBox.querySelector(".emaAgeConfirmNo").addEventListener("click", () => { confirmBox.hidden = true; });
    card.querySelector(".emaAgeCardClose").addEventListener("click", closeCard);
    card.addEventListener("click", (e) => { if (e.target === card) closeCard(); });
    document.body.append(card);
  }

  function celebrate(newAge) {
    document.getElementById("emaAgeParty")?.remove();
    const party = document.createElement("div");
    party.id = "emaAgeParty";
    party.setAttribute("role", "status");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const unlock = UNLOCKS[newAge] ? `<p class="emaAgePartyUnlock">امکان تازه: ${UNLOCKS[newAge]}</p>` : "";
    party.innerHTML = `
      <div class="emaAgePartyCard">
        <div class="emaAgePartyHero" aria-hidden="true">🎂</div>
        <h2>تولدت مبارک! 🎉</h2>
        <p>حالا ${faNum(newAge)} ساله‌ای و شخصیتت توی شهر بزرگ‌تر شد!</p>
        ${unlock}
      </div>`;
    if (!reduced) {
      const colors = ["#ffd94d", "#45ddba", "#8572ff", "#f98a36", "#ff7eb6", "#4db8ff"];
      for (let i = 0; i < 60; i++) {
        const piece = document.createElement("i");
        piece.className = "emaAgeConfetti";
        piece.style.background = colors[i % colors.length];
        piece.style.left = `${Math.random() * 100}%`;
        piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 220}px`);
        piece.style.setProperty("--rot", `${Math.random() * 720 - 360}deg`);
        piece.style.animationDelay = `${Math.random() * 0.5}s`;
        party.append(piece);
      }
    }
    party.addEventListener("click", () => party.remove());
    document.body.append(party);
    try { navigator.vibrate?.([40, 60, 40]); } catch { /* unsupported */ }
    setTimeout(() => party.remove(), 5000);
  }

  /* ---------- public API ---------- */
  window.emaJuniorAge = {
    get: () => snapshot("get"),
    age: () => (state ? state.age : null),
    scale: () => (state ? SCALES[state.age] : 1),
    onChange(fn) {
      if (typeof fn !== "function") return () => {};
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    setAge,
    addProgress,
  };

  /* ---------- install ---------- */
  state = loadState();
  if (!state) {
    const fromProfile = profileAge();
    if (fromProfile) {
      state = freshState(fromProfile, "profile");
      save();
    }
  }

  let walletHooked = false;
  function hookWallet() {
    if (walletHooked) return;
    const wallet = window.emaJuniorLocalCredits;
    if (wallet && typeof wallet.onChange === "function") {
      wallet.onChange(() => checkSources());
      walletHooked = true;
    }
  }

  function start() {
    hookWallet();
    if (state) {
      installBadge();
      emit("init");
      checkSources();
    } else {
      // Wait for the city splash to clear (max ~30s), then ask once.
      const wait = setInterval(() => {
        const splash = document.getElementById("splash");
        if (!splash || splash.hidden) {
          clearInterval(wait);
          if (!state) showPicker();
        }
      }, 500);
      setTimeout(() => { clearInterval(wait); if (!state) showPicker(); }, 30000);
      const splash = document.getElementById("splash");
      if (!splash || splash.hidden) { clearInterval(wait); showPicker(); }
    }
    setInterval(() => { hookWallet(); checkSources(); applyScaleToCity(); }, 4000);
    window.addEventListener("storage", (e) => {
      if (e.key === QUEST_KEY || e.key === WALLET_KEY) checkSources();
      if (e.key === STORAGE_KEY) { // another tab changed the age
        const reloaded = loadState();
        if (reloaded) { state = reloaded; installBadge(); emit("storage"); }
      }
    });
    document.addEventListener("visibilitychange", () => { if (!document.hidden) checkSources(); });
    window.addEventListener("focus", checkSources);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(start, 300), { once: true });
  } else {
    setTimeout(start, 300);
  }
})();
