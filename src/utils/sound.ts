// Clean romantic Web Audio chimes:
// - Instant-unlock audio engine (zero dropped/delayed first clicks)
// - Celesta/harp running step chimes, reunion glissando, and lantern touch chimes

let audioCtx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let lastStepPerfMs = 0;

function ensureAudio(): { ctx: AudioContext; bus: GainNode } | null {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const AudioContextClass =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return null;
    audioCtx = new AudioContextClass();

    const masterGain = audioCtx.createGain();
    masterGain.gain.value = isWebMuted ? 0 : currentWebVolume * 0.78;

    const warmthFilter = audioCtx.createBiquadFilter();
    warmthFilter.type = 'lowpass';
    warmthFilter.frequency.value = 3400;
    warmthFilter.Q.value = 0.5;

    const dryGain = audioCtx.createGain();
    dryGain.gain.value = 0.82;

    const delayL = audioCtx.createDelay(1.0);
    delayL.delayTime.value = 0.17;
    const delayR = audioCtx.createDelay(1.0);
    delayR.delayTime.value = 0.25;

    const feedbackL = audioCtx.createGain();
    feedbackL.gain.value = 0.28;
    const feedbackR = audioCtx.createGain();
    feedbackR.gain.value = 0.24;

    const wetFilter = audioCtx.createBiquadFilter();
    wetFilter.type = 'lowpass';
    wetFilter.frequency.value = 1850;

    const wetGain = audioCtx.createGain();
    wetGain.gain.value = 0.36;

    const merger = audioCtx.createChannelMerger(2);

    masterGain.connect(warmthFilter);
    warmthFilter.connect(dryGain);
    dryGain.connect(audioCtx.destination);

    // Cross-fed warm shimmer delay
    warmthFilter.connect(delayL);
    warmthFilter.connect(delayR);
    delayL.connect(feedbackL);
    feedbackL.connect(delayR);
    delayR.connect(feedbackR);
    feedbackR.connect(delayL);

    delayL.connect(merger, 0, 0);
    delayR.connect(merger, 0, 1);
    merger.connect(wetFilter);
    wetFilter.connect(wetGain);
    wetGain.connect(audioCtx.destination);

    masterBus = masterGain;
  }

  return masterBus ? { ctx: audioCtx, bus: masterBus } : null;
}

function withRunningAudio(fn: (ctx: AudioContext, bus: GainNode) => void): void {
  const audio = ensureAudio();
  if (!audio) return;
  const { ctx, bus } = audio;

  if (ctx.state === 'running') {
    fn(ctx, bus);
    return;
  }

  ctx
    .resume()
    .then(() => {
      if (ctx.state === 'running' && masterBus) {
        fn(ctx, masterBus);
      }
    })
    .catch(() => {
      // Ignore autoplay restriction errors
    });
}

export function primeWebAudio(): void {
  const audio = ensureAudio();
  if (!audio) return;
  if (audio.ctx.state === 'suspended') {
    audio.ctx.resume().catch(() => {});
  }
}

let currentWebVolume = 0.3;
let isWebMuted = false;

function syncBusGain(): void {
  if (!audioCtx || !masterBus) return;
  const now = audioCtx.currentTime;
  const target = isWebMuted ? 0 : Math.max(0, Math.min(1, currentWebVolume)) * 0.78;
  masterBus.gain.cancelScheduledValues(now);
  masterBus.gain.setTargetAtTime(target, now, 0.04);
}

export function setWebAudioMuted(muted: boolean): void {
  isWebMuted = muted;
  syncBusGain();
}

export function setWebAudioVolume(volume: number): void {
  currentWebVolume = Math.max(0, Math.min(1, volume));
  syncBusGain();
}

// Dreamy Fmaj9 / Lydian harp scale ascending as the couple gets closer
const ROMANTIC_SCALE = [
  349.23, // F4
  392.0,  // G4
  440.0,  // A4
  523.25, // C5
  587.33, // D5
  659.25, // E5
  783.99, // G5
  880.0,  // A5
  1046.5, // C6
];

function playHarpPluck(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  peakGain: number,
  duration: number
) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const noteGain = ctx.createGain();

  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, startTime);

  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(freq * 2, startTime);

  const overtoneGain = ctx.createGain();
  overtoneGain.gain.setValueAtTime(0.24, startTime);
  overtoneGain.gain.exponentialRampToValueAtTime(0.02, startTime + duration * 0.45);

  noteGain.gain.setValueAtTime(0.0001, startTime);
  noteGain.gain.linearRampToValueAtTime(peakGain, startTime + 0.012);
  noteGain.gain.exponentialRampToValueAtTime(peakGain * 0.36, startTime + duration * 0.25);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc1.connect(noteGain);
  osc2.connect(overtoneGain);
  overtoneGain.connect(noteGain);
  noteGain.connect(dest);

  osc1.start(startTime);
  osc2.start(startTime);
  osc1.stop(startTime + duration + 0.04);
  osc2.stop(startTime + duration + 0.04);
}

export function playStepChime(progress: number, enabled: boolean): void {
  if (!enabled) return;

  const perfNow = typeof performance !== 'undefined' ? performance.now() : Date.now();
  if (perfNow - lastStepPerfMs < 75) return;
  lastStepPerfMs = perfNow;

  withRunningAudio((ctx, bus) => {
    try {
      const now = ctx.currentTime + 0.005;
      const index = Math.min(
        ROMANTIC_SCALE.length - 1,
        Math.max(0, Math.floor(progress * ROMANTIC_SCALE.length))
      );
      const freq = ROMANTIC_SCALE[index];

      playHarpPluck(ctx, bus, freq, now, 0.082, 0.62);

      if (progress > 0.4) {
        const harmony = ROMANTIC_SCALE[Math.min(ROMANTIC_SCALE.length - 1, index + 2)];
        playHarpPluck(ctx, bus, harmony, now + 0.032, 0.034, 0.54);
      }
    } catch {
      // Ignore Web Audio policy errors
    }
  });
}

export function playReunionChord(enabled: boolean): void {
  if (!enabled) return;

  withRunningAudio((ctx, bus) => {
    const now = ctx.currentTime + 0.008;

    try {
      const glissando = [
        349.23, // F4
        440.0,  // A4
        523.25, // C5
        659.25, // E5
        783.99, // G5
        880.0,  // A5
        1046.5, // C6
        1318.5, // E6
      ];

      glissando.forEach((freq, idx) => {
        const start = now + idx * 0.075;
        const isFinale = idx >= glissando.length - 2;
        playHarpPluck(
          ctx,
          bus,
          freq,
          start,
          isFinale ? 0.052 : 0.044,
          isFinale ? 1.8 : 1.25
        );
      });
    } catch {
      // Ignore Web Audio policy errors
    }
  });
}

export function playBlessingChime(enabled: boolean): void {
  if (!enabled) return;

  withRunningAudio((ctx, bus) => {
    const now = ctx.currentTime + 0.005;
    try {
      playHarpPluck(ctx, bus, 659.25, now, 0.095, 0.95); // E5
      playHarpPluck(ctx, bus, 880.0, now + 0.065, 0.085, 1.1); // A5
      playHarpPluck(ctx, bus, 1046.5, now + 0.13, 0.09, 1.35); // C6
    } catch {
      // Ignore Web Audio policy errors
    }
  });
}

export function playWeddingBellChime(enabled: boolean): void {
  if (!enabled) return;

  withRunningAudio((ctx, bus) => {
    const now = ctx.currentTime + 0.004;
    try {
      // Crystalline wedding bell partials (F5 + C6 + A6 + C7 shimmer)
      playHarpPluck(ctx, bus, 698.46, now, 0.048, 1.35);
      playHarpPluck(ctx, bus, 1046.5, now + 0.04, 0.044, 1.5);
      playHarpPluck(ctx, bus, 1396.91, now + 0.08, 0.036, 1.65);
      playHarpPluck(ctx, bus, 1760.0, now + 0.14, 0.026, 1.5);
    } catch {
      // Ignore Web Audio policy errors
    }
  });
}

export function playRomanticSparkChime(enabled: boolean, pitchOffset = 0): void {
  if (!enabled) return;

  withRunningAudio((ctx, bus) => {
    const now = ctx.currentTime + 0.004;
    try {
      const idx = Math.abs(pitchOffset) % (ROMANTIC_SCALE.length - 2);
      const base = ROMANTIC_SCALE[idx];
      const fifth = ROMANTIC_SCALE[idx + 2];
      playHarpPluck(ctx, bus, base * 1.5, now, 0.04, 0.85);
      playHarpPluck(ctx, bus, fifth * 1.5, now + 0.065, 0.034, 1.05);
    } catch {
      // Ignore Web Audio policy errors
    }
  });
}

