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

const ROTATION_LIMIT = 25;
const CATALOG_PAGE_SIZE = 100;

function isAudioUrl(value: unknown): boolean {
  if (typeof value !== 'string' || !value.trim()) return false;

  try {
    const url = new URL(value.trim(), 'https://apex.invalid');
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      /\.(aac|aif|aiff|flac|m4a|mp3|oga|ogg|opus|wav|weba)$/i.test(decodeURIComponent(url.pathname));
  } catch {
    return false;
  }
}

async function loadAudioRotation(): Promise<RadioTrack[] | null> {
  const rotation: RadioTrack[] = [];

  for (let offset = 0; rotation.length < ROTATION_LIMIT; offset += CATALOG_PAGE_SIZE) {
    const { data, error } = await supabase
      .from('films')
      .select('id, title, creator_name, artist_name, genre, video_url, artwork_url, upvotes')
      .order('upvotes', { ascending: false })
      .order('id', { ascending: false })
      .range(offset, offset + CATALOG_PAGE_SIZE - 1);

    if (error || !data) return null;

    for (const row of data) {
      if (row.id == null || !isAudioUrl(row.video_url)) continue;

      const id = String(row.id);
      rotation.push({
        id,
        title: row.title || 'Untitled Drop',
        artist: row.artist_name || row.creator_name || 'King Ducko',
        genre: row.genre || 'Southern Hip-Hop / Southern Rap',
        audioUrl: `/api/stream/${encodeURIComponent(id)}`,
        artworkUrl: row.artwork_url || undefined,
        upvotes: row.upvotes ?? 0,
      });
      if (rotation.length === ROTATION_LIMIT) break;
    }

    if (data.length < CATALOG_PAGE_SIZE) break;
  }

  return rotation;
}

export function RadioProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<RadioTrack[]>([]);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (!supabaseConfigured) {
      setIsLoading(false);
      return;
    }

    let active = true;
    let latestRequest = 0;

    const loadRotation = async () => {
      const request = ++latestRequest;
      const rotation = await loadAudioRotation();
      if (!active || request !== latestRequest) return;

      if (rotation) {
        setTracks(rotation);
        if (rotation.length === 0) setIsPlaying(false);
      }
      setIsLoading(false);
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

  const play = useCallback(() => {
    if (!currentTrack) return;
    setSelectedTrackId(currentTrack.id);
    setIsPlaying(true);
  }, [currentTrack]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    setSelectedTrackId(currentTrack.id);
    setIsPlaying((prev) => !prev);
  }, [currentTrack]);

  const nextTrack = useCallback(() => {
    if (tracks.length < 2) return;

    setSelectedTrackId((previousId) => {
      const index = Math.max(0, tracks.findIndex((track) => track.id === previousId));
      return tracks[(index + 1) % tracks.length].id;
    });
  }, [tracks]);

  const selectTrack = useCallback(
    (track: RadioTrack) => {
      if (!tracks.some((queuedTrack) => queuedTrack.id === track.id)) return;

      setSelectedTrackId(track.id);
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
        loop={tracks.length === 1}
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