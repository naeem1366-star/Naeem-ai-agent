/* EMA Junior original procedural ambience. Audio starts only after the player taps the sound control. */
(() => {
  "use strict";
  let ctx = null, master = null, enabled = false, timers = [], tones = [], noise = null, noiseSource = null, observer = null;
  const button = () => document.getElementById("audio");
  const clearTimers = () => { for (const id of timers) clearTimeout(id); timers = []; };
  function makeNoise() {
    const length = Math.max(1, Math.floor(ctx.sampleRate * 2));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = last * .94 + white * .06;
      data[i] = last * .75;
    }
    noise = buffer;
  }
  function chirp(at = ctx.currentTime, frequency = 1900, duration = .22, volume = .045) {
    const osc = ctx.createOscillator(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    osc.type = "sine"; osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(frequency * (1.35 + Math.random() * .45), at + duration);
    filter.type = "bandpass"; filter.frequency.value = frequency * 1.15; filter.Q.value = 2.2;
    gain.gain.setValueAtTime(.0001, at); gain.gain.exponentialRampToValueAtTime(volume, at + .025);
    gain.gain.exponentialRampToValueAtTime(.0001, at + duration);
    osc.connect(filter); filter.connect(gain); gain.connect(master);
    osc.start(at); osc.stop(at + duration + .02);
  }
  function birdSong() {
    if (!enabled) return;
    const at = ctx.currentTime + .03, base = 1550 + Math.random() * 900;
    const count = 2 + Math.floor(Math.random() * 4);
    for (let i = 0; i < count; i++) chirp(at + i * (.13 + Math.random() * .12), base + Math.random() * 700, .12 + Math.random() * .15, .018 + Math.random() * .025);
    timers.push(setTimeout(birdSong, 4500 + Math.random() * 6500));
  }
  function dogCall() {
    if (!enabled) return;
    const at = ctx.currentTime, osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = "triangle"; osc.frequency.setValueAtTime(190, at); osc.frequency.exponentialRampToValueAtTime(85, at + .19);
    gain.gain.setValueAtTime(.0001, at); gain.gain.exponentialRampToValueAtTime(.025, at + .025); gain.gain.exponentialRampToValueAtTime(.0001, at + .22);
    osc.connect(gain); gain.connect(master); osc.start(at); osc.stop(at + .24);
    timers.push(setTimeout(dogCall, 26000 + Math.random() * 22000));
  }
  function speakGreeting() {
    if (!enabled || !("speechSynthesis" in window) || !("SpeechSynthesisUtterance" in window)) return;
    const voices = speechSynthesis.getVoices();
    const voice = voices.find(v => /^fa([-_]|$)/i.test(v.lang));
    if (voice && !speechSynthesis.speaking) {
      const utterance = new SpeechSynthesisUtterance("چطوری؟ حالت چطوره؟");
      utterance.lang = "fa-IR"; utterance.voice = voice; utterance.rate = .94; utterance.pitch = 1.08; utterance.volume = .55;
      speechSynthesis.speak(utterance);
    }
    timers.push(setTimeout(speakGreeting, 35000 + Math.random() * 18000));
  }
  function start() {
    if (enabled && noiseSource) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx ||= new Audio();
    master ||= ctx.createGain();
    master.gain.value = .32; master.connect(ctx.destination);
    if (ctx.state === "suspended") ctx.resume();
    makeNoise();
    const wind = ctx.createBufferSource(), low = ctx.createBiquadFilter(), windGain = ctx.createGain();
    wind.buffer = noise; wind.loop = true; low.type = "lowpass"; low.frequency.value = 420;
    windGain.gain.value = .055; wind.connect(low); low.connect(windGain); windGain.connect(master); wind.start();
    noiseSource = wind;
    const pad = [174.61, 220, 261.63];
    for (const frequency of pad) {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = "sine"; osc.frequency.value = frequency; gain.gain.value = .012;
      osc.connect(gain); gain.connect(master); osc.start();
      tones.push(osc);
    }
    birdSong(); dogCall();
    timers.push(setTimeout(speakGreeting, 3500));
  }
  function stop() {
    clearTimers();
    try { noiseSource?.stop(); } catch {}
    noiseSource = null;
    if (master) master.gain.setTargetAtTime(0, ctx.currentTime, .12);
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