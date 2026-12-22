'use client';

import { EXTRA_VIDEO_GENRES } from '@/lib/genres';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Navbar from '../components/Navbar';
import SubmitFilmModal from '../components/SubmitFilmModal';
import AuthModal from '../AuthModal';
import MediaPreviewModal from '../components/MediaPreviewModal';
import { Trophy, Flame, Play, Music, Film, Sparkles } from 'lucide-react';
import { supabase, supabaseConfigured } from '@/lib/supabaseClient';
import { useAuth } from '@/lib/AuthProvider';

type FilmRecord = {
  id: string;
  user_id?: string;
  title: string;
  genre?: string;
  description?: string;
  ai_model?: string;
  creator_name?: string;
  artist_name?: string;
  upvotes?: number;
  video_url?: string;
  artwork_url?: string;
  is_featured?: boolean;
  tier?: string;
};

type ChartFilter = 'all' | 'audio' | 'video';

const VIDEO_GENRES = new Set([
  'Cyber Cinematic / AI Film',
  'AI Movies',
  'Short Films',
  'AI TV Shows',
  'Episodic Series',
  'Animated Episodes',
  ...EXTRA_VIDEO_GENRES,
]);

function isAudioDrop(film: FilmRecord): boolean {
  if (film.video_url?.match(/\.(mp3|wav|m4a|aac|ogg)(\?.*)?$/i)) return true;
  if (film.genre && VIDEO_GENRES.has(film.genre)) return false;
  return Boolean(film.genre);
}

function isVideoDrop(film: FilmRecord): boolean {
  if (film.video_url?.match(/\.(mp4|webm|mov|m4v)(\?.*)?$/i)) return true;
  return Boolean(film.genre && VIDEO_GENRES.has(film.genre));
}

function getDisplayArtwork(film: FilmRecord): string | undefined {
  if (film.artwork_url) return film.artwork_url;
  if (film.video_url?.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i)) return film.video_url;
  return undefined;
}

function getCreatorLabel(film: Pick<FilmRecord, 'creator_name' | 'artist_name'>): string {
  return film.creator_name || film.artist_name || 'King Ducko';
}

function getCreatorHref(film: Pick<FilmRecord, 'user_id' | 'creator_name' | 'artist_name'>): string {
  const creatorLabel = getCreatorLabel(film);
  return film.user_id
    ? `/creator?id=${encodeURIComponent(film.user_id)}`
    : `/creator?name=${encodeURIComponent(creatorLabel)}`;
}

export default function ChartsPage() {
  const { user } = useAuth();
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [films, setFilms] = useState<FilmRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFilm, setSelectedFilm] = useState<FilmRecord | null>(null);
  const [filter, setFilter] = useState<ChartFilter>('all');

  useEffect(() => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }

    let active = true;
    const fetchTopFilms = async () => {
      const { data, error } = await supabase
        .from('films')
        .select('*')
        .order('upvotes', { ascending: false })
        .limit(50);

      if (!active) return;
      if (!error && data) {
        setFilms(data);
      }
      setLoading(false);
    };

    void fetchTopFilms();

    const handleFilmAdded = () => {
      void fetchTopFilms();
    };
    window.addEventListener('apex-film-added', handleFilmAdded);

    const channel = supabase
      .channel('public:films:charts')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'films' },
        (payload) => {
          if (!active) return;
          if (payload.eventType === 'UPDATE') {
            setFilms((current) =>
              current
                .map((f) => (String(f.id) === String(payload.new.id) ? { ...f, ...payload.new } : f))
                .sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0))
            );
          } else if (payload.eventType === 'INSERT') {
            setFilms((current) =>
              [...current, payload.new as FilmRecord].sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0))
            );
          } else if (payload.eventType === 'DELETE') {
            setFilms((current) => current.filter((f) => String(f.id) !== String(payload.old.id)));
          }
        }
      )
      .subscribe();

    return () => {
      active = false;
      window.removeEventListener('apex-film-added', handleFilmAdded);
      void supabase.removeChannel(channel);
    };
  }, []);

  const filteredFilms = useMemo(() => {
    if (filter === 'audio') return films.filter((f) => isAudioDrop(f) && !isVideoDrop(f));
    if (filter === 'video') return films.filter((f) => isVideoDrop(f));
    return films;
  }, [films, filter]);

  async function handleUpvote(id: string) {
    if (!supabaseConfigured) return;

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        setIsAuthOpen(true);
        return;
      }

      const accessToken = session.access_token;

      const res = await fetch('/api/vote', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ filmId: id }),
      });

      const result = await res.json();
      if (!res.ok) {
        alert(result.error || 'You have already upvoted this drop across the platform!');
        return;
      }

      setFilms((current) =>
        current
          .map((f) => (String(f.id) === String(id) ? { ...f, upvotes: result.newUpvotes } : f))
          .sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0))
      );

      if (selectedFilm && String(selectedFilm.id) === String(id)) {
        setSelectedFilm({ ...selectedFilm, upvotes: result.newUpvotes });
      }
    } catch (err) {
      console.error('Error recording upvote:', err);
      alert('Failed to register vote.');
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <Navbar
        onOpenSubmit={() => setIsSubmitOpen(true)}
        onOpenAuth={() => setIsAuthOpen(true)}
      />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-16 space-y-8">
        <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
          <div>
            <div className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full text-[10px] font-bold text-amber-400 uppercase tracking-widest mb-2">
              <Trophy className="w-3.5 h-3.5" /> OFFICIAL LEADERBOARD
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight">
              TOP 50 MEDIA DROPS
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Real-time community upvotes updated dynamically via Supabase.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                filter === 'all'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/20'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" /> All Drops ({films.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('audio')}
              className={`px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                filter === 'audio'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/20'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <Music className="w-3.5 h-3.5" /> Music & Audio
            </button>
            <button
              type="button"
              onClick={() => setFilter('video')}
              className={`px-3.5 py-2 rounded-xl text-[11px] font-black uppercase tracking-wider border transition-all cursor-pointer inline-flex items-center gap-1.5 ${
                filter === 'video'
                  ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-lg shadow-amber-500/20'
                  : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
              }`}
            >
              <Film className="w-3.5 h-3.5" /> AI Films & Series
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20 text-xs font-mono text-slate-500 uppercase tracking-widest">
            Loading Top Charts...
          </div>
        ) : filteredFilms.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
            <p className="text-xs text-slate-400">
              {films.length === 0
                ? 'No media drops found on the leaderboard yet.'
                : 'No media drops match this category filter yet.'}
            </p>
            {films.length === 0 && (
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setIsAuthOpen(true);
                  } else {
                    setIsSubmitOpen(true);
                  }
                }}
                className="bg-amber-500 text-slate-950 font-black px-4 py-2 rounded-xl text-xs uppercase cursor-pointer"
              >
                Upload First Drop
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filteredFilms.map((film, index) => {
              const artwork = getDisplayArtwork(film);
              const videoDrop = isVideoDrop(film);

              return (
                <div
                  key={film.id}
                  onClick={() =>
                    setSelectedFilm({
                      ...film,
                      creator_name: getCreatorLabel(film),
                    })
                  }
                  className="bg-slate-900 border border-slate-800 hover:border-amber-500/40 rounded-2xl p-3.5 sm:p-4 flex items-center justify-between gap-4 transition-all cursor-pointer group shadow-lg"
                >
                  <div className="flex items-center gap-3.5 sm:gap-4 min-w-0">
                    <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shrink-0 flex items-center justify-center">
                      {artwork ? (
                        <img
                          src={artwork}
                          alt={film.title}
                          draggable={false}
                          className="w-full h-full object-cover object-top group-hover:scale-105 transition-transform duration-300 pointer-events-none"
                        />
                      ) : (
                        <span className="text-xs font-mono font-black text-slate-500">
                          #{index + 1}
                        </span>
                      )}

                      <span
                        className={`absolute top-1 left-1 px-1.5 py-0.5 rounded-md font-mono font-black text-[10px] leading-none shadow-md ${
                          index === 0
                            ? 'bg-amber-400 text-slate-950'
                            : index === 1
                            ? 'bg-slate-200 text-slate-950'
                            : index === 2
                            ? 'bg-amber-700 text-white'
                            : 'bg-slate-950/90 text-slate-200 border border-slate-700'
                        }`}
                      >
                        #{index + 1}
                      </span>
                    </div>

                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[9px] font-mono font-bold text-amber-400 uppercase">
                          {film.genre || 'AI Media'}
                        </span>
                        <span className="bg-slate-950 border border-slate-800 text-slate-400 text-[8px] font-mono px-2 py-0.5 rounded uppercase">
                          {videoDrop ? 'Video' : 'Audio'}
                        </span>
                        {film.tier === 'boost' && (
                          <span className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[8px] font-black px-2 py-0.5 rounded-full uppercase">
                            Boosted ($15)
                          </span>
                        )}
                        {film.is_featured && (
                          <span className="bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[8px] font-black px-2 py-0.5 rounded-full uppercase">
                            Featured Spotlight
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-black text-white truncate group-hover:text-amber-400 transition-colors">
                        {film.title}
                      </h3>
                      <p className="text-[11px] text-slate-400 truncate">
                        Created by{' '}
                        <Link
                          href={getCreatorHref(film)}
                          onClick={(e) => e.stopPropagation()}
                          className="text-amber-400 hover:text-amber-300 hover:underline font-bold"
                        >
                          {getCreatorLabel(film)}
                        </Link>
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleUpvote(film.id);
                      }}
                      className="bg-slate-950 border border-slate-800 hover:border-amber-500 px-3.5 py-2 rounded-xl text-xs font-bold text-amber-400 flex items-center gap-1.5 transition-all cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5 fill-amber-400" /> {film.upvotes || 0}
                    </button>
                    <div className="w-9 h-9 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-center text-slate-400 group-hover:text-amber-400 group-hover:border-amber-500/40 transition-all">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {selectedFilm && (
        <MediaPreviewModal
          film={selectedFilm}
          onClose={() => setSelectedFilm(null)}
          onUpvote={(id) => void handleUpvote(id)}
        />
      )}

      <SubmitFilmModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
}