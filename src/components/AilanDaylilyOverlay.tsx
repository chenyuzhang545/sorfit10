import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import type { FighterId, PlayerSide } from '../types/game';
import { getEffectiveVideoVolume, getSoundMuted, setCinematicAudioOverride } from '../utils/sound';

export interface ActiveAilanDaylily {
  id: string;
  side: PlayerSide;
  playerName: string;
}

export interface ActiveAilanWhiteLink {
  id: string;
  casterId: FighterId;
  targetId: FighterId;
  casterSide: PlayerSide;
  targetSide: PlayerSide;
}

interface AilanDaylilyOverlayProps {
  active: ActiveAilanDaylily | null;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
  onSkip: () => void;
}

const AILAN_DAYLILY_SOURCES: string[] = ['/assets/aistudio/______1c0db69b.mp4'];

let cachedAilanBlobUrl: string | null = null;
let ailanPreloadPromise: Promise<string | null> | null = null;

async function fetchAilanBlobUrl(url: string): Promise<string | null> {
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

export function preloadAilanDaylilyAssets() {
  if (cachedAilanBlobUrl || ailanPreloadPromise || typeof window === 'undefined') return;
  ailanPreloadPromise = (async () => {
    for (const src of AILAN_DAYLILY_SOURCES) {
      const blobUrl = await fetchAilanBlobUrl(src);
      if (blobUrl) {
        cachedAilanBlobUrl = blobUrl;
        return blobUrl;
      }
    }
    ailanPreloadPromise = null;
    return null;
  })();
}

function getAilanCandidateSources(): string[] {
  return cachedAilanBlobUrl
    ? [cachedAilanBlobUrl, ...AILAN_DAYLILY_SOURCES]
    : [...AILAN_DAYLILY_SOURCES];
}

export const AilanDaylilyOverlay: React.FC<AilanDaylilyOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const playInFlightRef = useRef(false);
  const candidateIndexRef = useRef(0);
  const candidatesRef = useRef<string[]>(getAilanCandidateSources());

  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const [videoSrc, setVideoSrc] = useState<string>(() => getAilanCandidateSources()[0]);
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

    preloadAilanDaylilyAssets();
    const candidates = getAilanCandidateSources();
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
          aria-label="艾蘭．希耶妲 奧義動畫 日光蘭之境"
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

interface LinkEndpointCoords {
  sx: number;
  sy: number;
  tx: number;
  ty: number;
}

function getFallbackCoords(
  casterId: FighterId,
  targetId: FighterId,
  casterSide: PlayerSide,
  targetSide: PlayerSide
): LinkEndpointCoords {
  const casterIsLeft = casterSide === 'left';
  const targetIsLeft = targetSide === 'left';
  const casterSlot = casterId.endsWith('_1') ? 1 : 0;
  const targetSlot = targetId.endsWith('_1') ? 1 : 0;
  return {
    sx: casterIsLeft ? 18 : 82,
    sy: casterSlot === 0 ? 38 : 58,
    tx: targetIsLeft ? 18 : 82,
    ty: targetSlot === 0 ? 38 : 58,
  };
}

const WHITE_LINK_MOTES = Array.from({ length: 16 }, (_, i) => ({
  id: i,
  t: (i + 0.5) / 16,
  spread: ((i % 5) - 2) * 0.95,
  size: 2.2 + (i % 3) * 1.15,
  delay: (i % 8) * 0.055,
}));

/**
 * Stage 3 (0ms gap after video ends): Seamless pure white light beam & luminous
 * tether connecting Ailan's stage card directly to the selected opponent target.
 */
export const AilanWhiteLightLinkOverlay: React.FC<{ active: ActiveAilanWhiteLink | null }> = ({
  active,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [coords, setCoords] = useState<LinkEndpointCoords | null>(null);

  useLayoutEffect(() => {
    if (!active || typeof window === 'undefined') {
      setCoords(null);
      return;
    }

    const measure = () => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const fallback = getFallbackCoords(
        active.casterId,
        active.targetId,
        active.casterSide,
        active.targetSide
      );
      const casterEl = document.querySelector(`[data-fighter-card="${active.casterId}"]`);
      const targetEl = document.querySelector(`[data-fighter-card="${active.targetId}"]`);
      const cRect = casterEl?.getBoundingClientRect();
      const tRect = targetEl?.getBoundingClientRect();

      const sx =
        cRect && cRect.width > 0
          ? ((cRect.left + cRect.width * 0.5) / vw) * 100
          : fallback.sx;
      const sy =
        cRect && cRect.height > 0
          ? ((cRect.top + cRect.height * 0.45) / vh) * 100
          : fallback.sy;
      const tx =
        tRect && tRect.width > 0
          ? ((tRect.left + tRect.width * 0.5) / vw) * 100
          : fallback.tx;
      const ty =
        tRect && tRect.height > 0
          ? ((tRect.top + tRect.height * 0.45) / vh) * 100
          : fallback.ty;

      setCoords({ sx, sy, tx, ty });
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [active]);

  const resolved =
    coords ??
    (active
      ? getFallbackCoords(active.casterId, active.targetId, active.casterSide, active.targetSide)
      : null);

  const midX = resolved ? (resolved.sx + resolved.tx) / 2 : 50;
  const midY = resolved ? (resolved.sy + resolved.ty) / 2 : 44;
  const arcCtrl1Y = Math.max(10, midY - 7.5);
  const arcCtrl2Y = Math.min(90, midY + 7.5);

  return (
    <AnimatePresence>
      {active && resolved && (
        <motion.div
          key={`ailan-white-link-${active.id}`}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[76] overflow-hidden"
        >
          {/* Seamless pure-white doorway flash bridging directly out of the animation's blinding white finale */}
          <motion.div
            initial={{ opacity: 0.94 }}
            animate={{ opacity: [0.94, 0.38, 0.18, 0] }}
            transition={{ duration: 0.95, times: [0, 0.2, 0.55, 1], ease: 'easeOut' }}
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 45%, rgba(255,255,255,0.92) 0%, rgba(241,245,249,0.52) 48%, rgba(15,23,42,0.22) 82%, transparent 100%)',
            }}
          />

          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full"
          >
            <defs>
              <linearGradient
                id={`ailanWhiteBeamGrad-${active.id}`}
                x1={`${resolved.sx}%`}
                y1={`${resolved.sy}%`}
                x2={`${resolved.tx}%`}
                y2={`${resolved.ty}%`}
                gradientUnits="userSpaceOnUse"
              >
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.98" />
                <stop offset="50%" stopColor="#F8FAFC" stopOpacity="1" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.98" />
              </linearGradient>
              <radialGradient id={`ailanEndpointHalo-${active.id}`} cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#FFFFFF" stopOpacity="1" />
                <stop offset="48%" stopColor="#E2E8F0" stopOpacity="0.65" />
                <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
              </radialGradient>
            </defs>

            {/* Endpoint white radiance bursts centered on Ailan and selected target */}
            <motion.ellipse
              cx={resolved.sx}
              cy={resolved.sy}
              rx="10.5"
              ry="13"
              fill={`url(#ailanEndpointHalo-${active.id})`}
              initial={{ opacity: 0.95, scale: 0.55 }}
              animate={{ opacity: [0.95, 0.85, 0], scale: [0.55, 1.25, 1.45] }}
              transition={{ duration: 1.0, ease: 'easeOut' }}
              style={{ transformOrigin: `${resolved.sx}px ${resolved.sy}px` }}
            />
            <motion.ellipse
              cx={resolved.tx}
              cy={resolved.ty}
              rx="12"
              ry="15"
              fill={`url(#ailanEndpointHalo-${active.id})`}
              initial={{ opacity: 0.25, scale: 0.4 }}
              animate={{ opacity: [0.35, 1, 0.88, 0], scale: [0.4, 1.32, 1.18, 1.55] }}
              transition={{ duration: 1.02, times: [0, 0.22, 0.58, 1], ease: 'easeOut' }}
              style={{ transformOrigin: `${resolved.tx}px ${resolved.ty}px` }}
            />

            {/* Soft luminous outer white sheath connecting Ailan & target */}
            <motion.line
              x1={resolved.sx}
              y1={resolved.sy}
              x2={resolved.tx}
              y2={resolved.ty}
              stroke={`url(#ailanWhiteBeamGrad-${active.id})`}
              strokeWidth="4.4"
              strokeLinecap="round"
              initial={{ opacity: 0.95 }}
              animate={{
                opacity: [0.95, 0.98, 0.8, 0],
                strokeWidth: [4.8, 3.6, 2.2, 0.4],
              }}
              transition={{ duration: 1.02, times: [0, 0.28, 0.7, 1], ease: 'easeOut' }}
              style={{ filter: 'blur(2.6px)' }}
            />

            {/* Crisp piercing pure-white primary beam connecting Ailan and opponent */}
            <motion.line
              x1={resolved.sx}
              y1={resolved.sy}
              x2={resolved.tx}
              y2={resolved.ty}
              stroke="#FFFFFF"
              strokeWidth="1.65"
              strokeLinecap="round"
              initial={{ opacity: 1 }}
              animate={{
                opacity: [1, 1, 0.88, 0],
                strokeWidth: [1.85, 1.35, 0.95, 0.15],
              }}
              transition={{ duration: 0.98, times: [0, 0.3, 0.72, 1], ease: 'easeOut' }}
            />

            {/* Intertwined upper and lower luminous white energy threads */}
            {!prefersReducedMotion && (
              <>
                <motion.path
                  d={`M ${resolved.sx} ${resolved.sy} Q ${midX} ${arcCtrl1Y} ${resolved.tx} ${resolved.ty}`}
                  fill="none"
                  stroke="#F8FAFC"
                  strokeWidth="0.65"
                  strokeLinecap="round"
                  initial={{ pathLength: 0.15, opacity: 0.95 }}
                  animate={{ pathLength: 1, opacity: [0.95, 0.85, 0] }}
                  transition={{ duration: 0.92, ease: 'easeOut' }}
                />
                <motion.path
                  d={`M ${resolved.sx} ${resolved.sy} Q ${midX} ${arcCtrl2Y} ${resolved.tx} ${resolved.ty}`}
                  fill="none"
                  stroke="#E2E8F0"
                  strokeWidth="0.55"
                  strokeDasharray="1.8 1.2"
                  strokeLinecap="round"
                  initial={{ pathLength: 0.15, opacity: 0.9 }}
                  animate={{ pathLength: 1, opacity: [0.9, 0.8, 0] }}
                  transition={{ duration: 0.94, delay: 0.04, ease: 'easeOut' }}
                />

                {/* Luminous white light motes streaming from Ailan toward selected opponent */}
                {WHITE_LINK_MOTES.map((mote) => {
                  const mx = resolved.sx + (resolved.tx - resolved.sx) * mote.t;
                  const my = resolved.sy + (resolved.ty - resolved.sy) * mote.t + mote.spread;
                  return (
                    <motion.circle
                      key={`ailan-link-mote-${mote.id}`}
                      cx={mx}
                      cy={my}
                      r={mote.size * 0.24}
                      fill="#FFFFFF"
                      initial={{ opacity: 0, scale: 0.4 }}
                      animate={{
                        opacity: [0, 1, 0.85, 0],
                        scale: [0.4, 1.45, 0.9, 0.2],
                      }}
                      transition={{
                        duration: 0.72,
                        delay: mote.delay,
                        ease: 'easeOut',
                      }}
                      style={{ transformOrigin: `${mx}px ${my}px` }}
                    />
                  );
                })}
              </>
            )}
          </svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
