import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { FastForward, Volume2 } from 'lucide-react';
import { PlayerSide } from '../types/game';

export interface ActiveCelesaBeacon {
  id: string;
  side: PlayerSide;
  playerName: string;
}

interface CelesaBeaconOverlayProps {
  active: ActiveCelesaBeacon | null;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
  onSkip: () => void;
}

const CELESA_BEACON_VIDEO_SRC = '/assets/aistudio/____6b016f5e.mp4';

let preloadedCelesaBeacon = false;

export function preloadCelesaBeaconAssets() {
  if (typeof document === 'undefined' || preloadedCelesaBeacon) return;
  preloadedCelesaBeacon = true;

  const existing = document.querySelector(`link[href="${CELESA_BEACON_VIDEO_SRC}"]`);
  if (!existing) {
    const link = document.createElement('link');
    link.rel = 'preload';
    link.as = 'video';
    link.href = CELESA_BEACON_VIDEO_SRC;
    document.head.appendChild(link);
  }
}

export const CelesaBeaconOverlay: React.FC<CelesaBeaconOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef<boolean>(false);
  const [needsUnmuteTap, setNeedsUnmuteTap] = useState(false);

  const finishOnce = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  useEffect(() => {
    if (!active) {
      completedRef.current = false;
      setNeedsUnmuteTap(false);
      return;
    }

    completedRef.current = false;
    setNeedsUnmuteTap(false);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (!completedRef.current) {
          completedRef.current = true;
          onSkip();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    // Fallback timeout in case video metadata/ended never fires (clip is ~7.1s)
    const fallbackTimer = window.setTimeout(() => {
      finishOnce();
    }, Math.round(10500 / speedMultiplier));

    const videoEl = videoRef.current;
    if (videoEl) {
      videoEl.currentTime = 0;
      videoEl.muted = false;
      videoEl.playbackRate = speedMultiplier;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (!videoRef.current) return;
          videoRef.current.muted = true;
          setNeedsUnmuteTap(true);
          videoRef.current.play().catch(() => {});
        });
      }
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.clearTimeout(fallbackTimer);
    };
  }, [active, finishOnce, onSkip, speedMultiplier]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speedMultiplier;
    }
  }, [active, speedMultiplier]);

  const handleManualUnmute = () => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.muted = false;
    videoEl.play().catch(() => {});
    setNeedsUnmuteTap(false);
  };

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={active.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          className="fixed inset-0 z-[100] bg-black flex items-center justify-center overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="烽火連天演出動畫"
        >
          <video
            ref={videoRef}
            src={CELESA_BEACON_VIDEO_SRC}
            playsInline
            preload="auto"
            onEnded={finishOnce}
            onError={finishOnce}
            className="w-full h-full object-contain bg-black select-none"
          />

          {/* Top-left subtle ultimate attribution */}
          <div className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6 flex flex-col gap-0.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
            <span className="text-[11px] font-bold tracking-[0.22em] text-[#FDBA74]/95 uppercase">
              {active.side === 'left' ? '左方奧義發動' : '右方奧義發動'} · {active.playerName}
            </span>
            <h2 className="font-display text-xl sm:text-2xl font-black text-[#FFF7ED] tracking-wider">
              烽火連天
            </h2>
          </div>

          {/* Controls: Unmute (if autoplay blocked audio) & Skip */}
          <div className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-2 z-20">
            {needsUnmuteTap && (
              <button
                type="button"
                onClick={handleManualUnmute}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#7C2D12]/90 hover:bg-[#9A3412] border border-[#FDBA74]/60 text-xs font-medium text-[#FFEDD5] backdrop-blur-md transition-colors cursor-pointer"
              >
                <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>開啟聲音</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (completedRef.current) return;
                completedRef.current = true;
                onSkip();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-black/70 hover:bg-black/90 border border-white/25 text-xs font-medium text-[#F4F1EA] backdrop-blur-md transition-colors cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#FDBA74]" aria-hidden="true" />
              <span>略過 (Esc)</span>
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
