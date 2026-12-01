// Procedural WebAudio SFX, no files.
export function createAudio() {
  let ctx = null;
  function ensure() {
    if (ctx === null) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
    }
    if (ctx && ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  function tone(freq, dur, type, gain, slide) {
    const c = ensure();
    if (!c) return;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, c.currentTime);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), c.currentTime + dur);
    g.gain.setValueAtTime(gain || 0.08, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start();
    o.stop(c.currentTime + dur);
  }
  function noise(dur, gain) {
    const c = ensure();
    if (!c) return;
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource();
    const g = c.createGain();
    s.buffer = buf;
    g.gain.value = gain || 0.12;
    s.connect(g).connect(c.destination);
    s.start();
  }
  return {
    chop() { tone(220, 0.08, 'square', 0.06, 0.6); },
    pickup() { tone(660, 0.1, 'triangle', 0.07, 1.4); },
    hurt() { tone(120, 0.25, 'sawtooth', 0.12, 0.5); noise(0.15, 0.08); },
    attack() { tone(300, 0.07, 'square', 0.05, 0.7); },
    craft() { tone(520, 0.12, 'triangle', 0.07, 1.2); },
    night() { tone(90, 0.6, 'sawtooth', 0.09, 0.8); },
    place() { tone(180, 0.1, 'square', 0.06, 1.1); },
    eat() { tone(440, 0.08, 'triangle', 0.06, 1.3); },
  };
}