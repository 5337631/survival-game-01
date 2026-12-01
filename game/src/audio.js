// Sound for Emberfall Vale, synthesized live with WebAudio — no audio files.
// A chop is a short filtered thump, a pickup a bright pluck, a wolf's growl
// a low sawtooth, the campfire a looped crackle of filtered noise. The whole
// module stays silent until the player first interacts, as browsers require.

let context = null;
let muted = false;
let fireGain = null;
let fireSource = null;

/** Create (or return) the shared audio context after a user gesture. */
export function ensureAudio() {
  if (context !== null) return context;
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return null;
    context = new AudioContextClass();
  } catch {
    context = null;
  }
  return context;
}

/** Toggle the mute; returns the new muted state. */
export function toggleMute() {
  muted = !muted;
  if (context) context.suspend();
  if (!muted && context) context.resume();
  return muted;
}

export function isMuted() {
  return muted;
}

function tone(frequency, duration, type, volume, slideTo) {
  if (context === null || muted) return;
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type || 'sine';
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
    gain.gain.setValueAtTime(volume || 0.12, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration + 0.02);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

function noiseBurst(duration, volume, filterFrequency) {
  if (context === null || muted) return;
  try {
    const length = Math.max(1, Math.floor(context.sampleRate * duration));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency || 900;
    const gain = context.createGain();
    gain.gain.value = volume || 0.15;
    source.connect(filter).connect(gain).connect(context.destination);
    source.start();
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

/** Play one named cue. Unknown names do nothing. */
export function playSound(name) {
  if (context === null || muted) return;
  if (context.state === 'suspended') context.resume();
  switch (name) {
    case 'chop': noiseBurst(0.09, 0.22, 700); tone(140, 0.08, 'triangle', 0.14, 70); break;
    case 'fell': noiseBurst(0.3, 0.25, 500); tone(90, 0.35, 'triangle', 0.16, 45); break;
    case 'crack': noiseBurst(0.08, 0.2, 1800); tone(220, 0.06, 'square', 0.06, 160); break;
    case 'pickup': tone(660, 0.12, 'sine', 0.12, 990); tone(990, 0.1, 'sine', 0.07, 1320); break;
    case 'craft': tone(330, 0.12, 'triangle', 0.12, 440); tone(440, 0.16, 'triangle', 0.1, 660); break;
    case 'eat': tone(520, 0.09, 'sine', 0.1, 700); tone(700, 0.08, 'sine', 0.08, 880); break;
    case 'hurt': tone(180, 0.22, 'sawtooth', 0.12, 90); break;
    case 'thud': tone(110, 0.12, 'triangle', 0.14, 60); break;
    case 'swish': noiseBurst(0.12, 0.08, 2400); break;
    case 'howl': tone(320, 0.7, 'sawtooth', 0.07, 520); tone(520, 0.5, 'sine', 0.05, 380); break;
    case 'growl': tone(75, 0.6, 'sawtooth', 0.09, 55); tone(110, 0.5, 'sawtooth', 0.05, 80); break;
    case 'dawn': tone(392, 0.3, 'sine', 0.09, 523); tone(523, 0.4, 'sine', 0.08, 659); break;
    case 'night': tone(220, 0.5, 'sine', 0.08, 165); break;
    case 'gameover': tone(330, 0.4, 'triangle', 0.1, 220); tone(220, 0.6, 'triangle', 0.1, 147); break;
    default: break;
  }
}

/** Start the campfire crackle loop; call every frame, it no-ops when running. */
export function startFireCrackle() {
  if (context === null || muted || fireSource !== null) return;
  try {
    const length = context.sampleRate * 2;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i += 1) {
      last = (last + (Math.random() * 2 - 1) * 0.02) * 0.998;
      data[i] = last * 3;
    }
    fireSource = context.createBufferSource();
    fireSource.buffer = buffer;
    fireSource.loop = true;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    fireGain = context.createGain();
    fireGain.gain.value = 0;
    fireSource.connect(filter).connect(fireGain).connect(context.destination);
    fireSource.start();
  } catch {
    fireSource = null;
  }
}

/** Set the crackle volume by how close the forager stands to a fire (0..1). */
export function setFireCrackle(level) {
  if (fireGain === null || context === null) return;
  fireGain.gain.setTargetAtTime(muted ? 0 : level * 0.12, context.currentTime, 0.2);
}

/** A daytime bird chirp: two quick rising notes, only while the sun is up. */
export function playBirdsong() {
  if (context === null || muted) return;
  const base = 1800 + Math.random() * 900;
  tone(base, 0.09, 'sine', 0.045, base * 1.3);
  setTimeout(() => tone(base * 1.15, 0.08, 'sine', 0.035, base * 1.4), 120);
}
