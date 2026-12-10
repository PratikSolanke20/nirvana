import { AlertKind } from '../types';

let sharedAudioCtx: AudioContext | null = null;
let isMuted = false;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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

/**
 * Warm, soft boutique-cafe marimba bell (fundamental + subtle octave only,
 * 24ms smooth attack, no harsh high overtones).
 */
function strikeSoftChime(
  ctx: AudioContext,
  startOffset: number,
  baseFreq: number,
  durationSec: number,
  peakGain = 0.28
) {
  const now = ctx.currentTime + startOffset;
  const partials = [
    { mult: 1.0, amp: 0.84, decay: durationSec },
    { mult: 2.0, amp: 0.16, decay: durationSec * 0.65 },
  ];

  for (const partial of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(baseFreq * partial.mult, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain * partial.amp, now + 0.024);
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
      navigator.vibrate([140, 85, 190]);
    } else if (kind === 'waiter') {
      navigator.vibrate([120, 80, 150]);
    } else {
      navigator.vibrate([100, 70, 120]);
    }
  } catch {
    // Ignore vibration denial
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
      // Pleasant warm two-note boutique chime: C5 -> G5
      strikeSoftChime(ctx, 0.0, 523.25, 0.95, 0.30);
      strikeSoftChime(ctx, 0.22, 783.99, 1.35, 0.34);
    } else if (kind === 'waiter') {
      // Gentle crisp double fifth: E5 -> B5
      strikeSoftChime(ctx, 0.0, 659.25, 0.75, 0.26);
      strikeSoftChime(ctx, 0.2, 987.77, 1.15, 0.28);
    } else {
      // Soft sparkling chime: D5 -> A5
      strikeSoftChime(ctx, 0.0, 587.33, 0.75, 0.24);
      strikeSoftChime(ctx, 0.2, 880.0, 1.1, 0.26);
    }
    return true;
  } catch {
    return false;
  }
}
