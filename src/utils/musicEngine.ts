/**
 * محرك موسيقى توليدي (Web Audio) بدون أي ملفات خارجية:
 *  - energetic: إيقاع 124 BPM (كيك + كلاب + هاي هات + باص + ستاب)
 *  - corporate: هادئ 96 BPM (بيد + أرابيج بيانو ناعم)
 *  - cinematic: 70 BPM (درون + نبضات + ضربات تيمباني + رايزر)
 *  - arabic: 100 BPM بسلم الحجاز على الرّي + دربوكة (مقسوم) + عود تقاسيم + درون
 * يعمل على AudioContext أو OfflineAudioContext (للاختبار).
 */

export type MusicStyle = 'energetic' | 'corporate' | 'cinematic' | 'arabic' | 'none';

export interface MusicOptions {
  style: MusicStyle;
  totalSec: number;
  /** مستوى عام 0..1 (استعمل ~0.3 مع التعليق الصوتي و~0.8 بدونه) */
  gain: number;
  /** لحظات انتقال المشاهد (ثوانٍ): نضيف عندها Whoosh */
  hits?: number[];
  seed?: number;
}

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

type Ctx = BaseAudioContext;

function makeNoise(ctx: Ctx, sec = 2): AudioBuffer {
  const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * sec), ctx.sampleRate);
  const d = buf.getChannelData(0);
  const r = mulberry32(12345);
  for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
  return buf;
}

export function scheduleMusic(ctx: Ctx, destination: AudioNode, o: MusicOptions): void {
  if (o.style === 'none' || o.gain <= 0.001) return;
  const rnd = mulberry32(o.seed ?? 20260101);
  const t0 = ctx.currentTime + 0.05;
  const total = Math.max(2, o.totalSec);
  const noise = makeNoise(ctx, 2);

  // سلسلة الماستر: ضاغط لطيف + فيد آوت أخير
  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, t0);
  master.gain.linearRampToValueAtTime(o.gain, t0 + 0.6);
  master.gain.setValueAtTime(o.gain, t0 + total - 1.4);
  master.gain.linearRampToValueAtTime(0.0001, t0 + total);
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 3.5;
  comp.attack.value = 0.005;
  comp.release.value = 0.18;
  master.connect(comp);
  comp.connect(destination);

  const env = (g: GainNode, t: number, peak: number, attack: number, decay: number) => {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  };

  const kick = (t: number, vel = 1, deep = false) => {
    const o1 = ctx.createOscillator();
    const g = ctx.createGain();
    o1.type = 'sine';
    o1.frequency.setValueAtTime(deep ? 110 : 155, t);
    o1.frequency.exponentialRampToValueAtTime(deep ? 38 : 46, t + (deep ? 0.35 : 0.13));
    env(g, t, 0.95 * vel, 0.004, deep ? 0.7 : 0.32);
    o1.connect(g);
    g.connect(master);
    o1.start(t);
    o1.stop(t + (deep ? 0.8 : 0.4));
  };

  const noiseHit = (t: number, type: BiquadFilterType, freq: number, q: number, peak: number, decay: number) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = ctx.createGain();
    env(g, t, peak, 0.002, decay);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start(t, rnd() * 1.5);
    s.stop(t + decay + 0.05);
  };

  const clap = (t: number, vel = 1) => {
    noiseHit(t, 'bandpass', 1700, 0.9, 0.5 * vel, 0.16);
    noiseHit(t + 0.012, 'bandpass', 1500, 0.9, 0.35 * vel, 0.12);
  };
  const hat = (t: number, open = false, vel = 1) => noiseHit(t, 'highpass', 7500, 0.7, 0.16 * vel, open ? 0.2 : 0.045);

  const tone = (t: number, f: number, dur: number, type: OscillatorType, peak: number, lp = 1200, attack = 0.01, detune = 0) => {
    const o1 = ctx.createOscillator();
    o1.type = type;
    o1.frequency.value = f;
    o1.detune.value = detune;
    const lpf = ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(lp, t);
    lpf.frequency.exponentialRampToValueAtTime(Math.max(200, lp * 0.35), t + dur);
    const g = ctx.createGain();
    env(g, t, peak, attack, dur);
    o1.connect(lpf);
    lpf.connect(g);
    g.connect(master);
    o1.start(t);
    o1.stop(t + dur + attack + 0.05);
  };

  const pad = (t: number, midis: number[], dur: number, peak = 0.07, lp = 900) => {
    midis.forEach((m) => {
      [-9, 0, 9].forEach((det) => {
        const o1 = ctx.createOscillator();
        o1.type = 'sawtooth';
        o1.frequency.value = mtof(m);
        o1.detune.value = det;
        const lpf = ctx.createBiquadFilter();
        lpf.type = 'lowpass';
        lpf.frequency.value = lp;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak / 3, t + Math.min(0.9, dur * 0.35));
        g.gain.setValueAtTime(peak / 3, t + dur - 0.5);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o1.connect(lpf);
        lpf.connect(g);
        g.connect(master);
        o1.start(t);
        o1.stop(t + dur + 0.05);
      });
    });
  };

  const darbuka = (t: number, kind: 'dum' | 'tak' | 'ka', vel = 1) => {
    if (kind === 'dum') {
      const o1 = ctx.createOscillator();
      const g = ctx.createGain();
      o1.type = 'sine';
      o1.frequency.setValueAtTime(210, t);
      o1.frequency.exponentialRampToValueAtTime(95, t + 0.14);
      env(g, t, 0.85 * vel, 0.003, 0.26);
      o1.connect(g);
      g.connect(master);
      o1.start(t);
      o1.stop(t + 0.35);
    } else {
      noiseHit(t, 'bandpass', kind === 'tak' ? 3600 : 2600, 2.2, (kind === 'tak' ? 0.5 : 0.28) * vel, kind === 'tak' ? 0.07 : 0.05);
      const o1 = ctx.createOscillator();
      const g = ctx.createGain();
      o1.type = 'triangle';
      o1.frequency.setValueAtTime(kind === 'tak' ? 520 : 430, t);
      env(g, t, 0.12 * vel, 0.002, 0.06);
      o1.connect(g);
      g.connect(master);
      o1.start(t);
      o1.stop(t + 0.1);
    }
  };

  const oud = (t: number, f: number, dur = 0.5, peak = 0.3) => {
    // عود تقريبي: مثلث + منشار خفيف بتلاشي سريع وفلتر ينفتح ثم يُغلق
    tone(t, f, dur, 'triangle', peak, 3200, 0.004);
    tone(t, f * 2.003, dur * 0.6, 'sawtooth', peak * 0.22, 2400, 0.004);
  };

  const whoosh = (t: number, dur = 0.55) => {
    const s = ctx.createBufferSource();
    s.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(400, t);
    f.frequency.exponentialRampToValueAtTime(5200, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.38, t + dur * 0.85);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    s.connect(f);
    f.connect(g);
    g.connect(master);
    s.start(t, rnd());
    s.stop(t + dur + 0.2);
  };

  const boom = (t: number) => {
    kick(t, 0.9, true);
    noiseHit(t, 'lowpass', 900, 0.7, 0.35, 0.5);
  };

  const rel = (t: number) => t0 + t;
  const hits = (o.hits || []).filter((h) => h > 0.6 && h < total - 0.4);

  // ---------------------------------------------------------------- الأساليب
  if (o.style === 'energetic') {
    const bpm = 124;
    const beat = 60 / bpm;
    const roots = [45, 41, 36, 43]; // A2 F2 C2 G2
    const triads: number[][] = [
      [57, 60, 64],
      [53, 57, 60],
      [60, 64, 67],
      [55, 59, 62],
    ];
    const bars = Math.ceil(total / (beat * 4));
    for (let bar = 0; bar < bars; bar++) {
      const bt = bar * beat * 4;
      const ci = bar % 4;
      const intro = bar === 0; // أول مازورة: بدون كيك (دخول تدريجي)
      for (let b = 0; b < 4; b++) {
        const t = bt + b * beat;
        if (t > total) break;
        if (!intro || b >= 2) kick(rel(t), 1);
        if (b === 1 || b === 3) clap(rel(t), 0.9);
        hat(rel(t + beat / 2), b === 3, 1);
        if (bar > 0) hat(rel(t), false, 0.4);
        // باص على الـ 8ths
        tone(rel(t), mtof(roots[ci]), beat * 0.45, 'sawtooth', 0.34, 420, 0.006);
        tone(rel(t + beat / 2), mtof(roots[ci] + (b % 2 ? 12 : 0)), beat * 0.35, 'sawtooth', 0.26, 380, 0.006);
      }
      // ستاب
      [0.75, 2.5].forEach((off) => triads[ci].forEach((m) => tone(rel(bt + off * beat), mtof(m), beat * 0.5, 'square', 0.055, 2400, 0.005)));
      if (bar % 2 === 0) pad(rel(bt), triads[ci].map((m) => m - 12), beat * 8 > total - bt ? total - bt : beat * 8, 0.06, 800);
    }
  } else if (o.style === 'corporate') {
    const bpm = 96;
    const beat = 60 / bpm;
    const chords: number[][] = [
      [60, 64, 67],
      [57, 60, 64],
      [53, 57, 60],
      [55, 59, 62],
    ];
    const bars = Math.ceil(total / (beat * 4));
    for (let bar = 0; bar < bars; bar++) {
      const bt = bar * beat * 4;
      const ch = chords[bar % 4];
      pad(rel(bt), ch.map((m) => m - 12), beat * 4 + 0.4, 0.09, 1000);
      tone(rel(bt), mtof(ch[0] - 24), beat * 3.6, 'sine', 0.38, 300, 0.05);
      for (let s = 0; s < 8; s++) {
        const t = bt + s * (beat / 2);
        if (t > total) break;
        const note = ch[[0, 1, 2, 1, 2, 1, 0, 1][s]] + 12;
        tone(rel(t), mtof(note), beat * 0.6, 'triangle', 0.15, 2600, 0.004);
        if (s % 2 === 1) hat(rel(t), false, 0.35);
      }
      kick(rel(bt), 0.6);
      kick(rel(bt + beat * 2), 0.5);
      clap(rel(bt + beat * 3), 0.3);
    }
  } else if (o.style === 'cinematic') {
    const bpm = 70;
    const beat = 60 / bpm;
    const bars = Math.ceil(total / (beat * 4));
    const prog: number[][] = [
      [50, 57, 62],
      [46, 53, 58],
      [43, 50, 55],
      [45, 52, 57],
    ];
    for (let bar = 0; bar < bars; bar++) {
      const bt = bar * beat * 4;
      const ch = prog[bar % 4];
      pad(rel(bt), ch, beat * 4 + 0.6, 0.12, 700);
      for (let s = 0; s < 8; s++) {
        const t = bt + s * (beat / 2);
        if (t > total) break;
        tone(rel(t), mtof(ch[0] - 12), beat * 0.55, 'sine', 0.3 + (s % 2 ? 0 : 0.1), 260, 0.01);
      }
      if (bar % 2 === 0) boom(rel(bt));
      if (bar % 4 === 3) whoosh(rel(bt + beat * 3), beat);
    }
  } else if (o.style === 'arabic') {
    // سلم الحجاز على الرّي: D Eb F# G A Bb C D
    const scale = [62, 63, 66, 67, 69, 70, 72, 74, 75, 78];
    const bpm = 100;
    const beat = 60 / bpm;
    const eighth = beat / 2;
    const bars = Math.ceil(total / (beat * 4));
    // مقسوم: D T _ T D _ T _  (دم تك - تك دم - تك -)
    const maqsum: Array<'dum' | 'tak' | 'ka' | null> = ['dum', 'tak', null, 'tak', 'dum', null, 'tak', 'ka'];
    let idx = 2;
    for (let bar = 0; bar < bars; bar++) {
      const bt = bar * beat * 4;
      // درون
      pad(rel(bt), [38, 45], beat * 4 + 0.5, 0.1, 500);
      for (let s = 0; s < 16; s++) {
        const t = bt + s * (eighth / 2);
        if (t > total) break;
        // دربوكة على الـ 8ths مضاعفة بالمازورة (نمط 8 يتكرر مرتين)
        if (s % 2 === 0) {
          const hitKind = maqsum[(s / 2) % 8];
          if (hitKind && bar > 0) darbuka(rel(t), hitKind, hitKind === 'ka' ? 0.8 : 1);
          else if (hitKind && (hitKind === 'dum' || s > 4)) darbuka(rel(t), hitKind, 0.7);
        }
      }
      // تقاسيم العود: عبارة من 8 نغمات بمشي عشوائي مضبوط
      if (bar > 0) {
        for (let s = 0; s < 8; s++) {
          const t = bt + s * eighth * 1.0;
          if (t > total) break;
          if (rnd() < 0.22) continue; // سكتة
          const step = rnd() < 0.5 ? 1 : rnd() < 0.5 ? -1 : 2;
          idx = Math.min(scale.length - 2, Math.max(0, idx + (rnd() < 0.5 ? step : -step)));
          if (s === 7 && bar % 2 === 1) idx = 0; // قرار على الرّي
          oud(rel(t), mtof(scale[idx]), s === 7 ? 0.9 : 0.45, 0.28);
        }
      }
    }
  }

  // مؤثرات الانتقال بين المشاهد (كل الأساليب)
  hits.forEach((h) => {
    whoosh(rel(Math.max(0, h - 0.5)), 0.5);
    noiseHit(rel(h), 'lowpass', 600, 0.7, 0.22, 0.3);
  });
  // ضربة ختامية خفيفة عند ظهور الخاتمة
  if (o.style !== 'corporate' && hits.length) boom(rel(hits[hits.length - 1]));
}
