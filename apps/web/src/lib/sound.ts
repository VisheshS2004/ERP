/**
 * Audio confirmation ping utility using browser Web Audio API.
 * Synthesizes a crisp, friendly chime with zero external audio assets,
 * zero latency, and 100% offline reliability.
 */

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioContextClass) return null;
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioContextClass();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {});
    }
    return sharedAudioCtx;
  } catch (err) {
    console.warn('Web Audio API not supported or permitted:', err);
    return null;
  }
}

/**
 * Plays a cheerful dual-tone ping / chime confirming that a transaction
 * has successfully saved into the database.
 */
export function playTransactionSavedPing() {
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;

    // Primary bell tone: 880 Hz (A5) ramping gently to 1046.5 Hz (C6)
    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();

    // Harmonics for a sweet, clean chime: 1760 Hz (A6)
    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();

    // Tone 1 configuration
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(880, now);
    osc1.frequency.exponentialRampToValueAtTime(1046.5, now + 0.08);

    gain1.gain.setValueAtTime(0.0001, now);
    gain1.gain.linearRampToValueAtTime(0.3, now + 0.015);
    gain1.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);

    // Tone 2 configuration (High octave sparkle)
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(1318.51, now); // E6
    osc2.frequency.exponentialRampToValueAtTime(1760, now + 0.08); // A6

    gain2.gain.setValueAtTime(0.0001, now);
    gain2.gain.linearRampToValueAtTime(0.15, now + 0.02);
    gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.35);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);

    // Start oscillators
    osc1.start(now);
    osc2.start(now);

    // Stop oscillators after decay finishes
    osc1.stop(now + 0.5);
    osc2.stop(now + 0.5);
  } catch (err) {
    console.warn('Failed to play transaction ping sound:', err);
  }
}
