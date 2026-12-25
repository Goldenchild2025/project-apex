'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  Upload,
  Sparkles,
  Crown,
  ExternalLink,
  Play,
  Film,
  Flame,
  Maximize2,
  Minimize2,
  Image as ImageIcon,
} from 'lucide-react';
import AuthModal from '../AuthModal';
import SubmitFilmModal from '../components/SubmitFilmModal';
import MediaPreviewModal from '../components/MediaPreviewModal';
import Navbar from '../components/Navbar';
import { useAuth } from '@/lib/AuthProvider';
import { supabase, publicProfileReader, supabaseConfigured } from '@/lib/supabaseClient';

interface CreatorLink {
  label: string;
  url: string;
}

interface CreatorProfile {
  id: string;
  moniker?: string | null;
  bio?: string | null;
  region?: string | null;
  avatar_url?: string | null;
  banner_url?: string | null;
  subscription_tier?: string | null;
  links?: CreatorLink[] | null;
}

interface CreatorDrop {
  id: string;
  user_id?: string;
  title: string;
  creator_name?: string;
  artist_name?: string;
  genre: string;
  description?: string;
  upvotes: number;
  artwork_url?: string;
  video_url?: string;
  is_featured?: boolean;
  tier?: string;
}

function normalizeDrops(rows: any[] | null): CreatorDrop[] {
  const seen = new Set<string>();
  const normalized: CreatorDrop[] = [];

  for (const row of rows ?? []) {
    const id = String(row.id);
    if (seen.has(id)) continue;
    seen.add(id);
    normalized.push({
      ...row,
      id,
      upvotes: Number(row.upvotes) || 0,
      artwork_url: row.artwork_url ?? undefined,
      video_url: row.video_url ?? undefined,
    });
  }

  return normalized.sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0));
}

function CreatorDropCard({
  drop,
  onSelect,
  onUpvote,
}: {
  drop: CreatorDrop;
  onSelect: (drop: CreatorDrop) => void;
  onUpvote: (id: string) => void;
}) {
  const [fitMode, setFitMode] = useState<'cover' | 'contain'>('cover');

  const isImageUrl = Boolean(drop.video_url?.match(/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i));
  const hasMedia = Boolean(drop.video_url && !isImageUrl);
  const isAudioFile = Boolean(drop.video_url?.match(/\.(mp3|wav|m4a|aac|ogg)(\?.*)?$/i));
  const displayArtwork = drop.artwork_url || (isImageUrl ? drop.video_url : undefined);

  return (
    <div
      onClick={() => onSelect(drop)}
      className="bg-slate-900 hover:border-amber-500/40 border border-slate-800 rounded-2xl overflow-hidden cursor-pointer transition-all group flex flex-col justify-between shadow-lg select-none"
    >
      <div className="aspect-video w-full bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950/60 relative overflow-hidden flex items-center justify-center border-b border-slate-800/80">
        {displayArtwork ? (
          <img
            src={displayArtwork}
            alt={drop.title}
            draggable={false}
            className={`w-full h-full transition-transform duration-300 pointer-events-none ${
              fitMode === 'contain'
                ? 'object-contain bg-slate-950 p-1.5'
                : 'object-cover object-top group-hover:scale-105'
            }`}
          />
        ) : (
          <div className="w-full h-full bg-slate-950 flex items-center justify-center text-slate-600">
            <ImageIcon className="w-10 h-10" />
          </div>
        )}

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2 z-20">
          <span className="bg-slate-950/90 backdrop-blur-sm border border-slate-800 text-[9px] font-mono font-bold text-amber-400 px-2.5 py-1 rounded-full uppercase truncate max-w-[68%]">
            {drop.genre}
          </span>

          {displayArtwork && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setFitMode((prev) => (prev === 'cover' ? 'contain' : 'cover'));
              }}
              className="bg-slate-950/90 hover:bg-slate-900 text-slate-200 border border-slate-700 px-2 py-1 rounded-lg text-[9px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors shrink-0"
              title={fitMode === 'contain' ? 'Fill Frame' : 'Show Full Poster'}
            >
              {fitMode === 'contain' ? (
                <Maximize2 className="w-3 h-3" />
              ) : (
                <Minimize2 className="w-3 h-3" />
              )}
              <span>{fitMode === 'contain' ? 'Fill' : 'Full'}</span>
            </button>
          )}
        </div>

        {hasMedia && (
          <div className="absolute inset-0 flex items-center justify-center bg-slate-950/15 group-hover:bg-slate-950/30 transition-colors pointer-events-none">
            <div className="w-12 h-12 rounded-full bg-amber-500/95 group-hover:bg-amber-400 text-slate-950 flex items-center justify-center shadow-xl shadow-amber-500/30 transition-transform group-hover:scale-105">
              <Play className="w-5 h-5 fill-slate-950 ml-0.5" />
            </div>
          </div>
        )}

        <span className="absolute bottom-2.5 left-3 bg-slate-950/85 border border-amber-500/30 px-2 py-0.5 rounded text-[8px] font-mono text-amber-300 uppercase pointer-events-none">
          {hasMedia ? (isAudioFile ? 'Audio Stream' : 'Video Stream') : 'Artwork'}
        </span>
      </div>

      <div className="p-4 space-y-2.5 flex-1 flex flex-col justify-between">
        <div className="space-y-1">
          <h3 className="text-sm font-black text-white truncate group-hover:text-amber-400 transition-colors">
            {drop.title}
          </h3>
          {drop.description && (
            <p className="text-[11px] text-slate-400 line-clamp-2 leading-relaxed">
              {drop.description}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-2 border-t border-slate-800/80">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUpvote(drop.id);
            }}
            className="inline-flex items-center gap-1 text-amber-400 hover:text-amber-300 font-bold cursor-pointer"
          >
            <Flame className="w-3.5 h-3.5 fill-amber-400" /> {drop.upvotes || 0} votes
          </button>
          <span className="text-cyan-400 uppercase font-bold">
            {hasMedia ? 'Play Drop →' : 'View Drop →'}
          </span>
        </div>
      </div>
    </div>
  );
}

function CreatorContent() {
  const { user, loading } = useAuth();
  const searchParams = useSearchParams();
  const targetUserId = searchParams.get('id')?.trim() || '';
  const targetName = searchParams.get('name')?.trim() || '';

  const isPublicProfileView = Boolean(targetUserId || targetName);

  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isSubmitOpen, setIsSubmitOpen] = useState(false);
  const [selectedFilm, setSelectedFilm] = useState<CreatorDrop | null>(null);

  const [profile, setProfile] = useState<CreatorProfile | null>(null);
  const [drops, setDrops] = useState<CreatorDrop[]>([]);
  const [profileLoading, setProfileLoading] = useState(false);

  useEffect(() => {
    if (!isPublicProfileView || !supabaseConfigured) return;

    let active = true;
    setProfileLoading(true);

    async function loadCreatorHub() {
      let resolvedProfile: CreatorProfile | null = null;
      let resolvedDrops: CreatorDrop[] = [];

      if (targetUserId) {
        const [{ data: profileData }, { data: dropsData }] = await Promise.all([
          publicProfileReader
            .from('profiles')
            .select('id, moniker, bio, region, avatar_url, banner_url, subscription_tier, links')
            .eq('id', targetUserId)
            .maybeSingle(),
          supabase
            .from('films')
            .select('*')
            .eq('user_id', targetUserId)
            .order('upvotes', { ascending: false }),
        ]);

        resolvedProfile = profileData ?? null;
        resolvedDrops = normalizeDrops(dropsData);

        // Fallback: if drops weren't linked by user_id yet, match by creator moniker
        const fallbackMoniker = resolvedProfile?.moniker?.trim() || targetName;
        if (resolvedDrops.length === 0 && fallbackMoniker) {
          const [{ data: byCreator }, { data: byArtist }] = await Promise.all([
            supabase
              .from('films')
              .select('*')
              .ilike('creator_name', fallbackMoniker)
              .order('upvotes', { ascending: false }),
            supabase
              .from('films')
              .select('*')
              .ilike('artist_name', fallbackMoniker)
              .order('upvotes', { ascending: false }),
          ]);
          resolvedDrops = normalizeDrops([...(byCreator ?? []), ...(byArtist ?? [])]);
        }
      } else if (targetName) {
        const [{ data: profileData }, { data: byCreator }, { data: byArtist }] = await Promise.all([
          publicProfileReader
            .from('profiles')
            .select('id, moniker, bio, region, avatar_url, banner_url, subscription_tier, links')
            .ilike('moniker', targetName)
            .maybeSingle(),
          supabase
            .from('films')
            .select('*')
            .ilike('creator_name', targetName)
            .order('upvotes', { ascending: false }),
          supabase
            .from('films')
            .select('*')
            .ilike('artist_name', targetName)
            .order('upvotes', { ascending: false }),
        ]);

        resolvedProfile = profileData ?? null;
        resolvedDrops = normalizeDrops([...(byCreator ?? []), ...(byArtist ?? [])]);
      }

      if (!active) return;
      setProfile(resolvedProfile);
      setDrops(resolvedDrops);
      setProfileLoading(false);
    }

    void loadCreatorHub();

    const handleRefresh = () => {
      void loadCreatorHub();
    };
    window.addEventListener('apex-film-added', handleRefresh);
    window.addEventListener('focus', handleRefresh);

    return () => {
      active = false;
      window.removeEventListener('apex-film-added', handleRefresh);
      window.removeEventListener('focus', handleRefresh);
    };
  }, [isPublicProfileView, targetUserId, targetName]);

  async function handleUpvote(filmId: string) {
    if (!supabaseConfigured) return;

    try {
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
        alert(result.error || 'You have already upvoted this drop across the platform!');
        return;
      }

      const nextVotes = Number(result.newUpvotes);
      setDrops((current) =>
        current
          .map((item) => (String(item.id) === String(filmId) ? { ...item, upvotes: nextVotes } : item))
          .sort((a, b) => (b.upvotes || 0) - (a.upvotes || 0))
      );

      if (selectedFilm && String(selectedFilm.id) === String(filmId)) {
        setSelectedFilm({ ...selectedFilm, upvotes: nextVotes });
      }
    } catch (err) {
      console.error('Error recording upvote:', err);
      alert('Failed to register vote.');
    }
  }

  // Public Creator Profile Hub View (/creator?id=... or /creator?name=...)
  if (isPublicProfileView) {
    const displayName =
      profile?.moniker?.trim() ||
      targetName ||
      drops[0]?.creator_name ||
      drops[0]?.artist_name ||
      'Apex Creator';
    const tier = profile?.subscription_tier || 'free';
    const links = Array.isArray(profile?.links)
      ? profile.links.filter((l) => {try {return l?.label && ['http:','https:'].includes(new URL(l.url).protocol);} catch {return false;}})
      : [];
    const totalUpvotes = drops.reduce((sum, item) => sum + (item.upvotes || 0), 0);

    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
        <Navbar onOpenAuth={() => setIsAuthOpen(true)} onOpenSubmit={() => setIsSubmitOpen(true)} />

        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 sm:pt-28 pb-12 space-y-8">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs text-amber-400 font-bold hover:text-amber-300"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Explore
          </Link>

          {/* Creator Profile Header */}
          <section className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-10 space-y-6 shadow-2xl relative overflow-hidden">
            {profile?.banner_url && <img src={profile.banner_url} alt="Creator banner" className="w-full h-40 sm:h-56 object-cover rounded-2xl"/>}
            {profile?.avatar_url && <img src={profile.avatar_url} alt="Creator profile picture" className="w-24 h-24 object-cover rounded-full border-2 border-amber-400"/>}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="space-y-3">
                <div className="inline-flex items-center gap-1.5 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full text-[10px] font-black text-amber-400 uppercase tracking-widest">
                  {tier === 'pro' ? (
                    <>
                      <Crown className="w-3.5 h-3.5" /> Pro Pass Creator
                    </>
                  ) : tier === 'featured' ? (
                    <>
                      <Sparkles className="w-3.5 h-3.5" /> Featured Creator
                    </>
                  ) : (
                    'Virtual Artist Hub'
                  )}
                </div>

                <h1 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight">
                  {displayName}
                </h1>

                {profile?.region && <p className="text-xs font-bold text-amber-400">{profile.region}</p>}
                <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
                  {profile?.bio?.trim() ||
                    `Official Project-Apex catalog and external channels for ${displayName}.`}
                </p>
              </div>

              <div className="flex items-center gap-3 shrink-0">
                <div className="bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-center">
                  <span className="block text-lg font-black text-white">{drops.length}</span>
                  <span className="text-[9px] font-mono uppercase text-slate-400">Drops</span>
                </div>
                <div className="bg-slate-950 border border-slate-800 rounded-2xl px-4 py-3 text-center">
                  <span className="block text-lg font-black text-amber-400">{totalUpvotes}</span>
                  <span className="text-[9px] font-mono uppercase text-slate-400">Total Votes</span>
                </div>
              </div>
            </div>

            {/* External Content Links (Monetized via /out for free tier, direct for paid tiers) */}
            {links.length > 0 && (
              <div className="pt-4 border-t border-slate-800 space-y-2.5">
                <span className="block text-[10px] font-black uppercase tracking-wider text-slate-400">
                  Official External Channels & Content
                </span>
                <div className="flex flex-wrap gap-2.5">
                  {links.map((link, idx) => {
                    const isPaidCreator = tier === 'featured' || tier === 'pro';
                    const href = isPaidCreator
                      ? link.url
                      : `/out?url=${encodeURIComponent(link.url)}&label=${encodeURIComponent(
                          link.label
                        )}&creator=${encodeURIComponent(displayName)}`;

                    return (
                      <Link
                        key={`${link.label}-${idx}`}
                        href={href}
                        target={isPaidCreator ? '_blank' : undefined}
                        rel={isPaidCreator ? 'noopener noreferrer' : undefined}
                        className="inline-flex items-center gap-2 bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-amber-400 text-xs font-bold px-4 py-2.5 rounded-xl transition-all"
                      >
                        {link.label}
                        <ExternalLink className="w-3.5 h-3.5" />
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Creator's Drops Grid (100% Ad-Free) */}
          <section className="space-y-4">
            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              <Film className="w-4 h-4 text-amber-400" /> Drops by {displayName}
            </h2>

            {profileLoading ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center text-xs font-mono text-slate-400">
                Loading creator catalog...
              </div>
            ) : drops.length === 0 ? (
              <div className="bg-slate-900 border border-slate-800 rounded-3xl p-10 text-center space-y-3">
                <p className="text-xs text-slate-400">No published drops found for this creator yet.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {drops.map((drop) => (
                  <CreatorDropCard
                    key={drop.id}
                    drop={drop}
                    onSelect={(item) => setSelectedFilm(item)}
                    onUpvote={(id) => void handleUpvote(id)}
                  />
                ))}
              </div>
            )}
          </section>
        </main>

        {selectedFilm && (
          <MediaPreviewModal
            film={{
              ...selectedFilm,
              creator_name: selectedFilm.creator_name || selectedFilm.artist_name || displayName,
            }}
            onClose={() => setSelectedFilm(null)}
            onUpvote={(id) => void handleUpvote(id)}
          />
        )}
        <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
        <SubmitFilmModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
      </div>
    );
  }

  // Default /creator Studio Deployment View
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans">
      <Navbar onOpenAuth={() => setIsAuthOpen(true)} onOpenSubmit={() => setIsSubmitOpen(true)} />
      <main className="max-w-2xl mx-auto px-6 pt-24 sm:pt-28 pb-12 space-y-8">
        <Link href="/" className="inline-flex items-center gap-2 text-xs text-amber-400 font-bold hover:underline">
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>

        <section className="bg-slate-900 border border-slate-800 rounded-3xl p-8 sm:p-10 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 bg-amber-500/10 border border-amber-500/30 px-3 py-1 rounded-full text-xs font-black text-amber-400 uppercase tracking-widest">
              <Sparkles className="w-3.5 h-3.5" /> Virtual Artist Studio
            </div>
            <h1 className="text-3xl sm:text-4xl font-black text-white uppercase tracking-tight">Deploy a New Drop</h1>
            <p className="text-sm text-slate-400">Publish an AI-generated track or video to the Project Apex community grid.</p>
          </div>

          {loading ? (
            <p role="status" className="text-sm text-slate-400">Checking your account…</p>
          ) : user ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-400">Signed in as <span className="text-amber-400">{user.email}</span></p>
              <button
                type="button"
                onClick={() => setIsSubmitOpen(true)}
                className="w-full bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black py-3.5 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" /> Open Submission Form
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-sm text-slate-300">
                {supabaseConfigured
                  ? 'Sign in or create an account before submitting a drop.'
                  : 'Add the Supabase settings to enable creator accounts and submissions.'}
              </p>
              <button
                type="button"
                onClick={() => setIsAuthOpen(true)}
                className="w-full bg-amber-500 hover:bg-amber-400 text-slate-950 font-black py-3.5 rounded-xl text-xs uppercase tracking-wider cursor-pointer"
              >
                Sign In / Create Account
              </button>
            </div>
          )}
        </section>
      </main>

      <AuthModal isOpen={isAuthOpen} onClose={() => setIsAuthOpen(false)} />
      <SubmitFilmModal isOpen={isSubmitOpen} onClose={() => setIsSubmitOpen(false)} />
    </div>
  );
}

export default function CreatorPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-950 text-white flex items-center justify-center font-mono text-xs">
          Loading Creator Profile...
        </div>
      }
    >
      <CreatorContent />
    </Suspense>
  );
}
