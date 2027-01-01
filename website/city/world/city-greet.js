/* EMA Junior neighbour greeting.
   When the player walks close to a citizen, a friendly "say hello" card
   appears and opens the city's existing conversation with that citizen.
   Pure encouragement: no credit, no rewards, nothing to buy. */
(() => {
  "use strict";

  const STORAGE_KEY = "emaJunior.greeted.v1";
  const NEAR = 6;      // world units: close enough to say hello
  const FAR = 7.5;       // hysteresis so the card does not flicker
  const GREET_COOLDOWN = 15 * 60 * 1000;
  const DISMISS_COOLDOWN = 10 * 60 * 1000;
  const SHOW_GAP = 45 * 1000;   // at most one small toast every 45s
  const AUTO_HIDE = 4000;

  const faNum = (n) => String(n).replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
  const todayKey = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  function loadGreeted() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
      if (raw && raw.date === todayKey() && Array.isArray(raw.names)) return raw;
    } catch { /* private mode or corrupt value: start fresh */ }
    return { date: todayKey(), names: [] };
  }
  const greeted = loadGreeted();
  const saveGreeted = () => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(greeted)); } catch { /* ignore */ }
  };

  const root = document.createElement("section");
  root.id = "greetCard";
  root.hidden = true;
  root.setAttribute("aria-label", "سلام به شهروند نزدیک");
  root.innerHTML = `
    <span class="greetText" aria-live="polite"><b></b></span>
    <button id="greetSay" type="button">سلام کن</button>
    <button id="greetClose" type="button" aria-label="الان نه">✕</button>`;
  (document.getElementById("studio") || document.body).append(root);

  const title = root.querySelector(".greetText b");
  const sayButton = root.querySelector("#greetSay");

  const cooldownUntil = new Map();
  let current = null; // { name, role }
  let lastShownAt = 0;
  let autoHideTimer = 0;

  function hide() {
    current = null;
    root.hidden = true;
    clearTimeout(autoHideTimer);
  }

  function show(person) {
    if (current?.name === person.name) return;
    if (Date.now() - lastShownAt < SHOW_GAP) return;   // stay rare, never nag
    current = person;
    lastShownAt = Date.now();
    title.textContent = `👋 ${person.name} اینجاست`;
    root.hidden = false;
    clearTimeout(autoHideTimer);
    autoHideTimer = setTimeout(() => {
      if (current) cooldownUntil.set(current.name, Date.now() + DISMISS_COOLDOWN);
      hide();
    }, AUTO_HIDE);
  }

  sayButton.addEventListener("click", () => {
    if (!current) return;
    const { name, role } = current;
    cooldownUntil.set(name, Date.now() + GREET_COOLDOWN);
    if (!greeted.names.includes(name)) {
      greeted.names.push(name);
      saveGreeted();
    }
    hide();
    try { navigator.vibrate?.(25); } catch { /* unsupported */ }
    // Reuse the city's existing conversation flow, exactly like tapping
    // the citizen's name tag.
    window.dispatchEvent(new CustomEvent("ema-junior-chat", {
      detail: { name, role, kind: "resident" },
    }));
  });

  root.querySelector("#greetClose").addEventListener("click", () => {
    if (current) cooldownUntil.set(current.name, Date.now() + DISMISS_COOLDOWN);
    hide();
  });

  function nearestCitizen() {
    const me = document.querySelector("#labels .nametag.mytag");
    const myX = Number(me?.dataset.worldX);
    const myZ = Number(me?.dataset.worldZ);
    if (!Number.isFinite(myX) || !Number.isFinite(myZ)) return null;

    let best = null;
    for (const tag of document.querySelectorAll("#labels .nametag.neighbor, #labels .nametag.robot")) {
      const name = tag.dataset.character;
      if (!name || (cooldownUntil.get(name) || 0) > Date.now()) continue;
      const x = Number(tag.dataset.worldX);
      const z = Number(tag.dataset.worldZ);
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue;
      const distance = Math.hypot(x - myX, z - myZ);
      const limit = current?.name === name ? FAR : NEAR;
      if (distance <= limit && (!best || distance < best.distance)) {
        best = { name, role: tag.dataset.role || "", distance };
      }
    }
    return best;
  }

  function tick() {
    const popup = document.getElementById("popup");
    const splash = document.getElementById("splash");
    const busy = document.hidden
      || document.body.dataset.view !== "walk"
      || popup?.open
      || (splash && !splash.hidden);
    if (busy) { hide(); return; }
    const person = nearestCitizen();
    if (person) show(person);
    else hide();
  }

  setInterval(tick, 500);
  tick();
})();
