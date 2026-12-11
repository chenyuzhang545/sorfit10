import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import type { PlayerSide } from '../types/game';
import { getEffectiveVideoVolume, getSoundMuted, setCinematicAudioOverride } from '../utils/sound';

export interface ActiveLiUltimate {
  id: string;
  side: PlayerSide;
  playerName: string;
}

interface LiUltimateOverlayProps {
  active: ActiveLiUltimate | null;
  speedMultiplier?: 1 | 2;
  /** Fires slightly before video ends so the falling water curtain overlaps smoothly over the final frames */
  onTriggerWaterCurtain: () => void;
  onComplete: () => void;
  onSkip: () => void;
}

const LI_ULTIMATE_VIDEO_SRC = '/assets/aistudio/video_1196603_cf6abc9d.mp4';
/** Trigger falling water curtain ~0.46s before the video ends so the curtain covers the viewport seamlessly on video end */
const CURTAIN_OVERLAP_SEC = 0.46;

let cachedLiBlobUrl: string | null = null;
let liPreloadPromise: Promise<string | null> | null = null;

export function preloadLiUltimateAssets() {
  if (cachedLiBlobUrl || liPreloadPromise || typeof window === 'undefined') return;
  liPreloadPromise = (async () => {
    try {
      const res = await fetch(LI_ULTIMATE_VIDEO_SRC, { cache: 'default' });
      if (!res.ok) {
        liPreloadPromise = null;
        return null;
      }
      const contentType = res.headers.get('content-type') || '';
      if (contentType && !contentType.includes('video') && !contentType.includes('octet-stream')) {
        liPreloadPromise = null;
        return null;
      }
      const rawBlob = await res.blob();
      if (!rawBlob || rawBlob.size === 0) {
        liPreloadPromise = null;
        return null;
      }
      const typedBlob = rawBlob.type.startsWith('video/')
        ? rawBlob
        : new Blob([rawBlob], { type: 'video/mp4' });
      cachedLiBlobUrl = URL.createObjectURL(typedBlob);
      return cachedLiBlobUrl;
    } catch {
      liPreloadPromise = null;
      return null;
    }
  })();
}

function getLiCandidateSources(): string[] {
  return cachedLiBlobUrl ? [cachedLiBlobUrl, LI_ULTIMATE_VIDEO_SRC] : [LI_ULTIMATE_VIDEO_SRC];
}

export const LiUltimateOverlay: React.FC<LiUltimateOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onTriggerWaterCurtain,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const curtainTriggeredRef = useRef(false);
  const playInFlightRef = useRef(false);
  const activeKeyRef = useRef<string | null>(null);
  const candidateIndexRef = useRef(0);
  const candidatesRef = useRef<string[]>([]);

  const onTriggerWaterCurtainRef = useRef(onTriggerWaterCurtain);
  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onTriggerWaterCurtainRef.current = onTriggerWaterCurtain;
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const activeId = active?.id ?? null;

  const [videoSrc, setVideoSrc] = useState<string>(() => getLiCandidateSources()[0]);
  const [videoMuted, setVideoMuted] = useState<boolean>(() => getSoundMuted());
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState(false);

  useEffect(() => {
    if (activeId && activeKeyRef.current !== activeId) {
      activeKeyRef.current = activeId;
      const candidates = getLiCandidateSources();
      candidatesRef.current = candidates;
      candidateIndexRef.current = 0;
      setVideoSrc(candidates[0]);
    } else if (!activeId && activeKeyRef.current !== null) {
      activeKeyRef.current = null;
    }
  }, [activeId]);

  const fireWaterCurtainOnce = useCallback(() => {
    if (curtainTriggeredRef.current) return;
    curtainTriggeredRef.current = true;
    onTriggerWaterCurtainRef.current();
  }, []);

  const finishOverlay = useCallback(
    (skipped: boolean) => {
      if (completedRef.current) return;
      completedRef.current = true;
      playInFlightRef.current = false;
      fireWaterCurtainOnce();
      const vid = videoRef.current;
      if (vid) {
        try {
          vid.pause();
        } catch {
          // Ignore pause errors
        }
      }
      setCinematicAudioOverride(false);
      if (skipped) {
        onSkipRef.current();
      } else {
        onCompleteRef.current();
      }
    },
    [fireWaterCurtainOnce]
  );

  const attemptPlay = useCallback(async () => {
    const vid = videoRef.current;
    if (!vid || completedRef.current || playInFlightRef.current || !vid.paused) return;

    playInFlightRef.current = true;
    const preferMuted = getSoundMuted() || autoplayMutedFallback;
    vid.muted = preferMuted;
    vid.volume = getEffectiveVideoVolume();
    vid.playbackRate = speedMultiplier;

    try {
      await vid.play();
    } catch (err) {
      if (completedRef.current) return;
      const errName = err instanceof DOMException ? err.name : '';
      if (errName === 'AbortError') return;
      // Fallback to muted playback if browser blocks unmuted autoplay (e.g. AI/online opponent turn)
      try {
        vid.muted = true;
        setVideoMuted(true);
        setAutoplayMutedFallback(true);
        await vid.play();
      } catch (mutedErr) {
        if (completedRef.current) return;
        const mutedErrName = mutedErr instanceof DOMException ? mutedErr.name : '';
        if (mutedErrName === 'AbortError') return;
        if (vid.readyState < 2) return;
        const nextIdx = candidateIndexRef.current + 1;
        if (nextIdx < candidatesRef.current.length) {
          candidateIndexRef.current = nextIdx;
          setVideoSrc(candidatesRef.current[nextIdx]);
          return;
        }
        finishOverlay(false);
      }
    } finally {
      playInFlightRef.current = false;
    }
  }, [autoplayMutedFallback, finishOverlay, speedMultiplier]);

  useEffect(() => {
    if (!active) {
      completedRef.current = false;
      curtainTriggeredRef.current = false;
      playInFlightRef.current = false;
      setAutoplayMutedFallback(false);
      return;
    }

    preloadLiUltimateAssets();
    completedRef.current = false;
    curtainTriggeredRef.current = false;
    playInFlightRef.current = false;
    setAutoplayMutedFallback(false);

    const initialMuted = getSoundMuted();
    setVideoMuted(initialMuted);
    setCinematicAudioOverride(true);

    let rafId = 0;
    let cancelled = false;

    const watchForCurtainOverlap = () => {
      if (cancelled || completedRef.current) return;
      const vid = videoRef.current;
      if (
        vid &&
        !curtainTriggeredRef.current &&
        Number.isFinite(vid.duration) &&
        vid.duration > 1 &&
        vid.duration - vid.currentTime <= CURTAIN_OVERLAP_SEC * speedMultiplier
      ) {
        fireWaterCurtainOnce();
      }
      rafId = window.requestAnimationFrame(watchForCurtainOverlap);
    };

    rafId = window.requestAnimationFrame(watchForCurtainOverlap);

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        finishOverlay(true);
      }
    };
    window.addEventListener('keydown', handleKey);

    const safetyTimer = window.setTimeout(() => {
      finishOverlay(false);
    }, Math.round(14_000 / speedMultiplier));

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(safetyTimer);
      window.removeEventListener('keydown', handleKey);
      const vid = videoRef.current;
      if (vid) {
        try {
          vid.pause();
        } catch {
          // Ignore pause errors
        }
      }
      setCinematicAudioOverride(false);
    };
  }, [active, finishOverlay, fireWaterCurtainOnce, speedMultiplier]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speedMultiplier;
    }
  }, [active, speedMultiplier, videoSrc]);

  useEffect(() => {
    if (!active) return;
    const playRafId = window.requestAnimationFrame(() => {
      void attemptPlay();
    });
    return () => window.cancelAnimationFrame(playRafId);
  }, [active, videoSrc, attemptPlay]);

  const handleVideoCanPlay = () => {
    void attemptPlay();
  };

  const handleVideoError = () => {
    if (completedRef.current) return;
    playInFlightRef.current = false;
    const nextIdx = candidateIndexRef.current + 1;
    if (nextIdx < candidatesRef.current.length) {
      candidateIndexRef.current = nextIdx;
      setVideoSrc(candidatesRef.current[nextIdx]);
      return;
    }
    finishOverlay(false);
  };

  const handleUnmuteClick = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = false;
    setVideoMuted(false);
    setAutoplayMutedFallback(false);
    if (vid.paused) {
      vid.play().catch(() => {});
    }
  };

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={active.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="fixed inset-0 z-[90] w-screen h-screen bg-black select-none overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="璃 奧義動畫 清浪碧海斷銀刀"
        >
          <video
            ref={videoRef}
            key={`${active.id}:${videoSrc}`}
            src={videoSrc}
            autoPlay
            playsInline
            preload="auto"
            muted={videoMuted}
            onLoadedData={handleVideoCanPlay}
            onCanPlay={handleVideoCanPlay}
            onTimeUpdate={(e) => {
              const vid = e.currentTarget;
              if (
                !curtainTriggeredRef.current &&
                Number.isFinite(vid.duration) &&
                vid.duration > 1 &&
                vid.duration - vid.currentTime <= CURTAIN_OVERLAP_SEC * speedMultiplier
              ) {
                fireWaterCurtainOnce();
              }
            }}
            onEnded={() => finishOverlay(false)}
            onError={handleVideoError}
            className="w-full h-full object-cover bg-black"
          />

          {/* Only shown when browser autoplay policy forces muted start */}
          {autoplayMutedFallback && videoMuted && (
            <button
              type="button"
              onClick={handleUnmuteClick}
              aria-label="開啟音效"
              className="fixed bottom-5 right-5 z-20 inline-flex items-center justify-center w-11 h-11 rounded-full bg-black/55 hover:bg-black/75 border border-white/25 text-white backdrop-blur-sm transition-colors cursor-pointer"
            >
              <Volume2 className="w-5 h-5" aria-hidden="true" />
            </button>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
