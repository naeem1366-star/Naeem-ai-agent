/* EMA Junior daily goals.
   Three small goals a day: two in the real world, one in the city.
   Completing a goal pays local credit (same device wallet the home shop
   uses) and the goal disappears from the card; after all three, the card
   and pill go away until tomorrow. No goal ever needs real money. */
(() => {
  "use strict";

  const STORAGE_KEY = "emaJunior.dailyQuest.v1";
  const REWARD = 60; // local credits per completed goal
  const wallet = () => window.emaJuniorLocalCredits;
  const REAL_QUESTS = [
    { id: "book", icon: "📖", title: "چند صفحه کتاب بخوان", hint: "داستان را در یک جمله برای خانواده تعریف کن." },
    { id: "sport", icon: "🏃", title: "۱۰ دقیقه حرکت و ورزش کن", hint: "قبلش کمی بدنت را گرم کن و آب بخور." },
    { id: "help", icon: "🤲", title: "به یک نفر در خانه کمک کن", hint: "اول بپرس چه کمکی می‌خواهد، بعد انجامش بده." },
    { id: "nature", icon: "🌱", title: "به یک گیاه یا درخت سر بزن", hint: "با کمک بزرگ‌ترت نگاهش کن؛ فقط اگر لازم بود آب بده." },
    { id: "tidy", icon: "🎒", title: "وسایل فردایت را آماده کن", hint: "کیف و لباس فردا را مرتب بچین." },
    { id: "listen", icon: "👂", title: "به حرف یک نفر با دقت گوش کن", hint: "حرفش را قطع نکن و یک سؤال مهربانانه بپرس." },
    { id: "draw", icon: "🎨", title: "یک نقاشی یا کاردستی بساز", hint: "از چیزهایی که در خانه هست استفاده کن." },
    { id: "thanks", icon: "💛", title: "از یک نفر تشکر واقعی کن", hint: "بگو دقیقاً برای چه کاری ممنونی." },
  ];
  const CITY_QUESTS = [
    { id: "school", icon: "🏫", title: "به مدرسهٔ دانا سر بزن", hint: "از دکمهٔ «مدرسه» وارد کلاس شو و یک سؤال بپرس." },
    { id: "build", icon: "🧱", title: "یک چیز تازه در شهر بساز", hint: "در بخش «ساخت» ایده‌ات را بنویس و پیش‌نمایش بگیر." },
    { id: "walk", icon: "👣", title: "در شهر گشت بزن و یک مکان تازه پیدا کن", hint: "با جوی‌استیک حرکت کن؛ از «سفرها» هم می‌توانی مسیر بگیری." },
    { id: "friend", icon: "🙌", title: "به یک شهروند سلام کن", hint: "از بخش «گفت‌وگو» یک جملهٔ مهربانانه بفرست." },
    { id: "home", icon: "🏠", title: "به خانه‌ات سر بزن", hint: "جلوی در خانه بایست تا وارد شوی و اتاقت را ببین." },
  ];

  const faNum = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const daySeed = (key) => [...key].reduce((sum, ch) => sum * 31 + ch.charCodeAt(0), 7) >>> 0;

  function pickDaily(key) {
    const seed = daySeed(key);
    const pick = (pool, offset) => pool[(seed + offset * 2654435761) % pool.length];
    const first = pick(REAL_QUESTS, 1);
    let second = pick(REAL_QUESTS, 2);
    if (second.id === first.id) second = REAL_QUESTS[(REAL_QUESTS.indexOf(first) + 3) % REAL_QUESTS.length];
    return [
      { ...first, where: "دنیای واقعی" },
      { ...second, where: "دنیای واقعی" },
      { ...pick(CITY_QUESTS, 3), where: "شهر ایما" },
    ];
  }

  function loadState() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (raw && typeof raw === "object") return raw;
    } catch { /* private mode or corrupt value: start fresh */ }
    return {};
  }

  const today = todayKey();
  const quests = pickDaily(today);
  const state = loadState();
  if (state.date !== today) {
    state.date = today;
    state.done = [];
    state.opened = false;
  }
  state.done = Array.isArray(state.done) ? state.done.filter((id) => quests.some((q) => q.id === id)) : [];
  state.streak = Number(state.streak) || 0;
  state.totalStars = Number(state.totalStars) || 0;

  const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ } };

  const root = document.createElement("section");
  root.id = "dailyQuest";
  root.setAttribute("aria-label", "هدف‌های امروز");
  root.innerHTML = `
    <button id="dailyQuestPill" type="button" aria-expanded="false" aria-controls="dailyQuestCard">
      <span aria-hidden="true">🎯</span><b>هدف امروز</b><small id="dailyQuestCount"></small><small id="dailyQuestCredit"></small>
    </button>
    <div id="dailyQuestCard" hidden>
      <div class="dqHead">
        <strong>هدف‌های امروز</strong>
        <span id="dailyQuestStreak" title="روزهای پشت سر هم"></span>
        <button id="dailyQuestClose" type="button" aria-label="بستن هدف‌های امروز">✕</button>
      </div>
      <p class="dqSlogan">برای بزرگ‌تر شدن در دنیای مجازی، باید در دنیای واقعی رشد کنی.</p>
      <div class="dqBar" role="progressbar" aria-label="پیشرفت هدف‌های امروز" aria-valuemin="0" aria-valuemax="3"><i id="dailyQuestFill"></i></div>
      <ul id="dailyQuestList"></ul>
      <p id="dailyQuestNext" aria-live="polite"></p>
      <p class="dqNote">هر هدف انجام‌شده <b id="dailyQuestReward"></b> کردیت محلی می‌دهد و از کارت حذف می‌شود؛ با آن می‌توانی برای خانه‌ات وسیله بخری. برای پیشرفت هیچ‌وقت لازم نیست پول واقعی بدهی.</p>
    </div>`;
  (document.getElementById("studio") || document.body).append(root);

  const pill = root.querySelector("#dailyQuestPill");
  const card = root.querySelector("#dailyQuestCard");
  const list = root.querySelector("#dailyQuestList");
  const count = root.querySelector("#dailyQuestCount");
  const fill = root.querySelector("#dailyQuestFill");
  const next = root.querySelector("#dailyQuestNext");
  const streakEl = root.querySelector("#dailyQuestStreak");
  const creditEl = root.querySelector("#dailyQuestCredit");
  root.querySelector("#dailyQuestReward").textContent = faNum(REWARD);
  const renderCredit = () => { creditEl.textContent = "🪙 " + faNum(wallet()?.get() ?? 0) + " کردیت"; };
  wallet()?.onChange(renderCredit);
  renderCredit();

  function setOpen(open) {
    card.hidden = !open;
    pill.setAttribute("aria-expanded", String(open));
    state.opened = true;
    save();
  }
  pill.addEventListener("click", () => setOpen(card.hidden));
  root.querySelector("#dailyQuestClose").addEventListener("click", () => setOpen(false));

  function celebrate() {
    const layer = document.getElementById("celebrate");
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (layer && !reduced) {
      const colors = ["#ffd94d", "#45ddba", "#8572ff", "#f98a36", "#ff7eb6"];
      for (let i = 0; i < 42; i++) {
        const piece = document.createElement("i");
        piece.style.background = colors[i % colors.length];
        piece.style.setProperty("--dx", `${(Math.random() - 0.5) * 70}vw`);
        piece.style.setProperty("--dy", `${-(18 + Math.random() * 34)}vh`);
        piece.style.animationDelay = `${Math.random() * 0.18}s`;
        layer.append(piece);
        setTimeout(() => piece.remove(), 2100);
      }
    }
    try { navigator.vibrate?.(40); } catch { /* unsupported */ }
    try {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return;
      const ctx = celebrate.ctx ||= new Audio();
      if (ctx.state === "suspended") ctx.resume();
      [523.25, 659.25, 783.99].forEach((freq, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        const at = ctx.currentTime + i * 0.11;
        osc.type = "sine"; osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.08, at + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.34);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(at); osc.stop(at + 0.38);
      });
    } catch { /* sound is optional */ }
  }

  function render() {
    const doneCount = state.done.length;
    renderCredit();
    count.textContent = `${faNum(doneCount)} از ${faNum(quests.length)}`;
    fill.style.width = `${(doneCount / quests.length) * 100}%`;
    fill.parentElement.setAttribute("aria-valuenow", String(doneCount));
    streakEl.textContent = state.streak > 0 ? `🔥 ${faNum(state.streak)} روز پشت سر هم` : "";
    pill.classList.toggle("dqAllDone", doneCount === quests.length);

    list.replaceChildren(...quests.filter((quest) => !state.done.includes(quest.id)).map((quest) => {
      const done = false;
      const item = document.createElement("li");
      item.className = done ? "dqDone" : "";
      item.innerHTML = `
        <span class="dqIcon" aria-hidden="true">${quest.icon}</span>
        <span class="dqText"><b></b><small></small><em></em></span>
        <button type="button" aria-pressed="${done}"></button>`;
      item.querySelector("b").textContent = quest.title;
      item.querySelector("small").textContent = quest.hint;
      item.querySelector("em").textContent = quest.where;
      const button = item.querySelector("button");
      button.textContent = "انجام دادم · +" + faNum(REWARD) + " کردیت 🪙";
      button.addEventListener("click", () => toggle(quest.id));
      return item;
    }));

    const remaining = quests.find((q) => !state.done.includes(q.id));
    next.textContent = remaining ? `قدم بعدی: ${remaining.title}` : "";
    if (!remaining) {
      // all goals done: brief success, then card and pill leave the screen
      setTimeout(() => { card.hidden = true; root.hidden = true; }, 1800);
    } else {
      root.hidden = false;
    }
  }

  function toggle(id) {
    if (state.done.includes(id)) return;
    const wasAllDone = state.done.length === quests.length;
    state.done.push(id);
    state.totalStars += 1;
    const balance = wallet()?.add(REWARD);
    const flash = document.createElement("div");
    flash.className = "dqCreditFlash";
    flash.textContent = "+" + faNum(REWARD) + " کردیت 🪙" + (balance !== undefined ? " · موجودی: " + faNum(balance) : "");
    root.append(flash);
    setTimeout(() => flash.remove(), 2400);
    const allDone = state.done.length === quests.length;
    if (allDone && !wasAllDone) {
      const yesterday = new Date(); yesterday.setDate(yesterday.getDate() - 1);
      const yKey = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;
      if (state.lastComplete !== today) {
        state.streak = state.lastComplete === yKey ? state.streak + 1 : 1;
        state.lastComplete = today;
      }
      celebrate();
      next.textContent = "آفرین! هر سه هدف امروز کامل شد. بازی برای زندگی، نه زندگی برای بازی. 🌟";
    }
    save();
    render();
    if (allDone && !wasAllDone) {
      next.textContent = "آفرین! هر سه هدف امروز کامل شد. بازی برای زندگی، نه زندگی برای بازی. 🌟";
    }
  }

  render();
  if (state.done.length === quests.length) root.hidden = true;
  if (!state.opened && state.done.length < quests.length) { const waitSplash=setInterval(()=>{const sp=document.getElementById("splash");if(!sp||sp.hidden){clearInterval(waitSplash);setOpen(true)}},600); setTimeout(()=>clearInterval(waitSplash),30000); }
  save();
})();
