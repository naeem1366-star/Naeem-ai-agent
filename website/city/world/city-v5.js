/* EMA Junior — city V5 upgrade module (independent, defer-loaded last).
   Real frame measurement, adaptive resolution scale, graphics panel,
   honest WebGPU probe and season selection. It never touches the
   renderer: it only publishes dataset values + CustomEvents that the
   scene modules may listen to. Stable rendering path remains WebGL2. */
(function () {
  'use strict';
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__emaV5) return; // double-load guard

  var QUALITY_KEY = 'ema.junior.quality.v1';
  var SEASON_KEY = 'ema.junior.season.v1';
  var QUALITIES = ['low', 'medium', 'high', 'ultra', 'auto'];
  var SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  var SCALE_STEPS = [0.67, 0.75, 0.83, 0.92, 1];
  var FIXED_SCALE = { low: 0.67, medium: 0.83, high: 0.92, ultra: 1 };
  var BUFFER_CAPACITY = 1800;
  var WINDOW_FRAMES = 60;
  /* Hysteresis: step down only on clearly slow windows, step up only
     after two consecutive comfortably-fast windows. The gap between the
     thresholds (p95 > 25ms down vs p95 <= 17.8ms up) prevents flapping. */
  var DOWN_P95_MS = 25;
  var DOWN_MEDIAN_MS = 20;
  var UP_P95_MS = 17.8;
  var UP_MEDIAN_MS = 17.0;
  var UP_WINDOWS_NEEDED = 2;

  function clampScale(v) {
    v = Number(v);
    if (!isFinite(v)) return 1;
    return Math.min(1, Math.max(0.67, v));
  }

  function percentile(sorted, p) {
    if (!sorted.length) return 0;
    if (sorted.length === 1) return sorted[0];
    var rank = (p / 100) * (sorted.length - 1);
    var lo = Math.floor(rank);
    var hi = Math.ceil(rank);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo);
  }

  /* Summarize an array of frame durations (ms).
     fps is from the mean frame time; low1 is the 1% low FPS, i.e.
     1000 / mean of the slowest 1% of frames. Empty input -> zeros. */
  function summarize(ms) {
    var clean = [];
    if (ms && typeof ms.length === 'number') {
      for (var i = 0; i < ms.length; i++) {
        var v = Number(ms[i]);
        if (isFinite(v) && v > 0) clean.push(v);
      }
    }
    if (!clean.length) {
      return { samples: 0, fps: 0, medianMs: 0, p95Ms: 0, p99Ms: 0, low1: 0 };
    }
    var sorted = clean.slice().sort(function (a, b) { return a - b; });
    var sum = 0;
    for (var j = 0; j < clean.length; j++) sum += clean[j];
    var mean = sum / clean.length;
    var worstCount = Math.max(1, Math.ceil(clean.length * 0.01));
    var worstSum = 0;
    for (var k = 0; k < worstCount; k++) worstSum += sorted[sorted.length - 1 - k];
    var worstMean = worstSum / worstCount;
    return {
      samples: clean.length,
      fps: mean > 0 ? 1000 / mean : 0,
      medianMs: percentile(sorted, 50),
      p95Ms: percentile(sorted, 95),
      p99Ms: percentile(sorted, 99),
      low1: worstMean > 0 ? 1000 / worstMean : 0
    };
  }

  function storageGet(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* private mode etc. */ }
  }

  function emit(name, detail) {
    try {
      document.dispatchEvent(new CustomEvent(name, { detail: detail, bubbles: true }));
    } catch (e) { /* never break the game for a listener */ }
  }

  function defaultSeason() {
    var m = new Date().getMonth(); // 0-11, northern hemisphere
    if (m >= 2 && m <= 4) return 'spring';
    if (m >= 5 && m <= 7) return 'summer';
    if (m >= 8 && m <= 10) return 'autumn';
    return 'winter';
  }

  var storedQuality = storageGet(QUALITY_KEY);
  var quality = QUALITIES.indexOf(storedQuality) >= 0 ? storedQuality : 'auto';
  var storedSeason = storageGet(SEASON_KEY);
  var season = SEASONS.indexOf(storedSeason) >= 0 ? storedSeason : defaultSeason();

  var scaleIndex = SCALE_STEPS.length - 1; // auto starts at 1, steps down if needed
  var scale = quality === 'auto' ? SCALE_STEPS[scaleIndex] : FIXED_SCALE[quality];

  function publishScale(reason) {
    scale = clampScale(scale);
    document.documentElement.dataset.emaV5Scale = String(scale);
    emit('ema-v5-scale', { scale: scale, quality: quality, reason: reason || 'change' });
  }

  /* ---- frame meter: bounded ring buffer + auto-scale windows ---- */
  var buffer = new Array(BUFFER_CAPACITY);
  var bufferHead = 0; // next write position
  var bufferSize = 0;
  var windowFrames = [];
  var goodWindows = 0;

  var frameMeter = {
    capacity: BUFFER_CAPACITY,
    paused: false,
    get size() { return bufferSize; },
    get scale() { return scale; },
    push: function (ms) {
      var v = Number(ms);
      if (frameMeter.paused || !isFinite(v) || v <= 0) return false;
      buffer[bufferHead] = v;
      bufferHead = (bufferHead + 1) % BUFFER_CAPACITY;
      if (bufferSize < BUFFER_CAPACITY) bufferSize++;
      windowFrames.push(v);
      if (windowFrames.length >= WINDOW_FRAMES) {
        var win = windowFrames;
        windowFrames = [];
        if (quality === 'auto') evaluateWindow(win);
      }
      return true;
    },
    pause: function () { frameMeter.paused = true; windowFrames = []; goodWindows = 0; },
    resume: function () { frameMeter.paused = false; },
    reset: function () {
      bufferHead = 0; bufferSize = 0; windowFrames = []; goodWindows = 0;
    },
    toArray: function (recent) {
      var n = bufferSize;
      if (typeof recent === 'number' && recent > 0) n = Math.min(n, Math.floor(recent));
      var out = new Array(n);
      var start = (bufferHead - n + BUFFER_CAPACITY * 2) % BUFFER_CAPACITY;
      for (var i = 0; i < n; i++) out[i] = buffer[(start + i) % BUFFER_CAPACITY];
      return out;
    },
    summary: function (recent) { return summarize(frameMeter.toArray(recent)); }
  };
  frameMeter.record = frameMeter.push;
  frameMeter.add = frameMeter.push;
  frameMeter.summarize = frameMeter.summary;

  function evaluateWindow(win) {
    var s = summarize(win);
    if ((s.p95Ms > DOWN_P95_MS || s.medianMs > DOWN_MEDIAN_MS) && scaleIndex > 0) {
      scaleIndex--;
      goodWindows = 0;
      scale = SCALE_STEPS[scaleIndex];
      publishScale('auto-down');
    } else if (s.p95Ms <= UP_P95_MS && s.medianMs <= UP_MEDIAN_MS && scaleIndex < SCALE_STEPS.length - 1) {
      goodWindows++;
      if (goodWindows >= UP_WINDOWS_NEEDED) {
        scaleIndex++;
        goodWindows = 0;
        scale = SCALE_STEPS[scaleIndex];
        publishScale('auto-up');
      }
    } else {
      goodWindows = 0;
    }
  }

  /* ---- light rAF loop, only while the page is visible ---- */
  var rafId = 0;
  var lastTs = 0;
  function tick(ts) {
    rafId = 0;
    if (document.hidden) { frameMeter.pause(); return; }
    if (lastTs > 0) {
      var delta = ts - lastTs;
      // Discard tab-switch / long-stall gaps; they are not frame times.
      if (delta > 0 && delta <= 250) frameMeter.push(delta);
    }
    lastTs = ts;
    rafId = window.requestAnimationFrame(tick);
  }
  function startLoop() {
    if (rafId || document.hidden) return;
    lastTs = 0;
    frameMeter.resume();
    rafId = window.requestAnimationFrame(tick);
  }
  function stopLoop() {
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    lastTs = 0;
    frameMeter.pause();
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stopLoop(); else startLoop();
  });

  /* ---- quality / season ---- */
  function setQuality(next) {
    if (QUALITIES.indexOf(next) < 0) return quality;
    quality = next;
    storageSet(QUALITY_KEY, quality);
    document.documentElement.dataset.emaV5Quality = quality;
    windowFrames = [];
    goodWindows = 0;
    if (quality === 'auto') {
      // Resume from the step closest to the current scale.
      var best = 0;
      for (var i = 0; i < SCALE_STEPS.length; i++) {
        if (Math.abs(SCALE_STEPS[i] - scale) < Math.abs(SCALE_STEPS[best] - scale)) best = i;
      }
      scaleIndex = best;
      scale = SCALE_STEPS[scaleIndex];
    } else {
      scale = FIXED_SCALE[quality];
    }
    publishScale('quality');
    emit('ema-v5-quality', { quality: quality, scale: scale });
    refreshPanel();
    return quality;
  }

  function setSeason(next) {
    if (next === 'fall') next = 'autumn';
    if (SEASONS.indexOf(next) < 0) return season;
    season = next;
    storageSet(SEASON_KEY, season);
    document.documentElement.dataset.emaV5Season = season;
    emit('ema-v5-season', { season: season });
    refreshPanel();
    return season;
  }

  /* ---- honest WebGPU probe (never switches the renderer) ---- */
  var probeCache = null;
  var lastProbe = null;
  function probeWebGPU() {
    if (probeCache) return probeCache;
    probeCache = (async function () {
      var result;
      if (!navigator.gpu || typeof navigator.gpu.requestAdapter !== 'function') {
        result = { supported: false, adapter: false, device: false, reason: 'navigator.gpu در این مرورگر در دسترس نیست' };
      } else {
        try {
          var adapter = await navigator.gpu.requestAdapter();
          if (!adapter) {
            result = { supported: false, adapter: false, device: false, reason: 'آداپتور WebGPU پیدا نشد' };
          } else {
            try {
              var device = await adapter.requestDevice();
              if (!device) {
                result = { supported: false, adapter: true, device: false, reason: 'دستگاه WebGPU ساخته نشد' };
              } else {
                result = { supported: true, adapter: true, device: true, reason: 'WebGPU در دسترس است' };
                try { if (device.destroy) device.destroy(); } catch (e) { /* ignore */ }
              }
            } catch (err) {
              result = { supported: false, adapter: true, device: false, reason: 'ساخت دستگاه WebGPU ناموفق بود: ' + (err && err.message ? err.message : err) };
            }
          }
        } catch (err2) {
          result = { supported: false, adapter: false, device: false, reason: 'درخواست آداپتور WebGPU ناموفق بود: ' + (err2 && err2.message ? err2.message : err2) };
        }
      }
      lastProbe = result;
      return result;
    })();
    return probeCache;
  }

  function report() {
    return {
      quality: quality,
      season: season,
      scale: scale,
      paused: frameMeter.paused,
      samples: bufferSize,
      capacity: BUFFER_CAPACITY,
      summary: frameMeter.summary(),
      recent: frameMeter.summary(120),
      webgpu: lastProbe
    };
  }

  /* ---- Persian RTL graphics panel ---- */
  var QUALITY_OPTIONS = [
    { value: 'low', label: 'اقتصادی', desc: 'وضوح کمتر، روان‌تر روی گوشی‌های ضعیف‌تر' },
    { value: 'medium', label: 'متوسط', desc: 'تعادل بین وضوح و روانی' },
    { value: 'high', label: 'بالا', desc: 'نزدیک به وضوح کامل، جزئیات بیشتر' },
    { value: 'ultra', label: 'فوق‌العاده', desc: 'حداکثر وضوح؛ روی بعضی گوشی‌ها ممکن است کند شود' },
    { value: 'auto', label: 'خودکار', desc: 'وضوح بر اساس سرعت واقعی فریم تنظیم می‌شود (پیشنهادی)' }
  ];
  var SEASON_OPTIONS = [
    { value: 'spring', label: '🌸 بهار' },
    { value: 'summer', label: '☀️ تابستان' },
    { value: 'autumn', label: '🍂 پاییز' },
    { value: 'winter', label: '❄️ زمستان' }
  ];

  var gearBtn = null;
  var panel = null;
  var statsEl = null;
  var webgpuEl = null;
  var statsTimer = 0;
  var qualityBtns = {};
  var seasonBtns = {};

  function faNum(n, digits) {
    try {
      return Number(n).toLocaleString('fa-IR', {
        minimumFractionDigits: digits || 0,
        maximumFractionDigits: digits || 0
      });
    } catch (e) { return String(Math.round(n)); }
  }

  function updateStats() {
    if (!statsEl) return;
    var s = frameMeter.summary(120);
    if (s.samples < 10) {
      statsEl.textContent = 'در حال اندازه‌گیری فریم…';
      return;
    }
    statsEl.textContent =
      'FPS اندازه‌گیری‌شده: ' + faNum(s.fps) +
      ' · p95: ' + faNum(s.p95Ms, 1) + ' میلی‌ثانیه' +
      ' · ضریب وضوح: ' + faNum(scale * 100) + '٪';
  }

  function refreshPanel() {
    var v;
    for (v in qualityBtns) {
      var on = v === quality;
      qualityBtns[v].classList.toggle('ema-v5-on', on);
      qualityBtns[v].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    for (v in seasonBtns) {
      var onS = v === season;
      seasonBtns[v].classList.toggle('ema-v5-on', onS);
      seasonBtns[v].setAttribute('aria-pressed', onS ? 'true' : 'false');
    }
    updateStats();
  }

  function showWebGPU() {
    if (!webgpuEl) return;
    webgpuEl.textContent = 'WebGPU: در حال بررسی…';
    probeWebGPU().then(function (r) {
      if (!webgpuEl) return;
      webgpuEl.textContent = r.supported
        ? 'WebGPU در دسترس است؛ با این حال مسیر پایدار فعلی بازی WebGL2 است.'
        : 'WebGPU در دسترس نیست (' + r.reason + '). مسیر پایدار فعلی بازی WebGL2 است و بازی بدون WebGPU هم ادامه پیدا می‌کند.';
    });
  }

  function openPanel() {
    if (!panel) return;
    panel.hidden = false;
    gearBtn.setAttribute('aria-expanded', 'true');
    refreshPanel();
    showWebGPU();
    if (statsTimer) window.clearInterval(statsTimer);
    statsTimer = window.setInterval(updateStats, 500);
  }
  function closePanel() {
    if (!panel) return;
    panel.hidden = true;
    gearBtn.setAttribute('aria-expanded', 'false');
    if (statsTimer) window.clearInterval(statsTimer);
    statsTimer = 0;
  }
  function togglePanel() {
    if (panel && panel.hidden) openPanel(); else closePanel();
  }

  function buildUI() {
    if (!document.body || gearBtn) return;

    gearBtn = document.createElement('button');
    gearBtn.type = 'button';
    gearBtn.className = 'ema-v5-gear';
    gearBtn.textContent = '⚙️';
    gearBtn.setAttribute('aria-label', 'تنظیمات گرافیک');
    gearBtn.setAttribute('aria-haspopup', 'dialog');
    gearBtn.setAttribute('aria-expanded', 'false');
    gearBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      togglePanel();
    });

    panel = document.createElement('section');
    panel.className = 'ema-v5-panel';
    panel.dir = 'rtl';
    panel.lang = 'fa';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'تنظیمات گرافیک');

    var head = document.createElement('div');
    head.className = 'ema-v5-head';
    var title = document.createElement('strong');
    title.textContent = 'تنظیمات گرافیک';
    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'ema-v5-close';
    closeBtn.textContent = '×';
    closeBtn.setAttribute('aria-label', 'بستن');
    closeBtn.addEventListener('click', closePanel);
    head.appendChild(title);
    head.appendChild(closeBtn);
    panel.appendChild(head);

    statsEl = document.createElement('p');
    statsEl.className = 'ema-v5-stats';
    statsEl.textContent = 'در حال اندازه‌گیری فریم…';
    panel.appendChild(statsEl);

    var qLabel = document.createElement('p');
    qLabel.className = 'ema-v5-label';
    qLabel.textContent = 'کیفیت تصویر';
    panel.appendChild(qLabel);

    var qList = document.createElement('div');
    qList.className = 'ema-v5-options';
    QUALITY_OPTIONS.forEach(function (opt) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ema-v5-option';
      var name = document.createElement('span');
      name.className = 'ema-v5-option-name';
      name.textContent = opt.label;
      var desc = document.createElement('span');
      desc.className = 'ema-v5-option-desc';
      desc.textContent = opt.desc;
      b.appendChild(name);
      b.appendChild(desc);
      b.addEventListener('click', function () { setQuality(opt.value); });
      qualityBtns[opt.value] = b;
      qList.appendChild(b);
    });
    panel.appendChild(qList);

    var sLabel = document.createElement('p');
    sLabel.className = 'ema-v5-label';
    sLabel.textContent = 'فصل شهر';
    panel.appendChild(sLabel);

    var sGrid = document.createElement('div');
    sGrid.className = 'ema-v5-seasons';
    SEASON_OPTIONS.forEach(function (opt) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'ema-v5-season';
      b.textContent = opt.label;
      b.addEventListener('click', function () { setSeason(opt.value); });
      seasonBtns[opt.value] = b;
      sGrid.appendChild(b);
    });
    panel.appendChild(sGrid);

    webgpuEl = document.createElement('p');
    webgpuEl.className = 'ema-v5-webgpu';
    webgpuEl.textContent = 'مسیر پایدار فعلی بازی WebGL2 است.';
    panel.appendChild(webgpuEl);

    document.body.appendChild(gearBtn);
    document.body.appendChild(panel);

    document.addEventListener('pointerdown', function (e) {
      if (!panel || panel.hidden) return;
      if (panel.contains(e.target) || gearBtn.contains(e.target)) return;
      closePanel();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') closePanel();
    });

    refreshPanel();
  }

  /* ---- init ---- */
  document.documentElement.dataset.emaV5Quality = quality;
  document.documentElement.dataset.emaV5Season = season;
  publishScale('init');

  window.__emaV5 = {
    summarize: summarize,
    frameMeter: frameMeter,
    probeWebGPU: probeWebGPU,
    report: report,
    setQuality: setQuality,
    setSeason: setSeason
  };

  if (document.body) buildUI();
  else document.addEventListener('DOMContentLoaded', buildUI);
  startLoop();
})();

/* Orientation guard (user, 2 Jan 2027): keep the game alive across
   rotation. On orientation/resize, re-notify renderers after the new
   size settles so camera, canvas and joystick stay correct; try to lock
   landscape where the platform allows it (fullscreen/PWA/APK shell).
   Nothing here reloads or resets game state. */
(function () {
  var timers = [];
  function settle() {
    timers.forEach(clearTimeout); timers = [];
    [60, 300, 700].forEach(function (ms) {
      timers.push(setTimeout(function () {
        try { window.dispatchEvent(new Event('resize')); } catch (e) {}
      }, ms));
    });
    document.documentElement.dataset.emaOrientation =
      window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait';
  }
  window.addEventListener('orientationchange', settle);
  window.addEventListener('resize', settle);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', settle);
  document.addEventListener('pointerdown', function lockOnce() {
    document.removeEventListener('pointerdown', lockOnce);
    try {
      if (screen.orientation && screen.orientation.lock) {
        var p = screen.orientation.lock('landscape');
        if (p && p.catch) p.catch(function () {});
      }
    } catch (e) {}
  });
  settle();
})();
