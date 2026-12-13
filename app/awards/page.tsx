'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { ArrowLeft, CheckCircle2, Flame, Award, Play, ExternalLink } from 'lucide-react';
import Navbar from '../components/Navbar';
import AuthModal from '../AuthModal';
import SubmitFilmModal from '../components/SubmitFilmModal';
import MediaPreviewModal from '../components/MediaPreviewModal';
import { createClient, publicProfileReader, supabaseConfigured } from '@/lib/supabaseClient';

interface AwardNominee {
  id: string;
  category: 'artist' | 'video';
  name: string;
  subtitle: string;
  eyebrow: string;
  baseVotes: number;
  votes: number;
  creatorHref?: string;
  tier?: string;
  film?: {
    id: string;
    user_id?: string;
    title: string;
    genre?: string;
    description?: string;
    video_url?: string;
    upvotes?: number;
    creator_name?: string;
    ai_model?: string;
    tier?: string;
  };
}

export default function AwardsPage() {
  const [artistNominees, setArtistNominees] = useState<AwardNominee[]>([]);
  const [videoNominees, setVideoNominees] = useState<AwardNominee[]>([]);
  const [votedCategories, setVotedCategories] = useState<Record<string, string>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [selectedFilm, setSelectedFilm] = useState<AwardNominee['film'] | null>(null);
  const [submittingCategory, setSubmittingCategory] = useState<string | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);

  const loadBallotData = useCallback(async () => {
    if (!supabaseConfigured) {
      setLoading(false);
      return;
    }

    const supabase = createClient();

    const {
      data: { user },
    } = await supabase.auth.getUser();
    const activeUserId = user?.id ?? null;
    setCurrentUserId(activeUserId);

    const [{ data: filmsData }, { data: profilesData }, { data: votesData }] = await Promise.all([
      supabase
        .from('films')
        .select('*')
        .order('upvotes', { ascending: false })
        .limit(20),
      publicProfileReader
        .from('profiles')
        .select('id, moniker, region, bio'),
      supabase
        .from('award_votes')
        .select('user_id, category_id, nominee_id'),
    ]);

    const tally: Record<string, number> = {};
    const userVotes: Record<string, string> = {};

    for (const row of (votesData as Array<{
      user_id: string;
      category_id: string;
      nominee_id: string;
    }>) || []) {
      if (row.nominee_id) {
        tally[row.nominee_id] = (tally[row.nominee_id] || 0) + 1;
      }
      if (activeUserId && row.user_id === activeUserId && row.category_id && row.nominee_id) {
        userVotes[row.category_id] = row.nominee_id;
      }
    }

    const profilesById = new Map<string, { moniker?: string; region?: string; bio?: string }>();
    for (const p of (profilesData as Array<{
      id: string;
      moniker?: string;
      region?: string;
      bio?: string;
    }>) || []) {
      profilesById.set(p.id, p);
    }

    const realFilms = (filmsData as any[]) || [];

    // 1. Build Virtual Artist of the Year nominees from real creators
    const creatorMap = new Map<
      string,
      {
        nomineeId: string;
        name: string;
        region: string;
        subtitle: string;
        baseVotes: number;
        dropCount: number;
        creatorHref: string;
      }
    >();

    for (const film of realFilms) {
      const profile = film.user_id ? profilesById.get(film.user_id) : undefined;
      const name =
        profile?.moniker?.trim() ||
        film.creator_name?.trim() ||
        film.artist_name?.trim() ||
        'Apex Creator';
      const key = film.user_id ? `user:${film.user_id}` : `name:${name.toLowerCase()}`;
      const nomineeId = film.user_id
        ? `artist-${film.user_id}`
        : `artist-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

      const creatorHref = film.user_id
        ? `/creator?id=${encodeURIComponent(film.user_id)}`
        : `/creator?name=${encodeURIComponent(name)}`;

      const existing = creatorMap.get(key);
      if (existing) {
        existing.baseVotes += Number(film.upvotes) || 0;
        existing.dropCount += 1;
      } else {
        creatorMap.set(key, {
          nomineeId,
          name,
          region: profile?.region?.trim() || 'GLOBAL REALM',
          subtitle:
            profile?.bio?.trim() ||
            `Featured Drop: ${film.title}${film.genre ? ` (${film.genre})` : ''}`,
          baseVotes: Number(film.upvotes) || 0,
          dropCount: 1,
          creatorHref,
        });
      }
    }

    const dynamicArtists: AwardNominee[] = Array.from(creatorMap.values())
      .map((c) => {
        const ballotVotes = tally[c.nomineeId] || 0;
        return {
          id: c.nomineeId,
          category: 'artist' as const,
          name: c.name,
          subtitle: c.subtitle,
          eyebrow: `${c.region.toUpperCase()} • ${c.dropCount} ${c.dropCount === 1 ? 'DROP' : 'DROPS'}`,
          baseVotes: c.baseVotes,
          votes: c.baseVotes + ballotVotes,
          creatorHref: c.creatorHref,
        };
      })
      .sort((a, b) => b.votes - a.votes)
      .slice(0, 4);

    // 2. Build Best AI Music Video & Cinematic Drop nominees from real drops
    const dynamicVideos: AwardNominee[] = realFilms
      .slice(0, 4)
      .map((film) => {
        const nomineeId = `video-${film.id}`;
        const creatorName =
          (film.user_id && profilesById.get(film.user_id)?.moniker?.trim()) ||
          film.creator_name ||
          film.artist_name ||
          'Apex Creator';
        const baseVotes = Number(film.upvotes) || 0;
        const ballotVotes = tally[nomineeId] || 0;

        return {
          id: nomineeId,
          category: 'video' as const,
          name: film.title,
          subtitle:
            film.description?.trim() ||
            `${film.ai_model || 'AI Studio'} • ${film.genre || 'AI Media'}`,
          eyebrow: `${creatorName.toUpperCase()} DROP`,
          baseVotes,
          votes: baseVotes + ballotVotes,
          tier: film.tier,
          film: {
            id: String(film.id),
            user_id: film.user_id,
            title: film.title,
            genre: film.genre,
            description: film.description,
            video_url: film.video_url,
            upvotes: baseVotes,
            creator_name: creatorName,
            ai_model: film.ai_model,
            tier: film.tier,
          },
        };
      })
      .sort((a, b) => b.votes - a.votes);

    setArtistNominees(dynamicArtists);
    setVideoNominees(dynamicVideos);
    setVotedCategories(userVotes);
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;

    const init = async () => {
      if (!active) return;
      await loadBallotData();
    };

    void init();

    if (!supabaseConfigured) {
      return () => {
        active = false;
      };
    }

    const supabase = createClient();

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setCurrentUserId(session?.user?.id ?? null);
      void loadBallotData();
    });

    const handleFilmAdded = () => {
      if (active) void loadBallotData();
    };
    window.addEventListener('apex-film-added', handleFilmAdded);

    const channel = supabase
      .channel('public:awards:live')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'award_votes' },
        () => {
          if (active) void loadBallotData();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'films' },
        () => {
          if (active) void loadBallotData();
        }
      )
      .subscribe();

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
      window.removeEventListener('apex-film-added', handleFilmAdded);
      void supabase.removeChannel(channel);
    };
  }, [loadBallotData]);

  async function handleFilmUpvote(filmId: string) {
    if (!supabaseConfigured) return;

    const supabase = createClient();
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session?.user) {
      setIsAuthOpen(true);
      return;
    }

    const res = await fetch('/api/vote', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${session.access_token}`,
      },
      body: JSON.stringify({ filmId }),
    });

    const result = await res.json();
    if (!res.ok) {
      alert(result.error || 'Could not record upvote.');
      return;
    }

    if (selectedFilm && String(selectedFilm.id) === String(filmId)) {
      setSelectedFilm({ ...selectedFilm, upvotes: result.newUpvotes });
    }
    await loadBallotData();
  }

  async function handleVote(categoryId: 'artist' | 'video', nomineeId: string) {
    if (votedCategories[categoryId]) {
      alert(
        `You have already cast your official vote for the ${
          categoryId === 'artist' ? 'Virtual Artist of the Year' : 'Best AI Music Video'
        } category!`
      );
      return;
    }

    if (!supabaseConfigured) return;

    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    const activeUserId = user?.id ?? currentUserId;
    if (!activeUserId) {
      setIsAuthOpen(true);
      return;
    }

    setSubmittingCategory(categoryId);

    try {
      const { error } = await supabase.from('award_votes').insert({
        user_id: activeUserId,
        category_id: categoryId,
        nominee_id: nomineeId,
      });

      if (error) {
        if (error.code === '23505') {
          await loadBallotData();
          alert('Your vote for this category is already recorded.');
          return;
        }
        console.error('Error recording award vote to Supabase:', error);
        alert('Could not record your vote right now. Please try again.');
        return;
      }

      setVotedCategories((prev) => ({ ...prev, [categoryId]: nomineeId }));
      await loadBallotData();
    } finally {
      setSubmittingCategory(null);
    }
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans selection:bg-amber-500 selection:text-slate-950">
      <Navbar onOpenSubmit={() => setIsSubmitOpen(true)} onOpenAuth={() => setIsAuthOpen(true)} />

      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-28 sm:pt-32 pb-16 space-y-10">
        <div className="space-y-4">
          <Link href="/" className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-bold hover:underline">
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Explore
          </Link>

          <div className="flex flex-col items-start gap-3">
            <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 px-4 py-1.5 rounded-full text-xs font-black text-amber-400 uppercase tracking-widest">
              <Award className="w-4 h-4 text-amber-400" /> OFFICIAL COMMUNITY BALLOT
            </div>

            <h1 className="text-3xl sm:text-5xl font-black text-white uppercase tracking-tight">
              MONTHLY APEX AWARDS
            </h1>

            <p className="text-xs sm:text-sm text-slate-400 max-w-xl leading-relaxed">
              Cast your official community votes for the top virtual artists, music videos, and AI cinematic drops of the season.
            </p>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20 text-slate-500 text-xs font-mono uppercase tracking-widest">
            Loading live awards ballot...
          </div>
        ) : artistNominees.length === 0 && videoNominees.length === 0 ? (
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-12 text-center space-y-4">
            <p className="text-xs sm:text-sm text-slate-400">
              No live drops or creators are on the ballot yet. Publish a drop to enter the Monthly Apex Awards.
            </p>
            <button
              type="button"
              onClick={() => setIsSubmitOpen(true)}
              className="bg-amber-500 hover:bg-amber-400 text-slate-950 font-black px-5 py-2.5 rounded-xl text-xs uppercase cursor-pointer"
            >
              Submit First Drop
            </button>
          </div>
        ) : (
          <div className="space-y-10">
            {/* Category 1: Virtual Artist of the Year */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl relative overflow-hidden">
              <div className="border-b border-slate-800 pb-3 flex justify-between items-center">
                <span className="text-[10px] font-mono text-amber-400 uppercase font-bold tracking-widest">
                  CATEGORY • OFFICIAL BALLOT
                </span>
                <span className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] font-black px-3 py-1 rounded-full uppercase">
                  {votedCategories['artist'] ? 'Vote Cast ✓' : 'Voting Open'}
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-black text-white uppercase">Virtual Artist of the Year</h2>
                <p className="text-xs text-slate-400">
                  Recognizing the most influential AI persona driving the digital ecosystem forward.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {artistNominees.map((nominee) => {
                  const hasVotedThisCat = votedCategories['artist'] === nominee.id;
                  const isLocked = Boolean(votedCategories['artist']);
                  const isSubmitting = submittingCategory === 'artist';

                  return (
                    <div
                      key={nominee.id}
                      className={`bg-slate-950 border rounded-2xl p-6 space-y-4 flex flex-col justify-between transition-all ${
                        hasVotedThisCat ? 'border-amber-500 ring-2 ring-amber-500/40 bg-amber-500/5' : 'border-slate-800'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[9px] font-mono font-bold text-amber-400 uppercase tracking-widest">
                            {nominee.eyebrow}
                          </span>
                          {nominee.creatorHref && (
                            <Link
                              href={nominee.creatorHref}
                              className="text-[10px] font-bold text-slate-400 hover:text-amber-400 inline-flex items-center gap-1"
                            >
                              Profile <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                        </div>
                        <h3 className="text-xl font-black text-white">{nominee.name}</h3>
                        <p className="text-xs text-slate-400 italic line-clamp-2">“{nominee.subtitle}”</p>
                      </div>

                      <div className="pt-4 border-t border-slate-900 flex items-center justify-between gap-3">
                        <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5 font-bold">
                          <Flame className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />{' '}
                          {nominee.votes.toLocaleString()} Community Votes
                        </span>
                        <button
                          type="button"
                          onClick={() => handleVote('artist', nominee.id)}
                          disabled={isLocked || isSubmitting}
                          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                            hasVotedThisCat
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : isLocked || isSubmitting
                              ? 'bg-slate-900 text-slate-600 border border-slate-800 cursor-not-allowed'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-md shadow-amber-500/20'
                          }`}
                        >
                          {hasVotedThisCat ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : null}
                          {isSubmitting ? 'Saving...' : hasVotedThisCat ? 'Voted ✓' : 'Click to Vote'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Category 2: Best AI Music Video / Film */}
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl relative overflow-hidden">
              <div className="border-b border-slate-800 pb-3 flex justify-between items-center">
                <span className="text-[10px] font-mono text-amber-400 uppercase font-bold tracking-widest">
                  CATEGORY • OFFICIAL BALLOT
                </span>
                <span className="bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] font-black px-3 py-1 rounded-full uppercase">
                  {votedCategories['video'] ? 'Vote Cast ✓' : 'Voting Open'}
                </span>
              </div>

              <div className="space-y-2">
                <h2 className="text-2xl font-black text-white uppercase">Best AI Music Video & Cinematic Drop</h2>
                <p className="text-xs text-slate-400">
                  The highest-fidelity visual storytelling paired with generative audio specs.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {videoNominees.map((nominee) => {
                  const hasVotedThisCat = votedCategories['video'] === nominee.id;
                  const isLocked = Boolean(votedCategories['video']);
                  const isSubmitting = submittingCategory === 'video';

                  return (
                    <div
                      key={nominee.id}
                      className={`bg-slate-950 border rounded-2xl p-6 space-y-4 flex flex-col justify-between transition-all ${
                        hasVotedThisCat ? 'border-cyan-500 ring-2 ring-cyan-500/40 bg-cyan-500/5' : 'border-slate-800'
                      }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-[9px] font-mono font-bold text-cyan-400 uppercase tracking-widest">
                              {nominee.eyebrow}
                            </span>
                            {nominee.tier === 'boost' && (
                              <span className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[8px] font-black px-2 py-0.5 rounded-full uppercase">
                                Boosted ($15)
                              </span>
                            )}
                          </div>
                          {nominee.film && (
                            <button
                              type="button"
                              onClick={() => setSelectedFilm(nominee.film || null)}
                              className="text-[10px] font-bold text-slate-300 hover:text-cyan-400 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Play className="w-3 h-3 fill-current" /> Preview Drop
                            </button>
                          )}
                        </div>
                        <h3 className="text-xl font-black text-white">{nominee.name}</h3>
                        <p className="text-xs text-slate-400 italic line-clamp-2">“{nominee.subtitle}”</p>
                      </div>

                      <div className="pt-4 border-t border-slate-900 flex items-center justify-between gap-3">
                        <span className="text-xs font-mono text-slate-400 flex items-center gap-1.5 font-bold">
                          <Flame className="w-3.5 h-3.5 text-cyan-400 fill-cyan-400" />{' '}
                          {nominee.votes.toLocaleString()} Community Votes
                        </span>
                        <button
                          type="button"
                          onClick={() => handleVote('video', nominee.id)}
                          disabled={isLocked || isSubmitting}
                          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                            hasVotedThisCat
                              ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                              : isLocked || isSubmitting
                              ? 'bg-slate-900 text-slate-600 border border-slate-800 cursor-not-allowed'
                              : 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-md shadow-cyan-500/20'
                          }`}
                        >
                          {hasVotedThisCat ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> : null}
                          {isSubmitting ? 'Saving...' : hasVotedThisCat ? 'Voted ✓' : 'Click to Vote'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </main>

      {selectedFilm && (
        <MediaPreviewModal
          film={selectedFilm}
          onClose={() => setSelectedFilm(null)}
          onUpvote={(id) => void handleFilmUpvote(id)}
        />
      )}

      <SubmitFilmModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
    </div>
  );
}