import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import type { PlayerSide } from '../types/game';
import { getEffectiveVideoVolume, getSoundMuted, setCinematicAudioOverride } from '../utils/sound';

export interface ActiveNitonaShenfeng {
  id: string;
  side: PlayerSide;
  playerName: string;
}

export interface ActiveNitonaPyramidStage {
  id: string;
  side: PlayerSide;
  playerName: string;
  phase: 'building' | 'dispersing';
}

interface NitonaShenfengOverlayProps {
  active: ActiveNitonaShenfeng | null;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
  onSkip: () => void;
}

const NITONA_SHENFENG_SOURCES: string[] = ['/assets/aistudio/nitona_shenfeng.mp4'];

let cachedNitonaBlobUrl: string | null = null;
let nitonaPreloadPromise: Promise<string | null> | null = null;

async function fetchNitonaBlobUrl(url: string): Promise<string | null> {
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

export function preloadNitonaShenfengAssets() {
  if (cachedNitonaBlobUrl || nitonaPreloadPromise || typeof window === 'undefined') return;
  nitonaPreloadPromise = (async () => {
    for (const src of NITONA_SHENFENG_SOURCES) {
      const blobUrl = await fetchNitonaBlobUrl(src);
      if (blobUrl) {
        cachedNitonaBlobUrl = blobUrl;
        return blobUrl;
      }
    }
    nitonaPreloadPromise = null;
    return null;
  })();
}

function getNitonaCandidateSources(): string[] {
  return cachedNitonaBlobUrl
    ? [cachedNitonaBlobUrl, ...NITONA_SHENFENG_SOURCES]
    : [...NITONA_SHENFENG_SOURCES];
}

export const NitonaShenfengOverlay: React.FC<NitonaShenfengOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const playInFlightRef = useRef(false);
  const candidateIndexRef = useRef(0);
  const candidatesRef = useRef<string[]>(getNitonaCandidateSources());

  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const [videoSrc, setVideoSrc] = useState<string>(() => getNitonaCandidateSources()[0]);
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

    preloadNitonaShenfengAssets();
    const candidates = getNitonaCandidateSources();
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
          transition={{ duration: 0.16, ease: 'easeOut' }}
          className="fixed inset-0 z-[90] w-screen h-screen bg-black select-none overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label="妮托娜 奧義動畫 神封"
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

// Precomputed radial rays & golden light particles for omnidirectional dispersion
const DISPERSE_RAYS = Array.from({ length: 24 }, (_, i) => {
  const angleRad = (i * Math.PI * 2) / 24;
  const dist = 280 + (i % 3) * 140;
  return {
    id: i,
    angleDeg: (i * 360) / 24,
    tx: Math.cos(angleRad) * dist,
    ty: Math.sin(angleRad) * dist,
    size: 4 + (i % 4) * 2.5,
    delay: (i % 5) * 0.03,
  };
});

const BUILD_MOTES = Array.from({ length: 14 }, (_, i) => {
  const angle = (i * Math.PI * 2) / 14;
  return {
    id: i,
    sx: Math.cos(angle) * 170,
    sy: Math.sin(angle) * 140,
    size: 3 + (i % 3) * 1.5,
    delay: (i % 7) * 0.07,
  };
});

/**
 * Stage 1 (~1.5s): Center-screen golden light constructing & rotating a sacred pyramid.
 * Stage 3 (~1.0s, 0ms gap after video): Pyramid dissolves into golden particles scattering in all directions.
 */
export const NitonaPyramidStageOverlay: React.FC<{ active: ActiveNitonaPyramidStage | null }> = ({
  active,
}) => {
  const prefersReducedMotion = useReducedMotion();

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          key={`nit-pyramid-${active.phase}-${active.id}`}
          initial={{ opacity: active.phase === 'dispersing' ? 1 : 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: active.phase === 'dispersing' ? 0.12 : 0.22 }}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[82] flex items-center justify-center overflow-hidden"
        >
          {active.phase === 'building' ? (
            <>
              {/* Center desert-gold dusk radial backdrop focus */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.72, 0.92] }}
                transition={{ duration: 1.45, ease: 'easeOut' }}
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(251,191,36,0.28) 0%, rgba(180,83,9,0.22) 32%, rgba(8,10,18,0.58) 76%)',
                }}
              />

              {/* Rotating sacred solar magic ring around center */}
              <motion.div
                initial={{ opacity: 0, scale: 0.55, rotate: -35 }}
                animate={
                  prefersReducedMotion
                    ? { opacity: 0.9, scale: 1 }
                    : { opacity: [0, 0.95, 1], scale: [0.55, 1.02, 1.08], rotate: [-35, 130, 210] }
                }
                transition={{ duration: 1.48, ease: 'easeInOut' }}
                className="relative flex items-center justify-center"
              >
                <svg viewBox="0 0 320 320" className="w-72 h-72 sm:w-96 sm:h-96 drop-shadow-[0_0_24px_rgba(251,191,36,0.75)]">
                  <defs>
                    <linearGradient id={`nitGoldWire-${active.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FEF08A" />
                      <stop offset="50%" stopColor="#F59E0B" />
                      <stop offset="100%" stopColor="#FDE68A" />
                    </linearGradient>
                    <linearGradient id={`nitPyramidFace-${active.id}`} x1="50%" y1="0%" x2="50%" y2="100%">
                      <stop offset="0%" stopColor="#FEF9C3" stopOpacity="0.62" />
                      <stop offset="55%" stopColor="#F59E0B" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#B45309" stopOpacity="0.16" />
                    </linearGradient>
                  </defs>

                  {/* Outer Egyptian seal orbit */}
                  <motion.circle
                    cx="160"
                    cy="160"
                    r="138"
                    fill="none"
                    stroke="#FCD34D"
                    strokeWidth="2"
                    strokeDasharray="10 6"
                    initial={{ pathLength: 0, opacity: 0.4 }}
                    animate={{ pathLength: 1, opacity: 0.9 }}
                    transition={{ duration: 1.05, ease: 'easeOut' }}
                  />
                  <motion.circle
                    cx="160"
                    cy="160"
                    r="122"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="1.2"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                  />
                  <motion.polygon
                    points="160,34 268,224 52,224"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="1.4"
                    strokeDasharray="5 5"
                    initial={{ pathLength: 0, opacity: 0.25 }}
                    animate={{ pathLength: 1, opacity: 0.78 }}
                    transition={{ duration: 1.1, ease: 'easeOut' }}
                  />
                </svg>
              </motion.div>

              {/* Center 3D-perspective rotating golden pyramid blueprint constructing in golden light */}
              <motion.div
                initial={{ opacity: 0, scale: 0.48 }}
                animate={
                  prefersReducedMotion
                    ? { opacity: 1, scale: 1.04 }
                    : {
                        opacity: [0, 1, 1, 1],
                        scale: [0.48, 0.95, 1.06, 1.15],
                        rotateY: [0, 180, 360],
                      }
                }
                transition={{ duration: 1.48, ease: 'easeInOut' }}
                className="absolute flex items-center justify-center"
                style={{ perspective: 900, transformStyle: 'preserve-3d' }}
              >
                <svg
                  viewBox="0 0 240 240"
                  className="w-56 h-56 sm:w-72 sm:h-72 drop-shadow-[0_0_28px_rgba(253,224,71,0.9)]"
                >
                  {/* Translucent glowing golden pyramid faces */}
                  <motion.polygon
                    points="120,24 44,186 128,208"
                    fill={`url(#nitPyramidFace-${active.id})`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.35, 0.95] }}
                    transition={{ duration: 1.25, delay: 0.2 }}
                  />
                  <motion.polygon
                    points="120,24 128,208 202,172"
                    fill="#D97706"
                    fillOpacity="0.28"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 0.28, 0.85] }}
                    transition={{ duration: 1.25, delay: 0.25 }}
                  />

                  {/* Wireframe construction lines tracing pyramid edges */}
                  <motion.path
                    d="M 44 186 L 128 208 L 202 172 L 116 154 Z"
                    fill="none"
                    stroke="#FDE047"
                    strokeWidth="2.4"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.72, ease: 'easeOut' }}
                  />
                  <motion.path
                    d="M 120 24 L 44 186 M 120 24 L 128 208 M 120 24 L 202 172 M 120 24 L 116 154"
                    fill="none"
                    stroke="#FEF9C3"
                    strokeWidth="3"
                    strokeLinecap="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.98, delay: 0.14, ease: 'easeOut' }}
                  />
                  {/* Sacred capstone inner triangle */}
                  <motion.polygon
                    points="120,56 96,106 144,106"
                    fill="#FEF08A"
                    fillOpacity="0.45"
                    stroke="#FFFFFF"
                    strokeWidth="2"
                    initial={{ opacity: 0, scale: 0.4 }}
                    animate={{ opacity: [0, 0.95, 1], scale: [0.4, 1.08, 1] }}
                    transition={{ duration: 0.75, delay: 0.52 }}
                    style={{ transformOrigin: '120px 88px' }}
                  />
                </svg>
              </motion.div>

              {/* Golden construction motes drawn inward into the spinning pyramid */}
              {!prefersReducedMotion &&
                BUILD_MOTES.map((m) => (
                  <motion.div
                    key={`nit-build-mote-${m.id}`}
                    initial={{ x: m.sx, y: m.sy, opacity: 0, scale: 0.4 }}
                    animate={{ x: [m.sx, 0], y: [m.sy, 0], opacity: [0, 1, 0], scale: [0.4, 1.3, 0.2] }}
                    transition={{ duration: 1.05, delay: m.delay, ease: 'easeIn' }}
                    className="absolute rounded-full bg-[#FEF08A] shadow-[0_0_12px_#F59E0B]"
                    style={{ width: m.size * 2, height: m.size * 2 }}
                  />
                ))}

              {/* Seamless bright gold climax flash bridging into video frame 1 */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0, 0.82] }}
                transition={{ duration: 1.48, times: [0, 0.78, 1], ease: 'easeIn' }}
                className="absolute inset-0 bg-gradient-to-b from-[#FEF3C7]/75 via-[#FBBF24]/60 to-[#000000]/80"
              />
            </>
          ) : (
            <>
              {/* Stage 3: Seamless transition out of video — golden pyramid dissolves into light scattering in all directions */}
              <motion.div
                initial={{ opacity: 0.92 }}
                animate={{ opacity: [0.92, 0.45, 0] }}
                transition={{ duration: 0.95, times: [0, 0.26, 1], ease: 'easeOut' }}
                className="absolute inset-0"
                style={{
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(254,243,199,0.92) 0%, rgba(251,191,36,0.52) 38%, rgba(217,119,6,0.18) 68%, transparent 100%)',
                }}
              />

              {/* Dissolving central golden pyramid silhouette */}
              <motion.svg
                viewBox="0 0 240 240"
                initial={{ opacity: 0.95, scale: 1 }}
                animate={{ opacity: [0.95, 0.72, 0], scale: [1, 1.24, 1.48] }}
                transition={{ duration: 0.72, ease: 'easeOut' }}
                className="w-60 h-60 sm:w-80 sm:h-80 drop-shadow-[0_0_32px_rgba(254,240,138,0.95)]"
              >
                <polygon
                  points="120,26 42,192 198,192"
                  fill="rgba(253, 224, 71, 0.48)"
                  stroke="#FEF9C3"
                  strokeWidth="3"
                />
                <polygon
                  points="120,26 120,192 198,192"
                  fill="rgba(245, 158, 11, 0.35)"
                />
              </motion.svg>

              {/* Expanding golden shockwave rings */}
              <motion.div
                initial={{ opacity: 0.9, scale: 0.35 }}
                animate={{ opacity: [0.9, 0.55, 0], scale: [0.35, 2.2, 3.3] }}
                transition={{ duration: 0.88, ease: 'easeOut' }}
                className="absolute w-44 h-44 rounded-full border-2 border-[#FEF08A]/85 shadow-[0_0_26px_rgba(251,191,36,0.75)]"
              />

              {/* 24 golden rays & particles bursting outward in all 360° directions */}
              {!prefersReducedMotion &&
                DISPERSE_RAYS.map((ray) => (
                  <React.Fragment key={`nit-disperse-${ray.id}`}>
                    <motion.div
                      initial={{ opacity: 0.95, scaleX: 0.25, x: 0, y: 0 }}
                      animate={{
                        opacity: [0.95, 0.85, 0],
                        scaleX: [0.25, 1.65, 0.5],
                        x: ray.tx * 0.45,
                        y: ray.ty * 0.45,
                      }}
                      transition={{ duration: 0.76, delay: ray.delay, ease: 'easeOut' }}
                      style={{
                        rotate: `${ray.angleDeg}deg`,
                        width: 48,
                        height: 2.5,
                      }}
                      className="absolute rounded-full bg-gradient-to-r from-[#FEF9C3] via-[#FACC15] to-transparent shadow-[0_0_10px_#F59E0B]"
                    />
                    <motion.div
                      initial={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                      animate={{
                        opacity: [1, 0.88, 0],
                        scale: [1, 1.35, 0.25],
                        x: ray.tx,
                        y: ray.ty,
                      }}
                      transition={{ duration: 0.9, delay: ray.delay, ease: 'easeOut' }}
                      className="absolute rounded-full bg-[#FEF08A] shadow-[0_0_12px_#FBBF24]"
                      style={{ width: ray.size * 1.9, height: ray.size * 1.9 }}
                    />
                  </React.Fragment>
                ))}
            </>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
