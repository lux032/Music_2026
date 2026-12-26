import type { CircadianDayRecord } from '../types/wrapped';
import type { HarmonicAudioEngine } from './contracts';

type Cue = 'detent' | 'overtake' | 'ink' | 'switch';
const pentatonic = [0, 2, 4, 7, 9];
const clamp = (value: number, max = 1) => Math.max(0, Math.min(max, value || 0));

function pitch(hour: number, date: string) {
  let hash = 0;
  for (const c of date) hash = (Math.imul(hash, 31) + c.charCodeAt(0)) >>> 0;
  const degree = Math.floor(hour / 3) + hash % pentatonic.length;
  const interval = pentatonic[degree % 5] + 12 * Math.floor(degree / 5);
  return 82.407 * 2 ** (interval / 12);
}

function makeOutput(ctx: AudioContext) {
  const master = ctx.createGain();
  master.gain.value = 0;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -10;
  limiter.knee.value = 3;
  limiter.ratio.value = 20;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.12;
  // Bound even the first transient before the compressor's attack completes.
  const ceiling = ctx.createWaveShaper();
  ceiling.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.9 * Math.tanh(i / 512 - 1));
  master.connect(limiter).connect(ceiling).connect(ctx.destination);

  const noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.035), ctx.sampleRate);
  const samples = noise.getChannelData(0);
  let seed = 32;
  for (let i = 0; i < samples.length; i++) {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    samples[i] = seed / 2147483648 - 1;
  }
  return { ctx, master, noise };
}

type Output = ReturnType<typeof makeOutput>;

class HarmonicSynth implements HarmonicAudioEngine {
  private output?: Output;
  private enabled = false;
  private generation = 0;
  private suspendTimer?: ReturnType<typeof setTimeout>;
  private cancelSweep?: () => void;
  private voices = new Map<AudioScheduledSourceNode, { gain: GainNode; sweep: boolean }>();

  isEnabled() {
    return this.enabled && this.output?.ctx.state === 'running';
  }

  private fade({ ctx, master }: Output, target: number) {
    const now = ctx.currentTime;
    const level = master.gain.value;
    master.gain.cancelScheduledValues(now);
    master.gain.setValueAtTime(level, now);
    master.gain.linearRampToValueAtTime(target, now + 0.035);
  }

  private visibility = () => {
    if (document.hidden) void this.setEnabled(false);
  };

  async setEnabled(enabled: boolean): Promise<boolean> {
    if (!enabled) {
      this.enabled = false;
      this.generation++;
      this.stopAll();
      const out = this.output;
      clearTimeout(this.suspendTimer);
      if (out && out.ctx.state !== 'closed') {
        this.fade(out, 0);
        this.suspendTimer = setTimeout(() => {
          void out.ctx.suspend().catch(() => {});
        }, 55);
      }
      return false;
    }
    if (this.isEnabled()) return true;
    if (typeof window === 'undefined' || document.hidden || window.navigator.userActivation?.isActive === false) {
      return false;
    }
    const Context = window.AudioContext ??
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return false;

    const generation = ++this.generation;
    clearTimeout(this.suspendTimer);
    let ctx: AudioContext | undefined;
    try {
      if (!this.output || this.output.ctx.state === 'closed') {
        ctx = new Context();
        this.output = makeOutput(ctx);
        document.addEventListener('visibilitychange', this.visibility);
      }
      const out = this.output;
      if (out.ctx.state !== 'running') await out.ctx.resume();
      if (generation !== this.generation) return false;
      this.enabled = out.ctx.state === 'running';
      if (this.enabled) this.fade(out, 0.64);
      return this.enabled;
    } catch {
      if (generation === this.generation) {
        if (ctx && !this.output) void ctx.close().catch(() => {});
        this.dispose();
      }
      return false;
    }
  }

  private voice(out: Output, source: AudioScheduledSourceNode, start: number, duration: number,
    level: number, sweep: boolean, pan?: number, filter?: BiquadFilterNode) {
    const { ctx, master } = out;
    const gain = ctx.createGain();
    const end = start + duration;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + Math.min(duration * 0.06, 0.014));
    gain.gain.exponentialRampToValueAtTime(0.00001, end);
    if (filter) source.connect(filter).connect(gain);
    else source.connect(gain);
    const stereo = pan !== undefined && ctx.createStereoPanner?.();
    if (stereo) {
      stereo.pan.value = pan!;
      gain.connect(stereo).connect(master);
    } else gain.connect(master);
    this.voices.set(source, { gain, sweep });
    source.onended = () => {
      this.voices.delete(source);
      source.disconnect();
      filter?.disconnect();
      gain.disconnect();
      if (stereo) stereo.disconnect();
    };
    source.start(start);
    source.stop(end);
  }

  private release(sweepOnly: boolean) {
    for (const [source, voice] of this.voices) {
      if (sweepOnly && !voice.sweep) continue;
      const now = source.context.currentTime;
      const level = voice.gain.gain;
      const current = level.value;
      level.cancelScheduledValues(now);
      level.setValueAtTime(current, now);
      level.linearRampToValueAtTime(0, now + 0.014);
      source.stop(now + 0.016);
      this.voices.delete(source);
    }
  }

  private harmonic(hour: number, listens: number, max: number, date: string, sweep: boolean) {
    const out = this.output;
    if (!out || !this.isEnabled() || !(listens > 0)) return;
    const h = clamp(hour, 23);
    const root = pitch(h, date);
    const energy = clamp(Math.log1p(listens) / Math.log1p(Math.max(1, max)));
    // Anchor the two listening peaks at 09:00 and 18:00.
    const pan = 1.3 * clamp((h - 9) / 9) - 0.65;
    const now = out.ctx.currentTime;
    const levels = [0.16, 0.085 * energy, 0.06 * energy];
    levels.forEach((level, i) => {
      const osc = out.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = root * (i + 2);
      this.voice(out, osc, now, sweep ? 0.48 : 0.86, level * (sweep ? 0.55 : 1), sweep, pan);
    });
  }

  playHourHarmonic(hour: number, listens: number, maxListens: number, dateSeed = '') {
    this.harmonic(hour, listens, maxListens, dateSeed, false);
  }

  private pulse(kind: Cue, sweep: boolean) {
    const out = this.output;
    if (!out || !this.isEnabled()) return;
    const { ctx, noise } = out;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = { detent: 1450, overtake: 3400, ink: 450, switch: 2450 }[kind];
    filter.Q.value = kind === 'ink' ? 4 : 1.2;
    this.voice(out, source, now, 0.035, sweep ? 0.045 : 0.14, sweep, undefined, filter);
    if (sweep || kind === 'detent') return;
    const tones = kind === 'overtake' ? [660, 990] : kind === 'ink' ? [245] : [1840];
    tones.forEach((hz, i) => {
      const start = now + i * 0.076;
      const bell = ctx.createOscillator();
      bell.frequency.setValueAtTime(hz, start);
      if (kind === 'ink') bell.frequency.exponentialRampToValueAtTime(405, start + 0.08);
      this.voice(out, bell, start, kind === 'switch' ? 0.035 : 0.32,
        kind === 'switch' ? 0.032 : 0.093, false);
    });
  }

  playTactileTick(kind: Cue = 'detent') {
    this.pulse(kind, false);
  }

  playDaySweep(day: CircadianDayRecord, onHour?: (hour: number) => void) {
    this.cancelSweep?.();
    const max = Math.max(1, ...day.hours);
    let timer: ReturnType<typeof setTimeout>;
    let hour = 0;
    const cancel = () => {
      if (this.cancelSweep !== cancel) return;
      clearTimeout(timer);
      this.cancelSweep = undefined;
      this.release(true);
    };
    const step = () => {
      this.pulse('detent', true);
      this.harmonic(hour, day.hours[hour], max, day.date, true);
      onHour?.(hour);
      if (this.cancelSweep !== cancel) return;
      if (++hour < 24) timer = setTimeout(step, 155);
      else timer = setTimeout(cancel, 500);
    };
    this.cancelSweep = cancel;
    step();
    return cancel;
  }

  stopAll() {
    this.cancelSweep?.();
    this.release(false);
  }

  dispose() {
    this.generation++;
    this.enabled = false;
    clearTimeout(this.suspendTimer);
    this.stopAll();
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.visibility);
    const ctx = this.output?.ctx;
    this.output = undefined;
    if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => {});
  }
}

export const audioSynth: HarmonicAudioEngine = new HarmonicSynth();
