// Provides synthesized game sounds and a suspendable ember ambience bed.
let activeAudio = null;

// Starts the active audio bed after a user gesture.
export function bedStart() { activeAudio?.bedStart(); }
// Stops the active audio bed when play pauses or ends.
export function bedStop() { activeAudio?.bedStop(); }

// Creates the sound effects and audio lifecycle controls for one page.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;
  let bed = null;

  function unlock() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return context;
    }
    const AudioContextClass = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!AudioContextClass) return null;
    try {
      context = new AudioContextClass();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      if (context.state === 'suspended') context.resume().catch(() => {});
    } catch (_) {
      context = null;
      master = null;
    }
    return context;
  }

  function setMuted(value) {
    muted = Boolean(value);
    if (master && context) master.gain.setTargetAtTime(muted ? 0 : 0.5, context.currentTime, 0.015);
  }

  function suspend() {
    if (context?.state === 'running') context.suspend().catch(() => {});
  }

  function isMuted() {
    return muted;
  }

  function bedStart() {
    if (!context || !master || bed) return;
    const drone = context.createOscillator();
    const tremolo = context.createOscillator();
    const depth = context.createGain();
    const volume = context.createGain();
    const fade = context.createGain();
    const now = context.currentTime;
    drone.type = 'sine';
    drone.frequency.value = 55;
    tremolo.type = 'sine';
    tremolo.frequency.value = 0.16;
    depth.gain.value = 0.018;
    volume.gain.value = 0.05;
    fade.gain.setValueAtTime(0, now);
    fade.gain.linearRampToValueAtTime(1, now + 0.3);
    tremolo.connect(depth).connect(volume.gain);
    drone.connect(volume).connect(fade).connect(master);
    drone.onended = () => {
      for (const node of [drone, tremolo, depth, volume, fade]) node.disconnect();
    };
    bed = { drone, tremolo, fade };
    drone.start(now);
    tremolo.start(now);
  }

  function bedStop() {
    if (!context || !bed) return;
    const { drone, tremolo, fade } = bed;
    const now = context.currentTime;
    bed = null;
    fade.gain.cancelScheduledValues(now);
    fade.gain.setTargetAtTime(0, now, 0.025);
    drone.stop(now + 0.15);
    tremolo.stop(now + 0.15);
  }

  function tone(type, from, to, duration, volume = 0.2, delay = 0, attack = 0.005) {
    if (!context || !master) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + duration);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  function noise(duration = 0.1, volume = 0.12, delay = 0, filterFrequency = 1800) {
    if (!context || !master) return;
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < data.length; index += 1) {
      data[index] = (Math.random() * 2 - 1) * (1 - index / data.length);
    }
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const start = context.currentTime + delay;
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.buffer = buffer;
    source.connect(filter).connect(gain).connect(master);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  function shoot() { if (!context) return; tone('square', 880, 320, 0.105, 0.16); }
  function hit() { if (!context) return; tone('triangle', 220, 130, 0.075, 0.12); noise(0.045, 0.045, 0, 2800); }
  function boom() {
    if (!context) return;
    tone('sine', 160, 40, 0.48, 0.28);
    noise(0.42, 0.18, 0.01, 900);
  }
  function lightKill() {
    if (!context) return;
    tone('triangle', 510, 250, 0.16, 0.13);
    noise(0.065, 0.055, 0, 2400);
  }
  function armorCrack() {
    if (!context) return;
    tone('sawtooth', 190, 58, 0.3, 0.2);
    tone('triangle', 460, 105, 0.19, 0.12, 0.015);
    noise(0.22, 0.14, 0, 1050);
  }
  function breach() {
    if (!context) return;
    tone('sawtooth', 220, 220, 0.34, 0.14);
    tone('sawtooth', 174, 174, 0.34, 0.13, 0.18);
  }
  function spark() {
    if (!context) return;
    tone('sine', 440, 520, 0.12, 0.11, 0);
    tone('sine', 554, 660, 0.12, 0.11, 0.075);
    tone('sine', 659, 784, 0.15, 0.11, 0.15);
  }
  function overheat() {
    if (!context) return;
    noise(0.22, 0.11, 0, 1200);
    tone('sawtooth', 420, 125, 0.24, 0.08);
  }
  function wave() {
    if (!context) return;
    tone('sine', 262, 262, 0.32, 0.12, 0);
    tone('sine', 330, 330, 0.32, 0.11, 0.1);
    tone('sine', 392, 392, 0.42, 0.11, 0.2);
  }
  function over() {
    if (!context) return;
    tone('sine', 392, 196, 0.9, 0.17, 0);
    tone('triangle', 294, 147, 1.05, 0.12, 0.28);
  }
  function ui() { if (!context) return; tone('square', 660, 660, 0.06, 0.08); }

  const audio = { unlock, suspend, setMuted, isMuted, bedStart, bedStop, shoot, hit, boom, lightKill, armorCrack, breach, spark, overheat, wave, over, ui };
  activeAudio = audio;
  return audio;
}
