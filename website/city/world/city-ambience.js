/* EMA Junior procedural city ambience. Audio starts only after the player taps the sound control. */
(() => {
  "use strict";
  let ctx = null, master = null, enabled = false, timers = [], tones = [], windSource = null, observer = null;
  let noise = null;
  const button = () => document.getElementById("audio");
  const clearTimers = () => { for (const id of timers) clearTimeout(id); timers = []; };
  const later = (fn, min, spread) => timers.push(setTimeout(fn, min + Math.random() * spread));
  function makeNoise() {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 3));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * .91 + white * .09;
      data[i] = last * .8;
    }
    noise = buffer;
  }
  function chirp(at, frequency, duration, volume, pan = 0, shape = "sine") {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    osc.type = shape;
    osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(frequency * (1.12 + Math.random() * .5), at + duration * .72);
    filter.type = "bandpass"; filter.frequency.value = frequency * 1.2; filter.Q.value = 2.8;
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + Math.min(.045, duration * .22));
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    osc.connect(filter); filter.connect(gain);
    if (panner) { panner.pan.value = pan; gain.connect(panner); panner.connect(master); }
    else gain.connect(master);
    osc.start(at); osc.stop(at + duration + .025);
  }
  function rustle() {
    if (!enabled) return;
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    source.buffer = noise; source.loop = false;
    filter.type = "highpass"; filter.frequency.value = 900 + Math.random() * 900;
    gain.gain.setValueAtTime(.0001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(.012 + Math.random() * .012, ctx.currentTime + .25);
    gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + 1.8);
    source.connect(filter); filter.connect(gain);
    if (pan) { pan.pan.value = Math.random() * 1.5 - .75; gain.connect(pan); pan.connect(master); }
    else gain.connect(master);
    source.start(); source.stop(ctx.currentTime + 1.9);
    later(rustle, 7000, 13000);
  }
  function birdSong() {
    if (!enabled) return;
    const at = ctx.currentTime + .04, pan = Math.random() * 1.5 - .75;
    const species = Math.floor(Math.random() * 3);
    if (species === 0) {
      const base = 1750 + Math.random() * 1000, count = 3 + Math.floor(Math.random() * 5);
      for (let i = 0; i < count; i++) chirp(at + i * (.105 + Math.random() * .12), base + Math.random() * 650, .09 + Math.random() * .13, .012 + Math.random() * .018, pan);
    } else if (species === 1) {
      const base = 1150 + Math.random() * 500;
      for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) {
        const start = at + i * (.28 + Math.random() * .16);
        chirp(start, base + i * 170, .24 + Math.random() * .2, .016, pan, "triangle");
        chirp(start + .055, base * 1.48 + i * 100, .13, .008, pan, "sine");
      }
    } else {
      const base = 620 + Math.random() * 260;
      for (let i = 0; i < 2; i++) chirp(at + i * .42, base + Math.random() * 100, .34, .009, pan, "sine");
    }
    later(birdSong, 3500, 7500);
  }
  function distantTraffic() {
    if (!enabled) return;
    const at = ctx.currentTime, source = ctx.createBufferSource(), low = ctx.createBiquadFilter(), gain = ctx.createGain();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    source.buffer = noise; source.loop = true;
    low.type = "lowpass"; low.frequency.setValueAtTime(180, at);
    low.frequency.linearRampToValueAtTime(520, at + 2.2);
    low.frequency.linearRampToValueAtTime(150, at + 5.2);
    gain.gain.setValueAtTime(.0001, at);
    gain.gain.linearRampToValueAtTime(.018, at + 2.1);
    gain.gain.linearRampToValueAtTime(.0001, at + 5.4);
    source.connect(low); low.connect(gain);
    if (pan) { pan.pan.value = Math.random() > .5 ? .7 : -.7; gain.connect(pan); pan.connect(master); }
    else gain.connect(master);
    source.start(at); source.stop(at + 5.5);
    later(distantTraffic, 16000, 19000);
  }
  function speakGreeting() {
    if (!enabled || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    const voices = speechSynthesis.getVoices();
    const voice = voices.find(v => /^fa([-_]|$)/i.test(v.lang));
    const phrases = ["سلام! به شهر ایما جونیور خوش اومدی.", "چه روز قشنگیه! بریم شهر رو بگردیم؟", "سلام دوست من، حالت چطوره؟", "امروز توی شهر چه کار تازه‌ای انجام بدیم؟"];
    if (!speechSynthesis.speaking) {
      const utterance = new SpeechSynthesisUtterance(phrases[Math.floor(Math.random() * phrases.length)]);
      utterance.lang = "fa-IR";
      if (voice) utterance.voice = voice;
      utterance.rate = .92; utterance.pitch = 1.04; utterance.volume = .48;
      speechSynthesis.speak(utterance);
    }
    later(speakGreeting, 42000, 26000);
  }
  function start() {
    if (enabled && windSource) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx ||= new Audio();
    master ||= ctx.createGain();
    master.gain.cancelScheduledValues(ctx.currentTime);
    master.gain.setTargetAtTime(.28, ctx.currentTime, .18);
    if (!master.__connected) { master.connect(ctx.destination); master.__connected = true; }
    if (ctx.state === "suspended") ctx.resume();
    makeNoise();
    const wind = ctx.createBufferSource(), low = ctx.createBiquadFilter(), windGain = ctx.createGain();
    wind.buffer = noise; wind.loop = true; low.type = "lowpass"; low.frequency.value = 360;
    windGain.gain.value = .038; wind.connect(low); low.connect(windGain); windGain.connect(master); wind.start();
    windSource = wind;
    const pad = [174.61, 220, 261.63];
    for (const frequency of pad) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = frequency; gain.gain.value = .006;
      osc.connect(gain); gain.connect(master); osc.start(); tones.push(osc);
    }
    birdSong(); rustle(); distantTraffic();
    later(speakGreeting, 2600, 2200);
  }
  function stop() {
    clearTimers();
    try { windSource?.stop(); } catch {}
    windSource = null;
    if (master && ctx) master.gain.setTargetAtTime(0, ctx.currentTime, .12);
    for (const osc of tones) { try { osc.stop(); } catch {} try { osc.disconnect(); } catch {} }
    tones = [];
    try { window.speechSynthesis?.cancel(); } catch {}
  }
  function syncButton() {
    const el = button();
    const next = !!el?.classList.contains("on");
    if (next === enabled) return;
    enabled = next;
    if (enabled) start(); else stop();
    if (el) {
      el.dataset.ambience = enabled ? "on" : "off";
      el.setAttribute("aria-label", enabled ? "خاموش کردن صدای محیط" : "پخش صدا");
    }
  }
  const el = button();
  if (el && "MutationObserver" in window) {
    observer = new MutationObserver(syncButton);
    observer.observe(el, { attributes: true, attributeFilter: ["class"] });
    syncButton();
  }
  window.addEventListener("pagehide", () => { observer?.disconnect(); stop(); });
})();
