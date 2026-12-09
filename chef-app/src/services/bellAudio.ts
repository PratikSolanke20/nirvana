import { AlertKind } from '../types';

let sharedAudioCtx: AudioContext | null = null;
let isMuted = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new Ctx();
  }
  return sharedAudioCtx;
}

export async function unlockKitchenAudio(): Promise<boolean> {
  const ctx = getAudioContext();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    // Silent warm-up pulse so mobile browsers lock in audio permission on tap
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.03);
    return true;
  } catch {
    return false;
  }
}

export function setBellMuted(muted: boolean) {
  isMuted = muted;
}

export function getBellMuted(): boolean {
  return isMuted;
}

function strikeBrassBell(
  ctx: AudioContext,
  startOffset: number,
  baseFreq: number,
  durationSec: number,
  peakGain = 0.5
) {
  const now = ctx.currentTime + startOffset;
  // Harmonic ratios modeled after a bright kitchen counter pass bell
  const partials = [
    { mult: 1.0, amp: 1.0, decay: durationSec },
    { mult: 2.0, amp: 0.45, decay: durationSec * 0.72 },
    { mult: 2.98, amp: 0.28, decay: durationSec * 0.5 },
    { mult: 4.15, amp: 0.14, decay: durationSec * 0.32 },
  ];

  for (const partial of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * partial.mult, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain * partial.amp, now + 0.009);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + partial.decay);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + partial.decay + 0.04);
  }
}

export function triggerHapticAlert(kind: AlertKind) {
  if (typeof navigator === 'undefined' || !('vibrate' in navigator)) return;
  try {
    if (kind === 'order') {
      navigator.vibrate([240, 110, 320, 120, 420]);
    } else if (kind === 'waiter') {
      navigator.vibrate([180, 90, 180, 90, 360]);
    } else {
      navigator.vibrate([160, 100, 220]);
    }
  } catch {
    // Ignore vibration denial on unsupported devices
  }
}

export async function ringKitchenBell(kind: AlertKind = 'order'): Promise<boolean> {
  triggerHapticAlert(kind);
  if (isMuted) return false;

  const ctx = getAudioContext();
  if (!ctx) return false;

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }

    if (kind === 'order') {
      // Classic bright 3-strike restaurant service bell ("DING! ... DING-DONG!")
      strikeBrassBell(ctx, 0.0, 1174.66, 1.0, 0.55); // D6
      strikeBrassBell(ctx, 0.24, 1479.98, 1.15, 0.6); // F#6
      strikeBrassBell(ctx, 0.52, 1760.0, 1.45, 0.58); // A6
    } else if (kind === 'waiter') {
      // Urgent crisp triple-chime
      strikeBrassBell(ctx, 0.0, 1318.51, 0.65, 0.5);
      strikeBrassBell(ctx, 0.18, 1318.51, 0.65, 0.52);
      strikeBrassBell(ctx, 0.36, 1567.98, 1.1, 0.56);
    } else {
      // Sparkling two-note water chime
      strikeBrassBell(ctx, 0.0, 1046.5, 0.8, 0.45);
      strikeBrassBell(ctx, 0.2, 1567.98, 1.1, 0.48);
    }
    return true;
  } catch {
    return false;
  }
}
