import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import type { CombatantId, PlayerSide } from '../types/game';
import { getEffectiveVideoVolume, getSoundMuted, setCinematicAudioOverride } from '../utils/sound';

export interface ActiveIneStarbreaker {
  id: string;
  side: PlayerSide;
  playerName: string;
}

export interface ActiveIneStarlightStrike {
  id: string;
  fighterId: CombatantId;
  targetId: CombatantId;
  side: PlayerSide;
}

interface IneStarbreakerOverlayProps {
  active: ActiveIneStarbreaker | null;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
  onSkip: () => void;
}

const INE_STARBREAKER_SOURCES: string[] = ['/assets/aistudio/___edf96980.mp4'];

let cachedIneBlobUrl: string | null = null;
let inePreloadPromise: Promise<string | null> | null = null;

async function fetchIneBlobUrl(url: string): Promise<string | null> {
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

export function preloadIneStarbreakerAssets() {
  if (cachedIneBlobUrl || inePreloadPromise || typeof window === 'undefined') return;
  inePreloadPromise = (async () => {
    for (const src of INE_STARBREAKER_SOURCES) {
      const blobUrl = await fetchIneBlobUrl(src);
      if (blobUrl) {
        cachedIneBlobUrl = blobUrl;
        return blobUrl;
      }
    }
    inePreloadPromise = null;
    return null;
  })();
}

function getIneCandidateSources(): string[] {
  return cachedIneBlobUrl
    ? [cachedIneBlobUrl, ...INE_STARBREAKER_SOURCES]
    : [...INE_STARBREAKER_SOURCES];
}

export const IneStarbreakerOverlay: React.FC<IneStarbreakerOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const playInFlightRef = useRef(false);
  const candidateIndexRef = useRef(0);
  const candidatesRef = useRef<string[]>(getIneCandidateSources());

  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const [videoSrc, setVideoSrc] = useState<string>(() => getIneCandidateSources()[0]);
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

    preloadIneStarbreakerAssets();
    const candidates = getIneCandidateSources();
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
          aria-label="伊涅 奧義動畫 流星碎星"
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

interface StrikeTrajectory {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  dist: number;
  angleDeg: number;
}

const IMPACT_SHARDS = Array.from({ length: 14 }, (_, i) => {
  const angle = (i / 14) * Math.PI * 2 + (i % 2) * 0.15;
  const dist = 68 + (i % 4) * 26;
  return {
    id: i,
    dx: Math.round(Math.cos(angle) * dist),
    dy: Math.round(Math.sin(angle) * dist),
    size: 7 + (i % 3) * 4,
    delay: 0.17 + (i % 4) * 0.015,
    tint: i % 3 === 0 ? '#FFFFFF' : i % 2 === 0 ? '#FEF08A' : '#7DD3FC',
  };
});

const TAIL_SPARKLES = [
  { id: 0, offsetY: -18, width: 120, delay: 0.01, tint: '#FEF08A' },
  { id: 1, offsetY: 16, width: 140, delay: 0.02, tint: '#BAE6FD' },
  { id: 2, offsetY: -8, width: 170, delay: 0.0, tint: '#FFFFFF' },
  { id: 3, offsetY: 10, width: 110, delay: 0.03, tint: '#FDE047' },
];

export const IneStarlightStrikeOverlay: React.FC<{ active: ActiveIneStarlightStrike | null }> = ({
  active,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [coords, setCoords] = useState<StrikeTrajectory | null>(null);

  useLayoutEffect(() => {
    if (!active || typeof window === 'undefined' || typeof document === 'undefined') {
      setCoords(null);
      return;
    }

    const w = window.innerWidth;
    const h = window.innerHeight;
    const isLeftCaster = active.side !== 'right';

    const fallbackStartX = isLeftCaster ? w * 0.18 : w * 0.82;
    const fallbackStartY = h * 0.4;
    const fallbackEndX = isLeftCaster ? w * 0.82 : w * 0.18;
    const fallbackEndY = h * 0.4;

    const srcEl = document.querySelector(`[data-fighter-card="${active.fighterId}"]`);
    const dstEl = document.querySelector(`[data-fighter-card="${active.targetId}"]`);
    const srcRect = srcEl?.getBoundingClientRect();
    const dstRect = dstEl?.getBoundingClientRect();

    const startX = srcRect ? srcRect.left + srcRect.width / 2 : fallbackStartX;
    const startY = srcRect ? srcRect.top + srcRect.height / 2 : fallbackStartY;
    const endX = dstRect ? dstRect.left + dstRect.width / 2 : fallbackEndX;
    const endY = dstRect ? dstRect.top + dstRect.height / 2 : fallbackEndY;

    const dx = endX - startX;
    const dy = endY - startY;
    const dist = Math.max(80, Math.hypot(dx, dy));
    const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;

    setCoords({ startX, startY, endX, endY, dist, angleDeg });
  }, [active]);

  return (
    <AnimatePresence>
      {active && coords && (
        <motion.div
          key={`ine-starlight-strike-${active.id}`}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-[75] overflow-hidden"
        >
          {/* Seamless golden-white celestial bridge flash after video ends */}
          <motion.div
            initial={{ opacity: 0.86 }}
            animate={{ opacity: [0.86, 0.32, 0.48, 0] }}
            transition={{ duration: 0.82, times: [0, 0.2, 0.4, 1], ease: 'easeOut' }}
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(ellipse at 50% 44%, rgba(255,255,255,0.58) 0%, rgba(254,240,138,0.34) 44%, rgba(125,211,252,0.16) 70%, transparent 86%)',
            }}
          />

          {!prefersReducedMotion ? (
            <>
              {/* High-speed trajectory starlight beam fading along the flight path */}
              <motion.div
                initial={{ opacity: 0.95, scaleX: 0.08, scaleY: 0.8 }}
                animate={{
                  opacity: [0.95, 1, 0.85, 0],
                  scaleX: [0.08, 1.02, 1.04, 1.04],
                  scaleY: [0.8, 1.25, 0.65, 0.1],
                }}
                transition={{
                  duration: 0.64,
                  times: [0, 0.28, 0.56, 1],
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  position: 'fixed',
                  left: coords.startX,
                  top: coords.startY - 10,
                  width: `${coords.dist}px`,
                  height: '20px',
                  transformOrigin: '0% 50%',
                  rotate: `${coords.angleDeg}deg`,
                  background:
                    'linear-gradient(90deg, rgba(254,240,138,0.15) 0%, rgba(186,230,253,0.75) 35%, rgba(254,240,138,0.96) 78%, rgba(255,255,255,1) 100%)',
                  boxShadow:
                    '0 0 28px rgba(253,224,71,0.88), 0 0 54px rgba(125,211,252,0.55)',
                  borderRadius: '9999px',
                }}
              />

              {/* Parallel kinetic starlight streaks along the same vector */}
              <div
                style={{
                  position: 'fixed',
                  left: coords.startX,
                  top: coords.startY,
                  width: `${coords.dist}px`,
                  height: '1px',
                  transformOrigin: '0% 50%',
                  transform: `rotate(${coords.angleDeg}deg)`,
                }}
              >
                {TAIL_SPARKLES.map((streak) => (
                  <motion.div
                    key={`ine-streak-${streak.id}`}
                    initial={{ opacity: 0, x: 0, scaleX: 0.4 }}
                    animate={{
                      opacity: [0, 1, 0],
                      x: [0, coords.dist * 0.52, Math.max(0, coords.dist - streak.width * 0.4)],
                      scaleX: [0.4, 1.2, 0.6],
                    }}
                    transition={{
                      duration: 0.36,
                      delay: streak.delay,
                      ease: 'easeOut',
                    }}
                    style={{
                      position: 'absolute',
                      top: `${streak.offsetY}px`,
                      left: 0,
                      width: `${Math.min(streak.width, coords.dist * 0.65)}px`,
                      height: '2.5px',
                      background: `linear-gradient(90deg, transparent 0%, ${streak.tint} 55%, #FFFFFF 100%)`,
                      boxShadow: `0 0 12px ${streak.tint}`,
                      borderRadius: '9999px',
                    }}
                  />
                ))}
              </div>

              {/* Blazing Shooting Star Comet flying from Ine's card directly to the target */}
              <motion.div
                initial={{
                  x: coords.startX,
                  y: coords.startY,
                  scale: 0.72,
                  opacity: 1,
                }}
                animate={{
                  x: [coords.startX, coords.endX],
                  y: [coords.startY, coords.endY],
                  scale: [0.85, 1.35],
                  opacity: [1, 1, 0],
                }}
                transition={{
                  duration: 0.22,
                  times: [0, 0.85, 1],
                  ease: [0.12, 0.9, 0.25, 1],
                }}
                style={{
                  position: 'fixed',
                  left: 0,
                  top: 0,
                  marginLeft: '-44px',
                  marginTop: '-44px',
                  width: '88px',
                  height: '88px',
                  rotate: `${coords.angleDeg}deg`,
                }}
                className="flex items-center justify-center"
              >
                {/* Luminous comet aura */}
                <div
                  className="absolute inset-1 rounded-full blur-sm"
                  style={{
                    background:
                      'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(254,240,138,0.92) 38%, rgba(125,211,252,0.48) 70%, transparent 100%)',
                  }}
                />
                {/* Spinning 4-point celestial starhead */}
                <svg viewBox="0 0 64 64" className="relative w-16 h-16 overflow-visible">
                  <path
                    d="M32 2 L38 26 L62 32 L38 38 L32 62 L26 38 L2 32 L26 26 Z"
                    fill="#FFFFFF"
                    style={{
                      filter:
                        'drop-shadow(0 0 12px rgba(254,240,138,0.98)) drop-shadow(0 0 22px rgba(250,204,21,0.9))',
                    }}
                  />
                  <circle cx="32" cy="32" r="7" fill="#FEF9C3" />
                </svg>
              </motion.div>

              {/* Concentrated Starlight Burst Blooming Directly on Target Upon Impact */}
              <motion.div
                initial={{ opacity: 0, scale: 0.2 }}
                animate={{
                  opacity: [0, 1, 0.96, 0],
                  scale: [0.2, 1.38, 1.75, 2.1],
                }}
                transition={{
                  duration: 0.68,
                  delay: 0.16,
                  times: [0, 0.18, 0.52, 1],
                  ease: 'easeOut',
                }}
                style={{
                  position: 'fixed',
                  left: coords.endX - 112,
                  top: coords.endY - 112,
                  width: '224px',
                  height: '224px',
                  background:
                    'radial-gradient(circle, rgba(255,255,255,1) 0%, rgba(254,240,138,0.9) 34%, rgba(125,211,252,0.42) 62%, transparent 82%)',
                }}
                className="rounded-full blur-md"
              />

              {/* Crisp 8-point Starburst Flare on Target Impact */}
              <motion.div
                initial={{ opacity: 0, scale: 0.25, rotate: 0 }}
                animate={{
                  opacity: [0, 1, 0.95, 0],
                  scale: [0.25, 1.45, 1.15, 0.4],
                  rotate: [0, 35, 60],
                }}
                transition={{
                  duration: 0.56,
                  delay: 0.17,
                  times: [0, 0.22, 0.55, 1],
                  ease: 'easeOut',
                }}
                style={{
                  position: 'fixed',
                  left: coords.endX - 88,
                  top: coords.endY - 88,
                  width: '176px',
                  height: '176px',
                }}
              >
                <svg viewBox="0 0 120 120" className="w-full h-full overflow-visible">
                  <path
                    d="M60 4 L68 50 L116 60 L68 70 L60 116 L52 70 L4 60 L52 50 Z"
                    fill="#FFFFFF"
                    style={{ filter: 'drop-shadow(0 0 14px rgba(254,240,138,0.98))' }}
                  />
                  <path
                    d="M22 22 L60 52 L98 22 L68 60 L98 98 L60 68 L22 98 L52 60 Z"
                    fill="#FEF08A"
                    fillOpacity="0.92"
                    style={{ filter: 'drop-shadow(0 0 10px rgba(125,211,252,0.9))' }}
                  />
                </svg>
              </motion.div>

              {/* Expanding Target Shockwave Ring */}
              <motion.div
                initial={{ opacity: 0, scale: 0.3 }}
                animate={{
                  opacity: [0, 0.98, 0],
                  scale: [0.3, 1.45, 2.0],
                }}
                transition={{
                  duration: 0.58,
                  delay: 0.17,
                  ease: [0.16, 1, 0.3, 1],
                }}
                style={{
                  position: 'fixed',
                  left: coords.endX - 84,
                  top: coords.endY - 84,
                  width: '168px',
                  height: '168px',
                  border: '2.5px solid rgba(254,240,138,0.96)',
                  boxShadow:
                    '0 0 24px rgba(250,204,21,0.95), inset 0 0 16px rgba(186,230,253,0.8)',
                }}
                className="rounded-full"
              />

              {/* 14 Scattering Star Shards Radiating from Target Impact */}
              {IMPACT_SHARDS.map((shard) => (
                <motion.div
                  key={`ine-impact-shard-${shard.id}`}
                  initial={{
                    opacity: 0,
                    x: coords.endX,
                    y: coords.endY,
                    scale: 0.4,
                    rotate: 0,
                  }}
                  animate={{
                    opacity: [0, 1, 0.9, 0],
                    x: [coords.endX, coords.endX + shard.dx * 0.65, coords.endX + shard.dx],
                    y: [coords.endY, coords.endY + shard.dy * 0.65, coords.endY + shard.dy],
                    scale: [0.4, 1.25, 0.3],
                    rotate: [0, 140],
                  }}
                  transition={{
                    duration: 0.56,
                    delay: shard.delay,
                    ease: 'easeOut',
                  }}
                  style={{
                    position: 'fixed',
                    left: 0,
                    top: 0,
                    marginLeft: `${-shard.size / 2}px`,
                    marginTop: `${-shard.size / 2}px`,
                    width: `${shard.size}px`,
                    height: `${shard.size}px`,
                  }}
                >
                  <svg viewBox="0 0 24 24" className="w-full h-full overflow-visible">
                    <path
                      d="M12 0 L15 9 L24 12 L15 15 L12 24 L9 15 L0 12 L9 9 Z"
                      fill={shard.tint}
                      style={{ filter: `drop-shadow(0 0 6px ${shard.tint})` }}
                    />
                  </svg>
                </motion.div>
              ))}
            </>
          ) : (
            <motion.div
              initial={{ opacity: 0.85, scale: 0.7 }}
              animate={{ opacity: [0.85, 0], scale: [0.7, 1.35] }}
              transition={{ duration: 0.5, ease: 'easeOut' }}
              style={{
                position: 'fixed',
                left: coords.endX - 90,
                top: coords.endY - 90,
                width: '180px',
                height: '180px',
                background:
                  'radial-gradient(circle, rgba(255,255,255,0.95) 0%, rgba(254,240,138,0.7) 50%, transparent 80%)',
              }}
              className="rounded-full"
            />
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
