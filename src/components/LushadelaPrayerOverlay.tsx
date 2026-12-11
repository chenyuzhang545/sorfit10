import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import type { PlayerSide } from '../types/game';
import { getEffectiveVideoVolume, getSoundMuted, setCinematicAudioOverride } from '../utils/sound';

export interface ActiveLushadelaPrayer {
  id: string;
  side: PlayerSide;
  playerName: string;
}

export interface ActiveLushadelaMoonLink {
  id: string;
  side: PlayerSide;
}

interface LushadelaPrayerOverlayProps {
  active: ActiveLushadelaPrayer | null;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
  onSkip: () => void;
}

const LUSHADELA_PRAYER_SOURCES: string[] = ['/assets/aistudio/___6d1ad1a5.mp4'];

let cachedLushadelaBlobUrl: string | null = null;
let lushadelaPreloadPromise: Promise<string | null> | null = null;

async function fetchLushadelaBlobUrl(url: string): Promise<string | null> {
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

export function preloadLushadelaPrayerAssets() {
  if (cachedLushadelaBlobUrl || lushadelaPreloadPromise || typeof window === 'undefined') return;
  lushadelaPreloadPromise = (async () => {
    for (const src of LUSHADELA_PRAYER_SOURCES) {
      const blobUrl = await fetchLushadelaBlobUrl(src);
      if (blobUrl) {
        cachedLushadelaBlobUrl = blobUrl;
        return blobUrl;
      }
    }
    lushadelaPreloadPromise = null;
    return null;
  })();
}

function getLushadelaCandidateSources(): string[] {
  return cachedLushadelaBlobUrl
    ? [cachedLushadelaBlobUrl, ...LUSHADELA_PRAYER_SOURCES]
    : [...LUSHADELA_PRAYER_SOURCES];
}

const LINK_BEAM_RUNES = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  t: (i + 0.5) / 14,
  offset: ((i % 5) - 2) * 1.4,
  size: 2.2 + (i % 3) * 1.1,
  delay: (i % 7) * 0.14,
}));

/**
 * Stage 1 (~1.5s): Luminous silver moonlight tether beams connect the overhead
 * Moon Magic Circle to Lushadela's card, growing progressively brighter before
 * the fullscreen prayer animation cuts in.
 */
export const LushadelaMoonLinkOverlay: React.FC<{ active: ActiveLushadelaMoonLink | null }> = ({
  active,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const isLeft = active?.side !== 'right';
  const targetX = isLeft ? 19 : 81;
  const targetY = 44;
  const ctrlX = isLeft ? 32 : 68;
  const ctrlY = 23;

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={`lush-moon-link-${active.id}`}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[72] overflow-hidden"
        >
          {/* Ambient moonlight wash darkening periphery slightly and brightening silver center */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.08, 0.42, 0.72] }}
            transition={{ duration: 1.48, ease: 'easeInOut' }}
            className="absolute inset-0"
            style={{
              background: isLeft
                ? 'radial-gradient(ellipse at 35% 28%, rgba(224,231,255,0.22) 0%, rgba(148,163,184,0.08) 45%, rgba(6,9,19,0.42) 82%)'
                : 'radial-gradient(ellipse at 65% 28%, rgba(224,231,255,0.22) 0%, rgba(148,163,184,0.08) 45%, rgba(6,9,19,0.42) 82%)',
            }}
          />

          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
          >
            <defs>
              <linearGradient
                id="lushSilverLinkGrad"
                x1="50%"
                y1="12%"
                x2={isLeft ? '19%' : '81%'}
                y2="44%"
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                <stop offset="48%" stopColor="#E0E7FF" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#BAE6FD" stopOpacity="0.98" />
              </linearGradient>
              <radialGradient id="lushCircleBloomGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
                <stop offset="45%" stopColor="#E0E7FF" stopOpacity="0.55" />
                <stop offset="100%" stopColor="#818CF8" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Overhead Moon Circle resonance bloom */}
            <motion.ellipse
              cx="50"
              cy="12.5"
              rx="15"
              ry="7"
              fill="url(#lushCircleBloomGrad)"
              initial={{ opacity: 0.15, scale: 0.6 }}
              animate={{ opacity: [0.2, 0.72, 1], scale: [0.6, 1.05, 1.38] }}
              transition={{ duration: 1.48, ease: 'easeIn' }}
              style={{ transformOrigin: '50px 12.5px' }}
            />

            {/* Soft wide silver outer aura along the link path */}
            <motion.path
              d={`M 50 12.5 Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`}
              fill="none"
              stroke="url(#lushSilverLinkGrad)"
              strokeWidth="2.8"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.15 }}
              animate={{
                pathLength: [0, 0.85, 1],
                opacity: [0.15, 0.55, 0.92],
                strokeWidth: [1.4, 2.6, 4.2],
              }}
              transition={{ duration: 1.46, times: [0, 0.45, 1], ease: 'easeInOut' }}
              style={{ filter: 'blur(2.5px)' }}
            />

            {/* Primary glowing silver moonlight tether beam */}
            <motion.path
              d={`M 50 12.5 Q ${ctrlX} ${ctrlY} ${targetX} ${targetY}`}
              fill="none"
              stroke="#FFFFFF"
              strokeWidth="0.95"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 0.2 }}
              animate={{
                pathLength: [0, 0.92, 1],
                opacity: [0.25, 0.85, 1],
                strokeWidth: [0.45, 0.95, 1.85],
              }}
              transition={{ duration: 1.46, times: [0, 0.42, 1], ease: 'easeInOut' }}
            />

            {/* Intertwining secondary lunar arc strand */}
            {!prefersReducedMotion && (
              <motion.path
                d={`M 50 12.5 Q ${isLeft ? 39 : 61} 33 ${targetX} ${targetY}`}
                fill="none"
                stroke="#BAE6FD"
                strokeWidth="0.55"
                strokeDasharray="1.8 1.4"
                strokeLinecap="round"
                initial={{ pathLength: 0, opacity: 0.1 }}
                animate={{
                  pathLength: [0, 1],
                  opacity: [0.15, 0.72, 0.98],
                }}
                transition={{ duration: 1.35, delay: 0.1, ease: 'easeInOut' }}
              />
            )}

            {/* Flowing silver motes traveling between the Moon Magic Circle and Lushadela */}
            {!prefersReducedMotion &&
              LINK_BEAM_RUNES.map((mote) => {
                const startX = 50;
                const startY = 12.5;
                const invT = 1 - mote.t;
                const px =
                  invT * invT * startX + 2 * invT * mote.t * ctrlX + mote.t * mote.t * targetX;
                const py =
                  invT * invT * startY +
                  2 * invT * mote.t * ctrlY +
                  mote.t * mote.t * targetY +
                  mote.offset * 0.45;
                return (
                  <motion.circle
                    key={`lush-link-mote-${mote.id}`}
                    cx={px}
                    cy={py}
                    r={mote.size * 0.22}
                    fill="#FFFFFF"
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={{
                      opacity: [0, 0.95, 0.35, 1],
                      scale: [0.4, 1.25, 0.8, 1.5],
                    }}
                    transition={{
                      duration: 0.95,
                      delay: mote.delay,
                      ease: 'easeInOut',
                    }}
                    style={{ transformOrigin: `${px}px ${py}px` }}
                  />
                );
              })}
          </svg>

          {/* Ascending silver-white veil crescendo right before video cut-in */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 0.16, 0.86] }}
            transition={{ duration: 1.48, times: [0, 0.72, 1], ease: 'easeIn' }}
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 42%, rgba(255,255,255,0.94) 0%, rgba(224,231,255,0.72) 44%, rgba(186,230,253,0.28) 76%, transparent 94%)',
            }}
          />
        </motion.div>
      )}
    </AnimatePresence>
  );
};

export const LushadelaPrayerOverlay: React.FC<LushadelaPrayerOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const playInFlightRef = useRef(false);
  const candidateIndexRef = useRef(0);
  const candidatesRef = useRef<string[]>(getLushadelaCandidateSources());

  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const [videoSrc, setVideoSrc] = useState<string>(() => getLushadelaCandidateSources()[0]);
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

    preloadLushadelaPrayerAssets();
    const candidates = getLushadelaCandidateSources();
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
          aria-label="露夏德菈 奧義動畫 月神，吾向您祈求"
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
