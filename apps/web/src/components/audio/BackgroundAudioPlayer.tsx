import { useCallback, useEffect, useRef, useState } from 'react';
import { CloudRain, Music, Volume2, VolumeX } from 'lucide-react';
import { Button } from '@/components/ui/button';

/**
 * Royalty-free calm ambient piano/pad & cafe rain tracks:
 * - /public/audio/lamplit-ambient.mp3 (Source: Lamplit CC0 synthesized ambient pad; replaceable with Pixabay / Free Music Archive CC0 lo-fi piano)
 * - /public/audio/rain.mp3 (Source: Lamplit CC0 soft rain ambience; replaceable with Pixabay / Free Music Archive CC0 rain track)
 */
const AMBIENT_SRC = '/audio/lamplit-ambient.mp3';
const RAIN_SRC = '/audio/rain.mp3';

const LS_ENABLED = 'lamplit_audio_enabled';
const LS_VOLUME = 'lamplit_audio_volume';
const LS_RAIN = 'lamplit_audio_rain';

export function dispatchRoomAudioMode(mode: 'silent' | 'discussion' | null): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('lamplit:room-mode', { detail: { mode } }));
  }
}

export function BackgroundAudioPlayer() {
  const [enabled, setEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const saved = window.localStorage.getItem(LS_ENABLED);
    return saved === null ? true : saved === 'true';
  });

  const [volume, setVolume] = useState<number>(() => {
    if (typeof window === 'undefined') return 0.25;
    const saved = Number(window.localStorage.getItem(LS_VOLUME));
    return Number.isFinite(saved) && saved >= 0 && saved <= 1 ? saved : 0.25;
  });

  const [rainEnabled, setRainEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(LS_RAIN) === 'true';
  });

  const [isPlaying, setIsPlaying] = useState(false);
  const [silentRoomPaused, setSilentRoomPaused] = useState(false);
  const hasInteractedRef = useRef(false);

  const ambientRef = useRef<HTMLAudioElement | null>(null);
  const rainRef = useRef<HTMLAudioElement | null>(null);
  const fadeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LS_ENABLED, String(enabled));
    }
  }, [enabled]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LS_VOLUME, String(volume));
    }
    if (ambientRef.current && isPlaying) {
      ambientRef.current.volume = volume;
    }
  }, [volume, isPlaying]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(LS_RAIN, String(rainEnabled));
    }
  }, [rainEnabled]);

  const stopFade = () => {
    if (fadeTimerRef.current !== null && typeof window !== 'undefined') {
      window.clearInterval(fadeTimerRef.current);
      fadeTimerRef.current = null;
    }
  };

  useEffect(() => () => stopFade(), []);

  const startWithFadeIn = useCallback(
    (targetVol: number) => {
      const audio = ambientRef.current;
      if (!audio) return;
      stopFade();
      audio.loop = true;
      audio.volume = 0;

      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setIsPlaying(true);
            const steps = 30; // 3000ms fade-in (100ms per step)
            let step = 0;
            fadeTimerRef.current = window.setInterval(() => {
              step += 1;
              const ratio = Math.min(1, step / steps);
              if (ambientRef.current) {
                ambientRef.current.volume = Number((targetVol * ratio).toFixed(3));
              }
              if (step >= steps) {
                stopFade();
              }
            }, 100);
          })
          .catch(() => {
            setIsPlaying(false);
          });
      }
    },
    []
  );

  const pauseAll = useCallback(() => {
    stopFade();
    ambientRef.current?.pause();
    rainRef.current?.pause();
    setIsPlaying(false);
  }, []);

  // Sync rain ambience layer (fixed gentle volume 0.1)
  useEffect(() => {
    const rain = rainRef.current;
    if (!rain) return;
    rain.loop = true;
    rain.volume = 0.1;

    if (enabled && rainEnabled && !silentRoomPaused && hasInteractedRef.current) {
      const p = rain.play();
      p?.catch(() => undefined);
    } else {
      rain.pause();
    }
  }, [enabled, rainEnabled, silentRoomPaused, isPlaying]);

  // Auto-start on first user interaction (click / scroll / keydown)
  useEffect(() => {
    if (typeof window === 'undefined') return;

    const handleFirstInteraction = () => {
      if (hasInteractedRef.current) return;
      hasInteractedRef.current = true;
      if (enabled && !silentRoomPaused) {
        startWithFadeIn(volume);
      }
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('scroll', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };

    window.addEventListener('click', handleFirstInteraction, { passive: true });
    window.addEventListener('scroll', handleFirstInteraction, { passive: true });
    window.addEventListener('keydown', handleFirstInteraction, { passive: true });

    return () => {
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('scroll', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [enabled, silentRoomPaused, startWithFadeIn, volume]);

  // Listen for Silent Reading Room mode events to pause automatically and resume on exit
  useEffect(() => {
    const onRoomMode = (evt: Event) => {
      const mode = (evt as CustomEvent<{ mode: 'silent' | 'discussion' | null }>).detail?.mode;
      const shouldPause = mode === 'silent';
      setSilentRoomPaused(shouldPause);
      if (shouldPause) {
        pauseAll();
      } else if (enabled && hasInteractedRef.current) {
        startWithFadeIn(volume);
      }
    };

    window.addEventListener('lamplit:room-mode', onRoomMode);
    return () => {
      window.removeEventListener('lamplit:room-mode', onRoomMode);
    };
  }, [enabled, pauseAll, startWithFadeIn, volume]);

  const handleTogglePlay = () => {
    hasInteractedRef.current = true;
    if (enabled && isPlaying) {
      setEnabled(false);
      pauseAll();
    } else {
      setEnabled(true);
      if (!silentRoomPaused) {
        startWithFadeIn(volume);
      }
    }
  };

  return (
    <div
      data-testid="background-audio-player"
      className="fixed bottom-5 left-5 z-40 group flex items-center gap-2"
    >
      <audio ref={ambientRef} src={AMBIENT_SRC} preload="none" />
      <audio ref={rainRef} src={RAIN_SRC} preload="none" />

      {/* Tiny user cup icon with animated steam wisps beside the music button */}
      <div
        data-testid="steaming-coffee-cup"
        aria-hidden="true"
        className="flex items-center justify-center h-9 w-9 rounded-full border border-[color:var(--surface-border)] bg-[var(--surface-glass)] backdrop-blur-[8px] shadow-espresso"
      >
        <svg viewBox="0 0 28 28" className="h-5 w-5 overflow-visible">
          <path
            d="M 9 8 Q 8 5 10 3"
            fill="none"
            stroke="var(--mocha)"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="lamplit-cup-steam-1"
          />
          <path
            d="M 14 7 Q 13 4 15 2"
            fill="none"
            stroke="var(--mocha)"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="lamplit-cup-steam-2"
          />
          <path
            d="M 19 8 Q 18 5 20 3"
            fill="none"
            stroke="var(--mocha)"
            strokeWidth="1.4"
            strokeLinecap="round"
            className="lamplit-cup-steam-3"
          />
          <path
            d="M 7 12 H 20 V 18 C 20 21 17 23 13.5 23 C 10 23 7 21 7 18 Z"
            fill="var(--caramel)"
            stroke="var(--mocha)"
            strokeWidth="1.5"
          />
          <path
            d="M 20 13.5 H 22 C 23.5 13.5 24 14.5 24 16 C 24 17.5 23.5 18.5 22 18.5 H 20"
            fill="none"
            stroke="var(--mocha)"
            strokeWidth="1.5"
          />
        </svg>
      </div>

      <Button
        type="button"
        size="icon"
        variant={isPlaying ? 'default' : 'outline'}
        className="h-11 w-11 rounded-full shadow-espresso"
        aria-label={
          silentRoomPaused
            ? 'Ambient music paused in Silent Room'
            : isPlaying
              ? 'Pause ambient reading music'
              : 'Play ambient reading music'
        }
        onClick={handleTogglePlay}
      >
        {isPlaying ? (
          <Music className="h-4 w-4" aria-hidden="true" />
        ) : (
          <VolumeX className="h-4 w-4" aria-hidden="true" />
        )}
      </Button>

      {/* Mini volume slider & rain ambience toggle revealed on hover/focus */}
      <div className="hidden group-hover:flex group-focus-within:flex items-center gap-3 rounded-full border border-oat bg-cream dark:bg-card px-3.5 py-2 shadow-espresso text-xs">
        <div className="flex items-center gap-1.5">
          <Volume2 className="h-3.5 w-3.5 text-mocha dark:text-cream" aria-hidden="true" />
          <label htmlFor="ambient-volume" className="sr-only">
            Music volume
          </label>
          <input
            id="ambient-volume"
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-20 accent-caramel cursor-pointer"
          />
        </div>

        <button
          type="button"
          onClick={() => setRainEnabled((v) => !v)}
          aria-pressed={rainEnabled}
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 border transition-colors ${
            rainEnabled
              ? 'bg-sage-accent text-espresso border-sage-accent'
              : 'border-oat text-muted-foreground hover:bg-latte/50'
          }`}
          title="Toggle soft cafe/rain ambience"
        >
          <CloudRain className="h-3 w-3" aria-hidden="true" />
          <span>Rain</span>
        </button>

        {silentRoomPaused && (
          <span className="text-[11px] text-muted-foreground whitespace-nowrap">
            Silent Room
          </span>
        )}
      </div>
    </div>
  );
}
