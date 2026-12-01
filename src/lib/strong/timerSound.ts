import { sound } from "@/lib/sound";

function getAudioCtx(): AudioContext | null {
  if (typeof window === "undefined" || !sound.isEnabled()) return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  const win = window as unknown as { __strongAudioCtx?: AudioContext };
  if (!win.__strongAudioCtx) {
    win.__strongAudioCtx = new AudioCtx();
  }
  if (win.__strongAudioCtx.state === "suspended") {
    void win.__strongAudioCtx.resume();
  }
  return win.__strongAudioCtx;
}

export const gymSound = {
  /** Short crisp countdown tick for 3, 2, 1 */
  countdownTick() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, t);
    gain.gain.setValueAtTime(0.18, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);
  },

  /** Bright double bell for Work / Set Start / Rest Complete */
  bellGo() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [880, 1174.66].forEach((freq, idx) => {
      const start = t + idx * 0.08;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.24, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  },

  /** Warm descending tone when entering Rest */
  restBell() {
    const ctx = getAudioCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [659.25, 523.25].forEach((freq, idx) => {
      const start = t + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.2, start);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.27);
    });
  },
};
