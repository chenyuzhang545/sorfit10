import React, { useEffect, useRef, useState } from 'react';
import { Music, Play, RotateCcw, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react';
import {
  type AudioSettingsSnapshot,
  getAudioSettingsSnapshot,
  playSfxPreviewSample,
  resetAudioSettings,
  setBgmMuted,
  setBgmVolume,
  setSfxVolume,
  setSoundMuted,
  subscribeAudioSettings,
} from '../utils/sound';

interface AudioSettingsControlProps {
  compact?: boolean;
}

const VOLUME_PRESETS = [0, 25, 50, 75, 100] as const;

export const AudioSettingsControl: React.FC<AudioSettingsControlProps> = ({ compact = false }) => {
  const [open, setOpen] = useState(false);
  const [snapshot, setSnapshot] = useState<AudioSettingsSnapshot>(() =>
    getAudioSettingsSnapshot()
  );
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setSnapshot(getAudioSettingsSnapshot());
    return subscribeAudioSettings(() => {
      setSnapshot(getAudioSettingsSnapshot());
    });
  }, []);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const bgmPercent = Math.round(snapshot.bgmVolume * 100);
  const sfxPercent = Math.round(snapshot.sfxVolume * 100);
  const effectiveBgmPercent = snapshot.soundMuted || snapshot.bgmMuted ? 0 : bgmPercent;
  const effectiveSfxPercent = snapshot.soundMuted ? 0 : sfxPercent;
  const isAllSilent =
    snapshot.soundMuted || ((snapshot.bgmMuted || bgmPercent === 0) && sfxPercent === 0);

  const handleToggleBgmMute = () => {
    if (snapshot.bgmMuted || snapshot.soundMuted || bgmPercent === 0) {
      if (bgmPercent === 0) {
        setBgmVolume(0.75);
      }
      if (snapshot.soundMuted) {
        setSoundMuted(false);
      }
      if (snapshot.bgmMuted) {
        setBgmMuted(false);
      }
    } else {
      setBgmMuted(true);
    }
  };

  const handleToggleSfxMute = () => {
    if (snapshot.soundMuted || sfxPercent === 0) {
      if (sfxPercent === 0) {
        setSfxVolume(0.75);
      }
      setSoundMuted(false);
    } else {
      setSoundMuted(true);
    }
  };

  const handleSfxChange = (percent: number) => {
    setSfxVolume(percent / 100);
  };

  const handleBgmChange = (percent: number) => {
    setBgmVolume(percent / 100);
  };

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="進階音量設定"
        title="進階音量設定（調整音樂與音效滑桿）"
        className={`inline-flex items-center gap-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
          compact
            ? 'px-2 phone-landscape:px-1.5 py-1.5 phone-landscape:py-1'
            : 'px-2.5 py-1.5'
        } ${
          open
            ? 'bg-[#D4A853]/20 border-[#D4A853] text-[#F5C563]'
            : isAllSilent
              ? 'bg-white/5 border-white/10 text-[#94A3B8] hover:text-white hover:bg-white/10'
              : 'bg-white/5 border-white/15 text-[#E2E8F0] hover:border-[#D4A853]/60 hover:text-[#F5C563] hover:bg-white/10'
        }`}
      >
        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className={compact ? 'hidden md:inline phone-landscape:hidden' : 'hidden sm:inline'}>
          音量調節
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="進階音量設定"
          className="fixed sm:absolute right-3 sm:right-0 top-12 sm:top-full sm:mt-2 w-[min(21rem,calc(100vw-1.5rem))] z-[80] rounded-xl border border-[#D4A853]/45 bg-[#0D1322]/98 backdrop-blur-md shadow-[0_20px_50px_rgba(0,0,0,0.75)] p-4 text-left text-[#F4F1EA]"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#F5C563]" aria-hidden="true" />
              <h3 className="text-sm font-bold tracking-wide text-[#F4F1EA]">進階音量設定</h3>
            </div>
            <button
              type="button"
              onClick={() => resetAudioSettings()}
              title="重設背景音樂與音效為 100%"
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-[#94A3B8] hover:text-[#F5C563] hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" aria-hidden="true" />
              <span>重設預設</span>
            </button>
          </div>

          <div className="space-y-4 py-3.5">
            {/* BGM Slider Block */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleBgmMute}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    effectiveBgmPercent === 0
                      ? 'text-[#64748B] hover:text-[#CBD5E1]'
                      : 'text-[#F5C563] hover:text-[#FDE68A]'
                  }`}
                >
                  <Music className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>背景音樂 (BGM)</span>
                </button>
                <span className="font-mono-num tabular-nums text-xs font-bold text-[#F5C563]">
                  {effectiveBgmPercent === 0 ? '已靜音' : `${effectiveBgmPercent}%`}
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={effectiveBgmPercent}
                onChange={(e) => handleBgmChange(Number(e.target.value))}
                aria-label="背景音樂音量"
                className="w-full h-2 rounded-lg bg-[#1E293B] accent-[#F5C563] cursor-pointer"
              />

              <div className="grid grid-cols-5 gap-1">
                {VOLUME_PRESETS.map((preset) => {
                  const isCurrent = effectiveBgmPercent === preset;
                  return (
                    <button
                      key={`bgm-${preset}`}
                      type="button"
                      onClick={() => handleBgmChange(preset)}
                      className={`rounded py-0.5 text-[10px] font-mono-num tabular-nums border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#D4A853]/25 border-[#D4A853] text-[#FDE68A] font-bold'
                          : 'bg-white/5 border-white/10 text-[#94A3B8] hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {preset}%
                    </button>
                  );
                })}
              </div>
            </div>

            {/* SFX Volume Slider Block */}
            <div className="space-y-2 pt-3 border-t border-white/10">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={handleToggleSfxMute}
                  className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                    effectiveSfxPercent === 0
                      ? 'text-[#F87171] hover:text-[#FCA5A5]'
                      : 'text-[#38BDF8] hover:text-[#7DD3FC]'
                  }`}
                >
                  {effectiveSfxPercent === 0 ? (
                    <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>戰鬥音效與動畫</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (effectiveSfxPercent === 0) {
                        setSfxVolume(0.75);
                      }
                      playSfxPreviewSample();
                    }}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-medium bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#7DD3FC] hover:bg-[#38BDF8]/25 transition-colors cursor-pointer"
                  >
                    <Play className="w-2.5 h-2.5" aria-hidden="true" />
                    <span>試聽</span>
                  </button>
                  <span className="font-mono-num tabular-nums text-xs font-bold text-[#38BDF8]">
                    {effectiveSfxPercent === 0 ? '已靜音' : `${effectiveSfxPercent}%`}
                  </span>
                </div>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={effectiveSfxPercent}
                onChange={(e) => handleSfxChange(Number(e.target.value))}
                aria-label="戰鬥音效與動畫音量"
                className="w-full h-2 rounded-lg bg-[#1E293B] accent-[#38BDF8] cursor-pointer"
              />

              <div className="grid grid-cols-5 gap-1">
                {VOLUME_PRESETS.map((preset) => {
                  const isCurrent = effectiveSfxPercent === preset;
                  return (
                    <button
                      key={`sfx-${preset}`}
                      type="button"
                      onClick={() => handleSfxChange(preset)}
                      className={`rounded py-0.5 text-[10px] font-mono-num tabular-nums border transition-colors cursor-pointer ${
                        isCurrent
                          ? 'bg-[#38BDF8]/25 border-[#38BDF8] text-[#BAE6FD] font-bold'
                          : 'bg-white/5 border-white/10 text-[#94A3B8] hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {preset}%
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/10">
            <span className="text-[11px] text-[#94A3B8]">調整後將自動記憶於本機</span>
            <button
              type="button"
              onClick={() => setSoundMuted(!snapshot.soundMuted)}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer ${
                snapshot.soundMuted
                  ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300 hover:bg-emerald-500/25'
                  : 'bg-rose-500/15 border-rose-400/40 text-rose-300 hover:bg-rose-500/25'
              }`}
            >
              {snapshot.soundMuted ? (
                <>
                  <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>恢復所有聲音</span>
                </>
              ) : (
                <>
                  <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>一鍵全靜音</span>
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
