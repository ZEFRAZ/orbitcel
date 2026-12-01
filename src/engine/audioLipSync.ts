import { AudioLipSyncEnvelope, LipSyncVisemeId } from '../types/workbench';

/**
 * Decodes an uploaded WAV/MP3/OGG/M4A file in Web Audio and precomputes a compact
 * 60Hz RMS amplitude + zero-crossing rate envelope for deterministic frame-accurate
 * 2D Lip-Sync during both real-time playback AND offline PNG/Sprite/Video exports.
 */
export async function analyzeAudioForLipSync(file: File): Promise<AudioLipSyncEnvelope> {
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const arr = await file.arrayBuffer();
    const audioBuf = await ctx.decodeAudioData(arr);
    const sampleRateHz = 60;
    const durationSec = Math.max(0.05, audioBuf.duration);
    const totalBins = Math.max(1, Math.ceil(durationSec * sampleRateHz));
    const channel = audioBuf.getChannelData(0);
    const sr = audioBuf.sampleRate;
    const winSamples = Math.max(64, Math.floor(sr / sampleRateHz));

    const rms: number[] = [];
    const zeroCross: number[] = [];
    let peakRms = 0.001;

    for (let b = 0; b < totalBins; b++) {
      const start = Math.floor((b / sampleRateHz) * sr);
      const end = Math.min(channel.length, start + winSamples);
      let sumSq = 0;
      let zc = 0;
      let prev = channel[start] ?? 0;
      const count = Math.max(1, end - start);
      for (let i = start; i < end; i++) {
        const s = channel[i];
        sumSq += s * s;
        if ((s >= 0 && prev < 0) || (s < 0 && prev >= 0)) zc++;
        prev = s;
      }
      const r = Math.sqrt(sumSq / count);
      if (r > peakRms) peakRms = r;
      rms.push(r);
      zeroCross.push(zc / count);
    }

    // Normalize RMS smoothly against peak speech energy
    const normRms = rms.map((v) => Math.min(1, v / Math.max(0.04, peakRms * 0.85)));

    return {
      fileName: file.name,
      durationSec,
      sampleRateHz,
      rms: normRms,
      zeroCross,
    };
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Samples talk amplitude & mouth viseme shape deterministically at any time offset!
 */
export function sampleLipSyncAtTime(
  envelope: AudioLipSyncEnvelope | null,
  timeSec: number
): { talkAmount: number; viseme: LipSyncVisemeId } {
  if (!envelope || envelope.rms.length === 0) {
    return { talkAmount: 0, viseme: 'closed' };
  }
  const t = ((timeSec % envelope.durationSec) + envelope.durationSec) % envelope.durationSec;
  const idx = Math.min(envelope.rms.length - 1, Math.max(0, Math.round(t * envelope.sampleRateHz + 1e-6)));
  const r = envelope.rms[idx];
  const zc = envelope.zeroCross[idx] ?? 0;

  if (r < 0.08) {
    return { talkAmount: 0, viseme: 'closed' };
  }
  if (r > 0.68) {
    return { talkAmount: r, viseme: 'shout' };
  }
  if (zc > 0.14 && r < 0.42) {
    return { talkAmount: r, viseme: 'flat' };
  }
  if (zc > 0.09) {
    return { talkAmount: r, viseme: 'smile' };
  }
  return { talkAmount: r, viseme: 'open-o' };
}
