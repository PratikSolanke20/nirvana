const ADMIN_BELL_ENABLED_KEY = 'nirvana_admin_bell_enabled_v1';

let adminAudioCtx: AudioContext | null = null;

function getAudioCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!adminAudioCtx) {
    adminAudioCtx = new Ctx();
  }
  return adminAudioCtx;
}

export function isAdminBellEnabled(): boolean {
  try {
    const raw = localStorage.getItem(ADMIN_BELL_ENABLED_KEY);
    return raw === null ? true : raw === 'true';
  } catch {
    return true;
  }
}

export function setAdminBellEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(ADMIN_BELL_ENABLED_KEY, String(enabled));
  } catch {
    // Ignore storage error
  }
}

export async function unlockAdminAudio(): Promise<boolean> {
  const ctx = getAudioCtx();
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
    osc.stop(ctx.currentTime + 0.02);
    return true;
  } catch {
    return false;
  }
}

function strikeGentleNote(
  ctx: AudioContext,
  offsetSec: number,
  freq: number,
  durSec: number,
  peakGain = 0.24
) {
  const now = ctx.currentTime + offsetSec;
  const partials = [
    { mult: 1.0, amp: 0.85, decay: durSec },
    { mult: 2.0, amp: 0.15, decay: durSec * 0.65 },
  ];
  for (const p of partials) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * p.mult, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peakGain * p.amp, now + 0.024);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + p.decay);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + p.decay + 0.04);
  }
}

export type AdminBellKind = 'order' | 'water' | 'waiter';

export async function ringAdminBell(
  kind: AdminBellKind = 'order',
  forcePlay = false
): Promise<boolean> {
  if (!forcePlay && !isAdminBellEnabled()) return false;
  const ctx = getAudioCtx();
  if (!ctx) return false;
  try {
    if (ctx.state === 'suspended') {
      await ctx.resume();
    }
    if (kind === 'order') {
      // Warm pleasant two-note chime: C5 -> G5
      strikeGentleNote(ctx, 0.0, 523.25, 0.85, 0.24);
      strikeGentleNote(ctx, 0.2, 783.99, 1.2, 0.27);
    } else if (kind === 'waiter') {
      // Clean fifth chime: E5 -> B5
      strikeGentleNote(ctx, 0.0, 659.25, 0.7, 0.21);
      strikeGentleNote(ctx, 0.18, 987.77, 1.05, 0.23);
    } else {
      // Soft water drop chime: D5 -> A5
      strikeGentleNote(ctx, 0.0, 587.33, 0.7, 0.20);
      strikeGentleNote(ctx, 0.18, 880.0, 1.0, 0.22);
    }
    return true;
  } catch {
    return false;
  }
}
