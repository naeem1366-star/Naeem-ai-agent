// Original, lightweight procedural audio. Playback starts only after the player unmutes.
export function sound() {
  let ctx, osc, volume, engineGain, enabled = false, ambience = [], musicTimer = 0, birdTimer = 0;
  const faVoice = () => globalThis.speechSynthesis?.getVoices?.().find(v => /^fa(-|_)/i.test(v.lang));
  function start() {
    if (ctx) return;
    const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AC) throw Error('Audio unavailable');
    ctx = new AC();
    volume = ctx.createGain();
    volume.gain.value = 0;
    volume.connect(ctx.destination);
    osc = ctx.createOscillator();
    engineGain = ctx.createGain();
    osc.type = 'triangle'; osc.frequency.value = 48; engineGain.gain.value = 0;
    osc.connect(engineGain); engineGain.connect(volume); osc.start();
    const pad = ctx.createGain(); pad.gain.value = 0.16; pad.connect(volume);
    for (const [f, type] of [[110,'sine'],[164.81,'sine'],[220,'triangle']]) {
      const o=ctx.createOscillator(), g=ctx.createGain();
      o.type=type; o.frequency.value=f; g.gain.value=0.16;
      o.connect(g); g.connect(pad); o.start(); ambience.push(o,g);
    }
    pad.gain.setValueAtTime(0.0001,ctx.currentTime);
    pad.gain.linearRampToValueAtTime(0.16,ctx.currentTime+2.5);
  }
  function rpm(vel) {
    if (!ctx) return;
    const t=ctx.currentTime;
    osc.frequency.setTargetAtTime(48+Math.abs(vel||0)*4.12,t,0.14);
    engineGain.gain.setTargetAtTime(enabled && vel !== null ? 0.18 : 0,t,0.12);
  }
  function tone(id) {
    if (!ctx || !enabled) return;
    const [a,b,d]=({win:[632,1284,.23],jump:[212,484,.135],door:[107,48,.21],bump:[120,21,.29],click:[415,632,.1]})[id]||[420,620,.1];
    const t=ctx.currentTime,w=ctx.createOscillator(),v=ctx.createGain();
    w.type='triangle'; w.frequency.setValueAtTime(a,t); w.frequency.exponentialRampToValueAtTime(b,t+d);
    v.gain.setValueAtTime(.055,t); v.gain.exponentialRampToValueAtTime(.0001,t+d);
    w.connect(v); v.connect(volume); w.start(); w.stop(t+d+.03);
  }
  function chirp() {
    if(!ctx||!enabled)return;
    const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain();
    o.type='sine'; o.frequency.setValueAtTime(2100+Math.random()*700,t);
    o.frequency.exponentialRampToValueAtTime(1250,t+.19);
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.018,t+.025);g.gain.exponentialRampToValueAtTime(.0001,t+.22);
    o.connect(g);g.connect(volume);o.start(t);o.stop(t+.24);
  }
  function passby(speed=1) {
    if(!ctx||!enabled)return;
    const t=ctx.currentTime,o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();
    o.type='sawtooth';o.frequency.setValueAtTime(75+Math.min(90,Math.abs(speed)*3),t);
    o.frequency.exponentialRampToValueAtTime(32,t+.8);f.type='lowpass';f.frequency.value=420;
    g.gain.setValueAtTime(.0001,t);g.gain.linearRampToValueAtTime(.07,t+.16);g.gain.exponentialRampToValueAtTime(.0001,t+1.05);
    o.connect(f);f.connect(g);g.connect(volume);o.start(t);o.stop(t+1.1);
  }
  function speak(text) {
    if(!enabled||!globalThis.speechSynthesis||!text)return false;
    const Utterance=globalThis.SpeechSynthesisUtterance;
    if(!Utterance)return false;
    const utterance=new Utterance(String(text).slice(0,100));
    utterance.lang='fa-IR'; utterance.rate=.96; utterance.pitch=1.04; utterance.volume=.82;
    const voice=faVoice(); if(voice)utterance.voice=voice;
    globalThis.speechSynthesis.speak(utterance); return true;
  }
  function stopTimers() {
    clearInterval(musicTimer); clearInterval(birdTimer); musicTimer=birdTimer=0;
  }
  return {
    tone,rpm,passby,speak,
    toggle() {
      try {
        start(); ctx.resume(); enabled=!enabled;
        if(!enabled){globalThis.speechSynthesis?.cancel();stopTimers();volume.gain.setTargetAtTime(0,ctx.currentTime,.12);engineGain.gain.setTargetAtTime(0,ctx.currentTime,.08);}
        else {
          volume.gain.setTargetAtTime(.72,ctx.currentTime,.8);
          musicTimer=setInterval(()=>{
            if(!enabled||!ctx)return;
            const root=[110,123.47,98,130.81][Math.floor(Date.now()/9000)%4];
            const notes=[root,root*1.5,root*2];
            ambience.filter(x=>typeof OscillatorNode!=='undefined'&&x instanceof OscillatorNode).forEach((o,i)=>o.frequency.setTargetAtTime(notes[i],ctx.currentTime,1.8));
          },9000);
          birdTimer=setInterval(()=>{if(enabled&&Math.random()<.58)chirp();},6500);
        }
        tone('click'); return enabled;
      } catch { return false; }
    },
  };
}
