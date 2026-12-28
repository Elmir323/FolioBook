// Short, offline foley. Reuse a single noise source and audio context.
let context, paper;
export function bookSound(action) {
  try {
    if (localStorage.getItem('book-sounds') === 'off') return;
    if (!context) {
      context = new AudioContext();
      paper = context.createBuffer(
        1,
        Math.ceil(context.sampleRate * 0.65),
        context.sampleRate,
      );
      const samples = paper.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = Math.random() * 2 - 1;
    }
    if (context.state === 'suspended') context.resume();
    const t = context.currentTime;
    function brush(delay, duration, from, to, volume) {
      const noise = context.createBufferSource(),
        filter = context.createBiquadFilter(),
        g = context.createGain();
      const start = t + delay;
      noise.buffer = paper;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(from, start);
      filter.frequency.exponentialRampToValueAtTime(to, start + duration);
      filter.Q.value = 0.85;
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(volume, start + duration * 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      noise.connect(filter).connect(g).connect(context.destination);
      noise.start(start, Math.random() * 0.12, duration);
    }
    if (action === 'open') {
      brush(0, 0.28, 730, 4800, 0.35);
      brush(0.07, 0.34, 4500, 710, 0.28);
      brush(0.16, 0.19, 2700, 480, 0.18);
    } else {
      brush(0, 0.13, 1800, 460, 0.18);
      brush(0.067, 0.12, 800, 260, 0.38);
      for (const f of [147, 231, 379]) {
        const osc = context.createOscillator(),
          gain = context.createGain();
        osc.frequency.setValueAtTime(f, t + 0.065);
        osc.frequency.exponentialRampToValueAtTime(f * 0.78, t + 0.16);
        gain.gain.setValueAtTime(0.08, t + 0.065);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);
        osc.connect(gain).connect(context.destination);
        osc.start(t + 0.065);
        osc.stop(t + 0.25);
      }
    }
  } catch {
    /* Silent mode must never interrupt a book action. */
  }
}
