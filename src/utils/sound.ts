// Synthesized Web Audio API effects and phase-aware Japanese BGM
import type {
  CombatActionAudioType,
  CombatAudioEvent,
} from '../types/game';

type BgmTheme = 'select' | 'battle';

const STORAGE_KEY_SFX_MUTE = 'blade_duel_sfx_muted';
const STORAGE_KEY_BGM_MUTE = 'blade_duel_bgm_muted';
const STORAGE_KEY_SFX_VOLUME = 'blade_duel_sfx_volume';
const STORAGE_KEY_BGM_VOLUME = 'blade_duel_bgm_volume';

function readBoolStorage(key: string): boolean {
  try {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeBoolStorage(key: string, val: boolean) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, val ? '1' : '0');
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

function clampUnit(value: number): number {
  if (!Number.isFinite(value)) return 1;
  return Math.max(0, Math.min(1, value));
}

function readVolumeStorage(key: string, fallback = 1): number {
  try {
    if (typeof window === 'undefined') return fallback;
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const parsed = Number(raw);
    if (!Number.isFinite(parsed)) return fallback;
    return clampUnit(parsed);
  } catch {
    return fallback;
  }
}

function writeVolumeStorage(key: string, value: number) {
  try {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(key, String(clampUnit(value)));
  } catch {
    // Ignore storage errors in restricted iframes
  }
}

let audioCtx: AudioContext | null = null;
let isMuted = readBoolStorage(STORAGE_KEY_SFX_MUTE);
let isBgmMuted = readBoolStorage(STORAGE_KEY_BGM_MUTE);
let sfxVolume = readVolumeStorage(STORAGE_KEY_SFX_VOLUME, 1);
let bgmVolume = readVolumeStorage(STORAGE_KEY_BGM_VOLUME, 1);
let isCinematicOverride = false;

export interface AudioSettingsSnapshot {
  soundMuted: boolean;
  bgmMuted: boolean;
  sfxVolume: number;
  bgmVolume: number;
}

const audioSettingsListeners = new Set<() => void>();

function notifyAudioSettings() {
  audioSettingsListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getAudioSettingsSnapshot(): AudioSettingsSnapshot {
  return {
    soundMuted: isMuted,
    bgmMuted: isBgmMuted,
    sfxVolume,
    bgmVolume,
  };
}

export function subscribeAudioSettings(listener: () => void): () => void {
  audioSettingsListeners.add(listener);
  return () => {
    audioSettingsListeners.delete(listener);
  };
}

// BGM & SFX Master Gains
let bgmTimerId: number | null = null;
let bgmMasterGain: GainNode | null = null;
let sfxMasterGain: GainNode | null = null;
let activeTheme: BgmTheme | null = null;
let desiredTheme: BgmTheme | null = null;
let currentStep = 0;
let nextNoteTime = 0;
let unlockListenersAttached = false;

const THEME_TARGET_GAIN: Record<BgmTheme, number> = {
  select: 0.22,
  battle: 0.24,
};

function getEffectiveBgmGain(theme: BgmTheme | null): number {
  if (!theme || isMuted || isBgmMuted || isCinematicOverride || bgmVolume <= 0) return 0;
  return THEME_TARGET_GAIN[theme] * bgmVolume;
}

function getEffectiveSfxGain(): number {
  if (isMuted || sfxVolume <= 0) return 0;
  return sfxVolume;
}

function getSfxDest(ctx: AudioContext): AudioNode {
  if (!sfxMasterGain || sfxMasterGain.context !== ctx) {
    sfxMasterGain = ctx.createGain();
    sfxMasterGain.gain.setValueAtTime(getEffectiveSfxGain(), ctx.currentTime);
    sfxMasterGain.connect(ctx.destination);
  }
  return sfxMasterGain;
}

function syncSfxMasterGain() {
  const ctx = audioCtx;
  if (sfxMasterGain && ctx) {
    sfxMasterGain.gain.cancelScheduledValues(ctx.currentTime);
    sfxMasterGain.gain.setTargetAtTime(getEffectiveSfxGain(), ctx.currentTime, 0.03);
  }
}

function syncBgmMasterGain() {
  const ctx = audioCtx;
  if (bgmMasterGain && ctx) {
    bgmMasterGain.gain.cancelScheduledValues(ctx.currentTime);
    bgmMasterGain.gain.setTargetAtTime(
      getEffectiveBgmGain(activeTheme ?? desiredTheme),
      ctx.currentTime,
      0.06
    );
  }
}

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function ensureUnlockListeners() {
  if (typeof window === 'undefined' || unlockListenersAttached) return;
  unlockListenersAttached = true;

  const handleFirstGesture = () => {
    const ctx = getCtx();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx
        .resume()
        .then(() => {
          if (desiredTheme && !activeTheme) {
            startThemeInternal(desiredTheme);
          } else if (bgmMasterGain && desiredTheme) {
            bgmMasterGain.gain.setTargetAtTime(
              getEffectiveBgmGain(desiredTheme),
              ctx.currentTime,
              0.12
            );
          }
        })
        .catch(() => {});
    } else if (desiredTheme && !activeTheme) {
      startThemeInternal(desiredTheme);
    }
  };

  window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
  window.addEventListener('keydown', handleFirstGesture, { passive: true });
}

function getSfxCtx(): AudioContext | null {
  if (isMuted || sfxVolume <= 0) return null;
  return getCtx();
}

export function setSoundMuted(muted: boolean) {
  isMuted = muted;
  writeBoolStorage(STORAGE_KEY_SFX_MUTE, muted);
  if (muted) {
    clearQueuedCombatAudio();
  }
  syncSfxMasterGain();
  syncBgmMasterGain();
  if (!muted && !isBgmMuted && bgmVolume > 0 && desiredTheme && !activeTheme) {
    startThemeInternal(desiredTheme);
  }
  notifyAudioSettings();
}

export function getSoundMuted(): boolean {
  return isMuted;
}

export function setBgmMuted(muted: boolean) {
  isBgmMuted = muted;
  writeBoolStorage(STORAGE_KEY_BGM_MUTE, muted);
  getCtx();
  syncBgmMasterGain();
  if (!muted && !isMuted && bgmVolume > 0 && desiredTheme && !activeTheme) {
    startThemeInternal(desiredTheme);
  }
  notifyAudioSettings();
}

export function getBgmMuted(): boolean {
  return isBgmMuted;
}

export function setSfxVolume(volume: number) {
  sfxVolume = clampUnit(volume);
  writeVolumeStorage(STORAGE_KEY_SFX_VOLUME, sfxVolume);
  if (sfxVolume > 0 && isMuted) {
    isMuted = false;
    writeBoolStorage(STORAGE_KEY_SFX_MUTE, false);
  }
  syncSfxMasterGain();
  syncBgmMasterGain();
  notifyAudioSettings();
}

export function setBgmVolume(volume: number) {
  bgmVolume = clampUnit(volume);
  writeVolumeStorage(STORAGE_KEY_BGM_VOLUME, bgmVolume);
  if (bgmVolume > 0 && isBgmMuted) {
    isBgmMuted = false;
    writeBoolStorage(STORAGE_KEY_BGM_MUTE, false);
  }
  if (bgmVolume > 0 && isMuted) {
    isMuted = false;
    writeBoolStorage(STORAGE_KEY_SFX_MUTE, false);
    syncSfxMasterGain();
  }
  getCtx();
  syncBgmMasterGain();
  if (!isMuted && !isBgmMuted && bgmVolume > 0 && desiredTheme && !activeTheme) {
    startThemeInternal(desiredTheme);
  }
  notifyAudioSettings();
}

export function getEffectiveVideoVolume(): number {
  return isMuted ? 0 : sfxVolume;
}

export function resetAudioSettings() {
  isMuted = false;
  isBgmMuted = false;
  sfxVolume = 1;
  bgmVolume = 1;
  writeBoolStorage(STORAGE_KEY_SFX_MUTE, false);
  writeBoolStorage(STORAGE_KEY_BGM_MUTE, false);
  writeVolumeStorage(STORAGE_KEY_SFX_VOLUME, 1);
  writeVolumeStorage(STORAGE_KEY_BGM_VOLUME, 1);
  getCtx();
  syncSfxMasterGain();
  syncBgmMasterGain();
  if (desiredTheme && !activeTheme) {
    startThemeInternal(desiredTheme);
  }
  notifyAudioSettings();
}

export function playSfxPreviewSample() {
  playCardSound();
}

// ─── Shared Pitch Table (D Hirajoshi / In-sen & Minor Intervals, Hz) ───
const N = {
  D2: 73.42,
  E2: 82.41,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  E3: 164.81,
  F3: 174.61,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  E4: 329.63,
  F4: 349.23,
  G4: 392.0,
  A4: 440.0,
  Bb4: 466.16,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  F5: 698.46,
  A5: 880.0,
  Bb5: 932.33,
  D6: 1174.66,
};

let sharedNoiseBuffer: AudioBuffer | null = null;
function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (sharedNoiseBuffer && sharedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return sharedNoiseBuffer;
  }
  const len = Math.floor(ctx.sampleRate * 0.6);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  sharedNoiseBuffer = buf;
  return buf;
}

// ─── 1. Select Phase Theme: 「月下道場 · 箏與尺八」 (76 BPM, D Hirajoshi) ───
// D Hirajoshi scale: D, E, F, A, Bb — tranquil, contemplative Japanese dojo mood
const SELECT_KOTO_PATTERN: number[] = [
  // Bar 1 (Dm / D Hirajoshi shimmer)
  N.D4, 0, N.A4, 0, N.F4, 0, N.E4, N.F4, N.A4, 0, N.D5, 0, N.A4, 0, N.F4, 0,
  // Bar 2 (Bb major7 serenity)
  N.Bb3, 0, N.F4, 0, N.A4, 0, N.Bb4, 0, N.D5, 0, N.A4, 0, N.F4, 0, N.E4, 0,
  // Bar 3 (Gm / rising water)
  N.G3, 0, N.D4, 0, N.F4, 0, N.A4, 0, N.Bb4, 0, N.A4, N.F4, N.E4, 0, N.D4, 0,
  // Bar 4 (A suspended -> resolving to Dm)
  N.A3, 0, N.E4, 0, N.A4, 0, N.D5, 0, N.E5, 0, N.D5, 0, N.A4, 0, N.F4, 0,
];

// Long expressive Shakuhachi (bamboo flute) notes (0 = rest)
const SELECT_FLUTE_PATTERN: number[] = [
  // Bar 1
  0, 0, 0, 0, N.A4, 0, 0, 0, 0, 0, 0, 0, N.F4, 0, 0, 0,
  // Bar 2
  N.D5, 0, 0, 0, 0, 0, N.Bb4, 0, N.A4, 0, 0, 0, 0, 0, 0, 0,
  // Bar 3
  0, 0, N.F5, 0, 0, 0, N.E5, 0, N.D5, 0, 0, 0, N.A4, 0, 0, 0,
  // Bar 4
  N.Bb4, 0, 0, 0, N.A4, 0, 0, 0, N.D5, 0, 0, 0, 0, 0, 0, 0,
];

// Warm low koto bass anchor
const SELECT_BASS_PATTERN: number[] = [
  N.D2, 0, 0, 0, 0, 0, 0, 0, N.A2, 0, 0, 0, 0, 0, 0, 0,
  N.Bb2, 0, 0, 0, 0, 0, 0, 0, N.F2, 0, 0, 0, 0, 0, 0, 0,
  N.G2, 0, 0, 0, 0, 0, 0, 0, N.D3, 0, 0, 0, 0, 0, 0, 0,
  N.A2, 0, 0, 0, 0, 0, 0, 0, N.E2, 0, 0, 0, N.A2, 0, 0, 0,
];

function scheduleKotoNote(ctx: AudioContext, dest: AudioNode, time: number, freq: number) {
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc1.type = 'triangle';
  osc1.frequency.setValueAtTime(freq, time);
  osc2.type = 'sawtooth';
  osc2.frequency.setValueAtTime(freq * 2, time);

  const osc2Gain = ctx.createGain();
  osc2Gain.gain.setValueAtTime(0.18, time);
  osc2Gain.gain.exponentialRampToValueAtTime(0.005, time + 0.22);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(2800, time);
  filter.frequency.exponentialRampToValueAtTime(520, time + 0.55);
  filter.Q.value = 1.8;

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.2, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.72);

  osc1.connect(filter);
  osc2.connect(osc2Gain);
  osc2Gain.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc1.start(time);
  osc2.start(time);
  osc1.stop(time + 0.75);
  osc2.stop(time + 0.75);
}

function scheduleShakuhachiNote(
  ctx: AudioContext,
  dest: AudioNode,
  time: number,
  freq: number,
  duration = 1.15
) {
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const toneGain = ctx.createGain();

  osc.type = 'sine';
  // Subtle Japanese pitch-bend scoop into the note
  osc.frequency.setValueAtTime(freq * 0.975, time);
  osc.frequency.exponentialRampToValueAtTime(freq, time + 0.14);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(4.8, time);
  lfoGain.gain.setValueAtTime(freq * 0.007, time);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  toneGain.gain.setValueAtTime(0.0008, time);
  toneGain.gain.linearRampToValueAtTime(0.13, time + 0.18);
  toneGain.gain.linearRampToValueAtTime(0.11, time + duration * 0.65);
  toneGain.gain.exponentialRampToValueAtTime(0.0008, time + duration);

  // Soft breathy air noise layered with the flute
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);
  noise.loop = true;
  const breathFilter = ctx.createBiquadFilter();
  breathFilter.type = 'bandpass';
  breathFilter.frequency.setValueAtTime(freq * 2.1, time);
  breathFilter.Q.value = 3.2;
  const breathGain = ctx.createGain();
  breathGain.gain.setValueAtTime(0.0005, time);
  breathGain.gain.linearRampToValueAtTime(0.022, time + 0.16);
  breathGain.gain.exponentialRampToValueAtTime(0.0005, time + duration * 0.92);

  osc.connect(toneGain);
  toneGain.connect(dest);

  noise.connect(breathFilter);
  breathFilter.connect(breathGain);
  breathGain.connect(dest);

  osc.start(time);
  lfo.start(time);
  noise.start(time);
  osc.stop(time + duration + 0.04);
  lfo.stop(time + duration + 0.04);
  noise.stop(time + duration + 0.04);
}

function scheduleDojoBass(ctx: AudioContext, dest: AudioNode, time: number, freq: number) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(freq, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(340, time);
  filter.frequency.exponentialRampToValueAtTime(140, time + 0.9);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.28, time + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 1.15);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 1.2);
}

function scheduleWindBell(ctx: AudioContext, dest: AudioNode, time: number, freq: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq, time);

  gain.gain.setValueAtTime(0.001, time);
  gain.gain.linearRampToValueAtTime(0.035, time + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0005, time + 0.95);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.98);
}

function scheduleHyoshigi(ctx: AudioContext, dest: AudioNode, time: number, volume = 0.08) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = 'triangle';
  osc.frequency.setValueAtTime(1680, time);
  osc.frequency.exponentialRampToValueAtTime(1420, time + 0.035);

  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(2540, time);

  gain.gain.setValueAtTime(volume, time);
  gain.gain.exponentialRampToValueAtTime(0.0008, time + 0.055);

  osc.connect(gain);
  osc2.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc2.start(time);
  osc.stop(time + 0.06);
  osc2.stop(time + 0.06);
}

function scheduleSelectStep(ctx: AudioContext, dest: AudioNode, step: number, time: number) {
  const idx = step % 64;

  const kotoFreq = SELECT_KOTO_PATTERN[idx];
  if (kotoFreq > 0) {
    scheduleKotoNote(ctx, dest, time, kotoFreq);
  }

  const fluteFreq = SELECT_FLUTE_PATTERN[idx];
  if (fluteFreq > 0) {
    scheduleShakuhachiNote(ctx, dest, time, fluteFreq, 1.35);
  }

  const bassFreq = SELECT_BASS_PATTERN[idx];
  if (bassFreq > 0) {
    scheduleDojoBass(ctx, dest, time, bassFreq);
  }

  // Sparse serene wooden hyoshigi & temple wind chime accents
  if (idx === 0 || idx === 32) {
    scheduleWindBell(ctx, dest, time, idx === 0 ? N.A5 : N.D6);
  }
  if (idx === 12 || idx === 28 || idx === 44 || idx === 60) {
    scheduleHyoshigi(ctx, dest, time, 0.045);
  }
}

// ─── 2. Battle Phase Theme: 「刃鳴太刀 · 太鼓與三味線」 (148 BPM Intense Japanese Sword-Duel) ───
const BATTLE_LEAD_PATTERN: number[] = [
  // Bar 1 (Dm)
  N.D5, 0, N.A4, 0, N.D5, 0, N.E5, 0, N.F5, 0, N.E5, N.D5, N.A4, 0, N.F4, 0,
  // Bar 2 (Bb -> C)
  N.Bb4, 0, N.F4, 0, N.Bb4, 0, N.C5, 0, N.D5, 0, N.C5, N.Bb4, N.A4, 0, N.G4, 0,
  // Bar 3 (Gm -> A)
  N.G4, 0, N.Bb4, 0, N.D5, 0, N.F5, 0, N.E5, 0, N.D5, N.C5, N.A4, 0, N.E4, 0,
  // Bar 4 (A7 -> Dm climax)
  N.A4, 0, N.D5, 0, N.E5, 0, N.F5, 0, N.A5, 0, N.F5, 0, N.E5, N.D5, N.A4, 0,
];

const BATTLE_BASS_PATTERN: number[] = [
  // Bar 1 (D2)
  N.D2, 0, N.D2, N.D2, 0, N.D2, N.D3, 0, N.D2, 0, N.D2, N.D2, 0, N.D3, N.C3, 0,
  // Bar 2 (Bb2 -> C3)
  N.Bb2, 0, N.Bb2, N.Bb2, 0, N.Bb2, N.F2, 0, N.C3, 0, N.C3, N.C3, 0, N.G2, N.C3, 0,
  // Bar 3 (G2)
  N.G2, 0, N.G2, N.G2, 0, N.G2, N.D3, 0, N.G2, 0, N.G2, N.A2, 0, N.Bb2, N.A2, 0,
  // Bar 4 (A2 intense gallop)
  N.A2, N.A2, 0, N.A2, N.A2, 0, N.A2, 0, N.A2, N.A2, 0, N.A2, N.D3, 0, N.A2, 0,
];

function scheduleTaikoKick(ctx: AudioContext, dest: AudioNode, time: number, accent = false) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(accent ? 128 : 108, time);
  osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

  gain.gain.setValueAtTime(accent ? 0.65 : 0.48, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

  osc.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.19);
}

function scheduleSnare(ctx: AudioContext, dest: AudioNode, time: number) {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(1100, time);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.24, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.11);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  noise.start(time);
  noise.stop(time + 0.12);
}

function scheduleHiHat(ctx: AudioContext, dest: AudioNode, time: number) {
  const noise = ctx.createBufferSource();
  noise.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(6500, time);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.07, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.035);

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  noise.start(time);
  noise.stop(time + 0.04);
}

function scheduleBassNote(ctx: AudioContext, dest: AudioNode, time: number, freq: number) {
  const osc = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(480, time);
  filter.frequency.exponentialRampToValueAtTime(180, time + 0.11);

  gain.gain.setValueAtTime(0.22, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

  osc.connect(filter);
  filter.connect(gain);
  gain.connect(dest);
  osc.start(time);
  osc.stop(time + 0.13);
}

function scheduleShamisenNote(ctx: AudioContext, dest: AudioNode, time: number, freq: number) {
  const osc = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const gain = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(freq, time);
  osc2.type = 'square';
  osc2.frequency.setValueAtTime(freq * 1.003, time);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(3200, time);
  filter.frequency.exponentialRampToValueAtTime(860, time + 0.16);
  filter.Q.value = 1.5;

  gain.gain.setValueAtTime(0.15, time);
  gain.gain.exponentialRampToValueAtTime(0.001, time + 0.185);

  osc.connect(filter);
  osc2.connect(filter);
  filter.connect(gain);
  gain.connect(dest);

  osc.start(time);
  osc2.start(time);
  osc.stop(time + 0.195);
  osc2.stop(time + 0.195);
}

function scheduleBattleStep(ctx: AudioContext, dest: AudioNode, step: number, time: number) {
  const idx = step % 64;
  const beatStep = step % 16;

  // O-daiko war drum pulse
  if (beatStep === 0 || beatStep === 6 || beatStep === 8 || beatStep === 14) {
    scheduleTaikoKick(ctx, dest, time, beatStep === 0);
  }
  // Shime-daiko snare crack on backbeats + climax bar roll
  if (beatStep === 4 || beatStep === 12 || (idx >= 60 && idx % 2 === 0)) {
    scheduleSnare(ctx, dest, time);
  }
  // Urgent 8th-note percussion
  if (beatStep % 2 === 0) {
    scheduleHiHat(ctx, dest, time);
  }
  // Crisp kabuki hyoshigi wooden clapper accents at phrase boundaries
  if (idx === 0 || idx === 32 || idx === 62) {
    scheduleHyoshigi(ctx, dest, time, 0.085);
  }

  const bassFreq = BATTLE_BASS_PATTERN[idx];
  if (bassFreq > 0) {
    scheduleBassNote(ctx, dest, time, bassFreq);
  }

  const leadFreq = BATTLE_LEAD_PATTERN[idx];
  if (leadFreq > 0) {
    scheduleShamisenNote(ctx, dest, time, leadFreq);
  }

  // Soaring shinobue flute highlight on peak accents
  if (idx === 8 || idx === 40 || idx === 56) {
    const peakFreq = idx === 56 ? N.A5 : idx === 8 ? N.F5 : N.E5;
    scheduleShakuhachiNote(ctx, dest, time, peakFreq, 0.48);
  }
}

function stopSequencerOnly() {
  activeTheme = null;
  if (bgmTimerId !== null) {
    window.clearInterval(bgmTimerId);
    bgmTimerId = null;
  }
}

function startThemeInternal(theme: BgmTheme) {
  const ctx = getCtx();
  if (!ctx) return;

  stopSequencerOnly();

  if (!bgmMasterGain) {
    bgmMasterGain = ctx.createGain();
    bgmMasterGain.gain.setValueAtTime(0, ctx.currentTime);
    bgmMasterGain.connect(ctx.destination);
  }

  activeTheme = theme;
  currentStep = 0;
  nextNoteTime = ctx.currentTime + 0.06;

  const targetGain = getEffectiveBgmGain(theme);
  bgmMasterGain.gain.cancelScheduledValues(ctx.currentTime);
  bgmMasterGain.gain.setValueAtTime(bgmMasterGain.gain.value, ctx.currentTime);
  bgmMasterGain.gain.setTargetAtTime(targetGain, ctx.currentTime, 0.22);

  const bpm = theme === 'select' ? 76 : 148;
  const stepDuration = 60 / bpm / 4; // 16th note
  const lookAheadMs = 40;
  const scheduleAheadSec = 0.18;

  bgmTimerId = window.setInterval(() => {
    if (!activeTheme || !audioCtx || !bgmMasterGain) return;
    if (audioCtx.state === 'suspended') {
      nextNoteTime = audioCtx.currentTime + 0.06;
      return;
    }
    while (nextNoteTime < audioCtx.currentTime + scheduleAheadSec) {
      if (activeTheme === 'select') {
        scheduleSelectStep(audioCtx, bgmMasterGain, currentStep, nextNoteTime);
      } else {
        scheduleBattleStep(audioCtx, bgmMasterGain, currentStep, nextNoteTime);
      }
      nextNoteTime += stepDuration;
      currentStep = (currentStep + 1) % 64;
    }
  }, lookAheadMs);
}

export function setBgmTheme(theme: BgmTheme | null) {
  ensureUnlockListeners();
  desiredTheme = theme;

  if (theme === null) {
    if (bgmMasterGain && audioCtx) {
      bgmMasterGain.gain.setTargetAtTime(0, audioCtx.currentTime, 0.1);
    }
    stopSequencerOnly();
    return;
  }

  if (activeTheme === theme && bgmTimerId !== null) {
    if (bgmMasterGain && audioCtx) {
      bgmMasterGain.gain.setTargetAtTime(getEffectiveBgmGain(theme), audioCtx.currentTime, 0.12);
    }
    return;
  }

  startThemeInternal(theme);
}

// ─── Tactical Sound Effects ───

export function playCardSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(520, now + 0.06);
  gain.gain.setValueAtTime(0.1, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  osc.connect(gain);
  gain.connect(getSfxDest(ctx));
  osc.start(now);
  osc.stop(now + 0.09);
}

export function playSlashSound(heavy = false) {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  const bufferSize = Math.floor(ctx.sampleRate * (heavy ? 0.22 : 0.14));
  const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
  }

  const noise = ctx.createBufferSource();
  noise.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(heavy ? 950 : 1400, now);
  filter.frequency.exponentialRampToValueAtTime(380, now + (heavy ? 0.2 : 0.12));
  filter.Q.value = 1.6;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(heavy ? 0.32 : 0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.22 : 0.14));

  noise.connect(filter);
  filter.connect(gain);
  gain.connect(getSfxDest(ctx));
  noise.start(now);
}

export function playParrySound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freqs = [1180, 1760, 2480];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.28);
    gain.gain.setValueAtTime(0.11 / (idx + 1), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(getSfxDest(ctx));
    osc.start(now);
    osc.stop(now + 0.32);
  });
}

export function playBuffSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const notes = [440, 554.37, 659.25];
  notes.forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.045);
    gain.gain.setValueAtTime(0.09, now + i * 0.045);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.18);
    osc.connect(gain);
    gain.connect(getSfxDest(ctx));
    osc.start(now + i * 0.045);
    osc.stop(now + i * 0.045 + 0.2);
  });
}

export function playGongSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const freqs = [130.81, 196, 261.63];
  freqs.forEach((f, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + 0.9);
    gain.gain.setValueAtTime(0.18 / (idx + 1), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
    osc.connect(gain);
    gain.connect(getSfxDest(ctx));
    osc.start(now);
    osc.stop(now + 1.0);
  });
}

export function playBattleEntryTransitionSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Deep ceremonial gong + sub drum foundation
  const gongFreqs = [98, 146.83, 220, 293.66];
  gongFreqs.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = idx === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.988, now + 1.25);
    const peak = idx === 0 ? 0.16 : 0.12 / (idx + 0.5);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);
    osc.connect(gain);
    gain.connect(getSfxDest(ctx));
    osc.start(now);
    osc.stop(now + 1.35);
  });

  // Twin blade unsheathe & clash shimmer at ~0.26s
  const clashAt = now + 0.26;
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getNoiseBuffer(ctx);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(1400, clashAt);
  filter.frequency.exponentialRampToValueAtTime(4200, clashAt + 0.14);
  filter.Q.setValueAtTime(3.2, clashAt);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.001, clashAt);
  noiseGain.gain.linearRampToValueAtTime(0.11, clashAt + 0.03);
  noiseGain.gain.exponentialRampToValueAtTime(0.001, clashAt + 0.24);
  noiseSrc.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(getSfxDest(ctx));
  noiseSrc.start(clashAt);
  noiseSrc.stop(clashAt + 0.26);

  // Resonant metallic clash ring
  [880, 1318.5, 1760].forEach((ringFreq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(ringFreq, clashAt + 0.05);
    osc.frequency.exponentialRampToValueAtTime(ringFreq * 0.992, clashAt + 0.65);
    gain.gain.setValueAtTime(0.001, clashAt + 0.05);
    gain.gain.linearRampToValueAtTime(0.055 / (idx + 1), clashAt + 0.075);
    gain.gain.exponentialRampToValueAtTime(0.0008, clashAt + 0.72);
    osc.connect(gain);
    gain.connect(getSfxDest(ctx));
    osc.start(clashAt + 0.05);
    osc.stop(clashAt + 0.76);
  });
}

// ─── Randomized Multi-Variant Combat Action SFX Synthesizer ───

function pickVariant(variantSeed: number | undefined, count: number): number {
  if (typeof variantSeed === 'number' && Number.isFinite(variantSeed)) {
    return Math.abs(Math.floor(variantSeed)) % count;
  }
  return Math.floor(Math.random() * count);
}

function playFilteredNoiseBurst(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  filterType: BiquadFilterType,
  startFreq: number,
  endFreq: number,
  q: number,
  peakGain: number
) {
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(startFreq, startTime);
  filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), startTime + duration);
  filter.Q.value = q;

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.015, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(getSfxDest(ctx));
  src.start(startTime);
  src.stop(startTime + duration + 0.02);
}

function playToneSweep(
  ctx: AudioContext,
  startTime: number,
  duration: number,
  type: OscillatorType,
  startFreq: number,
  endFreq: number,
  peakGain: number
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(startFreq, startTime);
  osc.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), startTime + duration);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(peakGain, startTime + Math.min(0.012, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

  osc.connect(gain);
  gain.connect(getSfxDest(ctx));
  osc.start(startTime);
  osc.stop(startTime + duration + 0.02);
}

function playActionSfx(actionType: CombatActionAudioType, variantSeed?: number) {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const v = pickVariant(variantSeed, 4);

  switch (actionType) {
    case 'battle_start': {
      // Kabuki hyoshigi clapper + taiko drum + katana unsheathe shimmer (3 variants)
      const rootFreqs = [110, 123.47, 98];
      const root = rootFreqs[v % 3];
      const sfxDest = getSfxDest(ctx);
      scheduleHyoshigi(ctx, sfxDest, now, 0.14);
      scheduleHyoshigi(ctx, sfxDest, now + 0.11, 0.18);
      scheduleTaikoKick(ctx, sfxDest, now + 0.14, true);
      playToneSweep(ctx, now + 0.14, 0.34, 'triangle', root * 12, root * 18, 0.08);
      playFilteredNoiseBurst(ctx, now + 0.14, 0.24, 'bandpass', 2200, 4800, 2.4, 0.14);
      break;
    }

    case 'attack_slash': {
      // 4 crisp katana slash variants
      const configs = [
        { sf: 1650, ef: 420, dur: 0.15, zing: 2200, double: false },
        { sf: 2100, ef: 520, dur: 0.13, zing: 2760, double: true },
        { sf: 1320, ef: 310, dur: 0.17, zing: 1860, double: false },
        { sf: 2450, ef: 640, dur: 0.12, zing: 3120, double: true },
      ][v];
      playFilteredNoiseBurst(ctx, now, configs.dur, 'bandpass', configs.sf, configs.ef, 1.8, 0.25);
      playToneSweep(ctx, now, 0.09, 'sawtooth', configs.zing, configs.zing * 0.45, 0.07);
      if (configs.double) {
        playFilteredNoiseBurst(
          ctx,
          now + 0.075,
          configs.dur * 0.9,
          'bandpass',
          configs.sf * 1.15,
          configs.ef * 1.1,
          2.0,
          0.2
        );
      }
      break;
    }

    case 'attack_heavy': {
      // 4 heavy odachi / greatsword slam variants
      const subStarts = [138, 118, 152, 106];
      const sub = subStarts[v];
      playToneSweep(ctx, now, 0.28, 'sine', sub, 36, 0.36);
      playFilteredNoiseBurst(ctx, now, 0.24, 'bandpass', 920 + v * 120, 220, 1.3, 0.34);
      playToneSweep(ctx, now + 0.02, 0.18, 'sawtooth', 420 + v * 55, 115, 0.11);
      break;
    }

    case 'attack_pierce': {
      // 4 high-velocity spear / kunai thrust variants
      const pitchBase = [2850, 3250, 2480, 3580][v];
      playFilteredNoiseBurst(ctx, now, 0.11, 'highpass', pitchBase * 0.6, pitchBase * 1.2, 2.6, 0.2);
      playToneSweep(ctx, now, 0.13, 'triangle', pitchBase, pitchBase * 0.35, 0.13);
      playToneSweep(ctx, now + 0.03, 0.08, 'sine', pitchBase * 1.25, pitchBase * 0.72, 0.08);
      break;
    }

    case 'attack_gunshot': {
      // 4 crisp firearm crack + shell resonance variants
      const crackFreq = [1800, 2150, 1520, 2400][v];
      playFilteredNoiseBurst(ctx, now, 0.09, 'bandpass', crackFreq, 420, 0.9, 0.38);
      playToneSweep(ctx, now, 0.14, 'sine', 195 + v * 18, 44, 0.32);
      playFilteredNoiseBurst(ctx, now + 0.04, 0.22, 'lowpass', 950, 180, 1.0, 0.16);
      playToneSweep(ctx, now + 0.11, 0.07, 'sine', 2600 + v * 210, 2200 + v * 180, 0.05);
      break;
    }

    case 'attack_water': {
      // 4 flowing water slash + silver droplet splash variants
      const sweepBase = [780, 960, 680, 1120][v];
      playFilteredNoiseBurst(ctx, now, 0.24, 'bandpass', sweepBase, sweepBase * 2.4, 2.8, 0.24);
      playFilteredNoiseBurst(ctx, now + 0.06, 0.22, 'bandpass', sweepBase * 2.1, 460, 2.2, 0.17);
      [0, 0.055, 0.11].forEach((offset, idx) => {
        const droplet = 920 + v * 140 + idx * 290;
        playToneSweep(ctx, now + offset, 0.11, 'sine', droplet, droplet * 1.38, 0.075);
      });
      break;
    }

    case 'attack_arcane': {
      // 4 crystalline time / Monado resonance slash variants
      const chords = [
        [587.33, 880, 1174.66],
        [659.25, 987.77, 1318.51],
        [523.25, 783.99, 1046.5],
        [698.46, 1046.5, 1396.91],
      ][v];
      chords.forEach((f, idx) => {
        playToneSweep(ctx, now + idx * 0.025, 0.26, idx === 0 ? 'triangle' : 'sine', f, f * 1.06, 0.095);
      });
      playFilteredNoiseBurst(ctx, now, 0.18, 'bandpass', 2400, 900, 3.0, 0.12);
      break;
    }

    case 'defense_parry': {
      // 4 steel-on-steel parry clang variants
      const ratios = [
        [1180, 1760, 2480],
        [1320, 2040, 2890],
        [1040, 1590, 2260],
        [1460, 2180, 3120],
      ][v];
      ratios.forEach((f, idx) => {
        playToneSweep(ctx, now, 0.3, idx === 0 ? 'triangle' : 'sine', f, f * 0.95, 0.12 / (idx + 1));
      });
      playFilteredNoiseBurst(ctx, now, 0.07, 'highpass', 3400, 2200, 1.5, 0.14);
      break;
    }

    case 'defense_guard': {
      // 4 armored shield brace variants
      const thud = [165, 142, 188, 128][v];
      playToneSweep(ctx, now, 0.18, 'triangle', thud, thud * 0.52, 0.25);
      playToneSweep(ctx, now + 0.015, 0.24, 'sine', 640 + v * 90, 520 + v * 60, 0.09);
      playFilteredNoiseBurst(ctx, now, 0.1, 'lowpass', 720, 260, 1.2, 0.14);
      break;
    }

    case 'defense_dodge': {
      // 4 phantom wind-step whoosh variants
      const startF = [620, 780, 520, 900][v];
      playFilteredNoiseBurst(ctx, now, 0.19, 'bandpass', startF, startF * 2.5, 2.5, 0.18);
      playToneSweep(ctx, now + 0.02, 0.16, 'sine', startF * 1.1, startF * 1.9, 0.06);
      break;
    }

    case 'buff_power': {
      // 4 rising pentatonic power buff variants
      const scales = [
        [440, 554.37, 659.25],
        [392, 493.88, 587.33],
        [466.16, 587.33, 698.46],
        [523.25, 659.25, 783.99],
      ][v];
      scales.forEach((freq, idx) => {
        playToneSweep(ctx, now + idx * 0.048, 0.2, 'triangle', freq, freq * 1.02, 0.095);
      });
      break;
    }

    case 'buff_speed': {
      // 4 rapid ascending wind-chime haste variants
      const notes = [
        [587.33, 783.99, 1046.5, 1318.51],
        [523.25, 698.46, 987.77, 1174.66],
        [659.25, 880, 1174.66, 1567.98],
        [440, 659.25, 880, 1174.66],
      ][v];
      notes.forEach((freq, idx) => {
        playToneSweep(ctx, now + idx * 0.032, 0.13, 'sine', freq, freq * 1.08, 0.08);
      });
      playFilteredNoiseBurst(ctx, now, 0.16, 'highpass', 1400, 3800, 2.0, 0.09);
      break;
    }

    case 'buff_heal': {
      // 4 serene temple chime + restorative shimmer variants
      const notes = [
        [523.25, 659.25, 783.99, 1046.5],
        [440, 587.33, 739.99, 880],
        [587.33, 739.99, 880, 1174.66],
        [493.88, 659.25, 783.99, 987.77],
      ][v];
      notes.forEach((freq, idx) => {
        playToneSweep(ctx, now + idx * 0.055, 0.28, 'sine', freq, freq * 1.01, 0.085);
      });
      break;
    }

    case 'ultimate': {
      // 4 dramatic ultimate release variants (taiko + Hirajoshi fanfare + blade flash)
      const apex = [N.D5, N.F5, N.A5, N.E5][v];
      scheduleTaikoKick(ctx, getSfxDest(ctx), now, true);
      playFilteredNoiseBurst(ctx, now + 0.03, 0.34, 'bandpass', 1900, 420, 1.6, 0.28);
      [N.D4, N.A4, apex, apex * 1.5].forEach((freq, idx) => {
        playToneSweep(ctx, now + idx * 0.04, 0.42, idx === 0 ? 'sawtooth' : 'triangle', freq, freq * 1.01, 0.09);
      });
      break;
    }

    case 'status_debuff': {
      // 4 eerie descending debuff / fizzle pulse variants
      const top = [420, 380, 460, 350][v];
      playToneSweep(ctx, now, 0.22, 'sawtooth', top, top * 0.56, 0.085);
      playToneSweep(ctx, now + 0.06, 0.2, 'sine', top * 0.72, top * 0.42, 0.08);
      playFilteredNoiseBurst(ctx, now, 0.16, 'bandpass', 900, 340, 2.2, 0.1);
      break;
    }

    case 'stance_switch': {
      // 4 metallic stance shift + kabuki clapper variants
      scheduleHyoshigi(ctx, getSfxDest(ctx), now, 0.13);
      const slide = [920, 1120, 820, 1280][v];
      playToneSweep(ctx, now + 0.04, 0.26, 'triangle', slide, slide * 1.9, 0.11);
      playFilteredNoiseBurst(ctx, now + 0.04, 0.2, 'bandpass', 1800, 4200, 2.8, 0.14);
      break;
    }

    case 'discard': {
      // 3 crisp card flick variants
      const f = [360, 420, 310][v % 3];
      playToneSweep(ctx, now, 0.08, 'triangle', f, f * 0.62, 0.09);
      playFilteredNoiseBurst(ctx, now, 0.065, 'highpass', 1800, 900, 1.4, 0.09);
      break;
    }

    case 'ko': {
      // 3 resonant bronze temple gong variants
      const baseFreqs = [
        [130.81, 196, 261.63],
        [116.54, 174.61, 233.08],
        [146.83, 220, 293.66],
      ][v % 3];
      scheduleTaikoKick(ctx, getSfxDest(ctx), now, true);
      baseFreqs.forEach((f, idx) => {
        playToneSweep(ctx, now, 0.98, idx === 0 ? 'triangle' : 'sine', f, f * 0.98, 0.19 / (idx + 1));
      });
      break;
    }

    case 'victory': {
      // 3 celebratory Japanese koto & flute victory cadences
      const cadences = [
        [N.D4, N.F4, N.A4, N.D5, N.A5],
        [N.A4, N.D5, N.E5, N.F5, N.A5],
        [N.D4, N.A4, N.D5, N.F5, N.D6],
      ][v % 3];
      const sfxDest = getSfxDest(ctx);
      cadences.forEach((freq, idx) => {
        scheduleKotoNote(ctx, sfxDest, now + idx * 0.095, freq);
      });
      scheduleShakuhachiNote(ctx, sfxDest, now + 0.34, N.D5, 0.95);
      scheduleHyoshigi(ctx, sfxDest, now, 0.11);
      break;
    }
  }
}

const queuedCombatAudioTimers = new Set<number>();

export function clearQueuedCombatAudio() {
  if (typeof window === 'undefined') {
    queuedCombatAudioTimers.clear();
    return;
  }
  queuedCombatAudioTimers.forEach((timerId) => {
    window.clearTimeout(timerId);
  });
  queuedCombatAudioTimers.clear();
}

export function dispatchCombatAudioEvents(events?: CombatAudioEvent[]) {
  if (!events || events.length === 0) return;

  let secondaryIndex = 0;
  for (let i = 0; i < events.length; i++) {
    const ev = events[i];

    let delayMs = 0;
    if (ev.actionType === 'victory') {
      delayMs = 520;
    } else if (ev.actionType === 'ko') {
      delayMs = i === 0 ? 0 : 230;
    } else if (i > 0) {
      secondaryIndex += 1;
      delayMs = secondaryIndex * 135;
    }

    const runEvent = () => {
      playActionSfx(ev.actionType, ev.variantSeed);
    };

    if (delayMs <= 0) {
      runEvent();
    } else if (typeof window !== 'undefined') {
      const timerId = window.setTimeout(() => {
        queuedCombatAudioTimers.delete(timerId);
        runEvent();
      }, delayMs);
      queuedCombatAudioTimers.add(timerId);
    }
  }
}

export function setCinematicAudioOverride(active: boolean) {
  isCinematicOverride = active;

  if (active) {
    clearQueuedCombatAudio();
  }

  const ctx = audioCtx;
  if (bgmMasterGain && ctx) {
    bgmMasterGain.gain.cancelScheduledValues(ctx.currentTime);
    bgmMasterGain.gain.setTargetAtTime(
      active ? 0 : getEffectiveBgmGain(activeTheme ?? desiredTheme),
      ctx.currentTime,
      active ? 0.06 : 0.24
    );
  }
}

export function playLiSpiralChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s ascending swirling water vortex rush
  playFilteredNoiseBurst(ctx, now, 1.48, 'bandpass', 420, 2600, 1.8, 0.26);
  playFilteredNoiseBurst(ctx, now + 0.35, 1.15, 'bandpass', 950, 3400, 2.4, 0.22);
  // Rising crystalline resonance tone into ultimate drop
  playToneSweep(ctx, now, 1.42, 'sine', 293.66, 880, 0.085);
  playToneSweep(ctx, now + 0.25, 1.2, 'triangle', 440, 1174.66, 0.065);
  // Spiraling ascending water droplet chimes
  [0.08, 0.28, 0.48, 0.68, 0.88, 1.06, 1.22, 1.36].forEach((offset, idx) => {
    const freq = 740 + idx * 185;
    playToneSweep(ctx, now + offset, 0.16, 'sine', freq, freq * 1.24, 0.055);
  });
}

export function playWaterCurtainSplashSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Massive roaring double-waterfall deluge
  playFilteredNoiseBurst(ctx, now, 1.1, 'bandpass', 2400, 420, 0.75, 0.36);
  playFilteredNoiseBurst(ctx, now + 0.14, 1.25, 'lowpass', 3200, 340, 0.65, 0.32);
  // Colossal tidal bottom-impact sub-bass surge + crash
  playToneSweep(ctx, now + 0.32, 0.52, 'sine', 160, 38, 0.28);
  playFilteredNoiseBurst(ctx, now + 0.32, 1.15, 'bandpass', 1900, 280, 0.9, 0.34);
  // Dense sparkling spray droplet chimes
  [0.12, 0.26, 0.38, 0.52, 0.66, 0.82, 0.98, 1.16].forEach((offset, idx) => {
    const freq = [1174.66, 1396.91, 1567.98, 1760.0, 2093.0, 2349.32, 2637.02, 2959.96][idx];
    playToneSweep(ctx, now + offset, 0.22, 'sine', freq, freq * 1.16, 0.05);
  });
}

export function playAkatsukiEdgeChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s crimson blade-light resonance forming around Akatsuki
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 540, 2900, 2.2, 0.22);
  playFilteredNoiseBurst(ctx, now + 0.42, 1.06, 'bandpass', 1200, 3800, 2.8, 0.18);
  playToneSweep(ctx, now, 1.44, 'sine', 330, 987.77, 0.08);
  playToneSweep(ctx, now + 0.24, 1.2, 'triangle', 493.88, 1318.51, 0.06);
  // Crisp metallic katana glint harmonics
  [0.14, 0.42, 0.72, 1.02, 1.28].forEach((offset, idx) => {
    const freq = 980 + idx * 240;
    playToneSweep(ctx, now + offset, 0.18, 'sine', freq, freq * 1.32, 0.055);
  });
}

export function playAkatsukiEdgeConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~0.95s red blade-light sweeping inward and locking back into Akatsuki's blade
  playFilteredNoiseBurst(ctx, now, 0.86, 'bandpass', 3200, 440, 2.0, 0.22);
  playToneSweep(ctx, now, 0.78, 'sine', 1174.66, 392.0, 0.085);
  playToneSweep(ctx, now + 0.12, 0.68, 'triangle', 1479.98, 587.33, 0.06);
  // Crisp final katana seal chime
  playToneSweep(ctx, now + 0.68, 0.28, 'sine', 1567.98, 1760.0, 0.08);
  playToneSweep(ctx, now + 0.7, 0.24, 'triangle', 2349.32, 2637.02, 0.045);
}

export function playAkatsukiShinitenDomainSound(isPost = false) {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const dur = isPost ? 1.1 : 1.45;

  // Serene expanding light-blue spiritual domain air & harmonic resonance
  playFilteredNoiseBurst(ctx, now, dur, 'bandpass', 420, 1800, 1.5, 0.16);
  playToneSweep(ctx, now, dur * 0.9, 'sine', 220, 440, 0.065);
  playToneSweep(ctx, now + 0.08, dur * 0.85, 'triangle', 329.63, 659.25, 0.045);

  const chimes = isPost
    ? [0.05, 0.22, 0.42, 0.65]
    : [0.08, 0.34, 0.62, 0.92, 1.2];
  const notes = [659.25, 783.99, 987.77, 1318.51, 1567.98];
  chimes.forEach((offset, idx) => {
    const freq = notes[idx % notes.length];
    playToneSweep(ctx, now + offset, 0.36, 'sine', freq, freq * 1.02, 0.055);
  });
}

export function playYuyuchenInfiniteChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s prismatic temporal burst & harmonic buildup around Yuyuchen
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 620, 3400, 1.9, 0.2);
  playToneSweep(ctx, now, 1.44, 'sine', 349.23, 1046.5, 0.075);
  playToneSweep(ctx, now + 0.22, 1.22, 'triangle', 523.25, 1567.98, 0.055);
  // 7-note iridescent prismatic chime cascade
  const spectrumNotes = [587.33, 659.25, 783.99, 880.0, 1046.5, 1174.66, 1396.91];
  spectrumNotes.forEach((freq, idx) => {
    playToneSweep(ctx, now + 0.06 + idx * 0.18, 0.24, 'sine', freq, freq * 1.18, 0.05);
  });
}

export function playYuyuchenInfiniteConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~0.95s pure white temporal light converging cleanly back into Yuyuchen
  playFilteredNoiseBurst(ctx, now, 0.88, 'bandpass', 3600, 480, 2.1, 0.19);
  playToneSweep(ctx, now, 0.78, 'sine', 1318.51, 440.0, 0.08);
  playToneSweep(ctx, now + 0.1, 0.68, 'triangle', 1760.0, 659.25, 0.055);
  // Crisp white light core lock-in chime
  playToneSweep(ctx, now + 0.66, 0.3, 'sine', 1567.98, 2093.0, 0.075);
  playToneSweep(ctx, now + 0.7, 0.26, 'triangle', 2637.02, 3135.96, 0.04);
}

export function playHaileyGoldenChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s radiant golden sacred resonance gathering around Hailey
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 480, 2800, 2.0, 0.19);
  playToneSweep(ctx, now, 1.44, 'sine', 293.66, 880.0, 0.08);
  playToneSweep(ctx, now + 0.2, 1.24, 'triangle', 440.0, 1318.51, 0.06);
  const holyNotes = [587.33, 739.99, 880.0, 1174.66, 1479.98, 1760.0];
  holyNotes.forEach((freq, idx) => {
    playToneSweep(ctx, now + 0.08 + idx * 0.21, 0.26, 'sine', freq, freq * 1.12, 0.055);
  });
}

export function playHaileyGoldenBeamSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Piercing golden holy beam launch + radiant impact burst
  playFilteredNoiseBurst(ctx, now, 0.78, 'bandpass', 2600, 560, 1.4, 0.32);
  playToneSweep(ctx, now, 0.28, 'sawtooth', 1480, 520, 0.09);
  playToneSweep(ctx, now + 0.14, 0.56, 'sine', 180, 44, 0.24);
  playFilteredNoiseBurst(ctx, now + 0.14, 0.68, 'lowpass', 2800, 380, 0.9, 0.28);
  [0.14, 0.24, 0.36, 0.5].forEach((offset, idx) => {
    const freq = [1174.66, 1479.98, 1760.0, 2349.32][idx];
    playToneSweep(ctx, now + offset, 0.28, 'sine', freq, freq * 1.08, 0.055);
  });
}

export function playColdMoonJudgmentSound(outcome: 'damage' | 'slow' | 'shield') {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  if (outcome === 'damage') {
    playToneSweep(ctx, now, 0.45, 'sine', 987.77, 1318.51, 0.06);
    playToneSweep(ctx, now + 0.06, 0.38, 'triangle', 1479.98, 1975.53, 0.045);
  } else if (outcome === 'slow') {
    playToneSweep(ctx, now, 0.5, 'sine', 880.0, 523.25, 0.06);
    playToneSweep(ctx, now + 0.08, 0.44, 'triangle', 659.25, 392.0, 0.04);
  } else {
    playToneSweep(ctx, now, 0.52, 'sine', 523.25, 783.99, 0.065);
    playToneSweep(ctx, now + 0.09, 0.45, 'triangle', 783.99, 1046.5, 0.045);
  }
}

export function playLushadelaPrayerLinkSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s shimmering silver moonlight link rising between the moon circle and Lushadela
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 720, 3200, 2.4, 0.14);
  playToneSweep(ctx, now, 1.44, 'sine', 392.0, 783.99, 0.07);
  playToneSweep(ctx, now + 0.18, 1.24, 'triangle', 587.33, 1174.66, 0.05);
  const silverChimes = [659.25, 783.99, 987.77, 1174.66, 1479.98, 1760.0];
  silverChimes.forEach((freq, idx) => {
    playToneSweep(ctx, now + 0.1 + idx * 0.21, 0.34, 'sine', freq, freq * 1.06, 0.05);
  });
}

export function playLushadelaPrayerConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~0.95s serene silver moonlight converging back around Lushadela
  playFilteredNoiseBurst(ctx, now, 0.88, 'bandpass', 2800, 620, 2.1, 0.14);
  playToneSweep(ctx, now, 0.78, 'sine', 1174.66, 493.88, 0.07);
  playToneSweep(ctx, now + 0.1, 0.68, 'triangle', 1479.98, 739.99, 0.045);
  playToneSweep(ctx, now + 0.62, 0.34, 'sine', 1318.51, 1567.98, 0.065);
  playToneSweep(ctx, now + 0.66, 0.28, 'triangle', 1975.53, 2349.32, 0.038);
}

export function playAilanGhostGatherSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~1.5s eerie swirling abyssal mist & spectral ghost whispers converging on Ailan
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 380, 1900, 3.2, 0.16);
  playFilteredNoiseBurst(ctx, now + 0.35, 1.1, 'bandpass', 920, 2600, 3.8, 0.12);
  playToneSweep(ctx, now, 1.42, 'sine', 196.0, 440.0, 0.075);
  playToneSweep(ctx, now + 0.18, 1.22, 'triangle', 293.66, 622.25, 0.05);
  // Hollow spectral ghost cries swelling inward
  [0.12, 0.38, 0.66, 0.94, 1.22].forEach((offset, idx) => {
    const freq = [415.3, 493.88, 554.37, 659.25, 783.99][idx];
    playToneSweep(ctx, now + offset, 0.32, 'sine', freq * 1.14, freq * 0.92, 0.045);
  });
}

export function playAilanWhiteLightLinkSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Blinding white doorway surge + resonant pure light beam locking Ailan to target
  playFilteredNoiseBurst(ctx, now, 0.82, 'bandpass', 2400, 520, 1.5, 0.24);
  playToneSweep(ctx, now, 0.45, 'sine', 140, 48, 0.18);
  playToneSweep(ctx, now, 0.92, 'sine', 1046.5, 587.33, 0.08);
  playToneSweep(ctx, now + 0.08, 0.85, 'triangle', 1567.98, 880.0, 0.05);
  [0.06, 0.22, 0.44, 0.68].forEach((offset, idx) => {
    const freq = [1318.51, 1567.98, 1760.0, 2093.0][idx];
    playToneSweep(ctx, now + offset, 0.28, 'sine', freq, freq * 1.04, 0.045);
  });
}

export function playCelesaCannonChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~1.5s escalating artillery salvo & brass lock-on sirens around Celesa
  playFilteredNoiseBurst(ctx, now, 1.46, 'lowpass', 420, 2400, 1.5, 0.24);
  playToneSweep(ctx, now, 1.44, 'sawtooth', 196.0, 587.33, 0.065);
  playToneSweep(ctx, now + 0.16, 1.24, 'triangle', 293.66, 880.0, 0.055);
  [0.12, 0.44, 0.78, 1.12].forEach((offset, idx) => {
    scheduleTaikoKick(ctx, getSfxDest(ctx), now + offset, idx === 3);
    playFilteredNoiseBurst(ctx, now + offset, 0.26, 'bandpass', 720 + idx * 240, 260, 1.4, 0.24);
  });
}

export function playCelesaFlameConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~0.95s golden-scarlet embers sweeping inward & locking around Celesa
  playFilteredNoiseBurst(ctx, now, 0.88, 'bandpass', 2900, 420, 1.9, 0.22);
  playToneSweep(ctx, now, 0.78, 'sine', 1046.5, 349.23, 0.075);
  playToneSweep(ctx, now + 0.1, 0.68, 'triangle', 1396.91, 523.25, 0.05);
  playToneSweep(ctx, now + 0.64, 0.3, 'sine', 1174.66, 1567.98, 0.07);
  playToneSweep(ctx, now + 0.68, 0.26, 'triangle', 1760.0, 2349.32, 0.045);
}

export function playIneStarlightChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~1.5s shimmering celestial starlight & rapier harmonic resonance gathering around Ine
  playFilteredNoiseBurst(ctx, now, 1.44, 'bandpass', 900, 3800, 2.5, 0.16);
  playToneSweep(ctx, now, 1.42, 'sine', 523.25, 1318.51, 0.07);
  playToneSweep(ctx, now + 0.18, 1.22, 'triangle', 783.99, 1975.53, 0.05);
  const starNotes = [880.0, 1046.5, 1318.51, 1567.98, 1975.53, 2349.32, 2637.02];
  starNotes.forEach((freq, idx) => {
    playToneSweep(ctx, now + 0.06 + idx * 0.19, 0.28, 'sine', freq, freq * 1.15, 0.048);
  });
}

export function playIneStarlightStrikeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // High-speed shooting-star launch whoosh -> sharp star-shatter target impact burst (~180ms)
  playFilteredNoiseBurst(ctx, now, 0.22, 'bandpass', 1800, 4400, 1.6, 0.24);
  playToneSweep(ctx, now, 0.18, 'sine', 1975.53, 3135.96, 0.08);
  playToneSweep(ctx, now + 0.17, 0.48, 'sine', 180, 46, 0.24);
  playFilteredNoiseBurst(ctx, now + 0.17, 0.62, 'bandpass', 3200, 520, 1.2, 0.3);
  [0.17, 0.24, 0.34, 0.46].forEach((offset, idx) => {
    const freq = [1567.98, 2093.0, 2637.02, 3135.96][idx];
    playToneSweep(ctx, now + offset, 0.3, 'sine', freq, freq * 1.06, 0.055);
  });
}

export function playNitonaPyramidBuildSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  playFilteredNoiseBurst(ctx, now, 1.44, 'bandpass', 460, 2200, 2.2, 0.16);
  playToneSweep(ctx, now, 1.42, 'sine', 293.66, 587.33, 0.08);
  playToneSweep(ctx, now + 0.18, 1.24, 'triangle', 440.0, 880.0, 0.055);
  const pharaonicChimes = [587.33, 622.25, 783.99, 932.33, 1174.66, 1396.91];
  pharaonicChimes.forEach((freq, idx) => {
    playToneSweep(ctx, now + 0.12 + idx * 0.21, 0.28, 'sine', freq, freq * 1.06, 0.048);
  });
}

export function playNitonaPyramidDisperseSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  playFilteredNoiseBurst(ctx, now, 0.85, 'highpass', 1800, 520, 1.4, 0.22);
  playToneSweep(ctx, now, 0.42, 'sine', 220.0, 62.0, 0.16);
  playToneSweep(ctx, now + 0.04, 0.82, 'sine', 1396.91, 698.46, 0.065);
  [0.05, 0.16, 0.28, 0.42, 0.58, 0.74].forEach((offset, idx) => {
    const freq = [1567.98, 1864.66, 2093.0, 2349.32, 2793.83, 3135.96][idx];
    playToneSweep(ctx, now + offset, 0.26, 'sine', freq, freq * 1.09, 0.042);
  });
}

export function playVaChaosRadiantChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s radiant pure-white aura burst & ascending celestial harmonic swell around Vivian
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 720, 3600, 2.2, 0.17);
  playToneSweep(ctx, now, 1.44, 'sine', 392.0, 1174.66, 0.075);
  playToneSweep(ctx, now + 0.18, 1.24, 'triangle', 587.33, 1567.98, 0.055);
  [0.08, 0.32, 0.58, 0.86, 1.16].forEach((offset, idx) => {
    const freq = [659.25, 783.99, 987.77, 1318.51, 1760.0][idx];
    playToneSweep(ctx, now + offset, 0.28, 'sine', freq, freq * 1.12, 0.048);
  });
}

export function playVaChaosDarkConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~0.95s abyssal obsidian-violet chaos energy pulling sharply inward onto Anastasia
  playFilteredNoiseBurst(ctx, now, 0.88, 'bandpass', 2400, 260, 2.0, 0.22);
  playToneSweep(ctx, now, 0.8, 'sawtooth', 440.0, 110.0, 0.055);
  playToneSweep(ctx, now + 0.06, 0.74, 'sine', 659.25, 164.81, 0.075);
  // Deep chaos core lock-in resonance
  playToneSweep(ctx, now + 0.62, 0.34, 'sine', 146.83, 65.41, 0.14);
  playToneSweep(ctx, now + 0.66, 0.28, 'triangle', 493.88, 329.63, 0.045);
}

export function playVaOrderDarkChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s dark obsidian-violet chaos aura bursting outward around Anastasia before Order returns
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 320, 2400, 1.9, 0.22);
  playToneSweep(ctx, now, 1.44, 'sawtooth', 146.83, 440.0, 0.055);
  playToneSweep(ctx, now + 0.16, 1.24, 'sine', 196.0, 587.33, 0.075);
  [0.1, 0.36, 0.64, 0.94, 1.22].forEach((offset, idx) => {
    const freq = [293.66, 349.23, 440.0, 587.33, 880.0][idx];
    playToneSweep(ctx, now + offset, 0.26, 'triangle', freq, freq * 1.1, 0.045);
  });
}

export function playVaOrderWhiteConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~0.95s pure radiant white order light sweeping inward and locking onto Vivian
  playFilteredNoiseBurst(ctx, now, 0.88, 'bandpass', 3400, 760, 2.0, 0.18);
  playToneSweep(ctx, now, 0.8, 'sine', 1318.51, 523.25, 0.07);
  playToneSweep(ctx, now + 0.08, 0.72, 'triangle', 1760.0, 659.25, 0.05);
  [0.12, 0.34, 0.56, 0.74].forEach((offset, idx) => {
    const freq = [1046.5, 1318.51, 1567.98, 2093.0][idx];
    playToneSweep(ctx, now + offset, 0.28, 'sine', freq, freq * 1.04, 0.046);
  });
}

export function playSotetsuStormChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s howling tempest vortex swirling around Sotetsu + armored iron resonance
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 260, 2200, 2.1, 0.24);
  playFilteredNoiseBurst(ctx, now + 0.24, 1.22, 'highpass', 1200, 3200, 1.4, 0.14);
  playToneSweep(ctx, now, 1.44, 'sawtooth', 98.0, 220.0, 0.06);
  playToneSweep(ctx, now + 0.18, 1.24, 'triangle', 146.83, 329.63, 0.055);
  [0.1, 0.42, 0.74, 1.08].forEach((offset, idx) => {
    scheduleTaikoKick(ctx, getSfxDest(ctx), now + offset, idx >= 2);
  });
}

export function playSotetsuEarthshakerSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Massive earthshaker ground slam + seismic shockwaves + cascading rock rumble
  scheduleTaikoKick(ctx, getSfxDest(ctx), now, true);
  playToneSweep(ctx, now, 0.65, 'sine', 120.0, 34.0, 0.32);
  playToneSweep(ctx, now, 0.52, 'sawtooth', 165.0, 42.0, 0.12);
  playFilteredNoiseBurst(ctx, now, 0.92, 'lowpass', 1900, 160, 1.2, 0.34);
  [0.14, 0.34, 0.56, 0.78].forEach((offset, idx) => {
    scheduleTaikoKick(ctx, getSfxDest(ctx), now + offset, idx === 0);
    playFilteredNoiseBurst(ctx, now + offset, 0.28, 'lowpass', 720 - idx * 90, 120, 1.3, 0.22 - idx * 0.03);
  });
}

export function playLuoluoweiInspirationSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Crisp bright "靈光一閃" crystalline spark chime + warm rising realization shimmer (~1.5s)
  playToneSweep(ctx, now, 0.28, 'sine', 1318.51, 2637.02, 0.14);
  playToneSweep(ctx, now + 0.04, 0.42, 'triangle', 1760.0, 2093.0, 0.09);
  [0.18, 0.42, 0.72, 1.05].forEach((offset, idx) => {
    const freq = [1046.5, 1318.51, 1567.98, 2093.0][idx];
    playToneSweep(ctx, now + offset, 0.42, 'sine', freq, freq * 1.03, 0.065);
  });
  playToneSweep(ctx, now + 0.12, 1.32, 'sine', 523.25, 1046.5, 0.048);
}

export function playLuoluoweiHaloAuraSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Radiant golden-white halo chord resonance swirling smoothly around Luoluowei
  [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, idx) => {
    playToneSweep(ctx, now + idx * 0.05, 1.05, 'sine', freq * 0.99, freq * 1.015, 0.068 - idx * 0.008);
  });
  playFilteredNoiseBurst(ctx, now, 0.9, 'bandpass', 1400, 3200, 2.4, 0.07);
}

export function playAuthorJoyBurstSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Cheerful bouncing playful major arpeggio + festive sparkle chimes (~1.5s)
  const notes = [523.25, 659.25, 783.99, 1046.5, 987.77, 1046.5, 1318.51];
  notes.forEach((freq, idx) => {
    const start = now + idx * 0.17;
    playToneSweep(ctx, start, 0.28, 'triangle', freq, freq * 1.02, 0.09);
    playToneSweep(ctx, start + 0.03, 0.24, 'sine', freq * 2, freq * 2.01, 0.038);
  });
  playToneSweep(ctx, now + 0.05, 1.38, 'sine', 523.25, 1046.5, 0.045);
}

export function playAuthorJoyConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Joyful warm major chord converging shimmer
  [659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((freq, idx) => {
    playToneSweep(ctx, now + idx * 0.045, 0.96, 'sine', freq * 1.01, freq, 0.075 - idx * 0.008);
  });
  playFilteredNoiseBurst(ctx, now, 0.72, 'bandpass', 1600, 3400, 2.2, 0.055);
}

export function playDaioshukeElectricChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s surging high-voltage electric currents crackling around Daioshuke
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 1400, 5200, 2.6, 0.22);
  playToneSweep(ctx, now, 1.44, 'sawtooth', 165.0, 520.0, 0.065);
  playToneSweep(ctx, now + 0.14, 1.28, 'square', 330.0, 1046.5, 0.042);
  [0.06, 0.26, 0.48, 0.72, 0.96, 1.18, 1.34].forEach((offset, idx) => {
    const base = 1100 + idx * 240;
    playFilteredNoiseBurst(ctx, now + offset, 0.11, 'highpass', base, base * 1.8, 3.0, 0.16);
    playToneSweep(ctx, now + offset, 0.14, 'sawtooth', base * 0.85, base * 1.45, 0.045);
  });
}

export function playDaioshukeElectricConvergeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // ~0.95s ionized cyan lightning arcs snapping back into Daioshuke's chest core
  playFilteredNoiseBurst(ctx, now, 0.88, 'bandpass', 4800, 620, 2.3, 0.22);
  playToneSweep(ctx, now, 0.76, 'sawtooth', 1320.0, 220.0, 0.06);
  playToneSweep(ctx, now + 0.08, 0.7, 'sine', 1760.0, 440.0, 0.075);
  [0.08, 0.28, 0.5, 0.72].forEach((offset, idx) => {
    const freq = [2200, 1760, 1320, 880][idx];
    playFilteredNoiseBurst(ctx, now + offset, 0.09, 'highpass', freq, freq * 0.55, 2.8, 0.13);
  });
  playToneSweep(ctx, now + 0.68, 0.3, 'sine', 523.25, 1046.5, 0.085);
}

export function playKagetsukiHellGateCloudSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s dark storm clouds swirling & ominous shinobi tension around Kagetsuki
  playFilteredNoiseBurst(ctx, now, 1.48, 'bandpass', 180, 980, 1.8, 0.24);
  playFilteredNoiseBurst(ctx, now + 0.18, 1.28, 'lowpass', 520, 140, 1.3, 0.22);
  playToneSweep(ctx, now, 1.45, 'sawtooth', 92.5, 55.0, 0.055);
  playToneSweep(ctx, now + 0.25, 1.2, 'sine', 164.81, 110.0, 0.065);
  // Subtle metallic kunai glint chimes rising through the dark mist
  [0.24, 0.68, 1.12].forEach((offset, idx) => {
    const base = 1320 + idx * 340;
    playToneSweep(ctx, now + offset, 0.22, 'triangle', base, base * 1.18, 0.042);
  });
}

export function playKagetsukiHellGateBloodBurstSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Razor-sharp fatal slash followed immediately by crimson blood-splatter burst on target
  playFilteredNoiseBurst(ctx, now, 0.14, 'highpass', 2600, 6200, 1.6, 0.28);
  playToneSweep(ctx, now, 0.18, 'sawtooth', 1480, 180, 0.14);
  scheduleTaikoKick(ctx, getSfxDest(ctx), now + 0.02, true);
  // Pressurized wet crimson burst + spatter droplets
  playFilteredNoiseBurst(ctx, now + 0.04, 0.48, 'bandpass', 1100, 260, 1.4, 0.3);
  [0.09, 0.17, 0.27, 0.39].forEach((offset, idx) => {
    playFilteredNoiseBurst(
      ctx,
      now + offset,
      0.13,
      'bandpass',
      1750 - idx * 240,
      480,
      2.1,
      0.16 - idx * 0.025
    );
  });
}

export function playManasLushLifeChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s lush forest awakening: warm rustling leaves + ascending emerald crystal chimes
  playFilteredNoiseBurst(ctx, now, 1.45, 'bandpass', 420, 1450, 1.5, 0.14);
  playToneSweep(ctx, now, 1.4, 'sine', 261.63, 392.0, 0.055);
  [0.08, 0.28, 0.5, 0.74, 1.0, 1.24].forEach((offset, idx) => {
    const chordFreqs = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51];
    const freq = chordFreqs[idx] ?? 783.99;
    playToneSweep(ctx, now + offset, 0.34, 'triangle', freq, freq * 1.03, 0.045);
  });
}

export function playManasLifeWindSweepSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Sweeping pale-green Wind of Life across the battlefield + shimmering healing chimes
  playFilteredNoiseBurst(ctx, now, 1.12, 'bandpass', 360, 2100, 1.35, 0.22);
  playFilteredNoiseBurst(ctx, now + 0.12, 0.95, 'highpass', 780, 1900, 1.2, 0.14);
  playToneSweep(ctx, now, 0.96, 'sine', 392.0, 783.99, 0.075);
  playToneSweep(ctx, now + 0.08, 0.92, 'triangle', 523.25, 1046.5, 0.06);
  [0.1, 0.24, 0.4, 0.58, 0.76].forEach((offset, idx) => {
    const notes = [659.25, 783.99, 987.77, 1174.66, 1318.51];
    const f = notes[idx] ?? 987.77;
    playToneSweep(ctx, now + offset, 0.28, 'sine', f, f * 1.02, 0.042);
  });
}

export function playAdventureVictoryFanfare() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Triumphant ascending brass/chime arpeggio + warm sustained major chord
  const notes = [
    { freq: 392.0, offset: 0, dur: 0.36, gain: 0.09 },
    { freq: 523.25, offset: 0.12, dur: 0.38, gain: 0.095 },
    { freq: 659.25, offset: 0.24, dur: 0.42, gain: 0.1 },
    { freq: 783.99, offset: 0.38, dur: 0.72, gain: 0.11 },
    { freq: 1046.5, offset: 0.54, dur: 1.35, gain: 0.12 },
  ];
  notes.forEach(({ freq, offset, dur, gain }) => {
    playToneSweep(ctx, now + offset, dur, 'triangle', freq * 0.995, freq, gain);
    playToneSweep(ctx, now + offset + 0.01, dur * 0.9, 'sine', freq * 2, freq * 2, gain * 0.32);
  });
  playFilteredNoiseBurst(ctx, now + 0.48, 0.75, 'bandpass', 1800, 4200, 2.2, 0.055);
}

export function playAdventureDefeatSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Low resonant steel-clash impact + descending minor requiem tone
  playFilteredNoiseBurst(ctx, now, 0.42, 'lowpass', 1100, 140, 1.8, 0.18);
  playToneSweep(ctx, now, 0.95, 'triangle', 146.83, 98.0, 0.12);
  playToneSweep(ctx, now + 0.16, 0.85, 'sine', 349.23, 261.63, 0.075);
  playToneSweep(ctx, now + 0.42, 1.25, 'sine', 293.66, 196.0, 0.08);
  playToneSweep(ctx, now + 0.72, 1.4, 'triangle', 220.0, 146.83, 0.065);
}

export function playCalawayGallopChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s galloping horse hoofbeat rhythm + desert canyon wind gust + silver revolver cylinder spin
  playFilteredNoiseBurst(ctx, now, 1.48, 'bandpass', 380, 1650, 1.4, 0.2);

  // Classic triplet gallop cadence (da-da-dum ... da-da-dum) accelerating slightly
  const hoofTimes = [0.06, 0.2, 0.34, 0.56, 0.7, 0.84, 1.04, 1.17, 1.3];
  hoofTimes.forEach((offset, idx) => {
    const isHeavyBeat = idx % 3 === 2;
    const t = now + offset;
    playToneSweep(ctx, t, 0.085, 'triangle', isHeavyBeat ? 148 : 184, isHeavyBeat ? 54 : 68, isHeavyBeat ? 0.24 : 0.16);
    playFilteredNoiseBurst(ctx, t, 0.06, 'bandpass', isHeavyBeat ? 760 : 1080, 320, 1.8, isHeavyBeat ? 0.19 : 0.13);
  });

  // Crisp metallic revolver cylinder spin & hammer cock clicks
  [0.14, 0.44, 0.76, 1.1, 1.38].forEach((offset, idx) => {
    const freq = 2250 + idx * 190;
    playToneSweep(ctx, now + offset, 0.055, 'sine', freq, freq * 0.78, 0.065);
  });
}

export function playCalawayLuckySparklesSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Shimmering golden starlight & lucky desert breeze chimes showering onto Calaway
  playFilteredNoiseBurst(ctx, now, 0.95, 'highpass', 1900, 4800, 2.0, 0.12);
  const luckyNotes = [783.99, 987.77, 1174.66, 1567.98, 1975.53, 2349.32, 2637.02];
  luckyNotes.forEach((freq, idx) => {
    const t = now + idx * 0.085;
    playToneSweep(ctx, t, 0.36, 'sine', freq, freq * 1.03, 0.068 - idx * 0.005);
    playToneSweep(ctx, t + 0.02, 0.28, 'triangle', freq * 1.5, freq * 1.51, 0.028);
  });
}

export function playEndaratGhostFireChargeSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // 1.5s eerie spectral blue ghost-fire ignition & ghostly resonance around Endarat
  playFilteredNoiseBurst(ctx, now, 1.46, 'bandpass', 240, 1480, 1.75, 0.2);
  playFilteredNoiseBurst(ctx, now + 0.22, 1.18, 'lowpass', 540, 160, 1.4, 0.18);
  playToneSweep(ctx, now, 1.45, 'sawtooth', 82.41, 55.0, 0.055);
  playToneSweep(ctx, now + 0.18, 1.24, 'sine', 146.83, 110.0, 0.065);
  // Eerie phantom wisp bell harmonics flickering around Endarat
  [
    { offset: 0.12, freq: 587.33 },
    { offset: 0.44, freq: 698.46 },
    { offset: 0.78, freq: 880.0 },
    { offset: 1.12, freq: 1046.5 },
  ].forEach(({ offset, freq }) => {
    playToneSweep(ctx, now + offset, 0.36, 'sine', freq, freq * 0.94, 0.048);
    playToneSweep(ctx, now + offset + 0.03, 0.28, 'triangle', freq * 1.5, freq * 1.42, 0.024);
  });
}

export function playEndaratGhostFireSweepSound() {
  const ctx = getSfxCtx();
  if (!ctx) return;
  const now = ctx.currentTime;

  // Full-screen sweeping azure ghost-fire wave across the entire battlefield
  playFilteredNoiseBurst(ctx, now, 1.18, 'bandpass', 320, 2150, 1.3, 0.26);
  playFilteredNoiseBurst(ctx, now + 0.08, 0.98, 'lowpass', 920, 180, 1.4, 0.22);
  scheduleTaikoKick(ctx, getSfxDest(ctx), now + 0.02, true);
  playToneSweep(ctx, now, 1.05, 'sawtooth', 123.47, 51.91, 0.075);
  playToneSweep(ctx, now + 0.06, 0.96, 'sine', 293.66, 146.83, 0.085);
  // Cascading spectral embers shimmering through the blue blaze
  [0.1, 0.24, 0.4, 0.58, 0.76].forEach((offset, idx) => {
    const freq = 783.99 + idx * 140;
    playToneSweep(ctx, now + offset, 0.3, 'sine', freq, freq * 0.88, 0.042);
  });
}





