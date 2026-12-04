'use client';

import React, { useState } from 'react';
import { X, Copy, Check, Share2, Sparkles, ExternalLink } from 'lucide-react';

interface ShareModalProps {
  film: ShareFilm | null;
  isOpen: boolean;
  onClose: () => void;
}

interface ShareFilm {
  id: string;
  user_id?: string;
  title: string;
  genre?: string;
  description?: string;
  artist?: string;
  artist_name?: string;
  creator_name?: string;
  user_email?: string;
  vote_count?: number;
  upvotes?: number;
}

const PARTNER_TOOLS = [
  { id: 'suno', name: 'Suno AI', badge: 'AI Music' },
  { id: 'flow', name: 'Google Flow', badge: 'AI Cinema' },
  { id: 'higgsfield', name: 'Higgsfield', badge: 'Motion FX' },
] as const;

export default function ShareModal({ film, isOpen, onClose }: ShareModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);

  if (!isOpen || !film) return null;

  const creatorName =
    film.artist_name ||
    film.creator_name ||
    film.artist ||
    film.user_email?.split('@')[0] ||
    'Apex Creator';

  const totalVotes = Number(film.upvotes ?? film.vote_count ?? 0);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://apex-platform-live.vercel.app';

  // Routes straight to the live drop on Explore (?filmId=...) so external visitors never hit a 404
  const shareUrl = `${origin}/?filmId=${encodeURIComponent(String(film.id))}`;
  const shareText = `🔥 "${film.title}" by ${creatorName} is live on Project-Apex! (${totalVotes} Upvotes)\n\nWatch & vote here:`;

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${shareText} ${shareUrl}`);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleTwitterShare = () => {
    const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`;
    window.open(twitterUrl, '_blank', 'noopener,noreferrer');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 space-y-6 shadow-2xl">
        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs text-amber-400 font-bold uppercase tracking-wider bg-amber-500/10 px-3 py-1 rounded-full border border-amber-500/30">
            <Share2 className="w-3.5 h-3.5" /> Social Booster
          </div>
          <h2 className="text-2xl font-black text-white">Share Drop & Creator Card</h2>
          <p className="text-xs text-slate-400">
            Boost engagement by sharing your AI media drop across social channels.
          </p>
        </div>

        {/* Preview Card Graphic */}
        <div className="bg-slate-950 border border-slate-800 rounded-2xl p-5 space-y-3 relative overflow-hidden">
          <div className="absolute top-0 right-0 bg-amber-500 text-slate-950 font-black text-[9px] px-3 py-1 rounded-bl-xl uppercase">
            {film.genre || 'AI Media'}
          </div>
          <span className="text-[10px] text-amber-400 font-mono uppercase tracking-widest">
            Project-Apex Drop
          </span>
          <h3 className="text-lg font-black text-white">{film.title}</h3>
          <p className="text-xs text-slate-400 line-clamp-2">
            {film.description || 'AI-generated media masterpiece.'}
          </p>
          <div className="pt-2 flex items-center justify-between text-xs font-bold text-slate-300">
            <span>Creator: {creatorName}</span>
            <span className="text-amber-400">🔥 {totalVotes} Upvotes</span>
          </div>
        </div>

        {/* Share Action Buttons */}
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleTwitterShare}
            className="w-full bg-[#1DA1F2]/10 hover:bg-[#1DA1F2]/20 border border-[#1DA1F2]/30 text-[#1DA1F2] font-bold py-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer"
          >
            <Share2 className="w-4 h-4" /> Share on Twitter / X
          </button>

          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-3 rounded-xl text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition-all cursor-pointer border border-slate-700"
          >
            {copiedLink ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
            {copiedLink ? 'Share Post & Link Copied!' : 'Copy Share Post & Link'}
          </button>
        </div>

        {/* Tracked AI Studio Partner Strip */}
        <div className="bg-slate-950/90 border border-cyan-500/25 rounded-2xl p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-mono font-bold uppercase tracking-widest text-cyan-400">
              <Sparkles className="w-3.5 h-3.5" /> Create With AI Studio Partners
            </span>
            <span className="text-[9px] font-mono text-slate-500 uppercase">Sponsored Tools</span>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {PARTNER_TOOLS.map((tool) => (
              <a
                key={tool.id}
                href={`/out?tool=${encodeURIComponent(tool.id)}&label=${encodeURIComponent('Share Modal Partner')}&creator=${encodeURIComponent(creatorName)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-slate-900 hover:bg-slate-800 border border-slate-800 hover:border-cyan-500/40 rounded-xl p-2.5 text-left transition-all group"
              >
                <div className="flex items-center justify-between text-[11px] font-black text-white group-hover:text-cyan-300">
                  <span>{tool.name}</span>
                  <ExternalLink className="w-3 h-3 text-slate-500 group-hover:text-cyan-400" />
                </div>
                <span className="text-[9px] font-mono text-slate-400 block mt-0.5">{tool.badge}</span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}