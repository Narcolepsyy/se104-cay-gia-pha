/**
 * Zero-dependency Web Audio API synthesized East Asian pentatonic sound cues
 * for tactile AAA historical game feel (woodblock click, guzheng harmonic, seal thud, warning gong).
 * Gracefully silent when muted or before first user gesture.
 */

let audioCtx: AudioContext | null = null;
let enabled = true;
let lastHoverTs = 0;

function getCtx(): AudioContext | null {
  if (!enabled || typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function setGameSoundEnabled(next: boolean): void {
  enabled = next;
}

export function isGameSoundEnabled(): boolean {
  return enabled;
}

/** Crisp muted bamboo/woodblock tap for menu & tab navigation */
export function playWoodClick(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(520, now);
  osc.frequency.exponentialRampToValueAtTime(240, now + 0.045);
  gain.gain.setValueAtTime(0.065, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.055);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.06);
}

/** Whisper-soft pentatonic guzheng pluck when illuminating a bloodline plaque (throttled) */
export function playBloodlineChime(generation = 1): void {
  const nowMs = Date.now();
  if (nowMs - lastHoverTs < 120) return;
  lastHoverTs = nowMs;

  const ctx = getCtx();
  if (!ctx) return;
  // D-major pentatonic frequencies mapped by generation depth
  const scale = [293.66, 329.63, 392.0, 440.0, 523.25, 587.33];
  const freq = scale[(Math.max(1, generation) - 1) % scale.length];

  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.032, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.28);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.3);
}

/** Ceremonial seal-stamp resonance (low drum + bronze overtone) for Khởi Ấn / Save / Open Dossier */
export function playSealStamp(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Low ceremonial stamp body
  const drum = ctx.createOscillator();
  const drumGain = ctx.createGain();
  drum.type = 'sine';
  drum.frequency.setValueAtTime(145, now);
  drum.frequency.exponentialRampToValueAtTime(62, now + 0.14);
  drumGain.gain.setValueAtTime(0.11, now);
  drumGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
  drum.connect(drumGain).connect(ctx.destination);
  drum.start(now);
  drum.stop(now + 0.17);

  // Warm bronze chime harmonic
  const bell = ctx.createOscillator();
  const bellGain = ctx.createGain();
  bell.type = 'triangle';
  bell.frequency.setValueAtTime(587.33, now + 0.02);
  bellGain.gain.setValueAtTime(0.04, now + 0.02);
  bellGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.34);
  bell.connect(bellGain).connect(ctx.destination);
  bell.start(now + 0.02);
  bell.stop(now + 0.36);
}

/** Soft low bronze warning thud for rule validation rejections (QĐ1/QĐ8/QĐ11) */
export function playWarningThud(): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(165, now);
  osc.frequency.exponentialRampToValueAtTime(108, now + 0.16);
  gain.gain.setValueAtTime(0.045, now);
  gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.18);
  osc.connect(gain).connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

/** Airy silk-chime transition for Day ↔ Night realm switching */
export function playRealmShift(toLight: boolean): void {
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = toLight ? [392.0, 523.25, 659.25] : [523.25, 392.0, 293.66];
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const t = now + idx * 0.055;
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.036, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.26);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.28);
  });
}
