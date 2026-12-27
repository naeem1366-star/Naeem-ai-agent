// Short original interface/engine sound effects, only on explicit unmute.
export function sound() {
  let ctx,
    osc,
    volume,
    enabled = false;
  function start() {
    if (ctx) return;
    ctx = new AudioContext();
    volume = ctx.createGain();
    osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = 50;
    volume.gain.value = 0;
    osc.connect(volume);
    volume.connect(ctx.destination);
    osc.start();
  }
  function rpm(vel) {
    if (!ctx) return;
    let t = ctx.currentTime;
    osc.frequency.setTargetAtTime(48 + Math.abs(vel) * 4.12, t, 0.14);
    volume.gain.setTargetAtTime(enabled && vel !== null ? 0.049 : 0, t, 0.072);
  }
  function tone(id) {
    if (!ctx || !enabled) return;
    const [a, b, d] = {
      win: [632, 1284, 0.23],
      jump: [212, 484, 0.135],
      door: [107, 48, 0.21],
      bump: [120, 21, 0.29],
      click: [415, 632, 0.1],
    }[id];
    const t = ctx.currentTime,
      w = ctx.createOscillator(),
      v = ctx.createGain();
    w.type = 'triangle';
    w.frequency.setValueAtTime(a, t);
    w.frequency.exponentialRampToValueAtTime(b, t + d);
    v.gain.setValueAtTime(0.123, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    w.connect(v);
    v.connect(ctx.destination);
    w.start();
    w.stop(t + d + 0.03);
  }
  return {
    tone,
    rpm,
    toggle() {
      try {
        start();
        ctx.resume();
        enabled = !enabled;
        rpm(null);
        tone('click');
        return enabled;
      } catch {
        return false;
      }
    },
  };
}
