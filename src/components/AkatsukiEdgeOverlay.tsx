import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Volume2 } from 'lucide-react';
import type { PlayerSide } from '../types/game';
import { getEffectiveVideoVolume, getSoundMuted, setCinematicAudioOverride } from '../utils/sound';

export type AkatsukiCinematicVariant = 'edge' | 'shiniten';

export interface ActiveAkatsukiEdge {
  id: string;
  side: PlayerSide;
  playerName: string;
  variant?: AkatsukiCinematicVariant;
}

interface AkatsukiEdgeOverlayProps {
  active: ActiveAkatsukiEdge | null;
  speedMultiplier?: 1 | 2;
  onComplete: () => void;
  onSkip: () => void;
}

const AKATSUKI_CINEMATIC_SOURCES: Record<AkatsukiCinematicVariant, string[]> = {
  edge: ['/assets/aistudio/akatsuki_edge_release.mp4'],
  shiniten: ['/assets/aistudio/_1_33d1334a.mp4'],
};

const cachedBlobByVariant: Record<AkatsukiCinematicVariant, string | null> = {
  edge: null,
  shiniten: null,
};
const preloadPromiseByVariant: Record<AkatsukiCinematicVariant, Promise<string | null> | null> = {
  edge: null,
  shiniten: null,
};

async function fetchEdgeBlobUrl(url: string): Promise<string | null> {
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

function preloadVariant(variant: AkatsukiCinematicVariant) {
  if (
    cachedBlobByVariant[variant] ||
    preloadPromiseByVariant[variant] ||
    typeof window === 'undefined'
  ) {
    return;
  }
  preloadPromiseByVariant[variant] = (async () => {
    for (const src of AKATSUKI_CINEMATIC_SOURCES[variant]) {
      const blobUrl = await fetchEdgeBlobUrl(src);
      if (blobUrl) {
        cachedBlobByVariant[variant] = blobUrl;
        return blobUrl;
      }
    }
    preloadPromiseByVariant[variant] = null;
    return null;
  })();
}

export function preloadAkatsukiEdgeAssets() {
  preloadVariant('edge');
  preloadVariant('shiniten');
}

function getCandidateSources(variant: AkatsukiCinematicVariant): string[] {
  const cached = cachedBlobByVariant[variant];
  const staticSources = AKATSUKI_CINEMATIC_SOURCES[variant];
  return cached ? [cached, ...staticSources] : [...staticSources];
}

export const AkatsukiEdgeOverlay: React.FC<AkatsukiEdgeOverlayProps> = ({
  active,
  speedMultiplier = 1,
  onComplete,
  onSkip,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const completedRef = useRef(false);
  const playInFlightRef = useRef(false);
  const activeKeyRef = useRef<string | null>(null);
  const candidateIndexRef = useRef(0);
  const candidatesRef = useRef<string[]>([]);

  const onCompleteRef = useRef(onComplete);
  const onSkipRef = useRef(onSkip);
  onCompleteRef.current = onComplete;
  onSkipRef.current = onSkip;

  const variant: AkatsukiCinematicVariant = active?.variant ?? 'edge';

  const activeId = active?.id ?? null;

  const [videoSrc, setVideoSrc] = useState<string>(() => getCandidateSources(variant)[0]);
  const [videoMuted, setVideoMuted] = useState<boolean>(() => getSoundMuted());
  const [autoplayMutedFallback, setAutoplayMutedFallback] = useState(false);

  useEffect(() => {
    if (activeId && activeKeyRef.current !== activeId) {
      activeKeyRef.current = activeId;
      const candidates = getCandidateSources(variant);
      candidatesRef.current = candidates;
      candidateIndexRef.current = 0;
      setVideoSrc(candidates[0]);
    } else if (!activeId && activeKeyRef.current !== null) {
      activeKeyRef.current = null;
    }
  }, [activeId, variant]);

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

      // Browser autoplay policy blocked unmuted playback (e.g. delayed trigger / AI / iframe policy)
      try {
        vid.muted = true;
        setVideoMuted(true);
        setAutoplayMutedFallback(true);
        await vid.play();
      } catch (mutedErr) {
        if (completedRef.current) return;
        const mutedErrName = mutedErr instanceof DOMException ? mutedErr.name : '';
        if (mutedErrName === 'AbortError') return;
        // Wait for onCanPlay if media hasn't buffered enough yet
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

    preloadAkatsukiEdgeAssets();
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

  const ariaLabel = variant === 'shiniten' ? '曉 奧義動畫 心一合天' : '曉 奧義動畫 鋒刃解放';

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
          aria-label={ariaLabel}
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
