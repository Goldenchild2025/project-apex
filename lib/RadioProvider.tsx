'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';

export interface RadioTrack {
  id: string;
  title: string;
  artist: string;
  genre: string;
  audioUrl: string;
  artworkUrl?: string;
  upvotes?: number;
}

interface RadioContextValue {
  currentTrack: RadioTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  hasStarted: boolean;
  togglePlay: () => void;
  pause: () => void;
  dismiss: () => void;
}

const RadioContext = createContext<RadioContextValue | undefined>(undefined);

export function RadioProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<RadioTrack[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(supabaseConfigured);
  const [hasStarted, setHasStarted] = useState(false);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    // Media play events do not bubble. Capture them across route changes.
    function handlePlayback(event: Event) {
      const source = event.target;
      const radio = audioRef.current;
      if (!radio || !(source instanceof HTMLMediaElement) || source.paused ||
          source.muted || source.volume === 0) return;

      if (source === radio) {
        document.querySelectorAll<HTMLMediaElement>('audio, video').forEach((media) => {
          if (media !== radio && !media.paused && !media.muted && media.volume > 0) {
            media.pause();
          }
        });
      } else if (!radio.paused) {
        radio.pause();
        setIsPlaying(false);
      }
    }

    document.addEventListener('play', handlePlayback, true);
    document.addEventListener('volumechange', handlePlayback, true);
    return () => {
      document.removeEventListener('play', handlePlayback, true);
      document.removeEventListener('volumechange', handlePlayback, true);
    };
  }, []);

  useEffect(() => {
    if (!supabaseConfigured) return;

    let active = true;
    let latestRequest = 0;

    const loadRotation = async () => {
      const request = ++latestRequest;
      try {
        const response = await fetch('/api/radio/rotation');
        if (!response.ok) throw new Error('Radio rotation is unavailable.');
        const { tracks: rotation }: { tracks: RadioTrack[] } = await response.json();
        if (!active || request !== latestRequest) return;
        setTracks(rotation);
        if (rotation.length === 0) setIsPlaying(false);
      } catch (error) {
        console.error('Could not refresh radio rotation:', error);
      } finally {
        if (active && request === latestRequest) setIsLoading(false);
      }
    };

    void loadRotation();
    window.addEventListener('apex-film-added', loadRotation);

    const channel = supabase
      .channel('public:films:live-station')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'films' }, () => {
        void loadRotation();
      })
      .subscribe();

    return () => {
      active = false;
      window.removeEventListener('apex-film-added', loadRotation);
      void supabase.removeChannel(channel);
    };
  }, []);

  const currentIndex = Math.max(0, tracks.findIndex((track) => track.id === selectedTrackId));
  const currentTrack = tracks[currentIndex] ?? null;
  const currentAudioUrl = currentTrack?.audioUrl;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!currentAudioUrl) {
      audio.pause();
      if (audio.hasAttribute('src')) {
        audio.removeAttribute('src');
        audio.load();
      }
      return;
    }

    if (audio.getAttribute('src') !== currentAudioUrl) {
      audio.src = currentAudioUrl;
    }

    if (isPlaying) {
      void audio.play().catch((err) => {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        console.error('Radio playback failed:', err);
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [currentAudioUrl, isPlaying]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const dismiss = useCallback(() => {
    setIsPlaying(false);
    setHasStarted(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    setSelectedTrackId(currentTrack.id);
    setHasStarted(true);
    setIsPlaying((prev) => !prev);
  }, [currentTrack]);

  const nextTrack = useCallback(() => {
    if (tracks.length < 2) return;

    setSelectedTrackId((previousId) => {
      const index = Math.max(0, tracks.findIndex((track) => track.id === previousId));
      return tracks[(index + 1) % tracks.length].id;
    });
  }, [tracks]);

  const value = useMemo(
    () => ({
      currentTrack,
      isPlaying,
      isLoading,
      hasStarted,
      togglePlay,
      pause,
      dismiss,
    }),
    [currentTrack, isPlaying, isLoading, hasStarted, togglePlay, pause, dismiss]
  );

  return (
    <RadioContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        loop={tracks.length === 1}
        onEnded={nextTrack}
        onError={() => setIsPlaying(false)}
      />
    </RadioContext.Provider>
  );
}

export function useRadio(): RadioContextValue {
  const ctx = useContext(RadioContext);
  if (!ctx) {
    throw new Error('useRadio must be used inside RadioProvider');
  }
  return ctx;
}
