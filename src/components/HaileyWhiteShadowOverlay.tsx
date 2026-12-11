import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import type { PlayerSide } from '../types/game';
import { getEffectiveVideoVolume, getSoundMuted, setCinematicAudioOverride } from '../utils/sound';

export interface ActiveHaileyUltimate {
  id: string;
  side: PlayerSide;
  playerName: string;
}

export interface ActiveHaileyBeamStrike {
  id: string;
  side: PlayerSide;
}

interface HaileyWhiteShadowOverlayProps {
  active: ActiveHaileyUltimate | null;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
  onSkip: () => void;
}

const HAILEY_ULT_SOURCES: string[] = ['/assets/aistudio/___9d98b819.mp4'];

let cachedHaileyBlobUrl: string | null = null;
let haileyPreloadPromise: Promise<string | null> | null = null;

async function fetchHaileyBlobUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { cache: 'default' });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (contentType && !contentType.includes('video') && !contentType.includes('octet-stream')) {
      return null;
    }
    const rawBlob = await res.blob();
    if (!rawBlob || rawBlob.size === 0) return null;
    const typedBlob = rawBlob.type.startsWith('video/')
      ? rawBlob
      : new Blob([rawBlob], { type: 'video/mp4' });
    return URL.createObjectURL(typedBlob);
  } catch {
    return null;
  }
}

export function preloadHaileyUltimateAssets() {
  if (cachedHaileyBlobUrl || haileyPreloadPromise || typeof window === 'undefined') return;
  haileyPreloadPromise = (async () => {
    for (const src of HAILEY_ULT_SOURCES) {
      const blobUrl = await fetchHaileyBlobUrl(src);
      if (blobUrl) {
        cachedHaileyBlobUrl = blobUrl;
        return blobUrl;
      }
    }
    haileyPreloadPromise = null;
    return null;
  })();
}

function getHaileyCandidateSources(): string[] {
  return cachedHaileyBlobUrl
    ? [cachedHaileyBlobUrl, ...HAILEY_ULT_SOURCES]
    : [...HAILEY_ULT_SOURCES];
}

export const HaileyWhiteShadowOverlay: React.FC<HaileyWhiteShadowOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const playInFlightRef = useRef(false);
  const candidateIndexRef = useRef(0);
  const candidatesRef = useRef<string[]>(getHaileyCandidateSources());

  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const [videoSrc, setVideoSrc] = useState<string>(() => getHaileyCandidateSources()[0]);
  const [videoMuted, setVideoMuted] = useState<boolean>(() => getSoundMuted());
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState(false);

  const finishOverlay = useCallback((skipped: boolean) => {
    if (completedRef.current) return;
    completedRef.current = true;
    playInFlightRef.current = false;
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
  }, []);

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
      playInFlightRef.current = false;
      setAutoplayMutedFallback(false);
      return;
    }

    preloadHaileyUltimateAssets();
    const candidates = getHaileyCandidateSources();
    candidatesRef.current = candidates;
    candidateIndexRef.current = 0;
    setVideoSrc(candidates[0]);

    completedRef.current = false;
    playInFlightRef.current = false;
    setAutoplayMutedFallback(false);

    const initialMuted = getSoundMuted();
    setVideoMuted(initialMuted);
    setCinematicAudioOverride(true);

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
  }, [active, finishOverlay, speedMultiplier]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = speedMultiplier;
    }
  }, [active, speedMultiplier, videoSrc]);

  useEffect(() => {
    if (!active) return;
    const rafId = window.requestAnimationFrame(() => {
      void attemptPlay();
    });
    return () => window.cancelAnimationFrame(rafId);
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
          transition={{ duration: 0.14, ease: 'easeOut' }}
          className="fixed inset-0 z-[90] w-screen h-screen bg-black select-none overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="海莉 解放動畫 白影流光萬破敵"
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
            onEnded={() => finishOverlay(false)}
            onError={handleVideoError}
            className="w-full h-full object-cover bg-black"
          />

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

const BEAM_SPEED_LINES = [
  { id: 0, offsetY: -54, height: 3, widthPct: 48, delay: 0.04 },
  { id: 1, offsetY: -28, height: 2, widthPct: 62, delay: 0.02 },
  { id: 2, offsetY: 24, height: 2.5, widthPct: 58, delay: 0.03 },
  { id: 3, offsetY: 50, height: 3, widthPct: 44, delay: 0.06 },
];

export const HaileyBeamStrikeOverlay: React.FC<{ active: ActiveHaileyBeamStrike | null }> = ({
  active,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isLeftCaster = active?.side !== 'right';

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={`hailey-beam-strike-${active.id}`}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[75] overflow-hidden"
        >
          {/* Seamless golden transition flash bridging from animation climax into the beam impact */}
          <motion.div
            initial={{ opacity: 0.88 }}
            animate={{ opacity: [0.88, 0.35, 0.56, 0] }}
            transition={{ duration: 0.85, times: [0, 0.22, 0.42, 1], ease: 'easeOut' }}
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 44%, rgba(254,249,195,0.62) 0%, rgba(250,204,21,0.34) 48%, transparent 82%)',
            }}
          />

          {!prefersReducedMotion && (
            <div className="absolute inset-x-0 top-[39%] -translate-y-1/2 h-44 flex items-center">
              {/* Outer radiant golden beam halo streaking across the arena into enemy fighters */}
              <motion.div
                initial={{
                  opacity: 0.92,
                  scaleX: 0.18,
                  scaleY: 0.7,
                }}
                animate={{
                  opacity: [0.95, 1, 0.94, 0],
                  scaleX: [0.22, 1.06, 1.08, 1.08],
                  scaleY: [0.72, 1.38, 1.02, 0.22],
                }}
                transition={{
                  duration: 0.88,
                  times: [0, 0.2, 0.52, 1],
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  transformOrigin: isLeftCaster ? '12% 50%' : '88% 50%',
                  background: isLeftCaster
                    ? 'linear-gradient(90deg, rgba(250,204,21,0.12) 0%, rgba(253,224,71,0.75) 20%, rgba(254,240,138,0.95) 68%, rgba(255,255,255,0.98) 90%, rgba(250,204,21,0) 100%)'
                    : 'linear-gradient(270deg, rgba(250,204,21,0.12) 0%, rgba(253,224,71,0.75) 20%, rgba(254,240,138,0.95) 68%, rgba(255,255,255,0.98) 90%, rgba(250,204,21,0) 100%)',
                  boxShadow:
                    '0 0 54px rgba(250,204,21,0.88), 0 0 110px rgba(234,179,8,0.65)',
                }}
                className="w-[82vw] mx-auto h-16 sm:h-20 rounded-full blur-[2px]"
              />

              {/* Piercing white-gold lance core */}
              <motion.div
                initial={{
                  opacity: 1,
                  scaleX: 0.25,
                  scaleY: 0.85,
                }}
                animate={{
                  opacity: [1, 1, 0.95, 0],
                  scaleX: [0.25, 1.05, 1.06, 1.06],
                  scaleY: [0.9, 1.45, 0.82, 0.14],
                }}
                transition={{
                  duration: 0.82,
                  times: [0, 0.18, 0.48, 1],
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  transformOrigin: isLeftCaster ? '12% 50%' : '88% 50%',
                  background: isLeftCaster
                    ? 'linear-gradient(90deg, rgba(254,249,195,0.4) 0%, #FFFFFF 34%, #FEF08A 82%, rgba(255,255,255,0) 100%)'
                    : 'linear-gradient(270deg, rgba(254,249,195,0.4) 0%, #FFFFFF 34%, #FEF08A 82%, rgba(255,255,255,0) 100%)',
                  boxShadow: '0 0 28px rgba(255,255,255,0.98), 0 0 60px rgba(253,224,71,0.92)',
                }}
                className="absolute inset-x-[9vw] h-5 sm:h-6 rounded-full"
              />

              {/* Parallel golden kinetic streaks */}
              {BEAM_SPEED_LINES.map((line) => (
                <motion.div
                  key={`hailey-beam-line-${line.id}`}
                  initial={{
                    opacity: 0,
                    x: isLeftCaster ? '-24vw' : '24vw',
                    scaleX: 0.5,
                  }}
                  animate={{
                    opacity: [0, 0.96, 0],
                    x: isLeftCaster ? ['-24vw', '14vw', '44vw'] : ['24vw', '-14vw', '-44vw'],
                    scaleX: [0.55, 1.25, 0.7],
                  }}
                  transition={{
                    duration: 0.68,
                    delay: line.delay,
                    ease: 'easeOut',
                  }}
                  style={{
                    top: `calc(50% + ${line.offsetY}px)`,
                    height: `${line.height}px`,
                    width: `${line.widthPct}vw`,
                    left: isLeftCaster ? '18%' : 'auto',
                    right: isLeftCaster ? 'auto' : '18%',
                    background:
                      'linear-gradient(90deg, rgba(254,249,195,0) 0%, rgba(254,249,195,0.96) 50%, rgba(250,204,21,0) 100%)',
                    boxShadow: '0 0 12px rgba(253,224,71,0.9)',
                  }}
                  className="absolute rounded-full"
                />
              ))}

              {/* Concentrated impact burst blooming over the target side as the beam strikes */}
              <motion.div
                initial={{ opacity: 0, scale: 0.25 }}
                animate={{
                  opacity: [0, 1, 0.92, 0],
                  scale: [0.25, 1.32, 1.65, 2.05],
                }}
                transition={{
                  duration: 0.74,
                  delay: 0.1,
                  times: [0, 0.2, 0.55, 1],
                  ease: 'easeOut',
                }}
                style={{
                  left: isLeftCaster ? 'auto' : '8vw',
                  right: isLeftCaster ? '8vw' : 'auto',
                  background:
                    'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(254,240,138,0.86) 36%, rgba(250,204,21,0.34) 64%, transparent 82%)',
                }}
                className="absolute w-52 h-52 sm:w-64 sm:h-64 rounded-full blur-md"
              />
            </div>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
