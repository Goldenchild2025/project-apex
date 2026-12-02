'use client';

import React, { useEffect, useState } from 'react';
import Image from 'next/image';
import { createClient, supabaseConfigured } from '@/lib/supabaseClient';
import { Flame, Crown, Shield, Loader2, Play, Swords } from 'lucide-react';

export interface ApexFilm {
  id: string;
  title: string;
  creator_name: string;
  genre: string;
  upvotes: number | null;
  is_featured?: boolean | null;
  tier?: 'free' | 'featured' | 'pro' | string | null;
  artwork_url?: string | null;
  video_url?: string | null;
  content_rating?: string | null;
}

interface FilmCardProps {
  film: ApexFilm;
  variant?: 'grid' | 'battle';
  onVoteSuccess?: (filmId: string, newUpvotes: number) => void;
  onSelectFilm?: (film: ApexFilm) => void;
}

export default function FilmCard({
  film,
  variant = 'grid',
  onVoteSuccess,
  onSelectFilm,
}: FilmCardProps) {
  const supabase = createClient();
  const [upvotes, setUpvotes] = useState<number>(film.upvotes ?? 0);
  const [voting, setVoting] = useState<boolean>(false);
  const [voteError, setVoteError] = useState<string | null>(null);

  useEffect(() => {
    setUpvotes(film.upvotes ?? 0);
  }, [film.upvotes]);

  async function handleUpvote(e: React.MouseEvent<HTMLButtonElement>) {
    e.stopPropagation();

    if (voting) return;

    if (!supabaseConfigured) {
      setVoteError('Supabase is not configured.');
      return;
    }

    setVoteError(null);
    setVoting(true);

    const previousVotes = upvotes;
    const optimisticVotes = previousVotes + 1;
    setUpvotes(optimisticVotes);

    try {
      const { data, error } = await supabase.rpc('increment_film_upvotes', {
        target_film_id: film.id,
      });

      if (error) {
        throw error;
      }

      const resultRow = Array.isArray(data) ? data[0] : data;
      const confirmedVotes =
        typeof resultRow?.upvotes === 'number' ? resultRow.upvotes : optimisticVotes;

      setUpvotes(confirmedVotes);
      onVoteSuccess?.(film.id, confirmedVotes);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Could not record vote.';
      console.error('FilmCard upvote error:', message);
      setUpvotes(previousVotes);
      setVoteError(message);
    } finally {
      setVoting(false);
    }
  }

  function handleCardClick() {
    onSelectFilm?.(film);
  }

  const isProTier = film.tier === 'pro';
  const showFeaturedBadge = Boolean(film.is_featured || film.tier === 'featured');

  return (
    <article
      onClick={handleCardClick}
      className={`group rounded-2xl border bg-slate-900/95 overflow-hidden transition-all cursor-pointer flex flex-col justify-between ${
        variant === 'battle'
          ? 'border-amber-500/50 hover:border-amber-400 shadow-xl shadow-amber-500/10'
          : 'border-slate-800 hover:border-amber-500/40 shadow-lg'
      }`}
    >
      <div>
        <div className="relative aspect-video w-full bg-slate-950 overflow-hidden">
          {film.artwork_url ? (
            <Image
              src={film.artwork_url}
              alt={film.title}
              fill
              unoptimized
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
              className="object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-1 text-slate-600">
              <Play className="w-6 h-6 opacity-50" />
              <span className="text-[10px] font-black uppercase tracking-wider">
                No Cover Art
              </span>
            </div>
          )}

          <div className="absolute top-2.5 left-2.5 flex flex-wrap items-center gap-1.5 z-10">
            <span className="px-2.5 py-1 rounded-lg bg-slate-950/85 border border-slate-800 text-[10px] font-black uppercase tracking-wider text-slate-200">
              {film.genre}
            </span>

            {isProTier ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/20 border border-cyan-400/40 text-[10px] font-black uppercase tracking-wider text-cyan-300">
                <Shield className="w-3 h-3" /> Pro
              </span>
            ) : showFeaturedBadge ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/20 border border-amber-400/40 text-[10px] font-black uppercase tracking-wider text-amber-300">
                <Crown className="w-3 h-3" /> Featured
              </span>
            ) : null}

            {variant === 'battle' && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/40 text-[10px] font-black uppercase tracking-wider text-rose-300">
                <Swords className="w-3 h-3" /> Battle
              </span>
            )}
          </div>

          <div className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-slate-950/85 border border-slate-700 group-hover:border-amber-400 group-hover:bg-amber-500 group-hover:text-slate-950 flex items-center justify-center text-white transition-all z-10">
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </div>
        </div>

        <div className="p-4 space-y-1">
          <h3 className="text-sm font-black text-white uppercase tracking-tight truncate">
            {film.title}
          </h3>
          <p className="text-xs text-slate-400 truncate">
            {film.creator_name || 'King Ducko'}
          </p>
        </div>
      </div>

      <div className="px-4 pb-4 pt-1 flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 truncate">
          {film.content_rating || 'General'}
        </span>

        <button
          type="button"
          onClick={handleUpvote}
          disabled={voting}
          aria-label={`Vote for ${film.title}`}
          className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition-all cursor-pointer disabled:opacity-60 ${
            variant === 'battle'
              ? 'bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 shadow-md shadow-amber-500/20'
              : 'bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-400'
          }`}
        >
          {voting ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Flame className="w-3.5 h-3.5" />
          )}
          <span>{variant === 'battle' ? `Vote (${upvotes})` : upvotes}</span>
        </button>
      </div>

      {voteError && (
        <div className="px-4 pb-3">
          <p className="text-[11px] font-bold text-rose-400">{voteError}</p>
        </div>
      )}
    </article>
  );
}