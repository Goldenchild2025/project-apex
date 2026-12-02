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
}

interface RadioContextValue {
  tracks: RadioTrack[];
  currentTrack: RadioTrack | null;
  isPlaying: boolean;
  isLoading: boolean;
  togglePlay: () => void;
  play: () => void;
  pause: () => void;
  nextTrack: () => void;
  selectTrack: (track: RadioTrack) => void;
}

const RadioContext = createContext<RadioContextValue | undefined>(undefined);

function isPlayableMediaUrl(url?: string | null): boolean {
  if (!url) return false;
  return !url.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i);
}

function buildStreamUrl(id: string | number, fallbackUrl?: string): string {
  const cleanId = String(id).trim();
  if (cleanId) {
    return `/api/stream/${encodeURIComponent(cleanId)}`;
  }
  return fallbackUrl || '';
}

export function RadioProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<RadioTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let active = true;

    const loadRotation = async () => {
      const { data, error } = await supabase
        .from('films')
        .select('id, title, creator_name, artist_name, genre, video_url, artwork_url, upvotes')
        .order('upvotes', { ascending: false })
        .order('id', { ascending: false })
        .limit(25);

      if (!active) return;
      if (!error && data) {
        const playable: RadioTrack[] = (data as any[])
          .filter((row) => isPlayableMediaUrl(row.video_url))
          .map((row) => ({
            id: String(row.id),
            title: row.title || 'Untitled Drop',
            artist: row.artist_name || row.creator_name || 'King Ducko',
            genre: row.genre || 'Southern Hip-Hop / Southern Rap',
            audioUrl: buildStreamUrl(row.id, row.video_url),
            artworkUrl: row.artwork_url || undefined,
          }));

        setTracks(playable);
      }
      setIsLoading(false);
    };

    void loadRotation();

    const handleFilmAdded = () => {
      void loadRotation();
    };
    window.addEventListener('apex-film-added', handleFilmAdded);

    return () => {
      active = false;
      window.removeEventListener('apex-film-added', handleFilmAdded);
    };
  }, []);

  const currentTrack = tracks.length > 0 ? tracks[currentIndex % tracks.length] : null;

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !currentTrack?.audioUrl) return;

    const currentSrc = audio.getAttribute('src') || '';
    if (currentSrc !== currentTrack.audioUrl) {
      audio.src = currentTrack.audioUrl;
    }

    if (isPlaying) {
      void audio.play().catch((err) => {
        console.error('Radio playback failed:', err);
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [currentTrack, isPlaying]);

  const play = useCallback(() => {
    if (!currentTrack) return;
    setIsPlaying(true);
  }, [currentTrack]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    setIsPlaying((prev) => !prev);
  }, [currentTrack]);

  const nextTrack = useCallback(() => {
    if (tracks.length === 0) return;
    setCurrentIndex((prev) => (prev + 1) % tracks.length);
  }, [tracks.length]);

  const selectTrack = useCallback(
    (track: RadioTrack) => {
      const normalized: RadioTrack = {
        ...track,
        audioUrl: track.audioUrl?.startsWith('/api/stream/')
          ? track.audioUrl
          : buildStreamUrl(track.id, track.audioUrl),
      };

      const existingIndex = tracks.findIndex((t) => t.id === normalized.id);
      if (existingIndex >= 0) {
        setCurrentIndex(existingIndex);
      } else if (normalized.audioUrl) {
        setTracks((prev) => [normalized, ...prev]);
        setCurrentIndex(0);
      }
      setIsPlaying(true);
    },
    [tracks]
  );

  const value = useMemo(
    () => ({
      tracks,
      currentTrack,
      isPlaying,
      isLoading,
      togglePlay,
      play,
      pause,
      nextTrack,
      selectTrack,
    }),
    [tracks, currentTrack, isPlaying, isLoading, togglePlay, play, pause, nextTrack, selectTrack]
  );

  return (
    <RadioContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        preload="none"
        onEnded={nextTrack}
        onError={() => {
          if (tracks.length > 1) {
            nextTrack();
          } else {
            setIsPlaying(false);
          }
        }}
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