// Procedural WebAudio: every sound is synthesized, nothing is loaded. The
// context wakes on the first player input, as browsers require.

export function createAudio() {
  let ctx = null;
  let master = null;

  function wake() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.16;
      master.connect(ctx.destination);
    } catch {
      ctx = null;
    }
  }

  function tone(freq, seconds, type = 'sine', slideTo = null, gain = 1) {
    if (!ctx || !master) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + seconds);
    env.gain.setValueAtTime(gain, t);
    env.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(env);
    env.connect(master);
    osc.start(t);
    osc.stop(t + seconds + 0.02);
  }

  function scan() {
    tone(880, 0.5, 'sine', 1320, 0.7);
    tone(1760, 0.35, 'triangle', 1760, 0.3);
  }

  function land() {
    tone(196, 0.4, 'triangle', 98, 0.9);
    tone(392, 0.25, 'sine', 392, 0.4);
  }

  function pickup() {
    tone(660, 0.12, 'square', 660, 0.35);
    tone(990, 0.18, 'square', 990, 0.3);
  }

  function alarm() {
    tone(440, 0.16, 'sawtooth', 415, 0.5);
    tone(440, 0.16, 'sawtooth', 415, 0.5);
  }

  function fanfare() {
    tone(523, 0.3, 'triangle', 523, 0.6);
    tone(659, 0.3, 'triangle', 659, 0.6);
    tone(784, 0.5, 'triangle', 784, 0.7);
  }

  function dock() {
    tone(330, 0.3, 'sine', 330, 0.5);
    tone(495, 0.4, 'sine', 495, 0.5);
  }

  // Boost ignition: a short rising whoosh so the speed gear is heard, not
  // just seen. Throttled by the caller to once per boost press.
  function boost() {
    tone(180, 0.28, 'sawtooth', 520, 0.32);
    tone(360, 0.22, 'triangle', 720, 0.22);
  }

  // Low-fuel / low-hull warning: two soft beeps, distinct from the hazard
  // alarm so the pilot learns which gauge is crying.
  function warning() {
    tone(740, 0.12, 'sine', 740, 0.45);
    tone(740, 0.12, 'sine', 740, 0.45);
  }

  // Relic signature: a bright four-note arpeggio that stands apart from the
  // generic charter fanfare.
  function relic() {
    tone(880, 0.22, 'triangle', 880, 0.55);
    tone(1108, 0.22, 'triangle', 1108, 0.55);
    tone(1318, 0.3, 'triangle', 1318, 0.6);
    tone(1760, 0.45, 'sine', 1760, 0.5);
  }

  function upgrade() {
    tone(587, 0.18, 'square', 587, 0.3);
    tone(880, 0.28, 'square', 880, 0.3);
  }

  // Salvage strip: a metallic clank-and-chime as the wreck gives up its cargo.
  function salvage() {
    tone(392, 0.14, 'square', 392, 0.35);
    tone(587, 0.16, 'triangle', 587, 0.4);
    tone(1046, 0.3, 'sine', 1046, 0.35);
  }

  // Deep-space event alert: two urgent descending blips, distinct from the
  // hazard alarm so the pilot checks the banner, not the hull gauge.
  function event() {
    tone(988, 0.14, 'triangle', 988, 0.5);
    tone(659, 0.22, 'triangle', 659, 0.5);
  }

  // Atmosphere skim: a soft rising hiss-tone while hydrogen scoops in.
  function skim() {
    tone(300, 0.35, 'sawtooth', 640, 0.16);
    tone(600, 0.3, 'sine', 900, 0.14);
  }

  return { wake, scan, land, pickup, alarm, fanfare, dock, boost, warning, relic, upgrade, salvage, event, skim };
}
