'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { Flame, Play, Zap, Crown, Shield } from 'lucide-react';

type Film = {
  id: string;
  user_id?: string;
  title: string;
  creator_name?: string;
  genre?: string;
  upvotes?: number;
  artwork_url?: string;
  video_url?: string;
  is_featured?: boolean;
  tier?: 'free' | 'boost' | 'featured' | 'pro' | string | null;
};

interface FilmGridProps {
  films: Film[];
  onSelectFilm: (film: Film) => void;
  onUpvote: (id: string) => void;
}

function getFilmPriority(film: Film): number {
  if (film.tier === 'pro' || film.is_featured || film.tier === 'featured') {
    return 0; // Top spotlight priority
  }
  if (film.tier === 'boost') {
    return 1; // $15 single-drop boost priority
  }
  return 2; // Standard ($0)
}

export default function FilmGrid({ films, onSelectFilm, onUpvote }: FilmGridProps) {
  const orderedFilms = useMemo(() => {
    return [...films].sort((a, b) => {
      const priorityDiff = getFilmPriority(a) - getFilmPriority(b);
      if (priorityDiff !== 0) return priorityDiff;
      return (b.upvotes || 0) - (a.upvotes || 0);
    });
  }, [films]);

  if (orderedFilms.length === 0) {
    return (
      <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-3">
        <p className="text-xs text-slate-400">No media drops found in this category yet.</p>
      </div>
    );
  }

  const blockAction = (e: React.SyntheticEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      {orderedFilms.map((film) => {
        const creatorLabel = film.creator_name || 'Apex Creator';
        const creatorHref = film.user_id
          ? `/creator?id=${encodeURIComponent(film.user_id)}`
          : `/creator?name=${encodeURIComponent(creatorLabel)}`;

        const isPro = film.tier === 'pro';
        const isFeatured = Boolean(film.is_featured || film.tier === 'featured');
        const isBoosted = !isPro && !isFeatured && film.tier === 'boost';

        return (
          <div
            key={film.id}
            onClick={() => onSelectFilm(film)}
            onContextMenu={blockAction}
            onDragStart={blockAction}
            className={`bg-slate-900 border rounded-3xl overflow-hidden shadow-xl transition-all cursor-pointer group flex flex-col justify-between select-none ${
              isPro || isFeatured
                ? 'border-amber-500/50 hover:border-amber-400'
                : isBoosted
                ? 'border-cyan-500/40 hover:border-cyan-400'
                : 'border-slate-800 hover:border-amber-500/40'
            }`}
          >
            <div className="aspect-video bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950 relative flex items-center justify-center overflow-hidden">
              {film.artwork_url ? (
                <img
                  src={film.artwork_url}
                  alt={`${film.title} cover artwork`}
                  draggable={false}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 pointer-events-none"
                />
              ) : (
                <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-amber-500/10 via-transparent to-transparent" />
              )}

              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectFilm(film);
                }}
                className="absolute z-10 w-12 h-12 rounded-full bg-amber-500 hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-lg shadow-amber-500/30 group-hover:scale-110 transition-all cursor-pointer"
                title="Play Drop Stream"
                aria-label={`Play ${film.title}`}
              >
                <Play className="w-5 h-5 fill-slate-950 ml-0.5" />
              </button>

              {isPro ? (
                <span className="absolute top-3 left-3 inline-flex items-center gap-1 bg-purple-500/90 text-white font-black text-[9px] px-2.5 py-1 rounded-full uppercase tracking-wider z-20 shadow-md">
                  <Shield className="w-3 h-3" /> Pro Pass
                </span>
              ) : isFeatured ? (
                <span className="absolute top-3 left-3 inline-flex items-center gap-1 bg-amber-500/90 text-slate-950 font-black text-[9px] px-2.5 py-1 rounded-full uppercase tracking-wider z-20 shadow-md">
                  <Crown className="w-3 h-3" /> Featured Spotlight
                </span>
              ) : isBoosted ? (
                <span className="absolute top-3 left-3 inline-flex items-center gap-1 bg-cyan-500/90 text-slate-950 font-black text-[9px] px-2.5 py-1 rounded-full uppercase tracking-wider z-20 shadow-md">
                  <Zap className="w-3 h-3" /> Boosted ($15)
                </span>
              ) : null}

              <span className="absolute top-3 right-3 bg-slate-950/85 backdrop-blur-sm border border-amber-500/30 font-mono text-[9px] text-amber-400 px-2.5 py-1 rounded-full uppercase tracking-wider z-20">
                PROTECTED STREAM
              </span>

              <span className="absolute bottom-3 left-3 bg-slate-950/80 backdrop-blur-sm border border-slate-800 text-amber-400 font-mono text-[9px] px-2.5 py-1 rounded-full uppercase tracking-wider z-20">
                {film.genre || 'AI Media'}
              </span>
            </div>

            <div className="p-5 space-y-4 flex-1 flex flex-col justify-between">
              <div className="space-y-1">
                <h3 className="text-base font-black text-white truncate group-hover:text-amber-400 transition-colors">
                  {film.title}
                </h3>
                <p className="text-xs text-slate-400 truncate">
                  Created by{' '}
                  <Link
                    href={creatorHref}
                    onClick={(e) => e.stopPropagation()}
                    className="text-amber-400 hover:text-amber-300 hover:underline font-bold transition-colors"
                  >
                    {creatorLabel}
                  </Link>
                </p>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpvote(film.id);
                  }}
                  className="bg-slate-950 border border-slate-800 hover:border-amber-500 px-3.5 py-2 rounded-xl text-xs font-bold text-amber-400 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <Flame className="w-3.5 h-3.5 fill-amber-400" /> {film.upvotes || 0}
                </button>

                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                  Protected Stream
                </span>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
